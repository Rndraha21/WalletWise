import { useState } from "react";
import {
  ArrowsUpDownIcon,
  BuildingLibraryIcon,
} from "@heroicons/react/24/outline";
import { Check, ChevronDown } from "lucide-react";
import type { Wallet } from "../../db";
import { formatThousands, parseDigits } from "./TransactionAmount";

type WalletOption = Wallet & { currentBalance: number };

interface TransferWalletSectionProps {
  wallets: WalletOption[];
  sourceWalletId: string;
  targetWalletId: string;
  adminFee: number;
  onChangeSourceWallet: (id: string) => void;
  onChangeTargetWallet: (id: string) => void;
  onSwapWallets: () => void;
  onChangeAdminFee: (fee: number) => void;
  lockSourceWallet?: boolean;
}

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Math.max(0, val))
    .replace(/\u00a0/g, "");
}

export function TransferWalletSection({
  wallets,
  sourceWalletId,
  targetWalletId,
  adminFee,
  onChangeSourceWallet,
  onChangeTargetWallet,
  onSwapWallets,
  onChangeAdminFee,
  lockSourceWallet = false,
}: TransferWalletSectionProps) {
  const [openMenu, setOpenMenu] = useState<"source" | "target" | null>(null);

  const sourceWallet = wallets.find((w) => w.id === sourceWalletId);
  const targetWallet = wallets.find((w) => w.id === targetWalletId);

  function renderWalletDropdown(
    kind: "source" | "target",
    selectedId: string,
    onSelect: (id: string) => void,
    excludedWalletId?: string,
  ) {
    const activeWallet = wallets.find((w) => w.id === selectedId);
    const availableWallets = excludedWalletId
      ? wallets.filter((wallet) => wallet.id !== excludedWalletId)
      : wallets;
    const isOpen = openMenu === kind;

    return (
      <div className="relative w-full">
        <button
          type="button"
          onClick={() => setOpenMenu((prev) => (prev === kind ? null : kind))}
          className="w-full flex items-center justify-between gap-2 bg-transparent text-sm font-semibold text-neutral-dark focus:outline-none"
        >
          <span className="truncate">
            {wallets.length === 0
              ? "Tunai"
              : (activeWallet?.name ?? "Pilih Dompet")}
          </span>

          <ChevronDown
            className={`h-4 w-4 shrink-0 text-neutral-dark transition-transform ${isOpen ? "rotate-180" : ""
              }`}
          />
        </button>

        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setOpenMenu(null)}
            />

            <div className="absolute left-0 mt-2 w-full min-w-45 max-h-56 overflow-y-auto rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30">
              {wallets.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelect("");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left bg-primary/12 text-primary"
                >
                  <span>Dompet Default (Tunai)</span>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                </button>
              ) : availableWallets.length === 0 ? (
                <p className="px-3 py-2 text-xs text-neutral-muted">
                  Tidak ada dompet tujuan.
                </p>
              ) : (
                availableWallets.map((wallet) => {
                  const isSelected = selectedId === wallet.id;

                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      onClick={() => {
                        onSelect(wallet.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors ${isSelected
                          ? "bg-primary/12 text-primary"
                          : "text-neutral-dark hover:bg-bg"
                        }`}
                    >
                      <span className="truncate">{wallet.name}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-3">
      {/* Dari Sumber */}
      <div className="rounded-2xl bg-primary/8 border border-primary/20 p-3.5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center text-primary shrink-0">
          <BuildingLibraryIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-muted mb-0.5">
            <span>Dari Sumber</span>
          </div>
          {lockSourceWallet ? (
            <p className="truncate text-sm font-semibold text-neutral-dark">
              {sourceWallet?.name ?? "Dompet tidak ditemukan"}
            </p>
          ) : (
            renderWalletDropdown("source", sourceWalletId, onChangeSourceWallet)
          )}
          <p className="text-xs text-neutral-muted mt-0.5">
            Saldo: {formatRp(sourceWallet?.currentBalance ?? 0)}
          </p>
        </div>
      </div>

      {/* Tombol Tukar */}
      <div className="relative flex items-center justify-center my-1">
        <div className="w-full border-t border-border/70" />
        {!lockSourceWallet && (
          <button
            type="button"
            onClick={onSwapWallets}
            aria-label="Tukar Dompet Sumber dan Tujuan"
            className="absolute w-10 h-10 rounded-full bg-primary hover:bg-primary-hover text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            <ArrowsUpDownIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tujuan Penerima */}
      <div className="rounded-2xl bg-primary/8 border border-primary/20 p-3.5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center text-primary shrink-0">
          <BuildingLibraryIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-muted mb-0.5">
            <span>Tujuan Penerima</span>
          </div>
          {renderWalletDropdown(
            "target",
            targetWalletId,
            onChangeTargetWallet,
            lockSourceWallet ? sourceWalletId : undefined,
          )}
          <p className="text-xs text-neutral-muted mt-0.5">
            Saldo saat ini: {formatRp(targetWallet?.currentBalance ?? 0)}
          </p>
        </div>
      </div>

      {/* Biaya Admin */}
      <div className="pt-1 space-y-1.5">
        <label className="block text-xs font-medium text-neutral-muted">
          Biaya Admin (opsional)
        </label>
        <div className="flex items-center gap-2 rounded-xl bg-bg border border-border px-3 py-2">
          <span className="text-xs font-semibold text-neutral-muted">Rp</span>
          <input
            type="text"
            inputMode="numeric"
            min={0}
            step={500}
            value={formatThousands(adminFee)}
            placeholder="0 (Gratis)"
            onChange={(e) => onChangeAdminFee(parseDigits(e.target.value) || 0)}
            className="w-full bg-transparent text-sm font-semibold text-neutral-dark focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
