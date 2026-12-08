import type { CustomCategoryItem } from "./transactionFormType";

export type TransactionCategoryKind = "income" | "expense";

export interface TransactionCategoryOption {
  id: string;
  name: string;
  kind: TransactionCategoryKind;
}

export const DEFAULT_CATEGORY_IDS = {
  expense: {
    food: "a1000000-0000-4000-8000-000000000001",
    transport: "a1000000-0000-4000-8000-000000000002",
    shopping: "a1000000-0000-4000-8000-000000000003",
    bills: "a1000000-0000-4000-8000-000000000004",
    entertainment: "a1000000-0000-4000-8000-000000000005",
    health: "a1000000-0000-4000-8000-000000000006",
    education: "a1000000-0000-4000-8000-000000000007",
  },
  income: {
    salary: "a1000000-0000-4000-8000-000000000008",
    project: "a1000000-0000-4000-8000-000000000009",
    bonus: "a1000000-0000-4000-8000-000000000010",
    dividends: "a1000000-0000-4000-8000-000000000011",
    grants: "a1000000-0000-4000-8000-000000000012",
    refund: "a1000000-0000-4000-8000-000000000013",
    commission: "a1000000-0000-4000-8000-000000000014",
  },
} as const;

export const SYSTEM_CATEGORY_IDS = {
  transfer: "b2000000-0000-4000-8000-000000000001",
  transferFee: "b2000000-0000-4000-8000-000000000002",
  debtDisbursement: "b2000000-0000-4000-8000-000000000003",
  debtOriginationFee: "b2000000-0000-4000-8000-000000000004",
  debtRepayment: "b2000000-0000-4000-8000-000000000005",
} as const;

export function createCategoryId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

const DEFAULT_CATEGORIES: TransactionCategoryOption[] = [
  {
    id: DEFAULT_CATEGORY_IDS.expense.food,
    name: "Makanan",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.transport,
    name: "Transport",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.shopping,
    name: "Belanja",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.bills,
    name: "Tagihan",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.entertainment,
    name: "Hiburan",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.health,
    name: "Kesehatan",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.expense.education,
    name: "Pendidikan",
    kind: "expense",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.salary,
    name: "Gaji",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.project,
    name: "Proyek",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.bonus,
    name: "Bonus",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.dividends,
    name: "Dividen",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.grants,
    name: "Hibah",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.refund,
    name: "Refund",
    kind: "income",
  },
  {
    id: DEFAULT_CATEGORY_IDS.income.commission,
    name: "Komisi",
    kind: "income",
  },
];

export function getDefaultCategory(
  name: string,
  kind: TransactionCategoryKind,
) {
  const normalizedName = name.trim().toLowerCase();
  return DEFAULT_CATEGORIES.find(
    (category) =>
      category.kind === kind &&
      category.name.toLowerCase() === normalizedName,
  );
}

export function getTransactionCategories(
  kind: TransactionCategoryKind,
  customCategories: CustomCategoryItem[],
) {
  return [
    ...DEFAULT_CATEGORIES.filter((category) => category.kind === kind),
    ...customCategories.filter((category) => category.kind === kind),
  ];
}

export function getTransactionCategoryId(
  name: string,
  kind: TransactionCategoryKind,
  customCategories: CustomCategoryItem[],
) {
  const normalizedName = name.trim().toLowerCase();
  const defaultCategory = getDefaultCategory(name, kind);
  if (defaultCategory) return defaultCategory.id;

  const customCategory = customCategories.find(
    (category) =>
      category.kind === kind &&
      category.name.trim().toLowerCase() === normalizedName,
  );
  if (customCategory) return customCategory.id;

  if (name === "Transfer") return SYSTEM_CATEGORY_IDS.transfer;
  if (kind === "expense" && name === "Biaya Admin") {
    return SYSTEM_CATEGORY_IDS.transferFee;
  }
  if (kind === "income" && name === "Pencairan Utang") {
    return SYSTEM_CATEGORY_IDS.debtDisbursement;
  }
  if (kind === "expense" && name === "Biaya Pinjaman") {
    return SYSTEM_CATEGORY_IDS.debtOriginationFee;
  }
  if (kind === "expense" && name === "Pembayaran Utang") {
    return SYSTEM_CATEGORY_IDS.debtRepayment;
  }

  return null;
}

export function getTransactionCategoryName(
  categoryId: string,
  customCategories: CustomCategoryItem[],
) {
  const defaultCategory = DEFAULT_CATEGORIES.find(
    (category) => category.id === categoryId,
  );
  if (defaultCategory) return defaultCategory.name;

  const customCategory = customCategories.find(
    (category) => category.id === categoryId,
  );
  if (customCategory) return customCategory.name;

  const systemCategoryNames: Record<string, string> = {
    [SYSTEM_CATEGORY_IDS.transfer]: "Transfer",
    [SYSTEM_CATEGORY_IDS.transferFee]: "Biaya Admin",
    [SYSTEM_CATEGORY_IDS.debtDisbursement]: "Pencairan Utang",
    [SYSTEM_CATEGORY_IDS.debtOriginationFee]: "Biaya Pinjaman",
    [SYSTEM_CATEGORY_IDS.debtRepayment]: "Pembayaran Utang",
  };
  return systemCategoryNames[categoryId];
}
