import { getDb, runTx, type SqlResultSet, type SqliteDb } from "../db/core";
import type { CustomCategoryItem } from "./transactionFormType";

export const CUSTOM_CATEGORIES_STORAGE_KEY = "walletwise_custom_categories_v1";

let cachedCategories: CustomCategoryItem[] | null = null;

function isCustomCategoryItem(value: unknown): value is CustomCategoryItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    (item.kind === "expense" || item.kind === "income")
  );
}

function readStoredCategories(): CustomCategoryItem[] {
  const raw = localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY);
  if (!raw) return [];

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isCustomCategoryItem)) {
    throw new Error("Format data kategori kustom tidak valid.");
  }
  return parsed;
}

function removeLegacyCategories() {
  try {
    localStorage.removeItem(CUSTOM_CATEGORIES_STORAGE_KEY);
  } catch (error) {
    console.error("Gagal menghapus data kategori kustom lama:", error);
  }
}

function readDatabaseCategories(db: SqliteDb): Promise<CustomCategoryItem[]> {
  return new Promise((resolve, reject) => {
    let categories: CustomCategoryItem[] = [];

    db.transaction(
      (tx) => {
        tx.executeSql<CustomCategoryItem>(
          "SELECT id, name, kind FROM custom_categories ORDER BY rowid ASC",
          [],
          (_transaction, result: SqlResultSet<CustomCategoryItem>) => {
            categories = [];
            for (let index = 0; index < result.rows.length; index++) {
              categories.push(result.rows.item(index));
            }
          },
          (_transaction, error) => {
            reject(error);
            return true;
          },
        );
      },
      reject,
      () => resolve(categories),
    );
  });
}

export async function initCustomCategoriesTable(): Promise<void> {
  const db = await getDb();
  if (!db) {
    cachedCategories = readStoredCategories();
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS custom_categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('expense', 'income'))
      )`,
    );
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS custom_categories_migrations (
        id TEXT PRIMARY KEY
      )`,
    );
  });

  const legacyCategories = readStoredCategories();
  cachedCategories = legacyCategories;

  let migrationCompleted = false;
  await new Promise<void>((resolve, reject) => {
    db.transaction(
      (tx) => {
        tx.executeSql(
          "SELECT id FROM custom_categories_migrations WHERE id = ?",
          ["localstorage_to_sqlite_v1"],
          (_transaction, result) => {
            migrationCompleted = result.rows.length > 0;
            if (migrationCompleted) return;

            for (const category of legacyCategories) {
              tx.executeSql(
                `INSERT OR IGNORE INTO custom_categories (id, name, kind)
                 VALUES (?, ?, ?)`,
                [category.id, category.name, category.kind],
              );
            }
            tx.executeSql(
              "INSERT INTO custom_categories_migrations (id) VALUES (?)",
              ["localstorage_to_sqlite_v1"],
            );
          },
          (_transaction, error) => {
            reject(error);
            return true;
          },
        );
      },
      reject,
      resolve,
    );
  });

  cachedCategories = await readDatabaseCategories(db);
  if (localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY) !== null) {
    removeLegacyCategories();
  }
}

export function getCustomCategories(): CustomCategoryItem[] {
  return [...(cachedCategories ?? readStoredCategories())];
}

export async function saveCustomCategories(
  categories: CustomCategoryItem[],
): Promise<void> {
  const db = await getDb();
  if (!db) {
    localStorage.setItem(
      CUSTOM_CATEGORIES_STORAGE_KEY,
      JSON.stringify(categories),
    );
    cachedCategories = [...categories];
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql("DELETE FROM custom_categories");
    for (const category of categories) {
      tx.executeSql(
        `INSERT INTO custom_categories (id, name, kind)
         VALUES (?, ?, ?)`,
        [category.id, category.name, category.kind],
      );
    }
  });

  cachedCategories = [...categories];
  if (localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY) !== null) {
    removeLegacyCategories();
  }
}
