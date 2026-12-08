import { useLayoutEffect, useRef } from "react";
import {
  ChevronRight,
  Landmark,
  Plus,
  Wallet as WalletIcon,
} from "lucide-react";
import type { getWalletsWithSummary } from "../../db";
import { formatRupiah } from "../../utils/transactionFormat";
import { CopyButton } from "../../components/CopyButton";

export type WalletSummaryItem = Awaited<
  ReturnType<typeof getWalletsWithSummary>
>[number];

const TYPE_LABEL: Record<WalletSummaryItem["type"], string> = {
  bank: "Bank",
  ewallet: "E-Wallet",
  cash: "Tunai",
};

interface WalletCardsCarouselProps {
  wallets: WalletSummaryItem[] | null;
  selectedWalletId: string;
  onSelectWallet: (walletId: string) => void;
  onAddWallet?: () => void;
  onAddTransaction?: (wallet: WalletSummaryItem) => void;
  onDetailClick?: (wallet: WalletSummaryItem) => void;
}

export function WalletCardsCarousel({
  wallets,
  selectedWalletId,
  onSelectWallet,
  onAddWallet,
  onAddTransaction,
  onDetailClick,
}: WalletCardsCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const walletList = wallets ?? [];
  const selectedIndex = Math.max(
    0,
    walletList.findIndex((w) => w.id === selectedWalletId),
  );

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el || !wallets || !selectedWalletId || !el.clientWidth) return;

    const index = walletList.findIndex(
      (wallet) => wallet.id === selectedWalletId,
    );
    if (index < 0) return;

    const visibleIndex = Math.round(el.scrollLeft / el.clientWidth);
    if (visibleIndex !== index) {
      el.scrollLeft = index * el.clientWidth;
    }
  }, [wallets, walletList, selectedWalletId]);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    const target = walletList[idx];
    if (target && target.id !== selectedWalletId) onSelectWallet(target.id);
  };

  const goTo = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  };

  const addWalletCard = onAddWallet && (
    <button
      type="button"
      onClick={onAddWallet}
      className="flex h-full min-h-47 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
    >
      <Plus className="h-6 w-6" />
      <span>Tambah Dompet</span>
    </button>
  );

  return (
    <section className="space-y-2">
      <p className="text-xs font-semibold text-neutral-muted">
        Dompet{wallets !== null ? ` (${wallets.length})` : ""}
      </p>

      {wallets === null ? (
        <div className="min-h-47" aria-hidden="true" />
      ) : wallets.length === 0 ? (
        (addWalletCard ?? (
          <div className="rounded-2xl bg-surface border border-border p-4 text-xs text-neutral-muted text-center">
            Belum ada dompet tersimpan.
          </div>
        ))
      ) : (
        <>
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none rounded-2xl"
          >
            {walletList.map((wallet) => {
              const hasNumber = wallet.type !== "cash";
              const number = wallet.accountNumber?.trim() || "";
              const numberLabel =
                wallet.type === "bank" ? "No. Rekening" : "No. HP";
              const typeLabel = TYPE_LABEL[wallet.type];
              const showType =
                wallet.name.trim().toLowerCase() !== typeLabel.toLowerCase();
              const Icon = wallet.type === "bank" ? Landmark : WalletIcon;

              return (
                <div key={wallet.id} className="w-full shrink-0 snap-center">
                  <div className="relative flex h-full min-h-47 flex-col gap-4 overflow-hidden rounded-2xl bg-primary p-5 text-white shadow-sm">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-12 -right-10 h-40 w-40 rounded-full bg-white/10"
                    />
                    <Icon
                      aria-hidden="true"
                      className="pointer-events-none absolute right-6 bottom-14 h-20 w-20 -rotate-12 text-white/10"
                    />

                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {showType && (
                          <p className="text-[11px] text-white/70">
                            {typeLabel}
                          </p>
                        )}
                        <p className="text-sm font-bold truncate">
                          {wallet.name}
                        </p>
                      </div>
                      {hasNumber && (
                        <div className="min-w-0 text-right">
                          <p className="text-[11px] text-white/70">
                            {numberLabel}
                          </p>
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-xs font-semibold tabular-nums truncate">
                              {number || "-"}
                            </span>
                            {number && (
                              <CopyButton value={number} variant="light" />
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="relative z-10">
                      <p className="text-[11px] text-white/70">
                        Saldo saat ini
                      </p>
                      <p className="text-2xl font-bold tabular-nums">
                        {formatRupiah(wallet.balance)}
                      </p>
                    </div>

                    <div className="relative z-10 mt-auto flex gap-2">
                      {onAddTransaction && (
                        <button
                          type="button"
                          onClick={() => onAddTransaction(wallet)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-white/90"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah Transaksi</span>
                        </button>
                      )}
                      {onDetailClick && (
                        <button
                          type="button"
                          onClick={() => onDetailClick(wallet)}
                          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/15 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                        >
                          <span>Detail</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {addWalletCard && (
              <div className="w-full shrink-0 snap-center">{addWalletCard}</div>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            {walletList.map((w, i) => (
              <button
                key={w.id}
                type="button"
                aria-label={`Dompet ${w.name}`}
                onClick={() => goTo(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === selectedIndex ? "w-5 bg-primary" : "w-1.5 bg-border"
                }`}
              />
            ))}
            {onAddWallet && (
              <button
                type="button"
                aria-label="Geser ke Tambah Dompet"
                onClick={() => goTo(walletList.length)}
                className="text-primary"
              >
                <Plus className="h-3 w-3" />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
