import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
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
      <PageBackHeader
        title="Detail Struk"
        onBack={handleBackRequest}
        rightAction={
          <div className="flex items-center gap-1.5">
            {!isEditing && !transaction.debtId && (
              <button
                type="button"
                onClick={handleStartEdit}
                aria-label="Edit Transaksi"
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-neutral-dark hover:bg-bg transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            )}

            {!transaction.debtId && (
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                aria-label="Hapus Transaksi"
                className="inline-flex items-center gap-1 rounded-xl border border-danger/30 bg-danger/5 px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        }
      />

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
        <ReceiptPaper transaction={transaction} />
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
