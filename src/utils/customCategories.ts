import type { CustomCategoryItem } from "./transactionFormType";

export const CUSTOM_CATEGORIES_STORAGE_KEY = "walletwise_custom_categories_v1";

function isCustomCategoryItem(value: unknown): value is CustomCategoryItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    (item.kind === "expense" || item.kind === "income")
  );
}

export function getCustomCategories(): CustomCategoryItem[] {
  const raw = localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY);
  if (!raw) return [];

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isCustomCategoryItem)) {
    throw new Error("Format data kategori kustom tidak valid.");
  }
  return parsed;
}

export function saveCustomCategories(categories: CustomCategoryItem[]): void {
  localStorage.setItem(
    CUSTOM_CATEGORIES_STORAGE_KEY,
    JSON.stringify(categories),
  );
}
