import { useEffect, useMemo, useRef, useState } from "react";
import { ResponsiveRupiah } from "../../components/ResponsiveRupiah";
import type { Transaction } from "../../db";
import {
  isDebtDisbursementMovement,
  formatRupiah,
} from "../../utils/transactionFormat";
import {
  startOfWeek,
  type WalletDateFilterValue,
} from "../../utils/walletDateFilter";

interface CashflowChartCardProps {
  periodLabel: string;
  filter: WalletDateFilterValue;
  transactions: Transaction[];
  income: number;
  expense: number;
  net: number;
}

function dateKey(date: Date, mode: WalletDateFilterValue["mode"]) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  if (mode === "year" || mode === "all") return String(year);
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatBucketLabel(date: Date, mode: WalletDateFilterValue["mode"]) {
  if (mode === "all") return String(date.getFullYear());
  if (mode === "year") {
    return date.toLocaleDateString("id-ID", { month: "short" });
  }
  if (mode === "week") {
    return date.toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
    });
  }
  if (mode === "month") return String(date.getDate());
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

function createBuckets(
  filter: WalletDateFilterValue,
  transactions: Transaction[],
) {
  const dates: Date[] = [];

  if (filter.mode === "day") {
    dates.push(
      new Date(
        filter.date.getFullYear(),
        filter.date.getMonth(),
        filter.date.getDate(),
      ),
    );
  } else if (filter.mode === "week") {
    const firstDay = startOfWeek(filter.date);
    for (let day = 0; day < 7; day += 1) {
      const date = new Date(firstDay);
      date.setDate(firstDay.getDate() + day);
      dates.push(date);
    }
  } else if (filter.mode === "month") {
    const year = filter.date.getFullYear();
    const month = filter.date.getMonth();
    for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day += 1) {
      dates.push(new Date(year, month, day));
    }
  } else if (filter.mode === "year") {
    const year = filter.date.getFullYear();
    for (let month = 0; month < 12; month += 1) {
      dates.push(new Date(year, month, 1));
    }
  } else {
    let firstYear = Number.POSITIVE_INFINITY;
    let lastYear = Number.NEGATIVE_INFINITY;
    for (const transaction of transactions) {
      const date = new Date(transaction.createdAt);
      if (Number.isNaN(date.getTime())) continue;
      firstYear = Math.min(firstYear, date.getFullYear());
      lastYear = Math.max(lastYear, date.getFullYear());
    }
    if (Number.isFinite(firstYear)) {
      for (let year = firstYear; year <= lastYear; year += 1) {
        dates.push(new Date(year, 0, 1));
      }
    }
  }

  const points = dates.map((date) => ({
    key: dateKey(date, filter.mode),
    label: formatBucketLabel(date, filter.mode),
    income: 0,
    expense: 0,
  }));
  const pointByKey = new Map(points.map((point) => [point.key, point]));

  for (const transaction of transactions) {
    const date = new Date(transaction.createdAt);
    if (Number.isNaN(date.getTime())) continue;

    const point = pointByKey.get(dateKey(date, filter.mode));
    if (!point) continue;

    if (
      transaction.type === "income" &&
      !isDebtDisbursementMovement(transaction)
    ) {
      point.income += transaction.amount;
    } else if (transaction.type === "expense") {
      point.expense += transaction.amount;
    }
  }

  return points;
}

function formatAxisValue(value: number) {
  if (value === 0) return "0";
  const compact = new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
  return `Rp${compact}`;
}

