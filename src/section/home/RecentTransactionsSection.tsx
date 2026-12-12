import { Link, useNavigate } from "react-router-dom";
import type { Transaction } from "../../db";
import { ChevronRight } from "lucide-react";
import { renderCategoryIcon } from "../../components/renderCategoryIcon";

interface RecentTransactionsProps {
  transactions: Transaction[];
  customCategories?: Array<{ name: string; type?: string }>; // opsional kalau mau cek kategori custom
  limit?: number;
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Math.abs(amount))
    .replace(/\u00a0/g, "");
}

function formatShortDate(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

export function RecentTransactionsSection({
  transactions,
  customCategories = [],
  limit = 4,
}: RecentTransactionsProps) {
  const navigate = useNavigate();
  const items = transactions.slice(0, limit);

  return (
    <section className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-neutral-dark">
          Transaksi Terakhir
        </h2>
        <Link
          to="/transactions"
          className="text-xs font-semibold flex gap-2 items-center text-primary hover:underline"
        >
          Lihat Semua <ChevronRight size={14} />
        </Link>
      </div>

      <div className="rounded-2xl bg-surface border border-border divide-y divide-border/60 overflow-hidden">
        {items.length === 0 ? (
          <div className="p-6 text-center text-xs text-neutral-muted">
            Belum ada transaksi tercatat. Klik + untuk menambahakan
          </div>
        ) : (
          items.map((item) => {
            const isIncome = item.type === "income";
            const sign = isIncome ? "+" : "-";
            const amountColor = isIncome ? "text-primary" : "text-danger";
            const note = item.note.trim();
            const iconBoxStyle = isIncome
              ? "bg-primary/12 text-primary"
              : "bg-neutral-dark/12 tex-neutral";

            const isCustom = customCategories.some(
              (c) =>
                c.name.trim().toLowerCase() ===
                item.category.trim().toLowerCase(),
            );

            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  navigate(`/receipt/${item.id}`, {
                    state: { transaction: item },
                  })
                }
                className="w-full text-left flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-bg/70 active:bg-bg transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold ${iconBoxStyle}`}
                  >
                    {renderCategoryIcon(item.category, isIncome, !isCustom)}
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-neutral-dark truncate">
                      {note || item.category}
                    </p>
                    <p className="text-xs text-neutral-muted truncate">
                      {formatShortDate(item.createdAt)}
                      {note && ` • ${item.category}`}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`text-xs font-semibold tabular-nums ${amountColor}`}
                  >
                    {sign}
                    {formatRupiah(item.amount)}
                  </p>
                  {item.paymentMethod && (
                    <p className="text-xs text-neutral-muted">
                      {item.paymentMethod}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
