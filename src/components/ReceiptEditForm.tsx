import { X } from "lucide-react";
import type { Transaction, Wallet } from "../db";
import type { ReceiptEditValues } from "../utils/receiptPage";
import { ReceiptEditItemsSection } from "./ReceiptEditItemsSection";
import { ReceiptEditMetaFields } from "./ReceiptEditMetaFields";
import { ReceiptEditSelectors } from "./ReceiptEditSelectors";

interface ReceiptEditFormProps {
  transaction: Transaction;
  values: ReceiptEditValues;
  categoryOptions: string[];
  wallets: Wallet[];
  openDropdown: "category" | "wallet" | null;
  saving: boolean;
  hasInsufficientBalance: boolean;
  error: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  onTypeChange: (type: "income" | "expense") => void;
  onTitleChange: (title: string) => void;
  onAmountChange: (amount: number) => void;
  onAddItem: () => void;
  onRemoveItem: (itemId: string) => void;
  onItemChange: (
    itemId: string,
    field: "name" | "qty" | "price",
    value: string | number,
  ) => void;
  onCategoryChange: (category: string) => void;
  onWalletChange: (walletId: string) => void;
  onToggleDropdown: (dropdown: "category" | "wallet") => void;
  onCloseDropdown: () => void;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  onNoteChange: (note: string) => void;
}

export function ReceiptEditForm({
  transaction,
  values,
  categoryOptions,
  wallets,
  openDropdown,
  saving,
  hasInsufficientBalance,
  error,
  onSubmit,
  onCancel,
  onTypeChange,
  onTitleChange,
  onAmountChange,
  onAddItem,
  onRemoveItem,
  onItemChange,
  onCategoryChange,
  onWalletChange,
  onToggleDropdown,
  onCloseDropdown,
  onDateChange,
  onTimeChange,
  onNoteChange,
}: ReceiptEditFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3.5 text-xs"
    >
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <span className="font-semibold text-sm text-neutral-dark">
          Edit Transaksi
        </span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Batal Edit"
          className="p-1 rounded-lg text-neutral-muted hover:text-neutral-dark"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onTypeChange("expense")}
          className={`py-2 rounded-xl font-semibold border transition-colors ${
            values.type === "expense"
              ? "bg-danger text-white border-danger"
              : "bg-bg text-neutral-muted border-border"
          }`}
        >
          Pengeluaran
        </button>
        <button
          type="button"
          onClick={() => onTypeChange("income")}
          className={`py-2 rounded-xl font-semibold border transition-colors ${
            values.type === "income"
              ? "bg-primary text-white border-primary"
              : "bg-bg text-neutral-muted border-border"
          }`}
        >
          Pemasukan
        </button>
      </div>

      <div className="space-y-1">
        <label className="block font-medium text-neutral-muted">
          Judul / Keterangan
        </label>
        <input
          type="text"
          value={values.title}
          onChange={(event) => onTitleChange(event.target.value)}
          className="w-full rounded-xl bg-bg border border-border px-3 py-2 font-semibold text-neutral-dark focus:outline-none"
        />
      </div>

      <ReceiptEditItemsSection
        items={values.items}
        amount={values.amount}
        onAmountChange={onAmountChange}
        onAddItem={onAddItem}
        onRemoveItem={onRemoveItem}
        onItemChange={onItemChange}
      />

      <ReceiptEditSelectors
        category={values.category}
        categoryOptions={categoryOptions}
        walletId={values.walletId}
        wallets={wallets}
        paymentMethod={transaction.paymentMethod}
        openDropdown={openDropdown}
        onToggleDropdown={onToggleDropdown}
        onCloseDropdown={onCloseDropdown}
        onCategoryChange={onCategoryChange}
        onWalletChange={onWalletChange}
      />

      <ReceiptEditMetaFields
        date={values.date}
        time={values.time}
        note={values.note}
        onDateChange={onDateChange}
        onTimeChange={onTimeChange}
        onNoteChange={onNoteChange}
      />

      {error && <p className="text-xs font-medium text-danger">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl border border-border bg-bg font-semibold text-neutral-dark"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving || hasInsufficientBalance}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover disabled:opacity-50"
        >
          <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </button>
      </div>
    </form>
  );
}
