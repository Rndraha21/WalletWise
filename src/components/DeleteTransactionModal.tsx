import { createPortal } from "react-dom";
import type { Transaction } from "../db";
import {
  formatRupiah,
  isWalletTransferMovement,
} from "../utils/transactionFormat";

interface DeleteTransactionModalProps {
  transaction: Transaction;
  open: boolean;
  deleting: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteTransactionModal({
  transaction,
  open,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteTransactionModalProps) {
  if (!open) return null;

  const sign = transaction.type === "income" ? "+" : "-";
  const isTransfer = isWalletTransferMovement(transaction);
  const isDebtRepayment = transaction.debtMovementType === "repayment";
  const isDebtDisbursement =
    transaction.debtMovementType === "disbursement";
  const isDebtOriginationFee =
    transaction.debtMovementType === "origination_fee";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-surface border border-border p-5 shadow-xl space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-neutral-dark">
            Hapus Transaksi Ini?
          </h2>
          <p className="text-xs text-neutral-muted leading-relaxed">
            Transaksi{" "}
            <span className="font-semibold text-neutral-dark">
              "{transaction.title}"
            </span>{" "}
            {isTransfer
              ? ` (${sign}${formatRupiah(transaction.amount)}) beserta pasangan transfer akan dihapus permanen. Biaya admin tetap tercatat.`
              : isDebtRepayment
                ? ` (${sign}${formatRupiah(transaction.amount)}) akan dihapus permanen. Sisa utang akan bertambah kembali.`
                : isDebtDisbursement
                  ? ` (${sign}${formatRupiah(transaction.amount)}) akan dihapus dari arus saldo dompet. Catatan utangnya tetap ada.`
                  : isDebtOriginationFee
                    ? ` (${sign}${formatRupiah(transaction.amount)}) akan dihapus dari saldo dompet dan rincian biaya awal utang.`
                  : ` (${sign}${formatRupiah(transaction.amount)}) akan dihapus permanen dan saldo dompet akan disesuaikan.`}
          </p>
        </div>

        {error && <p className="text-xs font-medium text-danger">{error}</p>}

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-border bg-bg text-xs font-semibold text-neutral-dark"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-danger text-xs font-semibold text-white hover:bg-danger/80 disabled:opacity-50"
          >
            {deleting ? "Menghapus..." : "Ya, Hapus"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
