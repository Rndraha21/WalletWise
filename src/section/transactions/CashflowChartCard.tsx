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
  chartView: TransactionChartView;
  onChartViewChange: (view: TransactionChartView) => void;
  periodLabel: string;
  filter: WalletDateFilterValue;
  transactions: Transaction[];
  income: number;
  expense: number;
  net: number;
  selectedCategory: string;
  onCategorySelect: (category: string) => void;
}

export type TransactionChartView = "cashflow" | "category";
type CategoryChartType = "income" | "expense";

interface CategorySlice {
  category: string;
  amount: number;
  percentage: number;
  color: string;
}

const CATEGORY_COLORS = [
  "var(--primary)",
  "var(--danger)",
  "#008E59",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#65a30d",
];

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

function createCategorySlices(
  transactions: Transaction[],
  type: CategoryChartType,
): CategorySlice[] {
  const totals = new Map<string, number>();

  for (const transaction of transactions) {
    if (transaction.type !== type) continue;
    if (type === "income" && isDebtDisbursementMovement(transaction)) continue;
    if (transaction.amount <= 0) continue;

    const category = transaction.category.trim() || "Tanpa kategori";
    totals.set(category, (totals.get(category) ?? 0) + transaction.amount);
  }

  const sortedTotals = Array.from(totals, ([category, amount]) => ({
    category,
    amount,
  })).sort((left, right) => right.amount - left.amount);
  const total = sortedTotals.reduce((sum, item) => sum + item.amount, 0);

  return sortedTotals.map((item, index) => ({
    ...item,
    percentage: (item.amount / total) * 100,
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
  }));
}

