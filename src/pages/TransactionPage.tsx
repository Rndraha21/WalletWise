import { useEffect, useMemo, useState } from "react";
import {
  getAllTransactions,
  getWalletsWithSummary,
  type Transaction,
  type UserProfile,
  type WalletWithBalance,
} from "../db";
import {
  getDayGroupLabel,
  isDebtDisbursementMovement,
  isWalletTransferMovement,
} from "../utils/transactionFormat";
import {
  isTransactionInDateFilter,
  startOfWeek,
  type WalletDateFilterValue,
} from "../utils/walletDateFilter";
import { exportTransactionsToPdf } from "../utils/exportTransactionsPdf";
import {
  getCachedTransactions,
  setCachedTransactions,
} from "../utils/dataCache";
import { WalletDateFilter } from "../section/wallets/WalletDateFilter";
import {
  TransactionFilterBar,
  type TransactionTypeFilter,
} from "../section/transactions/TransactionFilterBar";
import {
  CashflowChartCard,
  type TransactionChartView,
} from "../section/transactions/CashflowChartCard";
import {
  DailyTransactionsList,
  type DayGroup,
} from "../section/transactions/DailyTransactionsList";

interface TransactionsPageProps {
  profile?: UserProfile;
}

export function TransactionsPage({ profile }: TransactionsPageProps) {
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionTypeFilter>("all");
  const [selectedWalletId, setSelectedWalletId] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedPieCategory, setSelectedPieCategory] = useState("all");
  const [chartView, setChartView] =
    useState<TransactionChartView>("cashflow");
  const [dateFilter, setDateFilter] = useState<WalletDateFilterValue>(() => ({
    mode: "month",
    date: new Date(),
  }));

  useEffect(() => {
    let active = true;

    getAllTransactions()
      .then((data) => {
        if (!active) return;
        setCachedTransactions(data);
        setTransactions(data);
      })
      .catch((err) => console.error("Gagal load transaksi:", err));

    getWalletsWithSummary()
      .then((data) => {
        if (active) setWallets(data);
      })
      .catch((err) => console.error("Gagal memuat data dompet:", err));

    return () => {
      active = false;
    };
  }, []);

  const cashflowTransactions = useMemo(() => {
    return transactions.filter((t) => !isWalletTransferMovement(t));
  }, [transactions]);

  const walletTransactions = useMemo(() => {
    if (selectedWalletId === "all") return cashflowTransactions;

    const selectedWallet = wallets.find(
      (wallet) => wallet.id === selectedWalletId,
    );
    return cashflowTransactions.filter((transaction) => {
      const walletId = transaction.walletId.trim();
      if (walletId) {
        return walletId === selectedWalletId;
      }

      return (
        selectedWallet !== undefined &&
        (transaction.paymentMethod || "").trim().toLowerCase() ===
          selectedWallet.name.trim().toLowerCase()
      );
    });
  }, [cashflowTransactions, selectedWalletId, wallets]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(cashflowTransactions.map((t) => t.category).filter(Boolean)),
    );
  }, [cashflowTransactions]);

  const periodTransactions = useMemo(
    () =>
      walletTransactions.filter((transaction) =>
        isTransactionInDateFilter(transaction.createdAt, dateFilter),
      ),
    [dateFilter, walletTransactions],
  );

  const periodSummary = useMemo(() => {
    const income = periodTransactions
      .filter((t) => t.type === "income" && !isDebtDisbursementMovement(t))
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = periodTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [periodTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodTransactions.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (selectedCategory !== "all" && t.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.paymentMethod || "").toLowerCase().includes(q) ||
        (t.note || "").toLowerCase().includes(q)
      );
    });
  }, [periodTransactions, typeFilter, selectedCategory, search]);

  const groupedByDay = useMemo<DayGroup[]>(() => {
    const map = new Map<string, DayGroup>();

    for (const tx of filteredTransactions) {
      const dayKey = tx.createdAt.slice(0, 10);
      const current = map.get(dayKey) ?? {
        dayKey,
        label: getDayGroupLabel(tx.createdAt),
        items: [],
        netTotal: 0,
      };
      current.items.push(tx);
      if (!isDebtDisbursementMovement(tx)) {
        current.netTotal += tx.type === "income" ? tx.amount : -tx.amount;
      }
      map.set(dayKey, current);
    }

    return Array.from(map.values());
  }, [filteredTransactions]);

  function handleExportPdf() {
    const typeLabel =
      typeFilter === "income"
        ? "Pemasukan"
        : typeFilter === "expense"
          ? "Pengeluaran"
          : "Semua";

    const categoryLabel =
      selectedCategory === "all" ? "Semua Kategori" : selectedCategory;

    const periodLabel = getPeriodLabel(dateFilter);
    exportTransactionsToPdf({
      transactions: filteredTransactions,
      selectedMonth: "all",
      periodLabel,
      typeLabel,
      categoryLabel,
      userName: profile?.name?.trim() || "Pengguna",
    });
  }

  return (
    <div className="h-auto bg-bg space-y-4">
      <WalletDateFilter value={dateFilter} onChange={setDateFilter} />

      <TransactionFilterBar
        showTransactionFilters={chartView === "cashflow"}
        search={search}
        onSearchChange={setSearch}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        wallets={wallets}
        selectedWalletId={selectedWalletId}
        onWalletChange={setSelectedWalletId}
        categories={categories}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        onExport={handleExportPdf}
      />

      <CashflowChartCard
        chartView={chartView}
        onChartViewChange={setChartView}
        periodLabel={getPeriodLabel(dateFilter)}
        filter={dateFilter}
        transactions={periodTransactions}
        income={periodSummary.income}
        expense={periodSummary.expense}
        net={periodSummary.net}
        selectedCategory={selectedPieCategory}
        onCategorySelect={setSelectedPieCategory}
      />

      {chartView === "cashflow" && (
        <DailyTransactionsList groups={groupedByDay} />
      )}
    </div>
  );
}

function getPeriodLabel(filter: WalletDateFilterValue) {
  if (filter.mode === "all") return "Semua waktu";
  if (filter.mode === "year") return String(filter.date.getFullYear());
  if (filter.mode === "month") {
    return filter.date.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }
  if (filter.mode === "day") {
    return filter.date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  const start = startOfWeek(filter.date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const startLabel = start.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
  const endLabel = end.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${startLabel} – ${endLabel}`;
}
