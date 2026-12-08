import { getDb, runTx, type SqlResultSet } from "./core";

export interface BudgetCategoryLimit {
  categoryId: string;
  limitAmount: number;
}

export interface MonthlyBudget {
  month: string;
  totalLimit: number;
  categoryLimits: BudgetCategoryLimit[];
}

interface MonthlyBudgetRow {
  totalLimit: number;
}

const BUDGETS_FALLBACK_KEY = "walletwise_monthly_budgets_v1";

function validateBudget(budget: MonthlyBudget) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(budget.month)) {
    throw new Error("Bulan budget tidak valid.");
  }
  if (!Number.isSafeInteger(budget.totalLimit) || budget.totalLimit < 0) {
    throw new Error("Batas total budget tidak valid.");
  }
  if (
    budget.categoryLimits.some(
      (item) =>
        !item.categoryId.trim() ||
        !Number.isSafeInteger(item.limitAmount) ||
        item.limitAmount <= 0,
    )
  ) {
    throw new Error("Batas kategori budget harus lebih dari nol.");
  }
  if (
    new Set(budget.categoryLimits.map((item) => item.categoryId)).size !==
    budget.categoryLimits.length
  ) {
    throw new Error("Kategori budget tidak boleh berulang.");
  }
}

function readFallbackBudgets(): MonthlyBudget[] {
  const raw = localStorage.getItem(BUDGETS_FALLBACK_KEY);
  return raw ? (JSON.parse(raw) as MonthlyBudget[]) : [];
}

function normalizeBudget(budget: MonthlyBudget): MonthlyBudget {
  const minimumTotal = budget.categoryLimits.reduce(
    (total, item) => total + item.limitAmount,
    0,
  );
  return {
    ...budget,
    totalLimit: Math.max(budget.totalLimit, minimumTotal),
  };
}

export async function initBudgetsTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS monthly_budgets (
        month TEXT PRIMARY KEY,
        totalLimit INTEGER NOT NULL
      )`,
    );
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS budget_category_limits (
        month TEXT NOT NULL,
        categoryId TEXT NOT NULL,
        limitAmount INTEGER NOT NULL,
        PRIMARY KEY (month, categoryId)
      )`,
    );
  });
}

export async function getMonthlyBudget(
  month: string,
): Promise<MonthlyBudget | null> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Bulan budget tidak valid.");
  }

  const db = await getDb();
  if (!db) {
    const budget = readFallbackBudgets().find(
      (item) => item.month === month,
    );
    return budget ? normalizeBudget(budget) : null;
  }

  const queryResult: {
    budget: MonthlyBudgetRow | null;
    categoryLimits: BudgetCategoryLimit[];
  } = {
    budget: null,
    categoryLimits: [],
  };

  await runTx(db, (tx) => {
    tx.executeSql<MonthlyBudgetRow>(
      "SELECT totalLimit FROM monthly_budgets WHERE month = ?",
      [month],
      (_, rows: SqlResultSet<MonthlyBudgetRow>) => {
        if (rows.rows.length > 0) {
          queryResult.budget = rows.rows.item(0);
        }
      },
      (_, error) => {
        console.error("Gagal membaca budget bulanan:", error);
        return false;
      },
    );
    tx.executeSql<BudgetCategoryLimit>(
      "SELECT categoryId, limitAmount FROM budget_category_limits WHERE month = ?",
      [month],
      (_, rows: SqlResultSet<BudgetCategoryLimit>) => {
        const categoryRows: BudgetCategoryLimit[] = [];
        for (let index = 0; index < rows.rows.length; index += 1) {
          categoryRows.push(rows.rows.item(index));
        }
        queryResult.categoryLimits = categoryRows;
      },
      (_, error) => {
        console.error("Gagal membaca batas kategori budget:", error);
        return false;
      },
    );
  });

  if (!queryResult.budget) return null;
  return normalizeBudget({
    month,
    totalLimit: queryResult.budget.totalLimit,
    categoryLimits: queryResult.categoryLimits,
  });
}

export async function saveMonthlyBudget(budget: MonthlyBudget): Promise<void> {
  const normalizedBudget = normalizeBudget(budget);
  validateBudget(normalizedBudget);

  const db = await getDb();
  if (!db) {
    const budgets = readFallbackBudgets().filter(
      (existing) => existing.month !== normalizedBudget.month,
    );
    localStorage.setItem(
      BUDGETS_FALLBACK_KEY,
      JSON.stringify([...budgets, normalizedBudget]),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `INSERT OR REPLACE INTO monthly_budgets (month, totalLimit)
       VALUES (?, ?)`,
      [normalizedBudget.month, normalizedBudget.totalLimit],
    );
    tx.executeSql("DELETE FROM budget_category_limits WHERE month = ?", [
      normalizedBudget.month,
    ]);

    for (const item of normalizedBudget.categoryLimits) {
      tx.executeSql(
        `INSERT INTO budget_category_limits (month, categoryId, limitAmount)
         VALUES (?, ?, ?)`,
        [normalizedBudget.month, item.categoryId, item.limitAmount],
      );
    }
  });
}

export async function deleteMonthlyBudget(month: string): Promise<void> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Bulan budget tidak valid.");
  }

  const db = await getDb();
  if (!db) {
    const budgets = readFallbackBudgets().filter(
      (budget) => budget.month !== month,
    );
    localStorage.setItem(BUDGETS_FALLBACK_KEY, JSON.stringify(budgets));
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      "DELETE FROM budget_category_limits WHERE month = ?",
      [month],
      undefined,
      (_, error) => {
        console.error("Gagal menghapus batas kategori budget:", error);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM monthly_budgets WHERE month = ?",
      [month],
      undefined,
      (_, error) => {
        console.error("Gagal menghapus budget bulanan:", error);
        return false;
      },
    );
  });
}
