import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  useBeforeUnload,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  deleteMonthlyBudget,
  getMonthlyBudget,
  saveMonthlyBudget,
  type BudgetCategoryLimit,
  type MonthlyBudget,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import {
  formatThousands,
  parseDigits,
} from "../section/addTransaction/TransactionAmount";
import { getCustomCategories } from "../utils/customCategories";
import { getTransactionCategories } from "../utils/transactionCategories";
import { formatMonthLabel, formatRupiah } from "../utils/transactionFormat";
import {
  getCachedMonthlyBudget,
  setCachedMonthlyBudget,
} from "../utils/dataCache";

function monthKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function isMonthKey(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function getCategoryLimitsTotal(categoryLimits: BudgetCategoryLimit[]) {
  return categoryLimits.reduce((total, item) => total + item.limitAmount, 0);
}

function areCategoryLimitsEqual(
  first: BudgetCategoryLimit[],
  second: BudgetCategoryLimit[],
) {
  return (
    first.length === second.length &&
    first.every((item) =>
      second.some(
        (savedItem) =>
          savedItem.categoryId === item.categoryId &&
          savedItem.limitAmount === item.limitAmount,
      ),
    )
  );
}

function CategoryDropdown({
  categories,
  value,
  onChange,
}: {
  categories: ReturnType<typeof getTransactionCategories>;
  value: string;
  onChange: (categoryId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = categories.find((category) => category.id === value);

  function choose(categoryId: string) {
    onChange(categoryId);
    setOpen(false);
  }

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-label="Pilih kategori budget"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-bg px-3 py-2.5 text-left text-xs font-semibold text-neutral-dark focus:border-primary focus:outline-none"
      >
        <span className="truncate">{selected?.name ?? "Pilih kategori"}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Tutup pilihan kategori"
            className="fixed inset-0 z-20 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="listbox"
            aria-label="Kategori pengeluaran"
            className="absolute left-0 z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-lg scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {categories.length > 0 ? (
              categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  role="option"
                  aria-selected={category.id === value}
                  onClick={() => choose(category.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                    category.id === value
                      ? "bg-primary/12 font-semibold text-primary"
                      : "text-neutral-dark hover:bg-bg"
                  }`}
                >
                  <span className="truncate">{category.name}</span>
                  {category.id === value && (
                    <Check className="ml-2 h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              ))
            ) : (
              <p className="px-3 py-2.5 text-xs text-neutral-muted">
                Belum ada kategori pengeluaran.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AddBudgetPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const monthQuery = searchParams.get("month");
  const monthKey = isMonthKey(monthQuery)
    ? monthQuery
    : monthKeyFromDate(new Date());
  const monthLabel = formatMonthLabel(monthKey);
  const cachedBudget = getCachedMonthlyBudget(monthKey);
  const [categories, setCategories] = useState<
    ReturnType<typeof getTransactionCategories>
  >(() => {
    try {
      return getTransactionCategories("expense", getCustomCategories());
    } catch (categoryError) {
      console.error("Gagal memuat kategori budget:", categoryError);
      return [];
    }
  });
  const [totalLimitInput, setTotalLimitInput] = useState(() =>
    cachedBudget ? formatThousands(cachedBudget.totalLimit) : "",
  );
  const [categoryLimits, setCategoryLimits] = useState<BudgetCategoryLimit[]>(
    () => cachedBudget?.categoryLimits ?? [],
  );
  const [savedBudget, setSavedBudget] = useState<MonthlyBudget>(
    () =>
      cachedBudget ?? {
        month: monthKey,
        totalLimit: 0,
        categoryLimits: [],
      },
  );
  const [savedBudgetExists, setSavedBudgetExists] = useState(
    () => cachedBudget !== undefined && cachedBudget !== null,
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [categoryLimitInput, setCategoryLimitInput] = useState("");
  const [loadedMonth, setLoadedMonth] = useState<string | null>(() =>
    cachedBudget === undefined ? null : monthKey,
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(
    null,
  );
  const loading =
    loadedMonth !== monthKey && getCachedMonthlyBudget(monthKey) === undefined;

  useEffect(() => {
    let active = true;

    getMonthlyBudget(monthKey)
      .then((budget) => {
        const loadedCategories = getTransactionCategories(
          "expense",
          getCustomCategories(),
        );
        if (!active) return;
        setError("");
        setCachedMonthlyBudget(monthKey, budget);
        setCategories(loadedCategories);
        setTotalLimitInput(budget ? formatThousands(budget.totalLimit) : "");
        setCategoryLimits(budget?.categoryLimits ?? []);
        setSavedBudget(
          budget ?? { month: monthKey, totalLimit: 0, categoryLimits: [] },
        );
        setSavedBudgetExists(budget !== null);
        setSelectedCategoryId("");
        setCategoryLimitInput("");
      })
      .catch((loadError: unknown) => {
        console.error("Gagal memuat budget:", loadError);
        if (active) setError("Budget gagal dimuat. Coba muat ulang halaman.");
      })
      .finally(() => {
        if (active) setLoadedMonth(monthKey);
      });

    return () => {
      active = false;
    };
  }, [monthKey]);

  const availableCategories = categories.filter(
    (category) =>
      !categoryLimits.some((item) => item.categoryId === category.id),
  );
  const hasUnsavedChanges =
    !loading &&
    savedBudget?.month === monthKey &&
    (parseDigits(totalLimitInput) !== savedBudget.totalLimit ||
      !areCategoryLimitsEqual(categoryLimits, savedBudget.categoryLimits) ||
      selectedCategoryId !== "" ||
      categoryLimitInput !== "");

  useBeforeUnload(
    useCallback(
      (event) => {
        if (!hasUnsavedChanges) return;
        event.preventDefault();
        event.returnValue = "";
      },
      [hasUnsavedChanges],
    ),
  );

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    function handleNavigationClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target || link.hasAttribute("download")) return;

      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        !destination.hash.startsWith("#/")
      ) {
        return;
      }

      const nextPath = destination.hash.slice(1);
      if (nextPath === window.location.hash.slice(1)) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      setPendingNavigation(nextPath);
    }

    function handleBackButton(event: Event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setPendingNavigation(`/budget?month=${monthKey}`);
    }

    document.addEventListener("click", handleNavigationClick, true);
    document.addEventListener("backbutton", handleBackButton, true);

    return () => {
      document.removeEventListener("click", handleNavigationClick, true);
      document.removeEventListener("backbutton", handleBackButton, true);
    };
  }, [hasUnsavedChanges, monthKey]);

  function requestNavigation(destination: string) {
    if (hasUnsavedChanges) {
      setPendingNavigation(destination);
      return;
    }
    navigate(destination);
  }

  function keepEditing() {
    setPendingNavigation(null);
  }

  function leaveWithoutSaving() {
    if (!pendingNavigation) return;
    const destination = pendingNavigation;
    setPendingNavigation(null);
    navigate(destination, { replace: true });
  }

  function addCategoryLimit() {
    setError("");
    const limitAmount = parseDigits(categoryLimitInput);
    if (!selectedCategoryId) {
      setError("Pilih kategori terlebih dahulu.");
      return;
    }
    if (limitAmount <= 0) {
      setError("Batas kategori harus lebih dari nol.");
      return;
    }
    const updatedLimits = [
      ...categoryLimits,
      { categoryId: selectedCategoryId, limitAmount },
    ];
    setCategoryLimits(updatedLimits);
    setTotalLimitInput(
      formatThousands(
        Math.max(
          parseDigits(totalLimitInput),
          getCategoryLimitsTotal(updatedLimits),
        ),
      ),
    );
    setSelectedCategoryId("");
    setCategoryLimitInput("");
  }

  function updateCategoryLimit(categoryId: string, value: string) {
    const limitAmount = parseDigits(value);
    const updatedLimits = categoryLimits.map((item) =>
      item.categoryId === categoryId ? { ...item, limitAmount } : item,
    );
    setCategoryLimits(updatedLimits);
    setTotalLimitInput(
      formatThousands(
        Math.max(
          parseDigits(totalLimitInput),
          getCategoryLimitsTotal(updatedLimits),
        ),
      ),
    );
  }

  async function handleSaveBudget() {
    setError("");
    const requestedTotal = parseDigits(totalLimitInput);
    const total = Math.max(
      requestedTotal,
      getCategoryLimitsTotal(categoryLimits),
    );
    if (categoryLimits.some((item) => item.limitAmount <= 0)) {
      setError("Setiap batas kategori harus lebih dari nol atau dihapus.");
      return;
    }

    const budget: MonthlyBudget = {
      month: monthKey,
      totalLimit: total,
      categoryLimits,
    };
    setSaving(true);
    try {
      await saveMonthlyBudget(budget);
      setCachedMonthlyBudget(monthKey, budget);
      navigate(`/budget?month=${monthKey}`, { replace: true });
    } catch (saveError) {
      console.error("Gagal menyimpan budget:", saveError);
      setError("Budget gagal disimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBudget() {
    if (!savedBudgetExists || deleting) return;

    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMonthlyBudget(monthKey);
      setCachedMonthlyBudget(monthKey, null);
      navigate(`/budget?month=${monthKey}`, { replace: true });
    } catch (deleteFailure) {
      console.error("Gagal menghapus budget:", deleteFailure);
      setDeleteError("Budget gagal dihapus. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-4">
      <PageBackHeader
        title="Atur budget"
        onBack={() => requestNavigation(`/budget?month=${monthKey}`)}
      />

      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {monthLabel}
        </p>
        <h2 className="text-lg font-bold text-neutral-dark">
          Atur batas pengeluaran
        </h2>
        <p className="text-xs text-neutral-muted">
          Tetapkan batas total dan batas opsional untuk tiap kategori.
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div aria-hidden="true" className="animate-pulse space-y-4">
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4">
            <div className="h-4 w-36 rounded bg-bg" />
            <div className="h-12 rounded-xl bg-bg" />
          </section>
          <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
            <div className="h-4 w-40 rounded bg-bg" />
            <div className="h-10 rounded-xl bg-bg" />
            <div className="h-10 rounded-xl bg-bg" />
          </section>
        </div>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-neutral-dark">
                Batas budget total
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-muted">
                Total tidak bisa lebih kecil dari jumlah batas kategori.
              </p>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-muted">
                Maksimal pengeluaran
              </span>
              <div className="flex items-center rounded-xl border border-border bg-bg px-3">
                <span className="mr-2 text-sm font-semibold text-neutral-muted">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totalLimitInput}
                  onChange={(event) =>
                    setTotalLimitInput(
                      formatThousands(parseDigits(event.target.value)),
                    )
                  }
                  placeholder="0"
                  aria-label="Batas budget total"
                  className="w-full bg-transparent py-3 text-sm font-semibold text-neutral-dark outline-none"
                />
              </div>
            </label>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-neutral-dark">
                Batas per kategori
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-muted">
                Pilih kategori dan tentukan batasnya jika diperlukan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_125px_auto]">
              <CategoryDropdown
                categories={availableCategories}
                value={selectedCategoryId}
                onChange={setSelectedCategoryId}
              />
              <input
                type="text"
                inputMode="numeric"
                value={categoryLimitInput}
                onChange={(event) =>
                  setCategoryLimitInput(
                    formatThousands(parseDigits(event.target.value)),
                  )
                }
                placeholder="Batas Rp"
                aria-label="Batas kategori"
                className="min-w-0 rounded-xl border border-border bg-bg px-3 py-2.5 text-xs text-neutral-dark"
              />
              <button
                type="button"
                onClick={addCategoryLimit}
                disabled={
                  availableCategories.length === 0 || !categoryLimitInput
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-primary/10 px-3 py-2.5 text-xs font-semibold text-primary disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>

            {availableCategories.length === 0 && categoryLimits.length > 0 && (
              <p className="text-[11px] text-neutral-muted">
                Semua kategori pengeluaran sudah memiliki batas.
              </p>
            )}

            {categoryLimits.length > 0 ? (
              <div className="space-y-2">
                {categoryLimits.map((item) => {
                  const category = categories.find(
                    (option) => option.id === item.categoryId,
                  );
                  const categoryName =
                    category?.name ?? "Kategori tidak tersedia";
                  return (
                    <div
                      key={item.categoryId}
                      className="flex items-center gap-2 rounded-xl border border-border/70 bg-bg p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-neutral-dark">
                          {categoryName}
                        </p>
                        <p className="mt-0.5 text-[10px] text-neutral-muted">
                          Batas pengeluaran
                        </p>
                      </div>
                      <label className="sr-only">
                        Batas kategori {categoryName}
                      </label>
                      <div className="flex w-28 shrink-0 items-center rounded-lg border border-border bg-surface px-2">
                        <span className="mr-1 text-[10px] text-neutral-muted">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Batas kategori ${categoryName}`}
                          value={formatThousands(item.limitAmount)}
                          onChange={(event) =>
                            updateCategoryLimit(
                              item.categoryId,
                              event.target.value,
                            )
                          }
                          className="w-full bg-transparent py-2 text-right text-xs font-medium text-neutral-dark outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryLimits((current) =>
                            current.filter(
                              (limit) => limit.categoryId !== item.categoryId,
                            ),
                          )
                        }
                        aria-label={`Hapus batas ${categoryName}`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-muted hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-bg px-3 py-4 text-center text-xs text-neutral-muted">
                Belum ada batas kategori. Kamu bisa menambahkannya secara
                opsional.
              </p>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-neutral-muted">
                Total batas kategori
              </span>
              <span className="text-sm font-bold tabular-nums text-neutral-dark">
                {formatRupiah(getCategoryLimitsTotal(categoryLimits))}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSaveBudget}
              disabled={saving || deleting}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan budget"}
            </button>
            {savedBudgetExists && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError("");
                  setShowDeleteConfirmation(true);
                }}
                disabled={saving || deleting}
                className="w-full rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
              >
                Hapus budget bulan ini
              </button>
            )}
          </section>
        </>
      )}

      {showDeleteConfirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-budget-title"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl">
            <div className="space-y-1.5">
              <h2
                id="delete-budget-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Hapus budget bulan ini?
              </h2>
              <p className="text-xs leading-relaxed text-neutral-muted">
                Budget {monthLabel} beserta semua batas kategorinya akan
                dihapus. Perubahan yang belum disimpan juga akan dibuang.
              </p>
            </div>
            {deleteError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {deleteError}
              </p>
            )}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteConfirmation(false)}
                className="flex-1 rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteBudget}
                className="flex-1 rounded-xl bg-danger px-3 py-2.5 text-xs font-semibold text-white hover:bg-danger/90 disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Ya, hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingNavigation !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-budget-title"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl">
            <div className="space-y-1.5">
              <h2
                id="unsaved-budget-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Perubahan budget belum disimpan
              </h2>
              <p className="text-xs leading-relaxed text-neutral-muted">
                Batas budget yang belum disimpan akan hilang jika kamu
                meninggalkan halaman ini.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={keepEditing}
                className="flex-1 rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-neutral-dark hover:bg-surface"
              >
                Tetap di halaman
              </button>
              <button
                type="button"
                onClick={leaveWithoutSaving}
                className="flex-1 rounded-xl bg-danger px-3 py-2.5 text-xs font-semibold text-white hover:bg-danger/90"
              >
                Keluar tanpa menyimpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