function createPiePath(startAngle: number, endAngle: number) {
  const center = 100;
  const radius = 86;
  const startRadians = (startAngle * Math.PI) / 180;
  const endRadians = (endAngle * Math.PI) / 180;
  const startX = center + radius * Math.cos(startRadians);
  const startY = center + radius * Math.sin(startRadians);
  const endX = center + radius * Math.cos(endRadians);
  const endY = center + radius * Math.sin(endRadians);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return `M ${center} ${center} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
}

function getSliceTransform(middleAngle: number, offset: number) {
  const offsetX = Math.cos(middleAngle) * offset;
  const offsetY = Math.sin(middleAngle) * offset;
  return `translate(${offsetX} ${offsetY}) translate(100 100) scale(1.03) translate(-100 -100)`;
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
  chartView,
  onChartViewChange,
  periodLabel,
  filter,
  transactions,
  income,
  expense,
  net,
  selectedCategory,
  onCategorySelect,
}: CashflowChartCardProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(320);
  const [categoryChartType, setCategoryChartType] =
    useState<CategoryChartType>("expense");
  const selectCategory = onCategorySelect;
  const points = useMemo(
    () => createBuckets(filter, transactions),
    [filter, transactions],
  );
  const categorySlices = useMemo(
    () => createCategorySlices(transactions, categoryChartType),
    [transactions, categoryChartType],
  );
  const categoryTotal = categorySlices.reduce(
    (sum, slice) => sum + slice.amount,
    0,
  );
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setChartWidth(Math.max(1, Math.floor(entry.contentRect.width)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [chartView]);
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
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-neutral-dark">
              {chartView === "cashflow" ? "Arus kas" : "Kategori transaksi"}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-muted">{periodLabel}</p>
          </div>
          <div
            className="flex shrink-0 rounded-full bg-bg p-1"
            role="group"
            aria-label="Tampilan grafik"
          >
            {(
              [
                ["cashflow", "Arus kas"],
                ["category", "Kategori"],
              ] as const
            ).map(([view, label]) => (
              <button
                key={view}
                type="button"
                aria-pressed={chartView === view}
                onClick={() => onChartViewChange(view)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  chartView === view
                    ? "bg-surface text-primary shadow-sm"
                    : "text-neutral-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {chartView === "cashflow" ? (
          <div className="flex items-center justify-end gap-3 text-xs text-neutral-muted">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
              Masuk
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-danger" />
              Keluar
            </span>
          </div>
        ) : (
          <div
            className="flex w-fit rounded-full bg-bg p-1"
            role="group"
            aria-label="Jenis transaksi untuk grafik kategori"
          >
            {(
              [
                ["expense", "Pengeluaran"],
                ["income", "Pemasukan"],
              ] as const
            ).map(([type, label]) => (
              <button
                key={type}
                type="button"
                aria-pressed={categoryChartType === type}
                onClick={() => setCategoryChartType(type)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryChartType === type
                    ? "bg-surface text-primary shadow-sm"
                    : "text-neutral-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {chartView === "cashflow" && (
        <>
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
        </>
      )}

      {chartView === "category" &&
        (categorySlices.length > 0 ? (
          <>
            <div className="flex flex-col items-center gap-4">
              <svg
                viewBox="0 0 200 200"
                role="group"
                aria-label={`Komposisi ${categoryChartType === "expense" ? "pengeluaran" : "pemasukan"} ${periodLabel}`}
                className="h-44 w-44 shrink-0"
              >
                {categorySlices.length === 1 ? (
                  <g
                    transform={
                      selectedCategory === categorySlices[0].category
                        ? getSliceTransform(0, 0)
                        : undefined
                    }
                    style={{ transition: "transform 180ms ease-out" }}
                  >
                    <circle
                      cx="100"
                      cy="100"
                      r="86"
                      fill={categorySlices[0].color}
                      stroke="var(--surface)"
                      strokeWidth="2"
                    >
                      <title>
                        {`${categorySlices[0].category}: ${formatRupiah(categorySlices[0].amount)} (100%)`}
                      </title>
                    </circle>
                    <text
                      x="100"
                      y="104"
                      textAnchor="middle"
                      fill="white"
                      stroke="rgba(0, 0, 0, 0.3)"
                      strokeWidth="2"
                      paintOrder="stroke"
                      fontSize="11"
                      fontWeight="600"
                      pointerEvents="none"
                    >
                      100%
                    </text>
                  </g>
                ) : (
                  categorySlices.reduce<{
                    paths: React.ReactNode[];
                    angle: number;
                  }>(
                    (result, slice) => {
                      const endAngle =
                        result.angle + (slice.percentage / 100) * 360;
                      const isSelected = selectedCategory === slice.category;
                      const middleAngle =
                        ((result.angle + endAngle) / 2 - 90) * (Math.PI / 180);
                      const labelX = 100 + Math.cos(middleAngle) * 58;
                      const labelY = 100 + Math.sin(middleAngle) * 58;
                      result.paths.push(
                        <g
                          key={slice.category}
                          transform={
                            isSelected
                              ? getSliceTransform(middleAngle, 4)
                              : undefined
                          }
                          style={{ transition: "transform 180ms ease-out" }}
                        >
                          <path
                            d={createPiePath(result.angle - 90, endAngle - 90)}
                            className="focus:outline-none focus-visible:stroke-neutral-dark focus-visible:stroke-[4px]"
                            fill={slice.color}
                            stroke="var(--surface)"
                            strokeWidth="2"
                            role="button"
                            tabIndex={0}
                            aria-label={`${slice.category}, ${slice.percentage.toLocaleString("id-ID", { maximumFractionDigits: 1 })} persen, ${formatRupiah(slice.amount)}`}
                            aria-pressed={isSelected}
                            onClick={() =>
                              selectCategory(
                                isSelected ? "all" : slice.category,
                              )
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                selectCategory(
                                  isSelected ? "all" : slice.category,
                                );
                              }
                            }}
                          >
                            <title>
                              {`${slice.category}: ${formatRupiah(slice.amount)} (${slice.percentage.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)`}
                            </title>
                          </path>
                          {slice.percentage >= 7.5 && (
                            <text
                              x={labelX}
                              y={labelY}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fill="white"
                              stroke="rgba(0, 0, 0, 0.3)"
                              strokeWidth="2"
                              paintOrder="stroke"
                              fontSize="9"
                              fontWeight="600"
                              pointerEvents="none"
                            >
                              {slice.percentage.toLocaleString("id-ID", {
                                maximumFractionDigits: 1,
                              })}
                              %
                            </text>
                          )}
                        </g>,
                      );
                      result.angle = endAngle;
                      return result;
                    },
                    { paths: [], angle: 0 },
                  ).paths
                )}
              </svg>

              <div className="w-full space-y-1">
                {categorySlices.map((slice) => {
                  const isSelected = selectedCategory === slice.category;
                  return (
                    <button
                      key={slice.category}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        selectCategory(isSelected ? "all" : slice.category)
                      }
                      className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors ${
                        isSelected ? "bg-bg" : "hover:bg-bg"
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-neutral-dark">
                        {slice.category}
                      </span>

                      <span className="shrink-0 text-xs font-semibold tabular-nums text-neutral-dark">
                        {formatRupiah(slice.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <span className="text-xs font-semibold text-neutral-muted">
                Total{" "}
                {categoryChartType === "expense" ? "pengeluaran" : "pemasukan"}
              </span>
              <span className="text-xs font-bold tabular-nums text-neutral-dark">
                {formatRupiah(categoryTotal)}
              </span>
            </div>
            <p className="text-center text-xs text-neutral-muted">
              Ketuk kategori untuk menyorot irisan
            </p>
          </>
        ) : (
          <div className="grid h-32 place-items-center rounded-xl bg-bg px-4 text-center text-xs text-neutral-muted">
            Belum ada{" "}
            {categoryChartType === "expense" ? "pengeluaran" : "pemasukan"} pada
            periode ini.
          </div>
        ))}
    </section>
  );
}
