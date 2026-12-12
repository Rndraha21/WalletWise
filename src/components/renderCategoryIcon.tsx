import {
  AcademicCapIcon,
  BanknotesIcon,
  BriefcaseIcon,
  EllipsisHorizontalIcon,
  FilmIcon,
  HeartIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  TruckIcon,
  CakeIcon,
} from "@heroicons/react/24/outline";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

type HeroIconComponent = typeof TruckIcon;

const EXPENSE_DEFAULT_ICONS: Record<string, HeroIconComponent> = {
  makanan: CakeIcon,
  transport: TruckIcon,
  belanja: ShoppingBagIcon,
  tagihan: ReceiptPercentIcon,
  hiburan: FilmIcon,
  kesehatan: HeartIcon,
  pendidikan: AcademicCapIcon,
  lainnya: EllipsisHorizontalIcon,
};

const INCOME_DEFAULT_ICONS: Record<string, HeroIconComponent> = {
  gaji: BanknotesIcon,
  proyek: BriefcaseIcon,
  bonus: ShoppingBagIcon,
  dividen: ReceiptPercentIcon,
  hibah: AcademicCapIcon,
  refund: TruckIcon,
  komisi: FilmIcon,
  lainnya: EllipsisHorizontalIcon,
};

export function renderCategoryIcon(
  categoryName: string,
  isIncome: boolean,
  isDefault = true,
) {
  const fallback = isIncome ? (
    <ArrowDownLeft className="h-4 w-4" />
  ) : (
    <ArrowUpRight className="h-4 w-4" />
  );

  // Kategori buatan user tidak memakai ikon default bawaan
  if (!isDefault) return fallback;

  const key = categoryName.trim().toLowerCase();
  const Icon = isIncome
    ? INCOME_DEFAULT_ICONS[key]
    : EXPENSE_DEFAULT_ICONS[key];

  return Icon ? <Icon className="h-5 w-5" /> : fallback;
}
