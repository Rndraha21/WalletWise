import { useState } from "react";
import {
  AcademicCapIcon,
  BanknotesIcon,
  BriefcaseIcon,
  EllipsisHorizontalIcon,
  FilmIcon,
  HeartIcon,
  PlusIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import {
  AcademicCapIcon as AcademicCapSolid,
  BanknotesIcon as BanknotesSolid,
  BriefcaseIcon as BriefcaseSolid,
  EllipsisHorizontalIcon as EllipsisHorizontalSolid,
  FilmIcon as FilmSolid,
  HeartIcon as HeartSolid,
  PlusIcon as PlusSolid,
  ReceiptPercentIcon as ReceiptPercentSolid,
  ShoppingBagIcon as ShoppingBagSolid,
  TruckIcon as TruckSolid,
} from "@heroicons/react/24/solid";
import type { CustomCategoryItem } from "../../utils/transactionFormType";

interface PresetCategory {
  id: string;
  label: string;
  OutlineIcon: typeof TruckIcon;
  SolidIcon: typeof TruckSolid;
}

const EXPENSE_PRIMARY_7: PresetCategory[] = [
  {
    id: "Makanan",
    label: "Makanan",
    OutlineIcon: BanknotesIcon,
    SolidIcon: BanknotesSolid,
  },
  {
    id: "Transport",
    label: "Transport",
    OutlineIcon: TruckIcon,
    SolidIcon: TruckSolid,
  },
  {
    id: "Belanja",
    label: "Belanja",
    OutlineIcon: ShoppingBagIcon,
    SolidIcon: ShoppingBagSolid,
  },
  {
    id: "Tagihan",
    label: "Tagihan",
    OutlineIcon: ReceiptPercentIcon,
    SolidIcon: ReceiptPercentSolid,
  },
  {
    id: "Hiburan",
    label: "Hiburan",
    OutlineIcon: FilmIcon,
    SolidIcon: FilmSolid,
  },
  {
    id: "Kesehatan",
    label: "Kesehatan",
    OutlineIcon: HeartIcon,
    SolidIcon: HeartSolid,
  },
  {
    id: "Pendidikan",
    label: "Pendidikan",
    OutlineIcon: AcademicCapIcon,
    SolidIcon: AcademicCapSolid,
  },
];

const INCOME_PRIMARY_7: PresetCategory[] = [
  {
    id: "Gaji",
    label: "Gaji",
    OutlineIcon: BanknotesIcon,
    SolidIcon: BanknotesSolid,
  },
  {
    id: "Proyek",
    label: "Proyek",
    OutlineIcon: BriefcaseIcon,
    SolidIcon: BriefcaseSolid,
  },
  {
    id: "Bonus",
    label: "Bonus",
    OutlineIcon: ShoppingBagIcon,
    SolidIcon: ShoppingBagSolid,
  },
  {
    id: "Dividen",
    label: "Dividen",
    OutlineIcon: ReceiptPercentIcon,
    SolidIcon: ReceiptPercentSolid,
  },
  {
    id: "Hibah",
    label: "Hibah",
    OutlineIcon: AcademicCapIcon,
    SolidIcon: AcademicCapSolid,
  },
  {
    id: "Refund",
    label: "Refund",
    OutlineIcon: TruckIcon,
    SolidIcon: TruckSolid,
  },
  {
    id: "Komisi",
    label: "Komisi",
    OutlineIcon: FilmIcon,
    SolidIcon: FilmSolid,
  },
];

interface CategoryPickerGridProps {
  kind: "expense" | "income";
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  customCategories: CustomCategoryItem[];
  onAddCustomCategory: (name: string) => void;
}

export function CategoryPickerGrid({
  kind,
  selectedCategory,
  onSelectCategory,
  customCategories,
  onAddCustomCategory,
}: CategoryPickerGridProps) {
  const [expandedOthers, setExpandedOthers] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const primarySeven =
    kind === "expense" ? EXPENSE_PRIMARY_7 : INCOME_PRIMARY_7;
  const filteredCustom = customCategories.filter((c) => c.kind === kind);
  const hasCustomCategories = filteredCustom.length > 0;

  function handleCreateCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    onAddCustomCategory(trimmed);
    onSelectCategory(trimmed);
    setNewCategoryName("");
    setShowAddForm(false);
    setExpandedOthers(true);
  }

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text">Pilih Kategori</h2>
        <span className="text-xs font-medium text-primary">Kategori Utama</span>
      </div>

      {/* Grid 4x2 = tepat 8 slot */}
      <div className="grid grid-cols-4 gap-3">
        {primarySeven.map((cat) => {
          const isSelected = selectedCategory === cat.label;
          const IconComp = isSelected ? cat.SolidIcon : cat.OutlineIcon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.label)}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors border ${
                  isSelected
                    ? "bg-primary text-white border-primary"
                    : "bg-bg text-text border-border hover:border-primary/60"
                }`}
              >
                <IconComp className="w-5 h-5" />
              </span>
              <span
                className={`text-[11px] leading-tight text-center line-clamp-1 ${
                  isSelected
                    ? "font-semibold text-primary"
                    : "text-neutral-muted"
                }`}
              >
                {cat.label}
              </span>
            </button>
          );
        })}

        {/* Slot ke-8: + Tambah jika belum ada custom; Lainnya jika sudah ada custom */}
        {!hasCustomCategories ? (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="flex flex-col items-center gap-1.5"
          >
            <span className="w-12 h-12 rounded-full flex items-center justify-center border border-dashed border-primary bg-primary/10 text-primary hover:bg-primary/15 transition-colors">
              <PlusOutlineOrSolid active={showAddForm} />
            </span>
            <span className="text-[11px] font-semibold text-primary leading-tight text-center">
              Tambah
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setExpandedOthers((prev) => !prev);
              setShowAddForm(false);
            }}
            className="flex flex-col items-center gap-1.5"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
                expandedOthers
                  ? "bg-primary text-white border-primary"
                  : "bg-bg text-text border-border hover:border-primary/60"
              }`}
            >
              {expandedOthers ? (
                <EllipsisHorizontalSolid className="w-5 h-5" />
              ) : (
                <EllipsisHorizontalIcon className="w-5 h-5" />
              )}
            </span>
            <span
              className={`text-[11px] leading-tight text-center ${
                expandedOthers
                  ? "font-semibold text-primary"
                  : "text-neutral-muted"
              }`}
            >
              Lainnya
            </span>
          </button>
        )}
      </div>

      {/* Panel Expandable Kategori Buatan User + Tombol Tambah di dalamnya */}
      {hasCustomCategories && expandedOthers && (
        <div className="pt-3 border-t border-border/70 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-muted">
              Kategori Tambahan Anda
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Tambah
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {filteredCustom.map((custom) => {
              const active = selectedCategory === custom.name;
              return (
                <button
                  key={custom.id}
                  type="button"
                  onClick={() => onSelectCategory(custom.name)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-primary text-white border-primary"
                      : "bg-bg text-text border-border hover:border-primary/60"
                  }`}
                >
                  {custom.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Form Tambah Kategori Baru */}
      {showAddForm && (
        <div className="pt-3 border-t border-border/70 flex items-center gap-2">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // cegah submit form transaksi di luar
                handleCreateCategory();
              }
            }}
            placeholder="Nama kategori baru..."
            className="flex-1 rounded-xl bg-bg border border-border px-3 py-2 text-xs text-text focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={handleCreateCategory}
            className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors"
          >
            Simpan
          </button>
        </div>
      )}
    </section>
  );
}

function PlusOutlineOrSolid({ active }: { active: boolean }) {
  return active ? (
    <PlusSolid className="w-5 h-5" />
  ) : (
    <PlusIcon className="w-5 h-5" />
  );
}
