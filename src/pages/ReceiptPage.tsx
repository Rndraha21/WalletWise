import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Pencil, Trash2 } from "lucide-react";
import {
  deleteTransaction,
  getAllTransactions,
  getWalletsWithSummary,
  updateTransaction,
  type Transaction,
  type WalletWithBalance,
} from "../db";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { DeleteTransactionModal } from "../components/DeleteTransactionModal";
import { PageBackHeader } from "../components/PageBackHeader";
import { ReceiptEditForm } from "../components/ReceiptEditForm";
import { ReceiptPaper } from "../components/ReceiptPaper";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { invalidateDataCache } from "../utils/dataCache";
import { getCustomCategories } from "../utils/customCategories";
import { getTransactionCategoryId } from "../utils/transactionCategories";
import { formatRupiah } from "../utils/transactionFormat";
import {
  createReceiptItem,
  getReceiptCategoryForType,
  getReceiptCategoryOptions,
  getReceiptEditValues,
  getReceiptWalletAvailableBalance,
  normalizeReceiptEdit,
  updateReceiptItems,
  type ReceiptEditValues,
} from "../utils/receiptPage";

interface LocationState {
  transaction?: Transaction;
  justCreated?: boolean;
}

const EMPTY_EDIT_VALUES: ReceiptEditValues = {
  title: "",
  amount: 0,
  type: "expense",
  category: "",
  walletId: "",
  date: "",
  time: "",
  note: "",
  items: [],
};

