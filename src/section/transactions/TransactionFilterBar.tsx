import { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown, Download, Search } from "lucide-react";
import { formatMonthLabel } from "../../utils/transactionFormat";

export type TransactionTypeFilter = "all" | "expense" | "income";

interface TransactionFilterBarProps {
  selectedMonth: string;
  monthOptions: string[];
  onMonthChange: (month: string) => void;
  search: string;
  onSearchChange: (val: string) => void;
  typeFilter: TransactionTypeFilter;
  onTypeFilterChange: (type: TransactionTypeFilter) => void;
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  onExport: () => void;
}

export function TransactionFilterBar({
  selectedMonth,
  monthOptions,
  onMonthChange,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  onExport,
}: TransactionFilterBarProps) {
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [openMonthMenu, setOpenMonthMenu] = useState(false);
  const monthMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMonthMenu) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        monthMenuRef.current &&
        !monthMenuRef.current.contains(e.target as Node)
      ) {
        setOpenMonthMenu(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [openMonthMenu]);

  const activeMonthText =
    selectedMonth === "all" ? "Semua Bulan" : formatMonthLabel(selectedMonth);

  return (
    <div className="space-y-3">
      {/* Bar Bulan & Tombol Export */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative" ref={monthMenuRef}>
          <button
            type="button"
            onClick={() => setOpenMonthMenu((prev) => !prev)}
            aria-expanded={openMonthMenu}
            className="inline-flex items-center gap-2 rounded-full bg-surface border border-border px-3.5 py-2 text-xs font-semibold text-neutral-dark hover:bg-bg/70 transition-colors"
          >
            <Calendar className="h-3.5 w-3.5 text-primary" />
            <span>{activeMonthText}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-neutral-muted transition-transform ${
                openMonthMenu ? "rotate-180" : ""
              }`}
            />
          </button>

          {openMonthMenu && (
            <div className="absolute left-0 mt-1.5 w-48 rounded-2xl bg-surface border border-border p-1.5 shadow-lg z-30">
              <button
                type="button"
                onClick={() => {
                  onMonthChange("all");
                  setOpenMonthMenu(false);
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors ${
                  selectedMonth === "all"
                    ? "bg-primary/12 text-primary"
                    : "text-neutral-dark hover:bg-bg"
                }`}
              >
                <span>Semua Bulan</span>
                {selectedMonth === "all" && <Check className="h-3.5 w-3.5" />}
              </button>

              {monthOptions.map((key) => {
                const isSelected = selectedMonth === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onMonthChange(key);
                      setOpenMonthMenu(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors ${
                      isSelected
                        ? "bg-primary/12 text-primary"
                        : "text-neutral-dark hover:bg-bg"
                    }`}
                  >
                    <span>{formatMonthLabel(key)}</span>
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          )}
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

      {/* Search Bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-neutral-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari transaksi, merchant, catatan..."
          className="w-full rounded-2xl bg-surface border border-border pl-10 pr-4 py-2.5 text-xs text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary"
        />
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden scrollbar-none">
        <button
          type="button"
          onClick={() => {
            onTypeFilterChange("all");
            onCategoryChange("all");
            setShowCategoryPicker(false);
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
          onClick={() => setShowCategoryPicker((prev) => !prev)}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
            selectedCategory !== "all"
              ? "bg-primary text-white"
              : "bg-surface border border-border text-neutral-dark"
          }`}
        >
          {selectedCategory === "all" ? "Kategori" : selectedCategory}
        </button>
      </div>

      {/* Picker Kategori */}
      {showCategoryPicker && categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-surface border border-border p-3">
          <button
            type="button"
            onClick={() => {
              onCategoryChange("all");
              setShowCategoryPicker(false);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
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
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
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
