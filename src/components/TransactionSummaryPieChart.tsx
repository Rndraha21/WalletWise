import { useState } from "react";
import type { TransactionSummaryCategory } from "../db/transactionSummaries";
import { formatRupiah } from "../utils/transactionFormat";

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

function createPiePath(startAngle: number, endAngle: number) {
  const center = 100;
  const radius = 88;
  const startRadians = (startAngle * Math.PI) / 180;
  const endRadians = (endAngle * Math.PI) / 180;
  const startX = center + radius * Math.cos(startRadians);
  const startY = center + radius * Math.sin(startRadians);
  const endX = center + radius * Math.cos(endRadians);
  const endY = center + radius * Math.sin(endRadians);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${center} ${center} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
}

function getSliceTransform(middleAngle: number) {
  const offsetX = Math.cos(middleAngle) * 4;
  const offsetY = Math.sin(middleAngle) * 4;
  return `translate(${offsetX} ${offsetY}) translate(100 100) scale(1.04) translate(-100 -100)`;
}

interface TransactionSummaryPieChartProps {
  categories: TransactionSummaryCategory[];
}

export function TransactionSummaryPieChart({
  categories,
}: TransactionSummaryPieChartProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const slices = categories
    .filter((category) => category.amount > 0)
    .sort((left, right) => right.amount - left.amount);
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);

  if (total <= 0) {
    return (
      <div className="rounded-2xl border border-border bg-bg px-4 py-8 text-center text-sm text-neutral-muted">
        Belum ada transaksi pada kategori ini.
      </div>
    );
  }

  const paths = slices.map((slice, index) => {
    const percentage = (slice.amount / total) * 100;
    const precedingTotal = slices
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.amount, 0);
    const startAngle = -90 + (precedingTotal / total) * 360;
    const endAngle = startAngle + (percentage / 100) * 360;
    const middleAngle = ((startAngle + endAngle) / 2) * (Math.PI / 180);
    return {
      ...slice,
      index,
      percentage,
      middleAngle,
      path:
        percentage >= 100 ? null : createPiePath(startAngle, endAngle),
    };
  });

  function toggleCategory(category: string) {
    setSelectedCategory((current) => current === category ? null : category);
  }

  return (
    <div className="space-y-4">
      <svg
        viewBox="0 0 200 200"
        role="img"
        aria-label={`Grafik pie kategori, total ${formatRupiah(total)}`}
        className="mx-auto block h-56 w-56 max-w-full"
      >
        {paths.map((slice) => {
          const isSelected = selectedCategory === slice.category;
          const transform = isSelected
            ? getSliceTransform(slice.middleAngle)
            : undefined;
          const labelX = 100 + Math.cos(slice.middleAngle) * 64;
          const labelY = 100 + Math.sin(slice.middleAngle) * 64;
          const color = CATEGORY_COLORS[slice.index % CATEGORY_COLORS.length];
          const percentageLabel = `${slice.percentage.toLocaleString("id-ID", {
            maximumFractionDigits: 1,
          })}%`;

          return (
            <g
              key={slice.category}
              transform={transform}
              style={{ transition: "transform 180ms ease-out" }}
            >
              {slice.path ? (
                <path
                  d={slice.path}
                  fill={color}
                  stroke="var(--surface)"
                  strokeWidth="2"
                  className="cursor-pointer focus:outline-none focus-visible:stroke-neutral-dark focus-visible:stroke-[4px]"
                  role="button"
                  tabIndex={0}
                  aria-label={`${slice.category}, ${percentageLabel}, ${formatRupiah(slice.amount)}`}
                  aria-pressed={isSelected}
                  onClick={() => toggleCategory(slice.category)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleCategory(slice.category);
                    }
                  }}
                >
                  <title>
                    {`${slice.category}: ${formatRupiah(slice.amount)} (${percentageLabel})`}
                  </title>
                </path>
              ) : (
                <circle
                  cx="100"
                  cy="100"
                  r="88"
                  fill={color}
                  className="cursor-pointer focus:outline-none focus-visible:stroke-neutral-dark focus-visible:stroke-[4px]"
                  role="button"
                  tabIndex={0}
                  aria-label={`${slice.category}, ${percentageLabel}, ${formatRupiah(slice.amount)}`}
                  aria-pressed={isSelected}
                  onClick={() => toggleCategory(slice.category)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleCategory(slice.category);
                    }
                  }}
                >
                  <title>
                    {`${slice.category}: ${formatRupiah(slice.amount)} (${percentageLabel})`}
                  </title>
                </circle>
              )}
              {(paths.length === 1 || slice.percentage >= 7.5) && (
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
                  {percentageLabel}
                </text>
              )}
            </g>
          );
        })}
        <circle cx="100" cy="100" r="49" fill="var(--surface)" />
        <text
          x="100"
          y="95"
          textAnchor="middle"
          className="fill-neutral-muted"
          fontSize="10"
        >
          Total
        </text>
        <text
          x="100"
          y="112"
          textAnchor="middle"
          className="fill-neutral-dark"
          fontSize="11"
          fontWeight="700"
        >
          {formatRupiah(total)}
        </text>
      </svg>

      <ul className="space-y-1">
        {paths.map((slice) => (
          <li
            key={slice.category}
            className="list-none"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === slice.category}
              onClick={() => toggleCategory(slice.category)}
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors ${
                selectedCategory === slice.category
                  ? "bg-bg"
                  : "hover:bg-bg"
              }`}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    CATEGORY_COLORS[slice.index % CATEGORY_COLORS.length],
                }}
              />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-neutral-dark">
                {slice.category}
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-neutral-dark">
                {formatRupiah(slice.amount)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
