import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";
import { insertWallet, type Wallet } from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { invalidateDataCache } from "../utils/dataCache";
import { navigateBackOrFallback } from "../utils/navigation";
import { formatThousands } from "../section/addTransaction/TransactionAmount";

const WALLET_TYPES: { value: Wallet["type"]; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "cash", label: "Tunai" },
];

export function AddWalletPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [type, setType] = useState<Wallet["type"]>("bank");
  const [isTypeMenuOpen, setIsTypeMenuOpen] = useState(false);
  const [initialBalance, setInitialBalance] = useState("0");
  const [nameTouched, setNameTouched] = useState(false);
  const [balanceTouched, setBalanceTouched] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);

  const parsedInitialBalance = Number(initialBalance);
  const isNameValid = name.trim().length > 0;
  const isTypeValid = WALLET_TYPES.some((option) => option.value === type);
  const isInitialBalanceValid =
    initialBalance.trim().length > 0 &&
    Number.isSafeInteger(parsedInitialBalance) &&
    parsedInitialBalance >= 0;
  const isFormValid = isNameValid && isTypeValid && isInitialBalanceValid;
  const hasUnsavedChanges = Boolean(
    name.trim() ||
      type !== "bank" ||
      initialBalance !== "0" ||
      accountName.trim() ||
      accountNumber.trim(),
  );

  useUnsavedBackGuard({
    when: hasUnsavedChanges || saving,
    onAttemptLeave: () => {
      if (!saving) setShowCancelModal(true);
    },
  });

  function handleLeavePage() {
    setShowCancelModal(false);
    navigateBackOrFallback(navigate, "/wallets");
  }

  function handleBackRequest() {
    if (saving) return;
    if (hasUnsavedChanges) {
      setShowCancelModal(true);
      return;
    }
    handleLeavePage();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!isFormValid) {
      setNameTouched(true);
      setBalanceTouched(true);
      return;
    }

    setSaving(true);
    setError("");

    const wallet: Wallet = {
      id: crypto.randomUUID ? crypto.randomUUID() : `wallet-${Date.now()}`,
      name: name.trim(),
      type,
      initialBalance: parsedInitialBalance,
      createdAt: new Date().toISOString(),
      accountName: accountName.trim().toUpperCase() || null,
      accountNumber: accountNumber.trim() || null,
    };

    try {
      await insertWallet(wallet);
      invalidateDataCache();
      navigate("/wallets", { replace: true });
    } catch (err) {
      console.error("Gagal membuat dompet:", err);
      setError("Gagal membuat dompet. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const accountNumberLabel =
    type === "bank"
      ? "Nomor rekening"
      : type === "ewallet"
        ? "Nomor HP / ID akun"
        : "Nomor akun";

  return (
    <div className="h-auto bg-bg space-y-4">
      <PageBackHeader
        title="Tambah Dompet"
        onBack={handleBackRequest}
      />

      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-4"
      >
        <div className="space-y-1">
          <label
            htmlFor="wallet-name"
            className="block text-xs font-semibold text-neutral-dark"
          >
            Nama dompet <span className="text-danger">*</span>
          </label>
          <input
            id="wallet-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setNameTouched(true)}
            placeholder="Contoh: BCA, GoPay"
            aria-invalid={nameTouched && !isNameValid}
            aria-describedby={
              nameTouched && !isNameValid ? "wallet-name-error" : undefined
            }
            className={`w-full rounded-xl bg-bg border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary ${
              nameTouched && !isNameValid ? "border-danger" : "border-border"
            }`}
          />
          {nameTouched && !isNameValid && (
            <p id="wallet-name-error" className="text-[11px] text-danger">
              Nama dompet wajib diisi.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="wallet-type"
            className="block text-xs font-semibold text-neutral-dark"
          >
            Tipe dompet <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <button
              id="wallet-type"
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isTypeMenuOpen}
              aria-required="true"
              onClick={() => setIsTypeMenuOpen((open) => !open)}
              className="w-full flex items-center justify-between rounded-xl bg-bg border border-border px-3 py-2.5 text-xs font-semibold text-neutral-dark focus:outline-none focus:border-primary"
            >
              <span>
                {WALLET_TYPES.find((option) => option.value === type)?.label}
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
                    const isSelected = type === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setType(option.value);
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
            htmlFor="wallet-initial-balance"
            className="block text-xs font-semibold text-neutral-dark"
          >
            Saldo awal <span className="text-danger">*</span>
          </label>
          <input
            id="wallet-initial-balance"
            type="text"
            value={
              initialBalance === ""
                ? ""
                : formatThousands(parsedInitialBalance) || "0"
            }
            onChange={(event) =>
              setInitialBalance(event.target.value.replace(/\D/g, ""))
            }
            onBlur={() => setBalanceTouched(true)}
            inputMode="numeric"
            aria-invalid={balanceTouched && !isInitialBalanceValid}
            aria-describedby={
              balanceTouched && !isInitialBalanceValid
                ? "wallet-balance-error"
                : undefined
            }
            className={`w-full rounded-xl bg-bg border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary ${
              balanceTouched && !isInitialBalanceValid
                ? "border-danger"
                : "border-border"
            }`}
          />
          {balanceTouched && !isInitialBalanceValid && (
            <p id="wallet-balance-error" className="text-[11px] text-danger">
              Saldo awal wajib berupa angka bulat minimal 0.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="wallet-account-name"
            className="block text-xs font-semibold text-neutral-dark"
          >
            Nama pemilik / akun{" "}
            <span className="font-normal text-neutral-muted">(opsional)</span>
          </label>
          <input
            id="wallet-account-name"
            type="text"
            value={accountName}
            onChange={(event) =>
              setAccountName(event.target.value.toUpperCase())
            }
            placeholder="Nama pemilik rekening atau akun"
            className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="wallet-account-number"
            className="block text-xs font-semibold text-neutral-dark"
          >
            {accountNumberLabel}{" "}
            <span className="font-normal text-neutral-muted">(opsional)</span>
          </label>
          <input
            id="wallet-account-number"
            type="text"
            inputMode={type === "cash" ? "text" : "numeric"}
            value={accountNumber}
            onChange={(event) => setAccountNumber(event.target.value)}
            placeholder="Nomor rekening, HP, atau ID akun"
            className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleBackRequest}
            disabled={saving}
            className="rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || !isFormValid}
            className="rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan Dompet"}
          </button>
        </div>
      </form>

      <CancelTransactionModal
        open={showCancelModal}
        kindLabel="dompet baru"
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={handleLeavePage}
      />
    </div>
  );
}
