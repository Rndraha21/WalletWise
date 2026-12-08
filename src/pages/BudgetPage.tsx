import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getAllTransactions,
  getMonthlyBudget,
  type MonthlyBudget,
  type Transaction,
} from "../db";
import { getCustomCategories } from "../utils/customCategories";
import {
  getTransactionCategories,
  SYSTEM_CATEGORY_IDS,
} from "../utils/transactionCategories";
import {
  formatMonthLabel,
  formatRupiah,
  getMonthKey,
  isWalletTransferMovement,
} from "../utils/transactionFormat";
import {
  getCachedMonthlyBudget,
  getCachedTransactions,
  setCachedMonthlyBudget,
  setCachedTransactions,
} from "../utils/dataCache";
import { PageBackHeader } from "../components/PageBackHeader";

function monthKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function isMonthKey(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function BudgetUsageChart({ spent, limit }: { spent: number; limit: number }) {
  const percentage = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const progress = Math.min(percentage, 100) / 100;
  const circumference = 2 * Math.PI * 45;
  const color =
    percentage >= 100
      ? "text-danger"
      : percentage >= 80
        ? "text-amber-500"
        : "text-primary";

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Pemakaian budget ${percentage} persen`}
      className="h-32 w-32 shrink-0"
    >
      <circle
        cx="60"
        cy="60"
        r="45"
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        className="text-border"
      />
      <circle
        cx="60"
        cy="60"
        r="45"
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${circumference * progress} ${circumference}`}
        transform="rotate(-90 60 60)"
        className={color}
      />
      <text
        x="60"
        y="57"
        textAnchor="middle"
        className="fill-neutral-dark"
        fontSize="18"
        fontWeight="700"
      >
        {limit > 0 ? `${percentage}%` : "—"}
      </text>
      <text
        x="60"
        y="74"
        textAnchor="middle"
        className="fill-neutral-muted"
        fontSize="9"
      >
        terpakai
      </text>
    </svg>
  );
}

