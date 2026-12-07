import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileDown } from "lucide-react";
import {
  getAllTransactions,
  getUserProfile,
  getWalletsWithSummary,
  type Transaction,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import {
  WalletCardsCarousel,
  type WalletSummaryItem,
} from "../section/wallets/WalletCardsCarousel";
import { SelectedWalletSummaryCard } from "../section/wallets/SelectedWalletSummaryCard";
import { WalletTransactionsList } from "../section/wallets/WalletTransactionsList";
import { exportTransactionsToPdf } from "../utils/exportTransactionsPdf";
import { isDebtDisbursementMovement } from "../utils/transactionFormat";

const SELECTED_WALLET_STORAGE_KEY = "walletwise_selected_wallet_v1";

function readSelectedWalletId(): string {
  try {
    return localStorage.getItem(SELECTED_WALLET_STORAGE_KEY) ?? "";
  } catch (err) {
    console.error("Gagal memuat dompet terakhir:", err);
    return "";
  }
}

export function WalletsPage() {
  const navigate = useNavigate();
  const [wallets, setWallets] = useState<WalletSummaryItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([getWalletsWithSummary(), getAllTransactions()])
      .then(([walletList, txList]) => {
        if (!active) return;
        setWallets(walletList);
        setTransactions(txList);
        const savedWalletId = readSelectedWalletId();
        const nextSelectedWalletId = walletList.some(
          (wallet) => wallet.id === savedWalletId,
        )
          ? savedWalletId
          : (walletList[0]?.id ?? "");
        setSelectedWalletId(nextSelectedWalletId);

        try {
          if (nextSelectedWalletId) {
            localStorage.setItem(
              SELECTED_WALLET_STORAGE_KEY,
              nextSelectedWalletId,
            );
          } else {
            localStorage.removeItem(SELECTED_WALLET_STORAGE_KEY);
          }
        } catch (err) {
          console.error("Gagal menyimpan dompet terakhir:", err);
        }
      })
      .catch((err) => console.error("Gagal memuat data dompet:", err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleSelectWallet(walletId: string) {
    setSelectedWalletId(walletId);
    try {
      localStorage.setItem(SELECTED_WALLET_STORAGE_KEY, walletId);
    } catch (err) {
      console.error("Gagal menyimpan dompet terakhir:", err);
    }
  }

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) ?? wallets[0] ?? null,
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

  const walletSummary = useMemo(() => {
    const income = walletTransactions
      .filter((tx) => tx.type === "income" && !isDebtDisbursementMovement(tx))
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expense = walletTransactions
      .filter((tx) => tx.type === "expense")
      .reduce((sum, tx) => sum + tx.amount, 0);
    return { income, expense };
  }, [walletTransactions]);

  async function handleExportEStatement() {
    if (!selectedWallet || exporting) return;

    setExporting(true);
    setExportError("");
    try {
      const profile = await getUserProfile();
      await exportTransactionsToPdf({
        transactions: walletTransactions,
        selectedMonth: "all",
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
      <PageBackHeader title="Dompet" onBack={() => navigate("/")} />

      {loading && wallets.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-border p-5 text-xs text-neutral-muted">
          Memuat dompet...
        </div>
      ) : (
        <>
          <WalletCardsCarousel
            wallets={wallets}
            selectedWalletId={selectedWallet?.id ?? ""}
            onSelectWallet={handleSelectWallet}
            onAddWallet={() => navigate("/add-wallet")}
            onDetailClick={(w) => navigate(`/detail/${w.id}`)}
          />

          <SelectedWalletSummaryCard
            wallet={selectedWallet}
            incomeTotal={walletSummary.income}
            expenseTotal={walletSummary.expense}
          />

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportEStatement}
              disabled={!selectedWallet || exporting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              {exporting
                ? "Menyiapkan E-Statement..."
                : "Export E-Statement PDF"}
            </button>
            {exportError && (
              <p
                className="text-center text-xs font-medium text-danger"
                role="alert"
              >
                {exportError}
              </p>
            )}
          </div>

          <WalletTransactionsList
            walletName={selectedWallet?.name ?? ""}
            transactions={walletTransactions}
          />
        </>
      )}
    </div>
  );
}