export function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [transaction, setTransaction] = useState<Transaction | null>(
    state?.transaction ?? null,
  );
  const [loading, setLoading] = useState(!state?.transaction);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [customCategories] = useState(() => {
    try {
      return getCustomCategories();
    } catch (err) {
      console.error("Gagal memuat kategori kustom:", err);
      return [];
    }
  });
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [walletsLoaded, setWalletsLoaded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [shouldAnimateReceipt, setShouldAnimateReceipt] = useState(true);
  const [openDropdown, setOpenDropdown] = useState<
    "category" | "wallet" | null
  >(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [editValues, setEditValues] =
    useState<ReceiptEditValues>(EMPTY_EDIT_VALUES);
  const [justCreated, setJustCreated] = useState(Boolean(state?.justCreated));

  useEffect(() => {
    if (!state?.justCreated) return;
    navigate(location.pathname, {
      replace: true,
      state: { transaction: state.transaction },
    });
  }, [location.pathname, navigate, state?.justCreated, state?.transaction]);

  useEffect(() => {
    let active = true;

    getWalletsWithSummary()
      .then((list) => {
        if (active) setWallets(list);
      })
      .catch((err) => {
        console.error("Gagal memuat data dompet:", err);
      })
      .finally(() => {
        if (active) setWalletsLoaded(true);
      });

    getAllTransactions()
      .then((all) => {
        if (!active) return;
        setAllTransactions(all);
        if (!transaction && id) {
          setTransaction(all.find((item) => item.id === id) ?? null);
        }
      })
      .catch((err) => {
        console.error("Gagal memuat data transaksi:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, transaction]);

  const categoryOptions = useMemo(
    () =>
      getReceiptCategoryOptions(
        allTransactions,
        editValues.type,
        transaction,
        editValues.category,
        customCategories,
      ),
    [
      allTransactions,
      customCategories,
      editValues.type,
      editValues.category,
      transaction,
    ],
  );

  const selectedWalletId = editValues.walletId || transaction?.walletId || "";
  const selectedWallet = wallets.find(
    (wallet) => wallet.id === selectedWalletId,
  );
  const amountToSave =
    editValues.items.length > 0
      ? editValues.items.reduce((sum, item) => sum + item.qty * item.price, 0)
      : editValues.amount;
  const availableBalance =
    transaction && selectedWallet
      ? getReceiptWalletAvailableBalance(transaction, selectedWallet)
      : 0;
  const hasInsufficientBalance =
    editValues.type === "expense" &&
    Boolean(selectedWallet) &&
    amountToSave > availableBalance;
  const balanceError = hasInsufficientBalance
    ? "Anda tidak dapat mengubah nominal ke jumlah tersebut karena saldo anda tidak cukup."
    : "";

  const executeLeavePage = useCallback(() => {
    setShowCancelModal(false);
    if (
      window.history.state &&
      typeof window.history.state.idx === "number" &&
      window.history.state.idx > 0
    ) {
      navigate(-1);
    } else {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const handleBackRequest = useCallback(() => {
    if (saving) return;
    if (isEditing) {
      setShowCancelModal(true);
      return;
    }
    executeLeavePage();
  }, [executeLeavePage, isEditing, saving]);

  useUnsavedBackGuard({
    when: isEditing,
    onAttemptLeave: () => {
      if (!saving) setShowCancelModal(true);
    },
  });

  function handleStartEdit() {
    if (!transaction) return;
    setShouldAnimateReceipt(false);
    setEditValues(getReceiptEditValues(transaction));
    setOpenDropdown(null);
    setError("");
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setIsEditing(false);
    setOpenDropdown(null);
    setError("");
  }

  function updateEditValues(
    update: (current: ReceiptEditValues) => ReceiptEditValues,
  ) {
    setEditValues(update);
    setError("");
  }

  function handleChangeEditType(nextType: "income" | "expense") {
    updateEditValues((current) => ({
      ...current,
      type: nextType,
      category: getReceiptCategoryForType(
        nextType,
        allTransactions,
        transaction,
        current.category,
      ),
    }));
    setOpenDropdown(null);
  }

  function handleAddEditItem() {
    if (!transaction) return;
    const newItem = createReceiptItem(transaction.id);
    updateEditValues((current) => ({
      ...current,
      items: [...current.items, newItem],
    }));
  }

  function handleRemoveEditItem(itemId: string) {
    updateEditValues((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== itemId),
    }));
  }

  function handleItemChange(
    itemId: string,
    field: "name" | "qty" | "price",
    value: string | number,
  ) {
    updateEditValues((current) => ({
      ...current,
      items: updateReceiptItems(current.items, itemId, field, value),
    }));
  }

  async function handleSaveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transaction || saving) return;

    const normalized = normalizeReceiptEdit(editValues);
    if ("error" in normalized) {
      setError(normalized.error);
      return;
    }

    if (normalized.value.type === "expense") {
      if (!walletsLoaded || !selectedWallet) {
        setError("Saldo dompet belum dapat diperiksa. Coba lagi.");
        return;
      }
      if (
        normalized.value.amount >
        getReceiptWalletAvailableBalance(transaction, selectedWallet)
      ) {
        setError(
          "Anda tidak dapat mengubah nominal ke jumlah tersebut karena saldo anda tidak cukup.",
        );
        return;
      }
    }

    setSaving(true);
    setError("");
    setOpenDropdown(null);

    try {
      const { value } = normalized;
      const chosenWallet = wallets.find(
        (wallet) => wallet.id === value.walletId,
      );
      const category = value.category || transaction.category;
      const updatedTransaction: Transaction = {
        ...transaction,
        title: value.title,
        amount: value.amount,
        type: value.type,
        category,
        categoryId:
          category === transaction.category && value.type === transaction.type
            ? (transaction.categoryId ??
              getTransactionCategoryId(category, value.type, customCategories))
            : getTransactionCategoryId(category, value.type, customCategories),
        walletId: chosenWallet?.id ?? transaction.walletId,
        paymentMethod: chosenWallet?.name ?? transaction.paymentMethod,
        note: value.note,
        createdAt: value.createdAt,
        items: value.items,
      };

      await updateTransaction(updatedTransaction);
      invalidateDataCache();
      setTransaction(updatedTransaction);
      setAllTransactions((current) =>
        current.map((item) =>
          item.id === updatedTransaction.id ? updatedTransaction : item,
        ),
      );
      setIsEditing(false);
      setJustCreated(false);
    } catch (err) {
      console.error("Gagal memperbarui transaksi:", err);
      setError("Gagal menyimpan perubahan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!transaction || deleting) return;
    setDeleting(true);
    setError("");

    try {
      await deleteTransaction(transaction.id);
      invalidateDataCache();
      setShowDeleteModal(false);
      navigate(-1);
    } catch (err) {
      console.error("Gagal menghapus transaksi:", err);
      setError("Gagal menghapus transaksi. Coba lagi.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-bg p-4 text-xs text-neutral-muted">
        Memuat struk...
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="min-h-screen bg-bg p-4 space-y-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali
        </button>
        <div className="rounded-2xl bg-surface border border-border p-6 text-center text-xs text-neutral-dark">
          Data struk tidak ditemukan.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg space-y-4">
      <PageBackHeader title="Detail Struk" onBack={handleBackRequest} />
      {justCreated && !isEditing && (
        <section
          className="mx-auto w-full max-w-md py-2 text-center"
          aria-label="Transaksi berhasil dicatat"
        >
          <div className="relative mx-auto mb-3 h-16 w-16">
            <div className="receipt-success-spinner absolute inset-0 rounded-full border-4 border-primary/25 border-t-primary" />
            <Check
              aria-hidden="true"
              className="receipt-success-check absolute inset-0 m-auto h-9 w-9 text-primary"
              strokeWidth={3.5}
            />
          </div>
          <div className="receipt-success-copy space-y-0.5">
            <p className="text-xl font-bold text-neutral-dark">
              {transaction.type === "income"
                ? "Pemasukan tercatat"
                : "Pengeluaran tercatat"}
            </p>
            <p className="truncate text-sm text-neutral-muted">
              {transaction.title}
            </p>
            <p
              className={`text-base font-bold tabular-nums ${
                transaction.type === "income" ? "text-primary" : "text-danger"
              }`}
            >
              {transaction.type === "income" ? "+" : "−"}
              {formatRupiah(transaction.amount)}
            </p>
          </div>
        </section>
      )}

      {transaction.debtId && !isEditing && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-neutral-dark">
          <p>
            {transaction.debtMovementType === "repayment"
              ? "Pembayaran ini mengurangi sisa utang."
              : transaction.debtMovementType === "disbursement"
                ? "Pencairan ini menambah saldo dompet, bukan pemasukan."
                : "Biaya awal ini dibayar dari dompet dan tercatat pada rincian utang."}{" "}
            Transaksi utang dikelola dari halaman Utang.
          </p>
          <button
            type="button"
            onClick={() => navigate("/debts")}
            className="mt-1.5 font-semibold text-primary underline"
          >
            Buka Utang
          </button>
        </div>
      )}

      {isEditing ? (
        <ReceiptEditForm
          transaction={transaction}
          values={editValues}
          categoryOptions={categoryOptions}
          wallets={wallets}
          openDropdown={openDropdown}
          saving={saving}
          hasInsufficientBalance={hasInsufficientBalance}
          error={error || balanceError}
          onSubmit={handleSaveEdit}
          onCancel={handleCancelEdit}
          onTypeChange={handleChangeEditType}
          onTitleChange={(title) =>
            updateEditValues((current) => ({ ...current, title }))
          }
          onAmountChange={(amount) =>
            updateEditValues((current) => ({ ...current, amount }))
          }
          onAddItem={handleAddEditItem}
          onRemoveItem={handleRemoveEditItem}
          onItemChange={handleItemChange}
          onCategoryChange={(category) => {
            updateEditValues((current) => ({ ...current, category }));
            setOpenDropdown(null);
          }}
          onWalletChange={(walletId) => {
            updateEditValues((current) => ({ ...current, walletId }));
            setOpenDropdown(null);
          }}
          onToggleDropdown={(dropdown) =>
            setOpenDropdown((current) =>
              current === dropdown ? null : dropdown,
            )
          }
          onCloseDropdown={() => setOpenDropdown(null)}
          onDateChange={(date) =>
            updateEditValues((current) => ({ ...current, date }))
          }
          onTimeChange={(time) =>
            updateEditValues((current) => ({ ...current, time }))
          }
          onNoteChange={(note) =>
            updateEditValues((current) => ({ ...current, note }))
          }
        />
      ) : (
        <div className="relative mx-auto w-full max-w-md">
          {/* Mulut printer */}
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-0 z-20 h-4 rounded-full bg-gradient-to-b from-[#4b5250] via-[#262b2a] to-[#0d1110] shadow-[0_3px_6px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]"
          >
            <span className="absolute inset-x-3 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-black shadow-[inset_0_2px_3px_rgba(0,0,0,0.9)]" />
            <span
              className={`absolute right-4 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_6px_var(--primary)] ${
                shouldAnimateReceipt ? "receipt-led" : ""
              }`}
            />
          </div>

          {/* Area kertas keluar (dipotong di bawah mulut printer) */}
          <div className="relative mt-2 overflow-hidden px-3 pb-4">
            {/* Bayangan di bawah mulut printer */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-0 z-10"
            >
              <div className="mx-auto h-4 w-[88%] bg-gradient-to-b from-black/35 to-transparent" />
            </div>

            <div
              className={
                shouldAnimateReceipt
                  ? justCreated
                    ? "receipt-print"
                    : "receipt-print-fast"
                  : undefined
              }
            >
              <ReceiptPaper transaction={transaction} />
            </div>
          </div>
        </div>
      )}

      {!isEditing && !transaction.debtId && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleStartEdit}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors ${
                justCreated
                  ? "border border-border bg-bg text-neutral-dark hover:bg-surface"
                  : "bg-primary text-white hover:bg-primary-hover"
              }`}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </button>
            {justCreated ? (
              <button
                type="button"
                onClick={executeLeavePage}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <Check className="h-4 w-4" />
                Selesai
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
              >
                <Trash2 className="h-4 w-4" />
                Hapus
              </button>
            )}
          </div>
        </div>
      )}

      <DeleteTransactionModal
        transaction={transaction}
        open={showDeleteModal}
        deleting={deleting}
        error={error}
        onCancel={() => {
          setShowDeleteModal(false);
          setError("");
        }}
        onConfirm={handleConfirmDelete}
      />
      <CancelTransactionModal
        open={showCancelModal}
        kindLabel="edit transaksi"
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={executeLeavePage}
      />
    </div>
  );
}