export function BudgetPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentMonthKey = monthKeyFromDate(new Date());
  const monthKey = isMonthKey(searchParams.get("month"))
    ? searchParams.get("month")!
    : currentMonthKey;
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );
  const [budgetData, setBudgetData] = useState<{
    month: string;
    budget: MonthlyBudget | null | undefined;
  }>(() => ({
    month: monthKey,
    budget: getCachedMonthlyBudget(monthKey),
  }));
  const cachedBudget =
    budgetData.month === monthKey
      ? budgetData.budget
      : getCachedMonthlyBudget(monthKey);
  const budget = cachedBudget ?? null;
  const loading = cachedBudget === undefined;
  const [categories, setCategories] = useState<
    ReturnType<typeof getTransactionCategories>
  >([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([getAllTransactions(), getMonthlyBudget(monthKey)])
      .then(([loadedTransactions, loadedBudget]) => {
        const loadedCategories = getTransactionCategories(
          "expense",
          getCustomCategories(),
        );
        if (!active) return;
        setError("");
        setCachedTransactions(loadedTransactions);
        setCachedMonthlyBudget(monthKey, loadedBudget);
        setTransactions(loadedTransactions);
        setBudgetData({ month: monthKey, budget: loadedBudget });
        setCategories(loadedCategories);
      })
      .catch((loadError: unknown) => {
        console.error("Gagal memuat budget:", loadError);
        if (active) {
          setError("Budget gagal dimuat. Coba muat ulang halaman.");
          if (getCachedMonthlyBudget(monthKey) === undefined) {
            setBudgetData({ month: monthKey, budget: null });
          }
        }
      });

    return () => {
      active = false;
    };
  }, [monthKey]);

  const monthlyExpenses = useMemo(
    () =>
      transactions.filter(
        (transaction) =>
          transaction.type === "expense" &&
          getMonthKey(transaction.createdAt) === monthKey &&
          transaction.categoryId !== SYSTEM_CATEGORY_IDS.transfer &&
          transaction.category !== "Transfer" &&
          !isWalletTransferMovement(transaction),
      ),
    [transactions, monthKey],
  );

  const spent = monthlyExpenses.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );
  const spentByCategory = new Map<string, number>();
  for (const transaction of monthlyExpenses) {
    if (!transaction.categoryId) continue;
    spentByCategory.set(
      transaction.categoryId,
      (spentByCategory.get(transaction.categoryId) ?? 0) + transaction.amount,
    );
  }

  const totalLimit = budget?.totalLimit ?? 0;
  const remaining = totalLimit - spent;
  const usagePercent = totalLimit > 0 ? (spent / totalLimit) * 100 : 0;
  const isOverLimit = totalLimit > 0 && spent > totalLimit;
  const isAtLimit = totalLimit > 0 && spent === totalLimit;
  const isNearLimit =
    totalLimit > 0 && usagePercent >= 80 && !isAtLimit && !isOverLimit;
  const monthLabel = formatMonthLabel(monthKey);
  const selectedMonth = new Date(
    Number(monthKey.slice(0, 4)),
    Number(monthKey.slice(5, 7)) - 1,
    1,
  );

  function changeMonth(offset: number) {
    setSearchParams(
      {
        month: monthKeyFromDate(
          new Date(
            selectedMonth.getFullYear(),
            selectedMonth.getMonth() + offset,
            1,
          ),
        ),
      },
      { replace: true },
    );
  }

  function returnToCurrentMonth() {
    setSearchParams({ month: currentMonthKey }, { replace: true });
  }

  function openBudgetForm() {
    navigate(`/budget/add?month=${monthKey}`);
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-4">
      <PageBackHeader title="Budget" showBackButton={false} />
      <header className="space-y-1">
        <p className="text-sm text-neutral-muted">
          Pantau pengeluaran dan batas budget bulananmu.
        </p>
      </header>

      {error && !loading && (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger"
        >
          {error}
        </p>
      )}

      {loading ? (
        <section
          aria-hidden="true"
          className="animate-pulse rounded-2xl border border-border bg-surface p-4"
        >
          <div className="flex items-center gap-4">
            <div className="h-32 w-32 shrink-0 rounded-full bg-bg" />
            <div className="flex-1 space-y-3">
              <div className="h-3 w-28 rounded bg-bg" />
              <div className="h-5 w-36 rounded bg-bg" />
              <div className="h-3 w-32 rounded bg-bg" />
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between py-1">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="grid h-10 w-10 place-items-center rounded-full text-neutral-muted hover:bg-bg"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="text-center">
                <p className="text-sm font-bold capitalize text-neutral-dark">
                  {monthLabel}
                </p>
                {monthKey !== currentMonthKey && (
                  <button
                    type="button"
                    onClick={returnToCurrentMonth}
                    className="text-[10px] font-semibold text-primary"
                  >
                    Kembali ke bulan saat ini
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Bulan berikutnya"
                className="grid h-10 w-10 place-items-center rounded-full text-neutral-muted hover:bg-bg"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-center gap-4">
              <BudgetUsageChart spent={spent} limit={totalLimit} />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-xs text-neutral-muted">
                    Pengeluaran bulan ini
                  </p>
                  <p className="text-lg font-bold tabular-nums text-neutral-dark">
                    {formatRupiah(spent)}
                  </p>
                </div>
                {totalLimit > 0 ? (
                  <>
                    <p
                      className={`text-xs font-semibold ${
                        isOverLimit || isAtLimit
                          ? "text-danger"
                          : isNearLimit
                            ? "text-amber-600"
                            : "text-primary"
                      }`}
                    >
                      {isOverLimit
                        ? `Melebihi batas ${formatRupiah(Math.abs(remaining))}`
                        : isAtLimit
                          ? "Batas budget tercapai"
                          : isNearLimit
                            ? "Mendekati batas budget"
                            : "Pemakaian masih aman"}
                    </p>
                    <p className="text-[11px] text-neutral-muted">
                      {remaining >= 0 ? "Sisa" : "Kelebihan"}{" "}
                      <span className="font-semibold text-neutral-dark">
                        {formatRupiah(Math.abs(remaining))}
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-neutral-muted">
                    Tidak ada batas budget yang ditetapkan untuk bulan ini.
                  </p>
                )}
              </div>
            </div>
          </section>

          {budget ? (
            <>
              <section className="space-y-2 rounded-2xl border border-border bg-surface p-4 shadow-sm">
                <div>
                  <h2 className="text-sm font-bold text-neutral-dark">
                    Batas budget total
                  </h2>
                  <p className="mt-0.5 text-[11px] text-neutral-muted">
                    Setiap bulan berdiri sendiri; sisa budget tidak dibawa ke
                    bulan berikutnya.
                  </p>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-bg px-3 py-3">
                  <span className="text-xs font-medium text-neutral-muted">
                    Maksimal pengeluaran
                  </span>
                  <span className="text-sm font-bold tabular-nums text-neutral-dark">
                    {formatRupiah(budget.totalLimit)}
                  </span>
                </div>
              </section>

              {budget.categoryLimits.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
                  <div>
                    <h2 className="text-sm font-bold text-neutral-dark">
                      Batas per kategori
                    </h2>
                    <p className="mt-0.5 text-[11px] text-neutral-muted">
                      Pemakaian tiap kategori dibandingkan dengan batasnya.
                    </p>
                  </div>
                  {budget.categoryLimits.map((item) => {
                    const category = categories.find(
                      (option) => option.id === item.categoryId,
                    );
                    const actual = spentByCategory.get(item.categoryId) ?? 0;
                    const categoryUsage = actual / item.limitAmount;
                    const percent = Math.min(categoryUsage * 100, 100);
                    const over = actual > item.limitAmount;
                    const atLimit = actual === item.limitAmount;
                    const near = categoryUsage >= 0.8 && !over && !atLimit;
                    return (
                      <div
                        key={item.categoryId}
                        className="rounded-xl border border-border/70 bg-bg p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-neutral-dark">
                              {category?.name ?? "Kategori tidak tersedia"}
                            </p>
                            <p className="mt-0.5 text-[10px] text-neutral-muted">
                              {formatRupiah(actual)} dari{" "}
                              {formatRupiah(item.limitAmount)}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-neutral-dark">
                            {Math.round(categoryUsage * 100)}%
                          </span>
                        </div>
                        {(over || atLimit || near) && (
                          <p
                            className={`mt-1 text-[10px] font-semibold ${
                              over || atLimit ? "text-danger" : "text-amber-600"
                            }`}
                          >
                            {over
                              ? `Melebihi batas ${formatRupiah(
                                  actual - item.limitAmount,
                                )}`
                              : atLimit
                                ? "Batas kategori tercapai"
                                : "Mendekati batas kategori"}
                          </p>
                        )}
                        <div
                          className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
                          role="progressbar"
                          aria-label={`Pemakaian budget ${
                            category?.name ?? item.categoryId
                          }`}
                          aria-valuenow={Math.min(
                            100,
                            Math.round(categoryUsage * 100),
                          )}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className={`h-full rounded-full ${
                              over
                                ? "bg-danger"
                                : categoryUsage >= 0.8
                                  ? "bg-amber-500"
                                  : "bg-primary"
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}
            </>
          ) : (
            <section className="space-y-2 rounded-2xl border border-dashed border-border bg-surface p-5 text-center">
              <h2 className="text-sm font-semibold text-neutral-dark">
                Belum ada budget untuk {monthLabel}
              </h2>
              <p className="text-xs text-neutral-muted">
                Tambahkan batas pengeluaran agar pemakaian bulananmu lebih mudah
                dipantau.
              </p>
            </section>
          )}
        </>
      )}
      <button
        type="button"
        onClick={openBudgetForm}
        aria-label={budget ? "Edit budget" : "Tambah budget"}
        title={budget ? "Edit budget" : "Tambah budget"}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition hover:bg-primary-hover active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {budget ? <Pencil className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
      </button>
    </div>
  );
}
