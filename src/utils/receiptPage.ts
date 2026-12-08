import type {
  Transaction,
  TransactionItem,
  WalletWithBalance,
} from "../db";
import type { CustomCategoryItem } from "./transactionFormType";

export interface ReceiptEditValues {
  title: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  walletId: string;
  date: string;
  time: string;
  note: string;
  items: TransactionItem[];
}

export interface NormalizedReceiptEdit {
  title: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  walletId: string;
  note: string;
  createdAt: string;
  items: TransactionItem[];
}

const EXPENSE_CATEGORIES = [
  "Makanan",
  "Transport",
  "Belanja",
  "Tagihan",
  "Hiburan",
  "Kesehatan",
  "Pendidikan",
  "Biaya Admin",
];
const INCOME_CATEGORIES = [
  "Gaji",
  "Proyek",
  "Bonus",
  "Dividen",
  "Hibah",
  "Refund",
  "Komisi",
];

export function formatReceiptDateTime(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

function toLocalDateInput(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalTimeInput(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;
}

export function getReceiptEditValues(transaction: Transaction): ReceiptEditValues {
  return {
    title: transaction.title,
    amount: transaction.amount,
    type: transaction.type,
    category: transaction.category || "",
    walletId: transaction.walletId || "",
    date: toLocalDateInput(transaction.createdAt),
    time: toLocalTimeInput(transaction.createdAt),
    note: transaction.note || "",
    items: (transaction.items ?? []).map((item) => ({
      ...item,
      subtotal: item.subtotal ?? item.qty * item.price,
    })),
  };
}

export function getReceiptCategoryOptions(
  transactions: Transaction[],
  type: ReceiptEditValues["type"],
  transaction: Transaction | null,
  activeCategory: string,
  customCategories: CustomCategoryItem[] = [],
): string[] {
  const categoriesForType = transactions
    .filter((item) => item.type === type)
    .map((item) => item.category?.trim())
    .filter((category): category is string => Boolean(category));

  const presetCategories =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const customCategoriesForType = customCategories
    .filter((category) => category.kind === type)
    .map((category) => category.name.trim())
    .filter(Boolean);

  const currentCategory =
    transaction?.type === type && transaction.category?.trim()
      ? [transaction.category.trim()]
      : [];
  const editedCategory = activeCategory.trim() ? [activeCategory.trim()] : [];

  return Array.from(
    new Set([
      ...presetCategories,
      ...customCategoriesForType,
      ...categoriesForType,
      ...currentCategory,
      ...editedCategory,
    ]),
  );
}

export function getReceiptCategoryForType(
  nextType: ReceiptEditValues["type"],
  transactions: Transaction[],
  transaction: Transaction | null,
  currentCategory: string,
): string {
  const categoriesForType = transactions
    .filter((item) => item.type === nextType)
    .map((item) => item.category?.trim())
    .filter((category): category is string => Boolean(category));

  if (transaction?.type === nextType && transaction.category?.trim()) {
    return transaction.category.trim();
  }
  if (categoriesForType.includes(currentCategory)) return currentCategory;

  return (
    categoriesForType[0] ??
    (nextType === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
  );
}

export function getReceiptWalletAvailableBalance(
  transaction: Transaction,
  wallet: WalletWithBalance,
): number {
  const existingTransactionImpact =
    wallet.id !== transaction.walletId
      ? 0
      : transaction.type === "income"
        ? transaction.amount
        : -transaction.amount;
  return wallet.balance - existingTransactionImpact;
}

export function createReceiptItem(transactionId: string): TransactionItem {
  return {
    id: crypto.randomUUID
      ? crypto.randomUUID()
      : `item-${Date.now()}-${Math.random()}`,
    transactionId,
    name: "",
    qty: 1,
    price: 0,
    subtotal: 0,
  };
}

export function updateReceiptItems(
  items: TransactionItem[],
  itemId: string,
  field: "name" | "qty" | "price",
  value: string | number,
): TransactionItem[] {
  return items.map((item) => {
    if (item.id !== itemId) return item;
    if (field === "name") return { ...item, name: String(value) };

    const qty =
      field === "qty" ? Math.max(1, Math.round(Number(value) || 1)) : item.qty;
    const price =
      field === "price"
        ? Math.max(0, Math.round(Number(value) || 0))
        : item.price;

    return { ...item, qty, price, subtotal: qty * price };
  });
}

export function normalizeReceiptEdit(
  values: ReceiptEditValues,
): { error: string } | { value: NormalizedReceiptEdit } {
  const title = values.title.trim();
  if (values.items.some((item) => !item.name.trim())) {
    return { error: "Nama item tidak boleh kosong." };
  }
  if (!title) return { error: "Judul transaksi wajib diisi." };

  const items = values.items.map((item) => {
    const qty = Math.max(1, Math.round(item.qty) || 1);
    const price = Math.max(0, Math.round(item.price) || 0);
    return {
      ...item,
      name: item.name.trim(),
      qty,
      price,
      subtotal: qty * price,
    };
  });

  const amount =
    items.length > 0
      ? items.reduce((sum, item) => sum + item.subtotal, 0)
      : Math.max(0, Math.round(values.amount) || 0);
  if (amount <= 0) return { error: "Nominal harus lebih dari 0." };

  const date = new Date(`${values.date}T${values.time || "00:00"}:00`);
  if (!values.date || Number.isNaN(date.getTime())) {
    return { error: "Tanggal atau jam tidak valid." };
  }

  return {
    value: {
      title,
      amount,
      type: values.type,
      category: values.category.trim(),
      walletId: values.walletId,
      note: values.note.trim(),
      createdAt: date.toISOString(),
      items,
    },
  };
}
