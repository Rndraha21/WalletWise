import { getDb, runTx, type SqlResultSet } from "./core";

export type SummaryCadence = "daily" | "weekly" | "monthly";
export type SummaryTransactionType = "income" | "expense";

export interface TransactionSummary {
  id: string;
  periodKey: string;
  cadence: SummaryCadence;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  incomeTotal: number;
  expenseTotal: number;
  readAt: string | null;
}

export interface TransactionSummaryCategory {
  summaryId: string;
  type: SummaryTransactionType;
  category: string;
  amount: number;
}

const FALLBACK_KEY = "walletwise_transaction_summaries_dev";

function readFallback(): {
  summaries: TransactionSummary[];
  categories: TransactionSummaryCategory[];
} {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return { summaries: [], categories: [] };
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "summaries" in parsed &&
      "categories" in parsed &&
      Array.isArray(parsed.summaries) &&
      Array.isArray(parsed.categories)
    ) {
      return {
        summaries: parsed.summaries as TransactionSummary[],
        categories: parsed.categories as TransactionSummaryCategory[],
      };
    }
  } catch (error) {
    console.error("Gagal membaca riwayat ringkasan lokal:", error);
  }
  return { summaries: [], categories: [] };
}

function writeFallback(
  summaries: TransactionSummary[],
  categories: TransactionSummaryCategory[],
) {
  localStorage.setItem(FALLBACK_KEY, JSON.stringify({ summaries, categories }));
}

export async function initTransactionSummariesTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS transaction_summaries (
        id TEXT PRIMARY KEY,
        periodKey TEXT NOT NULL UNIQUE,
        cadence TEXT NOT NULL,
        periodStart TEXT NOT NULL,
        periodEnd TEXT NOT NULL,
        generatedAt TEXT NOT NULL,
        incomeTotal INTEGER NOT NULL,
        expenseTotal INTEGER NOT NULL,
        readAt TEXT
      )`,
    );
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS transaction_summary_categories (
        summaryId TEXT NOT NULL,
        type TEXT NOT NULL,
        category TEXT NOT NULL,
        amount INTEGER NOT NULL,
        PRIMARY KEY (summaryId, type, category)
      )`,
    );
  });
}

export async function getTransactionSummaries(): Promise<TransactionSummary[]> {
  const db = await getDb();
  if (!db) {
    return readFallback().summaries.sort((a, b) =>
      b.generatedAt.localeCompare(a.generatedAt),
    );
  }

  let summaries: TransactionSummary[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<TransactionSummary>(
      "SELECT * FROM transaction_summaries ORDER BY generatedAt DESC",
      [],
      (_, result: SqlResultSet<TransactionSummary>) => {
        summaries = [];
        for (let index = 0; index < result.rows.length; index++) {
          summaries.push(result.rows.item(index));
        }
      },
      (_, error) => {
        console.error("Gagal mengambil riwayat ringkasan:", error);
        return false;
      },
    );
  });
  return summaries;
}

export async function getTransactionSummary(
  id: string,
): Promise<TransactionSummary | null> {
  const db = await getDb();
  if (!db) {
    return (
      readFallback().summaries.find((summary) => summary.id === id) ?? null
    );
  }

  let summary: TransactionSummary | null = null;
  await runTx(db, (tx) => {
    tx.executeSql<TransactionSummary>(
      "SELECT * FROM transaction_summaries WHERE id = ?",
      [id],
      (_, result: SqlResultSet<TransactionSummary>) => {
        summary = result.rows.length > 0 ? result.rows.item(0) : null;
      },
      (_, error) => {
        console.error("Gagal mengambil detail ringkasan:", error);
        return false;
      },
    );
  });
  return summary;
}

export async function getTransactionSummaryCategories(
  summaryId: string,
  type?: SummaryTransactionType,
): Promise<TransactionSummaryCategory[]> {
  const db = await getDb();
  if (!db) {
    return readFallback().categories.filter(
      (category) =>
        category.summaryId === summaryId && (!type || category.type === type),
    );
  }

  let categories: TransactionSummaryCategory[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<TransactionSummaryCategory>(
      `SELECT * FROM transaction_summary_categories
       WHERE summaryId = ?${type ? " AND type = ?" : ""}
       ORDER BY amount DESC, category ASC`,
      type ? [summaryId, type] : [summaryId],
      (_, result: SqlResultSet<TransactionSummaryCategory>) => {
        categories = [];
        for (let index = 0; index < result.rows.length; index++) {
          categories.push(result.rows.item(index));
        }
      },
      (_, error) => {
        console.error("Gagal mengambil kategori ringkasan:", error);
        return false;
      },
    );
  });
  return categories;
}

export async function markTransactionSummaryRead(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const fallback = readFallback();
    writeFallback(
      fallback.summaries.map((summary) =>
        summary.id === id
          ? { ...summary, readAt: summary.readAt ?? new Date().toISOString() }
          : summary,
      ),
      fallback.categories,
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      "UPDATE transaction_summaries SET readAt = ? WHERE id = ? AND readAt IS NULL",
      [new Date().toISOString(), id],
      undefined,
      (_, error) => {
        console.error("Gagal menandai ringkasan sudah dibaca:", error);
        return false;
      },
    );
  });
}

export async function markAllTransactionSummariesRead(): Promise<void> {
  const db = await getDb();
  if (!db) {
    const fallback = readFallback();
    const readAt = new Date().toISOString();
    writeFallback(
      fallback.summaries.map((summary) => ({
        ...summary,
        readAt: summary.readAt ?? readAt,
      })),
      fallback.categories,
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      "UPDATE transaction_summaries SET readAt = ? WHERE readAt IS NULL",
      [new Date().toISOString()],
      undefined,
      (_, error) => {
        console.error("Gagal menandai semua ringkasan sudah dibaca:", error);
        return false;
      },
    );
  });
}

export async function deleteTransactionSummary(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const fallback = readFallback();
    writeFallback(
      fallback.summaries.filter((summary) => summary.id !== id),
      fallback.categories.filter((category) => category.summaryId !== id),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      "DELETE FROM transaction_summary_categories WHERE summaryId = ?",
      [id],
      undefined,
      (_, error) => {
        console.error("Gagal menghapus kategori ringkasan:", error);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM transaction_summaries WHERE id = ?",
      [id],
      undefined,
      (_, error) => {
        console.error("Gagal menghapus ringkasan:", error);
        return false;
      },
    );
  });
}

export async function getUnreadTransactionSummaryCount(): Promise<number> {
  const db = await getDb();
  if (!db) {
    return readFallback().summaries.filter((summary) => !summary.readAt).length;
  }

  let count = 0;
  await runTx(db, (tx) => {
    tx.executeSql<{ count: number }>(
      "SELECT COUNT(*) AS count FROM transaction_summaries WHERE readAt IS NULL",
      [],
      (_, result: SqlResultSet<{ count: number }>) => {
        count = Number(result.rows.item(0)?.count ?? 0);
      },
      (_, error) => {
        console.error("Gagal menghitung ringkasan belum dibaca:", error);
        return false;
      },
    );
  });
  return count;
}
