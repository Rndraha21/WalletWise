import { useEffect, useMemo, useState } from "react";
import { getAllTransactions, type Transaction, type UserProfile } from "../db";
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
import { MonthlyCashflowCard } from "../section/transactions/MonthlyCashflowCard";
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
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionTypeFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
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

    return () => {
      active = false;
    };
  }, []);

  const cashflowTransactions = useMemo(() => {
    return transactions.filter((t) => !isWalletTransferMovement(t));
  }, [transactions]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(cashflowTransactions.map((t) => t.category).filter(Boolean)),
    );
  }, [cashflowTransactions]);

  const periodTransactions = useMemo(
    () =>
      cashflowTransactions.filter((transaction) =>
        isTransactionInDateFilter(transaction.createdAt, dateFilter),
      ),
    [cashflowTransactions, dateFilter],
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
        search={search}
        onSearchChange={setSearch}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        categories={categories}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        onExport={handleExportPdf}
      />

      <MonthlyCashflowCard
        periodLabel={getPeriodLabel(dateFilter)}
        income={periodSummary.income}
        expense={periodSummary.expense}
        net={periodSummary.net}
      />

      <DailyTransactionsList groups={groupedByDay} />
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
