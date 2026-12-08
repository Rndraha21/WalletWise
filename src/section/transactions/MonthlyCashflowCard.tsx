import { ArrowDownLeft, ArrowUpRight, PiggyBank } from "lucide-react";
import { ResponsiveRupiah } from "../../components/ResponsiveRupiah";
import { formatRupiah } from "../../utils/transactionFormat";

interface MonthlyCashflowCardProps {
  periodLabel: string;
  income: number;
  expense: number;
  net: number;
}

export function MonthlyCashflowCard({
  periodLabel,
  income,
  expense,
  net,
}: MonthlyCashflowCardProps) {
  const isHealthy = net >= 0;

  return (
    <section className="rounded-3xl bg-surface border border-border p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-neutral-muted">
            Arus Kas {periodLabel}
          </span>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            isHealthy
              ? "bg-primary/12 text-primary"
              : "bg-danger/12 text-danger"
          }`}
        >
          {isHealthy ? "Sehat" : "Defisit"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0 rounded-2xl bg-primary/10 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <ArrowDownLeft className="h-3.5 w-3.5" />
            <span>Pemasukan</span>
          </div>
          <p className="min-w-0 text-base font-bold text-primary tabular-nums leading-snug">
            <ResponsiveRupiah amount={income} align="left" />
          </p>
        </div>

        <div className="min-w-0 rounded-2xl bg-danger/10 p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-danger">
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>Pengeluaran</span>
          </div>
          <p className="min-w-0 text-base font-bold text-danger tabular-nums leading-snug">
            <ResponsiveRupiah amount={expense} align="left" />
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-primary/8 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-dark">
          <PiggyBank className="h-4 w-4 text-primary" />
          <span>Selisih Bersih (Net)</span>
        </div>
        <span
          className={`text-xs font-bold tabular-nums ${
            isHealthy ? "text-primary" : "text-danger"
          }`}
        >
          {isHealthy ? "+" : "-"} {formatRupiah(net)}
        </span>
      </div>
    </section>
  );
}
