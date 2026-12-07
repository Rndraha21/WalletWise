import { Check, ChevronDown } from "lucide-react";
import type { Wallet } from "../db";

interface ReceiptEditSelectorsProps {
  category: string;
  categoryOptions: string[];
  walletId: string;
  wallets: Wallet[];
  paymentMethod: string;
  openDropdown: "category" | "wallet" | null;
  onToggleDropdown: (dropdown: "category" | "wallet") => void;
  onCloseDropdown: () => void;
  onCategoryChange: (category: string) => void;
  onWalletChange: (walletId: string) => void;
}

export function ReceiptEditSelectors({
  category,
  categoryOptions,
  walletId,
  wallets,
  paymentMethod,
  openDropdown,
  onToggleDropdown,
  onCloseDropdown,
  onCategoryChange,
  onWalletChange,
}: ReceiptEditSelectorsProps) {
  const activeWallet = wallets.find((wallet) => wallet.id === walletId);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="space-y-1 relative">
        <label className="block font-medium text-neutral-muted">Kategori</label>
        <button
          type="button"
          onClick={() => onToggleDropdown("category")}
          className="w-full flex items-center justify-between gap-2 rounded-xl bg-bg border border-border px-2.5 py-2 text-xs font-semibold text-neutral-dark focus:outline-none"
        >
          <span className="truncate">{category || "Pilih"}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-neutral-muted transition-transform ${
              openDropdown === "category" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openDropdown === "category" && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={onCloseDropdown}
            />
            <div className="absolute left-0 mt-1.5 scrollbar-none w-full max-h-52 overflow-y-auto rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30">
              {categoryOptions.map((option) => {
                const isSelected = category === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onCategoryChange(option)}
                    className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-left transition-colors ${
                      isSelected
                        ? "bg-primary/12 text-primary"
                        : "text-neutral-dark hover:bg-bg"
                    }`}
                  >
                    <span className="truncate">{option}</span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="space-y-1 relative">
        <label className="block font-medium text-neutral-muted">Dompet</label>
        <button
          type="button"
          onClick={() => onToggleDropdown("wallet")}
          className="w-full flex items-center justify-between gap-2 rounded-xl bg-bg border border-border px-2.5 py-2 text-xs font-semibold text-neutral-dark focus:outline-none"
        >
          <span className="truncate">
            {activeWallet?.name || paymentMethod || "Pilih Dompet"}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-neutral-muted transition-transform ${
              openDropdown === "wallet" ? "rotate-180" : ""
            }`}
          />
        </button>

        {openDropdown === "wallet" && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={onCloseDropdown}
            />
            <div className="absolute right-0 mt-1.5 scrollbar-none w-full min-w-40 max-h-52 overflow-y-auto rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30">
              {wallets.map((wallet) => {
                const isSelected = walletId === wallet.id;
                return (
                  <button
                    key={wallet.id}
                    type="button"
                    onClick={() => onWalletChange(wallet.id)}
                    className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-left transition-colors ${
                      isSelected
                        ? "bg-primary/12 text-primary"
                        : "text-neutral-dark hover:bg-bg"
                    }`}
                  >
                    <span className="truncate">{wallet.name}</span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
