import { useEffect, useMemo, useState } from "react";
import { getAllTransactions, type Transaction, type UserProfile } from "../db";
import {
  getDayGroupLabel,
  getMonthKey,
  isDebtDisbursementMovement,
  isWalletTransferMovement,
} from "../utils/transactionFormat";
import { exportTransactionsToPdf } from "../utils/exportTransactionsPdf";
import {
  getCachedTransactions,
  setCachedTransactions,
} from "../utils/dataCache";
import {
  TransactionFilterBar,
  type TransactionTypeFilter,
} from "../section/transactions/TransactionFilterBar";
import { MonthlyCashflowCard } from "../section/transactions/MonthlyCashflowCard";
import {
  DailyTransactionsList,
  type DayGroup,
} from "../section/transactions/DailyTransactionsList";
import { PageBackHeader } from "../components/PageBackHeader";
import { useLocation, useNavigate } from "react-router-dom";

interface TransactionsPageProps {
  profile?: UserProfile;
}

export function TransactionsPage({ profile }: TransactionsPageProps) {
  const { pathname } = useLocation();
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionTypeFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");

  const navigate = useNavigate();

  useEffect(() => {
    if (pathname !== "/transactions") return;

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
  }, [pathname]);

  const cashflowTransactions = useMemo(() => {
    return transactions.filter((t) => !isWalletTransferMovement(t));
  }, [transactions]);

  const monthOptions = useMemo(() => {
    const keys = Array.from(
      new Set(cashflowTransactions.map((t) => getMonthKey(t.createdAt))),
    ).filter((k) => k !== "unknown");
    return keys.sort((a, b) => b.localeCompare(a));
  }, [cashflowTransactions]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(cashflowTransactions.map((t) => t.category).filter(Boolean)),
    );
  }, [cashflowTransactions]);

  const monthTransactions = useMemo(() => {
    if (selectedMonth === "all") return cashflowTransactions;
    return cashflowTransactions.filter(
      (t) => getMonthKey(t.createdAt) === selectedMonth,
    );
  }, [cashflowTransactions, selectedMonth]);

  const monthlySummary = useMemo(() => {
    const income = monthTransactions
      .filter((t) => t.type === "income" && !isDebtDisbursementMovement(t))
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = monthTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [monthTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthTransactions.filter((t) => {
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
  }, [monthTransactions, typeFilter, selectedCategory, search]);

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

    exportTransactionsToPdf({
      transactions: filteredTransactions,
      selectedMonth,
      typeLabel,
      categoryLabel,
      userName: profile?.name?.trim() || "Pengguna",
    });
  }

  return (
    <div className="h-auto bg-bg space-y-4">
      <PageBackHeader title="Transaksi" onBack={() => navigate("/")} />

      <TransactionFilterBar
        selectedMonth={selectedMonth}
        monthOptions={monthOptions}
        onMonthChange={setSelectedMonth}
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
        income={monthlySummary.income}
        expense={monthlySummary.expense}
        net={monthlySummary.net}
      />

      <DailyTransactionsList groups={groupedByDay} />
    </div>
  );
}
