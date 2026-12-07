interface CancelTransactionModalProps {
  open: boolean;
  kindLabel: string;
  onStay: () => void;
  onConfirmLeave: () => void;
}

export function CancelTransactionModal({
  open,
  kindLabel,
  onStay,
  onConfirmLeave,
}: CancelTransactionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-tx-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-surface p-5 border border-border shadow-xl space-y-4">
        <div className="space-y-1.5">
          <h2
            id="cancel-tx-title"
            className="text-sm font-semibold text-neutral-dark"
          >
            Batalkan {kindLabel}?
          </h2>
          <p className="text-xs text-neutral-muted leading-relaxed">
            Data yang sudah kamu masukkan belum disimpan. Kalau keluar sekarang,
            inputan akan hilang.
          </p>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onStay}
            className="flex-1 py-2.5 px-3 rounded-xl border border-border bg-bg text-xs font-semibold text-neutral-dark hover:bg-surface transition-colors"
          >
            Lanjut Isi
          </button>
          <button
            type="button"
            onClick={onConfirmLeave}
            className="flex-1 py-2.5 px-3 rounded-xl bg-danger text-xs font-semibold text-white hover:bg-danger/90 transition-colors"
          >
            Ya, Batalkan
          </button>
        </div>
      </div>
    </div>
  );
}
