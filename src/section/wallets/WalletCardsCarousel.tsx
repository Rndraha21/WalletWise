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
  onDetailClick?: (wallet: WalletSummaryItem) => void;
}

export function WalletCardsCarousel({
  wallets,
  selectedWalletId,
  onSelectWallet,
  onAddWallet,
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

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-neutral-muted">
          Dompet{wallets !== null ? ` (${wallets.length})` : ""}
        </span>
        {onAddWallet && (
          <button
            type="button"
            onClick={onAddWallet}
            className="inline-flex items-center gap-1 rounded-xl bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Dompet</span>
          </button>
        )}
      </div>

      {wallets === null ? (
        <div className="min-h-[188px]" aria-hidden="true" />
      ) : wallets.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-border p-4 text-xs text-neutral-muted text-center">
          Belum ada dompet tersimpan.
        </div>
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

              return (
                <div key={wallet.id} className="w-full shrink-0 snap-center">
                  <div className="rounded-2xl bg-primary text-white p-5 space-y-5 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-white/70">
                          {TYPE_LABEL[wallet.type]}
                        </p>
                        <p className="text-sm font-bold truncate">
                          {wallet.name}
                        </p>
                      </div>
                      {wallet.type === "bank" ? (
                        <Landmark className="h-5 w-5 shrink-0 text-white/90" />
                      ) : (
                        <WalletIcon className="h-5 w-5 shrink-0 text-white/90" />
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <p className="text-[10px] uppercase tracking-wider text-white/70">
                        Saldo Saat Ini
                      </p>
                      <p className="text-2xl font-bold tabular-nums">
                        {formatRupiah(wallet.balance)}
                      </p>
                    </div>

                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0 min-h-9">
                        {hasNumber && (
                          <>
                            <p className="text-[10px] uppercase tracking-wider text-white/70">
                              {numberLabel}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold tabular-nums truncate">
                                {number || "-"}
                              </span>
                              {number && (
                                <CopyButton value={number} variant="light" />
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Kanan: lihat detail */}
                      {onDetailClick && (
                        <button
                          type="button"
                          onClick={() => onDetailClick(wallet)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
                        >
                          <span>Lihat Detail</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {walletList.length > 1 && (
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
            </div>
          )}
        </>
      )}
    </section>
  );
}