export function CashflowChartCard({
  periodLabel,
  filter,
  transactions,
  income,
  expense,
  net,
}: CashflowChartCardProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(320);
  const points = useMemo(
    () => createBuckets(filter, transactions),
    [filter, transactions],
  );
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setChartWidth(Math.max(1, Math.floor(entry.contentRect.width)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  const hasCashflow = transactions.some(
    (transaction) =>
      (transaction.type === "income" &&
        !isDebtDisbursementMovement(transaction)) ||
      transaction.type === "expense",
  );
  const maximum = points.reduce(
    (currentMaximum, point) =>
      Math.max(currentMaximum, point.income, point.expense),
    0,
  );
  const chartHeight = 150;
  const left = 72;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const plotHeight = chartHeight - top - bottom;
  const plotWidth = Math.max(1, chartWidth - left - right);
  const step = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.max(1, Math.min(18, (step - 2) / 2));
  const labelInterval =
    filter.mode === "week"
      ? 2
      : Math.max(1, Math.ceil(points.length / (filter.mode === "all" ? 6 : 8)));
  const isHealthy = net >= 0;

  return (
    <section className="rounded-3xl border border-border bg-surface p-4 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-neutral-dark">Arus kas</h2>
          <p className="mt-0.5 text-xs text-neutral-muted">{periodLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs text-neutral-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-danger" />
            Keluar
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className="text-xs text-neutral-muted">Pemasukan</p>
          <p className="mt-0.5 text-sm font-bold text-primary tabular-nums">
            <ResponsiveRupiah amount={income} align="left" />
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-neutral-muted">Pengeluaran</p>
          <p className="mt-0.5 text-sm font-bold text-danger tabular-nums">
            <ResponsiveRupiah amount={expense} align="left" />
          </p>
        </div>
      </div>

      <div ref={chartContainerRef} className="w-full">
        {hasCashflow && points.length > 0 ? (
          <svg
            width={chartWidth}
            height={chartHeight}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={`Grafik pemasukan dan pengeluaran ${periodLabel}`}
            className="block w-full"
          >
            {[0, 0.5, 1].map((fraction) => {
              const y = top + plotHeight * fraction;
              const value = Math.round(maximum * (1 - fraction));
              return (
                <g key={fraction}>
                  <line
                    x1={left}
                    y1={y}
                    x2={chartWidth - right}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--neutral-muted)"
                    fontSize="12"
                  >
                    {formatAxisValue(value)}
                  </text>
                </g>
              );
            })}

            {points.map((point, index) => {
              const center = left + step * (index + 0.5);
              const incomeHeight =
                maximum > 0 ? (point.income / maximum) * plotHeight : 0;
              const expenseHeight =
                maximum > 0 ? (point.expense / maximum) * plotHeight : 0;
              const showLabel =
                index % labelInterval === 0 || index === points.length - 1;

              return (
                <g key={point.key}>
                  <title>
                    {`${point.label}: pemasukan ${formatRupiah(point.income)}, pengeluaran ${formatRupiah(point.expense)}`}
                  </title>
                  <rect
                    x={center - barWidth - 1}
                    y={top + plotHeight - incomeHeight}
                    width={barWidth}
                    height={incomeHeight}
                    rx="2"
                    fill="var(--primary)"
                  />
                  <rect
                    x={center + 1}
                    y={top + plotHeight - expenseHeight}
                    width={barWidth}
                    height={expenseHeight}
                    rx="2"
                    fill="var(--danger)"
                  />
                  {showLabel && (
                    <text
                      x={center}
                      y={chartHeight - 8}
                      textAnchor="middle"
                      fill="var(--neutral-muted)"
                      fontSize="12"
                    >
                      {point.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        ) : (
          <div className="grid h-32 place-items-center rounded-xl bg-bg px-4 text-center text-xs text-neutral-muted">
            Belum ada transaksi arus kas pada periode ini.
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <span className="text-xs font-semibold text-neutral-muted">
          Selisih bersih
        </span>
        <span
          className={`min-w-0 text-xs font-bold tabular-nums ${
            isHealthy ? "text-primary" : "text-danger"
          }`}
        >
          <ResponsiveRupiah
            amount={Math.abs(net)}
            sign={isHealthy ? "+" : "-"}
          />
        </span>
      </div>
    </section>
  );
}
