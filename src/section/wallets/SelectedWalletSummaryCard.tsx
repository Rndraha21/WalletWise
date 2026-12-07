import { ArrowLeftRight, Pencil } from "lucide-react";
import type { WalletSummaryItem } from "./WalletCardsCarousel";
import { formatRupiah } from "../../utils/transactionFormat";

interface SelectedWalletSummaryCardProps {
  wallet: WalletSummaryItem | null;
  incomeTotal: number;
  expenseTotal: number;
  onTransferClick?: () => void;
  onEditWalletClick?: (wallet: WalletSummaryItem) => void;
}

export function SelectedWalletSummaryCard({
  wallet,
  incomeTotal,
  expenseTotal,
  onTransferClick,
  onEditWalletClick,
}: SelectedWalletSummaryCardProps) {
  if (!wallet) return null;

  const cashflowDifference = incomeTotal - expenseTotal;
  const differenceSign =
    cashflowDifference > 0 ? "+" : cashflowDifference < 0 ? "-" : "";

  return (
    <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-bg border border-border/70 p-3 space-y-0.5">
          <span className="text-[11px] text-neutral-muted">Pemasukan</span>
          <p className="text-xs font-bold text-primary tabular-nums">
            +{formatRupiah(incomeTotal)}
          </p>
        </div>
        <div className="rounded-xl bg-bg border border-border/70 p-3 space-y-0.5">
          <span className="text-[11px] text-neutral-muted">Pengeluaran</span>
          <p className="text-xs font-bold text-danger tabular-nums">
            -{formatRupiah(expenseTotal)}
          </p>
        </div>
        <div className="col-span-2 rounded-xl bg-bg border border-border/70 p-3 space-y-0.5">
          <span className="text-[11px] text-neutral-muted">
            Selisih (Pemasukan - Pengeluaran)
          </span>
          <p
            className={`text-xs font-bold tabular-nums ${
              cashflowDifference < 0 ? "text-danger" : "text-primary"
            }`}
          >
            {differenceSign}
            {formatRupiah(cashflowDifference)}
          </p>
        </div>
      </div>

      {(onTransferClick || onEditWalletClick) && (
        <div className="flex items-center gap-1.5">
          {onTransferClick && (
            <button
              type="button"
              onClick={onTransferClick}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-bg border border-border px-2.5 py-2 text-xs font-semibold text-neutral-dark hover:bg-surface transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Transfer</span>
            </button>
          )}
          {onEditWalletClick && (
            <button
              type="button"
              onClick={() => onEditWalletClick(wallet)}
              aria-label="Edit Dompet"
              className="inline-flex items-center justify-center rounded-xl bg-bg border border-border p-2 text-neutral-dark hover:bg-surface transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
