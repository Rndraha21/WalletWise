import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  deleteWallet,
  getWalletsWithSummary,
  updateWallet,
  type Wallet,
  type WalletWithBalance,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { CopyButton } from "../components/CopyButton";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { formatRupiah } from "../utils/transactionFormat";
import { Check, ChevronDown, Pencil, Trash2 } from "lucide-react";
import {
  getCachedWallets,
  invalidateDataCache,
  setCachedWallets,
} from "../utils/dataCache";
import { navigateBackOrFallback } from "../utils/navigation";
import { formatThousands } from "../section/addTransaction/TransactionAmount";

const TYPE_LABEL = {
  bank: "Bank",
  ewallet: "E-Wallet",
  cash: "Tunai",
} as const;

const WALLET_TYPES: { value: Wallet["type"]; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "cash", label: "Tunai" },
];

function InfoRow({
  label,
  value,
  copyable,
}: {
  label: string;
  value: string;
  copyable?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-xs text-neutral-muted">{label}</p>
        <p className="text-xs font-semibold text-neutral-dark truncate tabular-nums">
          {value}
        </p>
      </div>
      {copyable && <CopyButton value={value} />}
    </div>
  );
}

export function WalletDetailPage() {
  const { walletId } = useParams<{ walletId: string }>();
  const navigate = useNavigate();
  const [wallet, setWallet] = useState<WalletWithBalance | null | undefined>(
    () => getCachedWallets().find((item) => item.id === walletId),
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<Wallet["type"]>("bank");
  const [isTypeMenuOpen, setIsTypeMenuOpen] = useState(false);
  const [editInitialBalance, setEditInitialBalance] = useState("0");
  const [editAccountName, setEditAccountName] = useState("");
  const [editAccountNumber, setEditAccountNumber] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [balanceTouched, setBalanceTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deletingWallet, setDeletingWallet] = useState(false);
  const [deleteWalletError, setDeleteWalletError] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);

  useEffect(() => {
    let active = true;
    getWalletsWithSummary()
      .then((list) => {
        if (!active) return;
        setCachedWallets(list);
        setWallet(list.find((w) => w.id === walletId) ?? null);
      })
      .catch((err) => {
        console.error("Gagal memuat detail dompet:", err);
        if (active) {
          setWallet((current) => (current === undefined ? null : current));
        }
      });
    return () => {
      active = false;
    };
  }, [walletId]);

  const numberLabel =
    wallet?.type === "bank"
      ? "Nomor Rekening"
      : wallet?.type === "ewallet"
        ? "Nomor HP"
        : null;

  const parsedInitialBalance = Number(editInitialBalance);
  const isNameValid = editName.trim().length > 0;
  const isTypeValid = WALLET_TYPES.some((option) => option.value === editType);
  const isInitialBalanceValid =
    editInitialBalance.trim().length > 0 &&
    Number.isSafeInteger(parsedInitialBalance) &&
    parsedInitialBalance >= 0;
  const isEditFormValid = isNameValid && isTypeValid && isInitialBalanceValid;

  useUnsavedBackGuard({
    when: isEditing,
    onAttemptLeave: () => {
      if (!saving) setShowCancelModal(true);
    },
  });

  function startEditing() {
    if (!wallet) return;
    setEditName(wallet.name);
    setEditType(wallet.type);
    setEditInitialBalance(String(wallet.initialBalance));
    setEditAccountName(wallet.accountName?.trim() ?? "");
    setEditAccountNumber(wallet.accountNumber?.trim() ?? "");
    setNameTouched(false);
    setBalanceTouched(false);
    setEditError("");
    setIsEditing(true);
  }

  function cancelEditing() {
    setIsEditing(false);
    setIsTypeMenuOpen(false);
    setEditError("");
  }

  function handleBackRequest() {
    if (saving) return;
    if (isEditing) {
      setShowCancelModal(true);
      return;
    }
    navigate(-1);
  }

  function handleConfirmLeave() {
    setShowCancelModal(false);
    navigateBackOrFallback(navigate, "/wallets");
  }

  async function handleSaveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wallet || saving) return;
    if (!isEditFormValid) {
      setNameTouched(true);
      setBalanceTouched(true);
      return;
    }

    setSaving(true);
    setEditError("");
    const updatedWallet: Wallet = {
      id: wallet.id,
      name: editName.trim(),
      type: editType,
      initialBalance: parsedInitialBalance,
      createdAt: wallet.createdAt,
      accountName: editAccountName.trim().toUpperCase() || null,
      accountNumber: editAccountNumber.trim() || null,
    };

    try {
      await updateWallet(updatedWallet);
      invalidateDataCache();
      const wallets = await getWalletsWithSummary();
      setCachedWallets(wallets);
      const refreshedWallet = wallets.find(
        (item) => item.id === updatedWallet.id,
      );
      setWallet(
        refreshedWallet ?? {
          ...updatedWallet,
          income: wallet.income,
          expense: wallet.expense,
          balance:
            wallet.balance + parsedInitialBalance - wallet.initialBalance,
        },
      );
      setIsEditing(false);
    } catch (err) {
      console.error("Gagal memperbarui dompet:", err);
      setEditError("Gagal menyimpan perubahan dompet. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteWallet() {
    if (!wallet || deletingWallet) return;

    setDeletingWallet(true);
    setDeleteWalletError("");
    try {
      await deleteWallet(wallet.id);
      invalidateDataCache();
      navigate("/wallets", { replace: true });
    } catch (err) {
      console.error("Gagal menghapus dompet:", err);
      setDeleteWalletError(
        err instanceof Error
          ? err.message
          : "Gagal menghapus dompet. Coba lagi.",
      );
    } finally {
      setDeletingWallet(false);
    }
  }

  const accountNumberEditLabel =
    editType === "bank"
      ? "Nomor rekening"
      : editType === "ewallet"
        ? "Nomor HP / ID akun"
        : "Nomor akun";

  return (
    <div className="bg-bg space-y-4">
      <PageBackHeader
        title="Detail Dompet"
        onBack={handleBackRequest}
        rightAction={
          <button
            type="button"
            onClick={startEditing}
            disabled={!wallet || isEditing}
            aria-hidden={!wallet || isEditing}
            tabIndex={!wallet || isEditing ? -1 : 0}
            className={`inline-flex items-center gap-1.5 rounded-xl bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary ${
              !wallet || isEditing ? "invisible" : ""
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        }
      />

      {wallet === undefined ? null : !wallet ? (
        <div className="rounded-2xl bg-surface border border-border p-5 text-xs text-neutral-muted text-center">
          Dompet tidak ditemukan.
        </div>
      ) : isEditing ? (
        <form
          noValidate
          onSubmit={handleSaveEdit}
          className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-4"
        >
          <div className="space-y-1">
            <label
              htmlFor="edit-wallet-name"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Nama dompet <span className="text-danger">*</span>
            </label>
            <input
              id="edit-wallet-name"
              type="text"
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              onBlur={() => setNameTouched(true)}
              aria-invalid={nameTouched && !isNameValid}
              aria-describedby={
                nameTouched && !isNameValid
                  ? "edit-wallet-name-error"
                  : undefined
              }
              className={`w-full rounded-xl bg-bg border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary ${
                nameTouched && !isNameValid ? "border-danger" : "border-border"
              }`}
            />
            {nameTouched && !isNameValid && (
              <p
                id="edit-wallet-name-error"
                className="text-xs text-danger"
              >
                Nama dompet wajib diisi.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="edit-wallet-type"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Tipe dompet <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <button
                id="edit-wallet-type"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isTypeMenuOpen}
                aria-required="true"
                onClick={() => setIsTypeMenuOpen((open) => !open)}
                className="w-full flex items-center justify-between rounded-xl bg-bg border border-border px-3 py-2.5 text-xs font-semibold text-neutral-dark focus:outline-none focus:border-primary"
              >
                <span>
                  {
                    WALLET_TYPES.find((option) => option.value === editType)
                      ?.label
                  }
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    isTypeMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isTypeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setIsTypeMenuOpen(false)}
                  />
                  <div
                    role="listbox"
                    className="absolute left-0 mt-1.5 w-full rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30"
                  >
                    {WALLET_TYPES.map((option) => {
                      const isSelected = editType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setEditType(option.value);
                            setIsTypeMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors ${
                            isSelected
                              ? "bg-primary/12 text-primary"
                              : "text-neutral-dark hover:bg-bg"
                          }`}
                        >
                          <span>{option.label}</span>
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="edit-wallet-initial-balance"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Saldo awal <span className="text-danger">*</span>
            </label>
            <input
              id="edit-wallet-initial-balance"
              type="text"
              inputMode="numeric"
              value={
                editInitialBalance === ""
                  ? ""
                  : formatThousands(parsedInitialBalance) || "0"
              }
              onChange={(event) =>
                setEditInitialBalance(event.target.value.replace(/\D/g, ""))
              }
              onBlur={() => setBalanceTouched(true)}
              aria-invalid={balanceTouched && !isInitialBalanceValid}
              aria-describedby={
                balanceTouched && !isInitialBalanceValid
                  ? "edit-wallet-balance-error"
                  : undefined
              }
              className={`w-full rounded-xl bg-bg border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary ${
                balanceTouched && !isInitialBalanceValid
                  ? "border-danger"
                  : "border-border"
              }`}
            />
            {balanceTouched && !isInitialBalanceValid && (
              <p
                id="edit-wallet-balance-error"
                className="text-xs text-danger"
              >
                Saldo awal wajib berupa angka bulat minimal 0.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="edit-wallet-account-name"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Nama pemilik / akun{" "}
              <span className="font-normal text-neutral-muted">(opsional)</span>
            </label>
            <input
              id="edit-wallet-account-name"
              type="text"
              value={editAccountName}
              onChange={(event) => setEditAccountName(event.target.value)}
              className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="edit-wallet-account-number"
              className="block text-xs font-semibold text-neutral-dark"
            >
              {accountNumberEditLabel}{" "}
              <span className="font-normal text-neutral-muted">(opsional)</span>
            </label>
            <input
              id="edit-wallet-account-number"
              type="text"
              inputMode={editType === "cash" ? "text" : "numeric"}
              value={editAccountNumber}
              onChange={(event) => setEditAccountNumber(event.target.value)}
              className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>

          {editError && (
            <p className="text-xs font-medium text-danger" role="alert">
              {editError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving}
              className="rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || !isEditFormValid}
              className="rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm">
            <div className="divide-y divide-border/70">
              <InfoRow label="Nama Dompet" value={wallet.name} />
              <InfoRow label="Tipe" value={TYPE_LABEL[wallet.type]} />
              <InfoRow
                label="Saldo Saat Ini"
                value={formatRupiah(wallet.balance)}
              />

              {numberLabel && (
                <>
                  <InfoRow
                    label="Nama Rekening"
                    value={wallet.accountName?.trim() || "-"}
                  />
                  <InfoRow
                    label={numberLabel}
                    value={wallet.accountNumber?.trim() || "-"}
                    copyable={!!wallet.accountNumber?.trim()}
                  />
                </>
              )}
            </div>
          </section>
          <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-2">
            <button
              type="button"
              onClick={() => {
                setDeleteWalletError("");
                setShowDeleteConfirmation(true);
              }}
              disabled={wallet.id === "wallet-cash"}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5 text-xs font-semibold text-danger hover:bg-danger/10 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Hapus Dompet
            </button>
            {wallet.id === "wallet-cash" && (
              <p className="text-center text-xs text-neutral-muted">
                Dompet Tunai default tidak dapat dihapus.
              </p>
            )}
          </section>
        </>
      )}

      {showDeleteConfirmation && wallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-wallet-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface border border-border p-5 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h2
                id="delete-wallet-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Hapus Dompet?
              </h2>
              <p className="text-xs text-neutral-muted leading-relaxed">
                Dompet{" "}
                <span className="font-semibold text-neutral-dark">
                  "{wallet.name}"
                </span>{" "}
                hanya bisa dihapus jika belum memiliki riwayat transaksi.
                Riwayat tidak ikut dihapus.
              </p>
            </div>
            {deleteWalletError && (
              <p className="text-xs font-medium text-danger" role="alert">
                {deleteWalletError}
              </p>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={deletingWallet}
                onClick={() => {
                  setShowDeleteConfirmation(false);
                  setDeleteWalletError("");
                }}
                className="flex-1 rounded-xl border border-border bg-bg py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingWallet}
                onClick={() => {
                  if (deleteWalletError) {
                    setShowDeleteConfirmation(false);
                    setDeleteWalletError("");
                    return;
                  }
                  void handleDeleteWallet();
                }}
                className={`flex-1 rounded-xl py-2.5 text-xs font-semibold text-white disabled:opacity-50 ${
                  deleteWalletError
                    ? "bg-primary hover:bg-primary-hover"
                    : "bg-danger"
                }`}
              >
                {deletingWallet
                  ? "Menghapus..."
                  : deleteWalletError
                    ? "Oke"
                    : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CancelTransactionModal
        open={showCancelModal}
        kindLabel="edit dompet"
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={handleConfirmLeave}
      />
    </div>
  );
}
