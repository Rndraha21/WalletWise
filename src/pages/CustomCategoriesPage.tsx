import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { getAllTransactions, type Transaction } from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import {
  getCustomCategories,
  saveCustomCategories,
} from "../utils/customCategories";
import type { CustomCategoryItem } from "../utils/transactionFormType";
import {
  createCategoryId,
  getDefaultCategory,
} from "../utils/transactionCategories";
import {
  getCachedTransactions,
  invalidateDataCache,
  setCachedTransactions,
} from "../utils/dataCache";
import { navigateBackOrFallback } from "../utils/navigation";

type CategoryKind = CustomCategoryItem["kind"];

const CATEGORY_KINDS: { value: CategoryKind; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
];

function readInitialCategories() {
  try {
    return { categories: getCustomCategories(), error: "" };
  } catch (error) {
    console.error("Gagal memuat kategori kustom:", error);
    return {
      categories: [],
      error: "Kategori kustom gagal dimuat dari penyimpanan.",
    };
  }
}

export function CustomCategoriesPage() {
  const navigate = useNavigate();
  const [initialCategoryData] = useState(readInitialCategories);
  const [categories, setCategories] = useState(initialCategoryData.categories);
  const [categoryName, setCategoryName] = useState("");
  const [categoryKind, setCategoryKind] = useState<CategoryKind>("expense");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [categoryToDelete, setCategoryToDelete] =
    useState<CustomCategoryItem | null>(null);
  const [categoryError, setCategoryError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState("");
  const [transactionRetry, setTransactionRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const categoryStorageError = initialCategoryData.error;
  const isCategoryNameValid = categoryName.trim().length > 0;
  const duplicateCategory = categories.some(
    (category) =>
      category.id !== editingCategoryId &&
      category.kind === categoryKind &&
      category.name.trim().toLowerCase() === categoryName.trim().toLowerCase(),
  );
  const isCategoryFormValid =
    isCategoryNameValid && !duplicateCategory && !categoryStorageError;

  useUnsavedBackGuard({
    when: showCategoryForm,
    onAttemptLeave: () => setShowCancelModal(true),
  });

  useEffect(() => {
    let active = true;

    getAllTransactions()
      .then((loadedTransactions) => {
        if (!active) return;
        setCachedTransactions(loadedTransactions);
        setTransactions(loadedTransactions);
      })
      .catch((error: unknown) => {
        console.error("Gagal memeriksa transaksi kategori:", error);
        if (active) {
          setTransactionsError(
            "Penggunaan kategori gagal diperiksa. Coba muat ulang daftar.",
          );
        }
      })
      .finally(() => {
        if (active) setTransactionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [transactionRetry]);

  function getTransactionCount(category: CustomCategoryItem) {
    const categoryNameKey = category.name.trim().toLowerCase();
    const hasSameNamedDefault = Boolean(
      getDefaultCategory(category.name, category.kind),
    );

    return transactions.filter((transaction) => {
      if (transaction.categoryId) {
        return transaction.categoryId === category.id;
      }

      return (
        !hasSameNamedDefault &&
        transaction.type === category.kind &&
        transaction.category.trim().toLowerCase() === categoryNameKey
      );
    }).length;
  }

  function resetCategoryForm() {
    setCategoryName("");
    setCategoryKind("expense");
    setEditingCategoryId(null);
    setShowCategoryForm(false);
    setCategoryTouched(false);
    setCategoryError("");
  }

  function openCategoryForm() {
    resetCategoryForm();
    setShowCategoryForm(true);
  }

  function startEditingCategory(category: CustomCategoryItem) {
    setCategoryName(category.name);
    setCategoryKind(category.kind);
    setEditingCategoryId(category.id);
    setShowCategoryForm(true);
    setCategoryTouched(false);
    setCategoryError("");
  }

  async function handleSaveCategory(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!isCategoryFormValid) {
      setCategoryTouched(true);
      if (!isCategoryNameValid) setCategoryError("Nama kategori wajib diisi.");
      else if (duplicateCategory)
        setCategoryError("Kategori dengan nama ini sudah ada.");
      return;
    }

    const cleanName = categoryName.trim();
    const updatedCategories = editingCategoryId
      ? categories.map((category) =>
          category.id === editingCategoryId
            ? { ...category, name: cleanName, kind: categoryKind }
            : category,
        )
      : [
          ...categories,
          {
            id: createCategoryId(),
            name: cleanName,
            kind: categoryKind,
          },
        ];

    setSaving(true);
    try {
      await saveCustomCategories(updatedCategories);
      setCategories(updatedCategories);
      invalidateDataCache();
      resetCategoryForm();
    } catch (error) {
      console.error("Gagal menyimpan kategori kustom:", error);
      setCategoryError("Gagal menyimpan kategori. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory() {
    if (!categoryToDelete || deleting || transactionsLoading) return;
    const updatedCategories = categories.filter(
      (category) => category.id !== categoryToDelete.id,
    );

    setDeleting(true);
    setDeleteError("");
    try {
      await saveCustomCategories(updatedCategories);
      setCategories(updatedCategories);
      invalidateDataCache();
      if (editingCategoryId === categoryToDelete.id) resetCategoryForm();
      setCategoryToDelete(null);
      setCategoryError("");
    } catch (error) {
      console.error("Gagal menghapus kategori kustom:", error);
      setDeleteError("Gagal menghapus kategori. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  function handleBackRequest() {
    if (showCategoryForm) {
      setShowCancelModal(true);
      return;
    }
    navigateBackOrFallback(navigate, "/settings");
  }

  function handleConfirmLeave() {
    setShowCancelModal(false);
    navigateBackOrFallback(navigate, "/settings");
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-8">
      <PageBackHeader
        title="Kategori kustom"
        onBack={handleBackRequest}
      />

      <header className="space-y-1">
        <p className="text-xs text-neutral-muted">
          Tambah, ubah, atau hapus kategori transaksi kustom.
        </p>
        <p className="text-xs text-neutral-muted">
          Transaksi lama tetap tersimpan meskipun kategorinya dihapus.
        </p>
      </header>

      {categoryStorageError && (
        <p
          className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs font-medium text-danger"
          role="alert"
        >
          {categoryStorageError}
        </p>
      )}
      {transactionsError && (
        <div
          className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
          role="alert"
        >
          <p>{transactionsError}</p>
          <button
            type="button"
            onClick={() => {
              setTransactionsLoading(true);
              setTransactionsError("");
              setTransactionRetry((current) => current + 1);
            }}
            className="mt-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center gap-3 p-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Tag className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-neutral-dark">
              Daftar kategori
            </h2>
            <p className="mt-0.5 text-xs text-neutral-muted">
              {transactionsLoading
                ? "Memeriksa penggunaan kategori..."
                : "Pilih kategori untuk mengubah atau menghapusnya."}
            </p>
          </div>
          <button
            type="button"
            onClick={openCategoryForm}
            aria-label="Tambah kategori"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/15"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {showCategoryForm && (
          <form
            noValidate
            onSubmit={handleSaveCategory}
            className="space-y-3 border-t border-border/70 bg-bg/60 p-4"
          >
            <h3 className="text-xs font-semibold text-neutral-dark">
              {editingCategoryId ? "Ubah kategori" : "Tambah kategori"}
            </h3>
            <input
              type="text"
              value={categoryName}
              onChange={(event) => {
                setCategoryName(event.target.value);
                setCategoryError("");
              }}
              onBlur={() => setCategoryTouched(true)}
              placeholder="Nama kategori"
              aria-label="Nama kategori"
              aria-invalid={
                categoryTouched && (!isCategoryNameValid || duplicateCategory)
              }
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-neutral-dark focus:border-primary focus:outline-none"
            />
            {categoryTouched && !isCategoryNameValid && (
              <p className="text-xs text-danger">
                Nama kategori wajib diisi.
              </p>
            )}
            {categoryTouched && isCategoryNameValid && duplicateCategory && (
              <p className="text-xs text-danger">
                Kategori dengan nama ini sudah ada.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {CATEGORY_KINDS.map((kind) => (
                <button
                  key={kind.value}
                  type="button"
                  onClick={() => {
                    setCategoryKind(kind.value);
                    setCategoryError("");
                  }}
                  aria-pressed={categoryKind === kind.value}
                  className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors ${
                    categoryKind === kind.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface text-neutral-muted"
                  }`}
                >
                  {kind.label}
                </button>
              ))}
            </div>
            {categoryError && (
              <p className="text-xs font-medium text-danger" role="alert">
                {categoryError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={resetCategoryForm}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-neutral-dark disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!isCategoryFormValid || saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {!editingCategoryId && <Plus className="h-3.5 w-3.5" />}
                {saving
                  ? "Menyimpan..."
                  : editingCategoryId
                    ? "Simpan perubahan"
                    : "Tambah kategori"}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4 border-t border-border/70 p-4">
          {CATEGORY_KINDS.map((kind) => {
            const group = categories.filter(
              (category) => category.kind === kind.value,
            );
            return (
              <div key={kind.value} className="space-y-1">
                <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-neutral-muted">
                  {kind.label} ({group.length})
                </h3>
                {group.length === 0 ? (
                  <p className="px-1 py-2 text-xs text-neutral-muted">
                    Belum ada kategori kustom.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {group.map((category) => {
                      const transactionCount = getTransactionCount(category);
                      return (
                        <div
                          key={category.id}
                          className="flex items-center gap-3 py-2.5"
                        >
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                            <Tag className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-neutral-dark">
                              {category.name}
                            </p>
                            <p className="text-xs text-neutral-muted">
                              {transactionsLoading
                                ? "Memeriksa transaksi..."
                                : `${transactionCount} transaksi`}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditingCategory(category)}
                              aria-label={`Ubah kategori ${category.name}`}
                              className="rounded-full p-2 text-neutral-muted transition-colors hover:bg-primary/10 hover:text-primary"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError("");
                                setCategoryToDelete(category);
                              }}
                              disabled={transactionsLoading || Boolean(transactionsError)}
                              aria-label={`Hapus kategori ${category.name}`}
                              className="rounded-full p-2 text-neutral-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {categoryToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl">
            <div className="space-y-1.5">
              <h2
                id="delete-category-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Hapus kategori?
              </h2>
              <p className="text-xs leading-relaxed text-neutral-muted">
                Kategori{" "}
                <span className="font-semibold text-neutral-dark">
                  "{categoryToDelete.name}"
                </span>{" "}
                akan dihapus dari daftar.
              </p>
            </div>
            {getTransactionCount(categoryToDelete) > 0 && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
                Kategori ini digunakan oleh{" "}
                <span className="font-semibold">
                  {getTransactionCount(categoryToDelete)} transaksi
                </span>
                . Transaksi akan tetap tersimpan, tetapi kategori ini tidak
                tersedia lagi untuk transaksi baru.
              </p>
            )}
            {deleteError && (
              <p className="text-xs font-medium text-danger" role="alert">
                {deleteError}
              </p>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setCategoryToDelete(null)}
                className="flex-1 rounded-xl border border-border bg-bg py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting || transactionsLoading || Boolean(transactionsError)}
                onClick={handleDeleteCategory}
                className="flex-1 rounded-xl bg-danger py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Tetap hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CancelTransactionModal
        open={showCancelModal}
        kindLabel={editingCategoryId ? "perubahan kategori" : "kategori baru"}
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={handleConfirmLeave}
      />
    </div>
  );
}
