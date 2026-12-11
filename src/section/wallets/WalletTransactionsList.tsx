import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileDown } from "lucide-react";
import type { Transaction } from "../../db";
import {
  formatRupiah,
  isWalletTransferMovement,
} from "../../utils/transactionFormat";
import { formatReceiptDateTime } from "../../utils/receiptPage";

type WalletTxFilter = "all" | "cashflow" | "transfer";

interface WalletTransactionsListProps {
  walletName: string;
  transactions: Transaction[];
  onExport: () => void;
  exporting: boolean;
  exportDisabled: boolean;
  exportError: string;
}

export function WalletTransactionsList({
  walletName,
  transactions,
  onExport,
  exporting,
  exportDisabled,
  exportError,
}: WalletTransactionsListProps) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<WalletTxFilter>("all");

  const visibleTx = transactions.filter((tx) => {
    if (filter === "cashflow") return !isWalletTransferMovement(tx);
    if (filter === "transfer") return isWalletTransferMovement(tx);
    return true;
  });

  return (
    <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-neutral-dark truncate">
          Riwayat {walletName || "Dompet"} ({visibleTx.length})
        </h3>
        <button
          type="button"
          onClick={onExport}
          disabled={exportDisabled}
          aria-label="Export E-Statement PDF"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          {exporting ? "Menyiapkan..." : "E-Statement"}
        </button>
      </div>
      {exportError && (
        <p className="text-xs font-medium text-danger" role="alert">
          {exportError}
        </p>
      )}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-bg p-1 border border-border/70 text-xs font-semibold">
        {(
          [
            { id: "all", label: "Semua" },
            { id: "cashflow", label: "Arus Kas" },
            { id: "transfer", label: "Transfer" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-2 py-1.5 rounded-lg transition-colors ${
              filter === tab.id
                ? "bg-surface text-neutral-dark shadow-2xs"
                : "text-neutral-muted hover:text-neutral-dark"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleTx.length === 0 ? (
        <p className="py-6 text-center text-xs text-neutral-muted">
          Belum ada riwayat transaksi untuk dompet ini.
        </p>
      ) : (
        <div className="divide-y divide-border/70">
          {visibleTx.map((tx) => {
            const isIncome = tx.type === "income";
            const sign = isIncome ? "+" : "-";
            const note = tx.note.trim();
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() =>
                  navigate(`/receipt/${tx.id}`, { state: { transaction: tx } })
                }
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-bg/60 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-neutral-dark truncate">
                    {note || tx.category}
                  </p>
                  <p className="text-xs text-neutral-muted truncate">
                    {note && `${tx.category} • `}
                    {formatReceiptDateTime(tx.createdAt)}
                  </p>
                </div>

                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ${
                    isIncome ? "text-primary" : "text-danger"
                  }`}
                >
                  {sign}
                  {formatRupiah(tx.amount)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
