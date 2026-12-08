import { getDb, runTx, type SqlResultSet } from "./core";
import { DEBT_FEES_FALLBACK_KEY } from "./debts";
import { getCustomCategories } from "../utils/customCategories";
import { getTransactionCategoryName } from "../utils/transactionCategories";

export type DebtMovementType =
  | "disbursement"
  | "repayment"
  | "origination_fee";

export interface TransactionItem {
  id: string;
  transactionId: string;
  name: string;
  qty: number;
  price: number;
  subtotal: number;
}

export interface Transaction {
  id: string;
  walletId: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  categoryId?: string | null;
  paymentMethod: string;
  note: string;
  createdAt: string;
  debtId?: string | null;
  debtMovementType?: DebtMovementType | null;
  debtFeeId?: string | null;
  items?: TransactionItem[];
}

interface TransactionRow {
  id: string;
  walletId: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  categoryId?: string | null;
  paymentMethod: string;
  note: string;
  createdAt: string;
  debtId?: string | null;
  debtMovementType?: DebtMovementType | null;
  debtFeeId?: string | null;
}

const TRANSACTIONS_FALLBACK_KEY = "walletwise_transactions_dev";

export async function initTransactionsTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        walletId TEXT NOT NULL,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        category TEXT NOT NULL,
        categoryId TEXT,
        paymentMethod TEXT NOT NULL,
        note TEXT,
        createdAt TEXT NOT NULL,
        debtId TEXT,
        debtMovementType TEXT,
        debtFeeId TEXT
      )`,
    );

    for (const col of [
      "debtId",
      "debtMovementType",
      "debtFeeId",
      "categoryId",
    ]) {
      tx.executeSql(
        `ALTER TABLE transactions ADD COLUMN ${col} TEXT`,
        [],
        undefined,
        () => false,
      );
    }

    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS transaction_items (
        id TEXT PRIMARY KEY,
        transactionId TEXT NOT NULL,
        name TEXT NOT NULL,
        qty INTEGER NOT NULL DEFAULT 1,
        price INTEGER NOT NULL,
        subtotal INTEGER NOT NULL,
        FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE
      )`,
    );
  });
}

export async function getAllTransactions(): Promise<Transaction[]> {
  function resolveCategoryNames(transactions: Transaction[]) {
    if (!transactions.some((transaction) => transaction.categoryId)) {
      return transactions;
    }

    const customCategories = getCustomCategories();
    return transactions.map((transaction) => {
      if (!transaction.categoryId) return transaction;
      const currentName = getTransactionCategoryName(
        transaction.categoryId,
        customCategories,
      );
      return currentName
        ? { ...transaction, category: currentName }
        : transaction;
    });
  }

  const db = await getDb();
  if (!db) {
    const transactions: Transaction[] = JSON.parse(
      localStorage.getItem(TRANSACTIONS_FALLBACK_KEY) || "[]",
    );
    return resolveCategoryNames(transactions);
  }

  let txRows: TransactionRow[] = [];
  let itemRows: TransactionItem[] = [];

  await runTx(db, (tx) => {
    tx.executeSql<TransactionRow>(
      "SELECT * FROM transactions ORDER BY createdAt DESC",
      [],
      (_, res: SqlResultSet<TransactionRow>) => {
        const list: TransactionRow[] = [];
        for (let i = 0; i < res.rows.length; i++) {
          list.push(res.rows.item(i));
        }
        txRows = list;
      },
      (_, err) => {
        console.error("Gagal ambil transaksi:", err);
        return true;
      },
    );

    tx.executeSql<TransactionItem>(
      "SELECT * FROM transaction_items",
      [],
      (_, res: SqlResultSet<TransactionItem>) => {
        const list: TransactionItem[] = [];
        for (let i = 0; i < res.rows.length; i++) {
          list.push(res.rows.item(i));
        }
        itemRows = list;
      },
      (_, err) => {
        console.error("Gagal ambil item transaksi:", err);
        return true;
      },
    );
  });

  const itemsByTx = new Map<string, TransactionItem[]>();
  for (const item of itemRows) {
    const existing = itemsByTx.get(item.transactionId) ?? [];
    existing.push(item);
    itemsByTx.set(item.transactionId, existing);
  }

  return resolveCategoryNames(
    txRows.map((row) => ({
      ...row,
      items: itemsByTx.get(row.id) ?? [],
    })),
  );
}

export async function getTransactionsByWallet(
  walletId: string,
): Promise<Transaction[]> {
  const all = await getAllTransactions();
  return all.filter((t) => t.walletId === walletId);
}

export async function insertTransaction(item: Transaction): Promise<void> {
  const items = item.items ?? [];
  const computedAmount =
    items.length > 0
      ? items.reduce((sum, entry) => sum + entry.subtotal, 0)
      : item.amount;

  const normalizedTx: Transaction = {
    ...item,
    amount: computedAmount,
    items,
  };

  const db = await getDb();
  if (!db) {
    const current: Transaction[] = JSON.parse(
      localStorage.getItem(TRANSACTIONS_FALLBACK_KEY) || "[]",
    );
    localStorage.setItem(
      TRANSACTIONS_FALLBACK_KEY,
      JSON.stringify([normalizedTx, ...current]),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `INSERT INTO transactions (id, walletId, title, type, amount, category, categoryId, paymentMethod, note, createdAt, debtId, debtMovementType, debtFeeId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        normalizedTx.id,
        normalizedTx.walletId,
        normalizedTx.title,
        normalizedTx.type,
        normalizedTx.amount,
        normalizedTx.category,
        normalizedTx.categoryId ?? null,
        normalizedTx.paymentMethod,
        normalizedTx.note,
        normalizedTx.createdAt,
        normalizedTx.debtId ?? null,
        normalizedTx.debtMovementType ?? null,
        normalizedTx.debtFeeId ?? null,
      ],
      undefined,
      (_, err) => {
        console.error("Gagal insert transaksi:", err);
        return false;
      },
    );

    for (const entry of items) {
      tx.executeSql(
        `INSERT INTO transaction_items (id, transactionId, name, qty, price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          entry.id,
          normalizedTx.id,
          entry.name,
          entry.qty,
          entry.price,
          entry.subtotal,
        ],
        undefined,
        (_, err) => {
          console.error("Gagal insert item transaksi:", err);
          return false;
        },
      );
    }
  });
}

