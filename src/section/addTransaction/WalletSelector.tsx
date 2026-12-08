import { useState } from "react";

import { BuildingLibraryIcon } from "@heroicons/react/24/outline";

import { Check, ChevronDown } from "lucide-react";

import type { Wallet } from "../../db";
import { formatRupiah } from "../../utils/transactionFormat";

type WalletWithBalance = Wallet & {
  currentBalance: number;
};

interface WalletSelectorSectionProps {
  wallets: WalletWithBalance[];
  selectedWalletId: string;
  onSelectWallet: (id: string) => void;
  locked?: boolean;
}

export function WalletSelector({
  wallets,
  selectedWalletId,
  onSelectWallet,
  locked = false,
}: WalletSelectorSectionProps) {
  const [openWalletMenu, setOpenWalletMenu] = useState(false);

  const activeWallet = wallets.find((wallet) => wallet.id === selectedWalletId);

  return (
    <div>
      <div className="mb-1.5">
        <label className="text-xs font-semibold text-text">Akun / Dompet</label>
      </div>

      {locked ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <BuildingLibraryIcon className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-text">
                {activeWallet?.name ?? "Dompet tidak ditemukan"}
              </p>
              <p className="text-[10px] text-neutral-muted">
                Dipilih dari halaman Dompet
              </p>
            </div>
          </div>
          {activeWallet && (
            <span className="shrink-0 text-xs font-semibold text-primary">
              {formatRupiah(activeWallet.currentBalance)}
            </span>
          )}
        </div>
      ) : (
      <div className="flex items-center justify-between rounded-xl bg-primary/10 border border-primary/25 px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BuildingLibraryIcon className="w-4 h-4 text-primary shrink-0" />

          <div className="relative w-full">
            <button
              type="button"
              onClick={() => setOpenWalletMenu((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 bg-transparent text-xs font-semibold text-text focus:outline-none"
            >
              <span className="truncate">
                {wallets.length === 0
                  ? "Tunai"
                  : (activeWallet?.name ?? "Pilih Dompet")}
              </span>

              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-neutral-dark transition-transform ${openWalletMenu ? "rotate-180" : ""
                  }`}
              />
            </button>

            {openWalletMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setOpenWalletMenu(false)}
                />

                <div className="absolute left-0 mt-2 w-full min-w-45 max-h-56 overflow-y-auto rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30">
                  {wallets.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWallet("");
                        setOpenWalletMenu(false);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left bg-primary/12 text-primary"
                    >
                      <span>Dompet Default (Tunai)</span>
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  ) : (
                    wallets.map((wallet) => {
                      const isSelected = selectedWalletId === wallet.id;

                      return (
                        <button
                          key={wallet.id}
                          type="button"
                          onClick={() => {
                            onSelectWallet(wallet.id);
                            setOpenWalletMenu(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors ${isSelected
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
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {activeWallet && (
          <span className="text-xs font-semibold text-primary ml-2 shrink-0">
            {formatRupiah(activeWallet.currentBalance)}
          </span>
        )}
      </div>
      )}

    </div>
  );
}
