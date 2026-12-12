import { useNavigate } from "react-router-dom";
import type { Transaction } from "../../db";
import { formatRupiah, formatTime } from "../../utils/transactionFormat";
import { renderCategoryIcon } from "../../components/renderCategoryIcon";

export interface DayGroup {
  dayKey: string;
  label: string;
  items: Transaction[];
  netTotal: number;
}

interface DailyTransactionsListProps {
  groups: DayGroup[];
}

export function DailyTransactionsList({ groups }: DailyTransactionsListProps) {
  const navigate = useNavigate();

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl bg-surface border border-border p-6 text-center text-xs text-neutral-muted">
        Tidak ada transaksi yang cocok dengan filter.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.dayKey} className="space-y-2">
          <div className="flex items-center justify-between px-1 text-xs font-semibold text-neutral-muted">
            <span>{group.label}</span>
            <span className="tabular-nums">
              {group.netTotal >= 0 ? "+" : "-"}
              {formatRupiah(group.netTotal)}
            </span>
          </div>

          <div className="rounded-2xl bg-surface border border-border divide-y divide-border/60 overflow-hidden">
            {group.items.map((item) => {
              const isIncome = item.type === "income";
              const sign = isIncome ? "+" : "-";
              const timeStr = formatTime(item.createdAt);
              const note = item.note.trim();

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
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? "bg-primary/12 text-primary"
                          : "bg-neutral-dark/12 text-neutral"
                      }`}
                    >
                      {renderCategoryIcon(item.category, isIncome)}
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-dark truncate">
                        {note || item.category}
                      </p>
                      {note && (
                        <p className="mt-0.5 text-xs text-neutral-muted truncate">
                          {item.category}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-bold tabular-nums ${
                        isIncome ? "text-primary" : "text-danger"
                      }`}
                    >
                      {sign}
                      {formatRupiah(item.amount)}
                    </p>
                    {timeStr && (
                      <p className="text-xs text-neutral-muted tabular-nums">
                        {timeStr}
                      </p>
                    )}
                    {item.paymentMethod && (
                      <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">
                        {item.paymentMethod}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
