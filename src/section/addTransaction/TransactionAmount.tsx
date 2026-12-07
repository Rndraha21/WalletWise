import { X } from "lucide-react";

interface TransactionAmountSectionProps {
  amount: number;
  onChange: (amount: number) => void;
  adminFee?: number;
  isTransfer?: boolean;
}

const QUICK_AMOUNTS = [
  { label: "+50rb", value: 50000 },
  { label: "+100rb", value: 100000 },
  { label: "+250rb", value: 250000 },
];

export const formatThousands = (value: number) =>
  value > 0
    ? String(Math.floor(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    : "";

export const parseDigits = (value: string) =>
  Number(value.replace(/\D/g, "")) || 0;

export function TransactionAmount({
  amount,
  onChange,
  adminFee = 0,
  isTransfer = false,
}: TransactionAmountSectionProps) {
  const cleanFee = isTransfer ? Math.max(0, Math.round(adminFee) || 0) : 0;
  const totalWithFee = amount > 0 ? amount + cleanFee : 0;
  const showFeeDetail = isTransfer && cleanFee > 0 && amount > 0;

  const handleQuickAdd = (delta: number) => {
    onChange(amount + delta);
  };

  return (
    <section className="rounded-2xl bg-surface p-5 shadow-sm border border-border/60 text-center space-y-2.5">
      <p className="text-[11px] font-semibold tracking-wider uppercase text-neutral-muted">
        Nominal Transaksi
      </p>

      <div className="flex items-center justify-center gap-2">
        <span className="text-xl font-semibold text-neutral-muted">Rp</span>

        <input
          type="text"
          inputMode="numeric"
          placeholder="0"
          value={formatThousands(amount)}
          onChange={(e) => onChange(parseDigits(e.target.value))}
          className="w-40 text-center text-3xl font-bold text-primary bg-transparent focus:outline-none tabular-nums"
        />

        <button
          type="button"
          onClick={() => onChange(0)}
          aria-label="Hapus Nominal"
          disabled={amount <= 0}
          className={`p-1.5 rounded-full text-neutral-muted hover:text-neutral-dark hover:bg-bg transition-colors ${amount > 0 ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Slot tinggi tetap agar kartu tidak nge-stretch saat biaya admin diinput */}
      <div className="min-h-4 flex items-center justify-center">
        {showFeeDetail ? (
          <p className="text-[11px] font-medium text-neutral-muted tabular-nums">
            Total:{" "}
            <span className="font-semibold text-neutral-dark">
              Rp{formatThousands(totalWithFee)}
            </span>{" "}
            (termasuk admin Rp{formatThousands(cleanFee)})
          </p>
        ) : (
          <span
            className="text-[11px] opacity-0 select-none"
            aria-hidden="true"
          >
            Total: Rp0 (termasuk admin Rp0)
          </span>
        )}
      </div>

      <div className="flex items-center justify-center gap-2 pt-0.5">
        {QUICK_AMOUNTS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => handleQuickAdd(item.value)}
            className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 transition-colors"
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}
