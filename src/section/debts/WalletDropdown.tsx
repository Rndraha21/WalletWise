import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { WalletWithBalance } from "../../db";
import { formatRupiah } from "../../utils/transactionFormat";

interface WalletDropdownProps {
  wallets: WalletWithBalance[];
  value: string;
  onChange: (walletId: string) => void;
  label: string;
  optional?: boolean;
}

export function WalletDropdown({
  wallets,
  value,
  onChange,
  label,
  optional = false,
}: WalletDropdownProps) {
  const [open, setOpen] = useState(false);
  const selected = wallets.find((wallet) => wallet.id === value);
  const noWalletLabel = "Tidak dicatat di dompet";

  function choose(walletId: string) {
    onChange(walletId);
    setOpen(false);
  }

  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-neutral-dark">
        {label} {!optional && <span className="text-danger">*</span>}
      </label>
      <div className="relative">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="w-full flex items-center justify-between rounded-xl bg-bg border border-border px-3 py-2.5 text-xs font-semibold text-neutral-dark focus:outline-none focus:border-primary"
        >
          <span className="truncate">
            {selected ? `${selected.name} · ${formatRupiah(selected.balance)}` : noWalletLabel}
          </span>
          <ChevronDown
            className={`ml-2 h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <>
            <button
              type="button"
              aria-label="Tutup pilihan dompet"
              className="fixed inset-0 z-20 cursor-default"
              onClick={() => setOpen(false)}
            />
            <div
              role="listbox"
              className="absolute left-0 mt-1.5 w-full max-h-56 overflow-y-auto rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30"
            >
              {optional && (
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  onClick={() => choose("")}
                  className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-neutral-dark hover:bg-bg"
                >
                  <span>{noWalletLabel}</span>
                  {!value && <Check className="h-4 w-4 text-primary" />}
                </button>
              )}
              {wallets.map((wallet) => (
                <button
                  key={wallet.id}
                  type="button"
                  role="option"
                  aria-selected={wallet.id === value}
                  onClick={() => choose(wallet.id)}
                  className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-neutral-dark hover:bg-bg"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {wallet.name}
                    </span>
                    <span className="block text-[10px] text-neutral-muted">
                      Saldo {formatRupiah(wallet.balance)}
                    </span>
                  </span>
                  {wallet.id === value && (
                    <Check className="ml-2 h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              ))}
              {wallets.length === 0 && (
                <p className="px-3 py-2.5 text-xs text-neutral-muted">
                  Belum ada dompet yang tersedia.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
