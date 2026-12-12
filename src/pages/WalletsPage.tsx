import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getAllTransactions,
  getUserProfile,
  getWalletsWithSummary,
  type Transaction,
} from "../db";
import {
  WalletCardsCarousel,
  type WalletSummaryItem,
} from "../section/wallets/WalletCardsCarousel";
import { SelectedWalletSummaryCard } from "../section/wallets/SelectedWalletSummaryCard";
import { WalletTransactionsList } from "../section/wallets/WalletTransactionsList";
import { exportTransactionsToPdf } from "../utils/exportTransactionsPdf";
import { isDebtDisbursementMovement } from "../utils/transactionFormat";
import {
  getCachedTransactions,
  getCachedWallets,
  setCachedTransactions,
  setCachedWallets,
} from "../utils/dataCache";
import { WalletDateFilter } from "../section/wallets/WalletDateFilter";
import {
  isTransactionInDateFilter,
  startOfWeek,
  type WalletDateFilterValue,
} from "../utils/walletDateFilter";

const SELECTED_WALLET_STORAGE_KEY = "walletwise_selected_wallet_id";

function getSavedSelectedWalletId() {
  try {
    return localStorage.getItem(SELECTED_WALLET_STORAGE_KEY) ?? "";
  } catch (error) {
    console.error("Gagal membaca dompet pilihan:", error);
    return "";
  }
}

function saveSelectedWalletId(walletId: string) {
  try {
    if (walletId) {
      localStorage.setItem(SELECTED_WALLET_STORAGE_KEY, walletId);
    } else {
      localStorage.removeItem(SELECTED_WALLET_STORAGE_KEY);
    }
  } catch (error) {
    console.error("Gagal menyimpan dompet pilihan:", error);
  }
}

export function WalletsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [wallets, setWallets] = useState<WalletSummaryItem[] | null>(() => {
    const cachedWallets = getCachedWallets();
    return cachedWallets.length > 0 ? cachedWallets : null;
  });
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );
  const [selectedWalletId, setSelectedWalletId] = useState(
    getSavedSelectedWalletId,
  );
  const [dateFilter, setDateFilter] = useState<WalletDateFilterValue>(() => ({
    mode: "month",
    date: new Date(),
  }));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let active = true;
    const requestedWalletId =
      new URLSearchParams(location.search).get("walletId") ?? "";

    Promise.all([getWalletsWithSummary(), getAllTransactions()])
      .then(([walletList, txList]) => {
        if (!active) return;
        setCachedWallets(walletList);
        setCachedTransactions(txList);
        setWallets(walletList);
        setTransactions(txList);
        const savedId = getSavedSelectedWalletId();
        const nextId = walletList.some(
          (wallet) => wallet.id === requestedWalletId,
        )
          ? requestedWalletId
          : walletList.some((wallet) => wallet.id === savedId)
            ? savedId
            : (walletList[0]?.id ?? "");
        setSelectedWalletId(nextId);
        saveSelectedWalletId(nextId);
      })
      .catch((err) => console.error("Gagal memuat data dompet:", err));

    return () => {
      active = false;
    };
  }, [location.search]);

  function handleSelectWallet(walletId: string) {
    setSelectedWalletId(walletId);
    saveSelectedWalletId(walletId);
  }

  const selectedWallet = useMemo(
    () =>
      wallets?.find((w) => w.id === selectedWalletId) ?? wallets?.[0] ?? null,
    [wallets, selectedWalletId],
  );

  const walletTransactions = useMemo(() => {
    if (!selectedWallet) return [];
    const targetName = selectedWallet.name.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (tx.walletId && tx.walletId === selectedWallet.id) return true;
      return (tx.paymentMethod || "").trim().toLowerCase() === targetName;
    });
  }, [transactions, selectedWallet]);

  const filteredWalletTransactions = useMemo(
    () =>
      walletTransactions.filter((transaction) =>
        isTransactionInDateFilter(transaction.createdAt, dateFilter),
      ),
    [dateFilter, walletTransactions],
  );

  const walletSummary = useMemo(() => {
    const income = filteredWalletTransactions
      .filter((tx) => tx.type === "income" && !isDebtDisbursementMovement(tx))
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expense = filteredWalletTransactions
      .filter((tx) => tx.type === "expense")
      .reduce((sum, tx) => sum + tx.amount, 0);
    return { income, expense };
  }, [filteredWalletTransactions]);

  async function handleExportEStatement() {
    if (!selectedWallet || exporting) return;

    setExporting(true);
    setExportError("");
    try {
      const profile = await getUserProfile();
      await exportTransactionsToPdf({
        transactions: filteredWalletTransactions,
        selectedMonth: "all",
        periodLabel: getDateFilterPeriodLabel(dateFilter),
        userName:
          selectedWallet.accountName?.trim() ||
          profile?.name.trim() ||
          "Pengguna",
        openingBalance: selectedWallet.initialBalance,
        wallet: selectedWallet,
      });
    } catch (err) {
      console.error("Gagal mengekspor e-statement dompet:", err);
      setExportError("Gagal mengekspor e-statement. Coba lagi.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="h-auto bg-bg space-y-4">
      <WalletDateFilter value={dateFilter} onChange={setDateFilter} />

      <WalletCardsCarousel
        wallets={wallets}
        selectedWalletId={selectedWallet?.id ?? ""}
        onSelectWallet={handleSelectWallet}
        onAddWallet={() => navigate("/add-wallet")}
        onAddTransaction={(wallet) =>
          navigate(`/add?walletId=${encodeURIComponent(wallet.id)}`)
        }
        onDetailClick={(w) => navigate(`/detail/${w.id}`)}
      />

      <SelectedWalletSummaryCard
        wallet={selectedWallet}
        incomeTotal={walletSummary.income}
        expenseTotal={walletSummary.expense}
      />

      <WalletTransactionsList
        walletName={selectedWallet?.name ?? ""}
        transactions={filteredWalletTransactions}
        onExport={handleExportEStatement}
        exporting={exporting}
        exportDisabled={!selectedWallet || exporting}
        exportError={exportError}
      />
    </div>
  );
}

function getDateFilterPeriodLabel(filter: WalletDateFilterValue) {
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