export async function updateTransaction(item: Transaction): Promise<void> {
  const items = item.items ?? [];
  const computedAmount =
    items.length > 0
      ? items.reduce((sum, entry) => sum + entry.subtotal, 0)
      : item.amount;

  const normalizedTx: Transaction = {
    ...item,
    amount: computedAmount,
    items,
  };

  const db = await getDb();
  if (!db) {
    const current: Transaction[] = JSON.parse(
      localStorage.getItem(TRANSACTIONS_FALLBACK_KEY) || "[]",
    );
    const next = current.map((t) =>
      t.id === normalizedTx.id ? normalizedTx : t,
    );
    localStorage.setItem(TRANSACTIONS_FALLBACK_KEY, JSON.stringify(next));
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `UPDATE transactions
       SET walletId = ?, title = ?, type = ?, amount = ?, category = ?, categoryId = ?, paymentMethod = ?, note = ?, createdAt = ?, debtId = ?, debtMovementType = ?, debtFeeId = ?
       WHERE id = ?`,
      [
        normalizedTx.walletId,
        normalizedTx.title,
        normalizedTx.type,
        normalizedTx.amount,
        normalizedTx.category,
        normalizedTx.categoryId ?? null,
        normalizedTx.paymentMethod,
        normalizedTx.note,
        normalizedTx.createdAt,
        normalizedTx.debtId ?? null,
        normalizedTx.debtMovementType ?? null,
        normalizedTx.debtFeeId ?? null,
        normalizedTx.id,
      ],
      undefined,
      (_, err) => {
        console.error("Gagal update transaksi:", err);
        return false;
      },
    );

    tx.executeSql(
      `DELETE FROM transaction_items WHERE transactionId = ?`,
      [normalizedTx.id],
      undefined,
      (_, err) => {
        console.error("Gagal hapus item transaksi lama:", err);
        return false;
      },
    );

    for (const entry of items) {
      tx.executeSql(
        `INSERT INTO transaction_items (id, transactionId, name, qty, price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          entry.id,
          normalizedTx.id,
          entry.name,
          entry.qty,
          entry.price,
          entry.subtotal,
        ],
        undefined,
        (_, err) => {
          console.error("Gagal insert item transaksi baru:", err);
          return false;
        },
      );
    }
  });
}

export async function deleteTransaction(id: string): Promise<void> {
  const getRelatedIds = (current: Transaction[]) => {
    const transaction = current.find((item) => item.id === id);
    if (!(transaction?.note || "").trim().startsWith("[Transfer]")) {
      return [id];
    }

    const suffix = id.endsWith("-out")
      ? "-out"
      : id.endsWith("-in")
        ? "-in"
        : null;
    if (!suffix) return [id];

    const baseId = id.slice(0, -suffix.length);
    return [`${baseId}-out`, `${baseId}-in`];
  };

  const db = await getDb();
  if (!db) {
    const current: Transaction[] = JSON.parse(
      localStorage.getItem(TRANSACTIONS_FALLBACK_KEY) || "[]",
    );
    const feeIdsToDelete = new Set(
      getRelatedIds(current)
        .map((transactionId) =>
          current.find((transaction) => transaction.id === transactionId),
        )
        .map((transaction) => transaction?.debtFeeId)
        .filter((feeId): feeId is string => Boolean(feeId)),
    );
    const idsToDelete = new Set(getRelatedIds(current));
    const next = current.filter((t) => !idsToDelete.has(t.id));
    localStorage.setItem(TRANSACTIONS_FALLBACK_KEY, JSON.stringify(next));
    if (feeIdsToDelete.size > 0) {
      const fees = JSON.parse(
        localStorage.getItem(DEBT_FEES_FALLBACK_KEY) || "[]",
      ) as { id: string }[];
      localStorage.setItem(
        DEBT_FEES_FALLBACK_KEY,
        JSON.stringify(fees.filter((fee) => !feeIdsToDelete.has(fee.id))),
      );
    }
    return;
  }

  const current = await getAllTransactions();
  const idsToDelete = getRelatedIds(current);
  const placeholders = idsToDelete.map(() => "?").join(", ");

  await runTx(db, (tx) => {
    tx.executeSql(
      `DELETE FROM debt_fees
       WHERE id IN (
         SELECT debtFeeId FROM transactions WHERE id IN (${placeholders})
       )`,
      idsToDelete,
      undefined,
      (_, err) => {
        console.error("Gagal menghapus biaya pinjaman terkait:", err);
        return false;
      },
    );

    tx.executeSql(
      `DELETE FROM transaction_items WHERE transactionId IN (${placeholders})`,
      idsToDelete,
      undefined,
      (_, err) => {
        console.error("Gagal hapus item transaksi:", err);
        return false;
      },
    );

    tx.executeSql(
      `DELETE FROM transactions WHERE id IN (${placeholders})`,
      idsToDelete,
      undefined,
      (_, err) => {
        console.error("Gagal hapus transaksi:", err);
        return false;
      },
    );
  });
}
