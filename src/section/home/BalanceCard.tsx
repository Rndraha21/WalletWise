import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface BalanceCardProps {
  balance: number;
  income: number;
  expense: number;
}

const BALANCE_HIDDEN_KEY = "walletwise_balance_hidden";

const formatIDR = (val: number) => "Rp" + Math.abs(val).toLocaleString("id-ID");

export function BalanceCardSection({
  balance = 0,
  income = 0,
  expense = 0,
}: BalanceCardProps) {
  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BALANCE_HIDDEN_KEY) === "true";
    } catch {
      return false;
    }
  });

  function handleToggleBalance() {
    setIsBalanceHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(BALANCE_HIDDEN_KEY, String(next));
      } catch {
        // abaikan kalau storage penuh atau diblokir
      }
      return next;
    });
  }

  return (
    <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-secondary via-primary to-primary-hover p-4 text-white shadow-card">
      {/* <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 rounded-full bg-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-14 -right-16 h-32 w-32 rounded-full bg-neutral-dark/15"
      /> */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 top-5 flex h-36 w-36 -rotate-12 items-center justify-center rounded-3xl p-3 opacity-85"
      >
        <img src="icon.png" alt="" className="h-full w-full object-contain" />
      </div>

      <div className="relative z-10 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/85">
            Total Saldo
          </span>
          <button
            type="button"
            onClick={handleToggleBalance}
            aria-label={
              isBalanceHidden ? "Tampilkan saldo" : "Sembunyikan saldo"
            }
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            {isBalanceHidden ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="text-3xl font-bold tracking-tight tabular-nums">
          {isBalanceHidden ? "Rp•••••" : `${formatIDR(balance)}`}
        </div>

        <hr className="border-white/15" />

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-2.5 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/80">Pemasukan</p>
              <p className="text-xs sm:text-sm font-bold tabular-nums leading-snug">
                {isBalanceHidden ? "+Rp•••••" : `+${formatIDR(income)}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-neutral-dark/20 px-2.5 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/80">Pengeluaran</p>
              <p className="text-xs sm:text-sm font-bold tabular-nums leading-snug">
                {isBalanceHidden ? "-Rp•••••" : `-${formatIDR(expense)}`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
