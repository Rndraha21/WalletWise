import { useState } from "react";
import { Download, Search } from "lucide-react";
import type { WalletWithBalance } from "../../db";

export type TransactionTypeFilter = "all" | "expense" | "income";

interface TransactionFilterBarProps {
  showTransactionFilters: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  typeFilter: TransactionTypeFilter;
  onTypeFilterChange: (type: TransactionTypeFilter) => void;
  wallets: WalletWithBalance[];
  selectedWalletId: string;
  onWalletChange: (walletId: string) => void;
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  onExport: () => void;
}

export function TransactionFilterBar({
  showTransactionFilters,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  wallets,
  selectedWalletId,
  onWalletChange,
  categories,
  selectedCategory,
  onCategoryChange,
  onExport,
}: TransactionFilterBarProps) {
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showWalletPicker, setShowWalletPicker] = useState(false);
  const selectedWallet = wallets.find(
    (wallet) => wallet.id === selectedWalletId,
  );

  return (
    <div className="space-y-3">
      {showTransactionFilters && (
        <div className="flex items-center gap-2">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-neutral-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari transaksi, merchant, catatan..."
              className="w-full rounded-2xl bg-surface border border-border pl-10 pr-4 py-2.5 text-xs text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={onExport}
            aria-label="Unduh data transaksi"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface border border-border text-neutral-dark hover:bg-bg transition-colors"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden scrollbar-none">
        {showTransactionFilters && (
          <>
            <button
              type="button"
              onClick={() => {
                onTypeFilterChange("all");
                onCategoryChange("all");
                setShowCategoryPicker(false);
                setShowWalletPicker(false);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === "all" && selectedCategory === "all"
                  ? "bg-primary text-white"
                  : "bg-surface border border-border text-neutral-dark"
              }`}
            >
              Semua
            </button>

            <button
              type="button"
              onClick={() => onTypeFilterChange("expense")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === "expense"
                  ? "bg-primary text-white"
                  : "bg-surface border border-border text-neutral-dark"
              }`}
            >
              Pengeluaran
            </button>

            <button
              type="button"
              onClick={() => onTypeFilterChange("income")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === "income"
                  ? "bg-primary text-white"
                  : "bg-surface border border-border text-neutral-dark"
              }`}
            >
              Pemasukan
            </button>

            <button
              type="button"
              onClick={() => {
                setShowWalletPicker(false);
                setShowCategoryPicker((prev) => !prev);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory !== "all"
                  ? "bg-primary text-white"
                  : "bg-surface border border-border text-neutral-dark"
              }`}
            >
              {selectedCategory === "all" ? "Kategori" : selectedCategory}
            </button>
          </>
        )}
        {wallets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowCategoryPicker(false);
              setShowWalletPicker((prev) => !prev);
            }}
            aria-label="Filter dompet"
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              selectedWalletId !== "all"
                ? "bg-primary text-white"
                : "bg-surface border border-border text-neutral-dark"
            }`}
          >
            {selectedWallet?.name ?? "Dompet"}
          </button>
        )}
      </div>

      {showWalletPicker && wallets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-surface border border-border p-3">
          <button
            type="button"
            onClick={() => {
              onWalletChange("all");
              setShowWalletPicker(false);
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              selectedWalletId === "all"
                ? "bg-primary text-white"
                : "bg-bg text-neutral-dark"
            }`}
          >
            Semua Dompet
          </button>
          {wallets.map((wallet) => (
            <button
              key={wallet.id}
              type="button"
              onClick={() => {
                onWalletChange(wallet.id);
                setShowWalletPicker(false);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                selectedWalletId === wallet.id
                  ? "bg-primary text-white"
                  : "bg-bg text-neutral-dark"
              }`}
            >
              {wallet.name}
            </button>
          ))}
        </div>
      )}

      {/* Picker Kategori */}
      {showTransactionFilters &&
        showCategoryPicker &&
        categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-surface border border-border p-3">
          <button
            type="button"
            onClick={() => {
              onCategoryChange("all");
              setShowCategoryPicker(false);
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              selectedCategory === "all"
                ? "bg-primary text-white"
                : "bg-bg text-neutral-dark"
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                onCategoryChange(cat);
                setShowCategoryPicker(false);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                selectedCategory === cat
                  ? "bg-primary text-white"
                  : "bg-bg text-neutral-dark"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
