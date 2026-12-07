import { getDb, runTx, type SqlResultSet } from "./core";
import { getAllTransactions } from "./transactions";
import { isDebtDisbursementMovement } from "../utils/transactionFormat";

export type WalletType = "bank" | "ewallet" | "cash";

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  createdAt: string;
  accountName?: string | null;
  accountNumber?: string | null;
}

export interface WalletWithBalance extends Wallet {
  balance: number;
  income: number;
  expense: number;
}

const WALLETS_FALLBACK_KEY = "walletwise_wallets_dev";

const DEFAULT_WALLET: Wallet[] = [
  {
    id: "wallet-cash",
    name: "Tunai",
    type: "cash",
    initialBalance: 0,
    createdAt: new Date().toISOString(),
    accountName: null,
    accountNumber: null,
  },
];

export async function initWalletsTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS wallets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        initialBalance INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL,
        accountName TEXT,
        accountNumber TEXT
      )`,
    );

    for (const col of ["accountName", "accountNumber"]) {
      tx.executeSql(
        `ALTER TABLE wallets ADD COLUMN ${col} TEXT`,
        [],
        undefined,
        () => false,
      );
    }

    const d = DEFAULT_WALLET[0];
    tx.executeSql(
      `INSERT OR IGNORE INTO wallets (id, name, type, initialBalance, createdAt, accountName, accountNumber)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [d.id, d.name, d.type, d.initialBalance, d.createdAt, null, null],
      undefined,
      (_, err) => {
        console.error("Gagal seed default wallet:", err);
        return false;
      },
    );
  });
}

export async function getAllWallets(): Promise<Wallet[]> {
  const db = await getDb();
  if (!db) {
    const raw = localStorage.getItem(WALLETS_FALLBACK_KEY);
    if (!raw) {
      localStorage.setItem(
        WALLETS_FALLBACK_KEY,
        JSON.stringify(DEFAULT_WALLET),
      );
      return DEFAULT_WALLET;
    }
    return JSON.parse(raw);
  }

  let rows: Wallet[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<Wallet>(
      "SELECT * FROM wallets ORDER BY createdAt ASC",
      [],
      (_, res: SqlResultSet<Wallet>) => {
        const list: Wallet[] = [];
        for (let i = 0; i < res.rows.length; i++) list.push(res.rows.item(i));
        rows = list;
      },
      (_, err) => {
        console.error("Gagal ambil wallets:", err);
        return true;
      },
    );
  });
  return rows;
}

export async function getWalletById(id: string): Promise<Wallet | null> {
  const all = await getAllWallets();
  return all.find((w) => w.id === id) ?? null;
}

export async function insertWallet(wallet: Wallet): Promise<void> {
  const db = await getDb();
  if (!db) {
    const current = await getAllWallets();
    localStorage.setItem(
      WALLETS_FALLBACK_KEY,
      JSON.stringify([...current, wallet]),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `INSERT INTO wallets (id, name, type, initialBalance, createdAt, accountName, accountNumber)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        wallet.id,
        wallet.name,
        wallet.type,
        wallet.initialBalance,
        wallet.createdAt,
        wallet.accountName ?? null,
        wallet.accountNumber ?? null,
      ],
    );
  });
}

export async function updateWallet(wallet: Wallet): Promise<void> {
  const db = await getDb();
  if (!db) {
    const current = await getAllWallets();
    localStorage.setItem(
      WALLETS_FALLBACK_KEY,
      JSON.stringify(current.map((w) => (w.id === wallet.id ? wallet : w))),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `UPDATE wallets
       SET name = ?, type = ?, initialBalance = ?, accountName = ?, accountNumber = ?
       WHERE id = ?`,
      [
        wallet.name,
        wallet.type,
        wallet.initialBalance,
        wallet.accountName ?? null,
        wallet.accountNumber ?? null,
        wallet.id,
      ],
    );
  });
}

export async function deleteWallet(id: string): Promise<void> {
  const [wallets, transactions] = await Promise.all([
    getAllWallets(),
    getAllTransactions(),
  ]);
  const wallet = wallets.find((item) => item.id === id);

  if (!wallet) return;
  if (wallet.id === DEFAULT_WALLET[0].id) {
    throw new Error("Dompet Tunai default tidak dapat dihapus.");
  }

  const walletName = wallet.name.trim().toLowerCase();
  const hasTransactions = transactions.some(
    (transaction) =>
      transaction.walletId === id ||
      (!transaction.walletId &&
        (transaction.paymentMethod || "").trim().toLowerCase() === walletName),
  );
  if (hasTransactions) {
    throw new Error(
      "Dompet tidak dapat dihapus karena masih memiliki riwayat transaksi.",
    );
  }

  const db = await getDb();
  if (!db) {
    localStorage.setItem(
      WALLETS_FALLBACK_KEY,
      JSON.stringify(wallets.filter((item) => item.id !== id)),
    );
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      "DELETE FROM wallets WHERE id = ?",
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus dompet:", err);
        return false;
      },
    );
  });
}

export async function getWalletsWithSummary(): Promise<WalletWithBalance[]> {
  const [wallets, transactions] = await Promise.all([
    getAllWallets(),
    getAllTransactions(),
  ]);

  return wallets.map((wallet) => {
    const txForWallet = transactions.filter((t) => t.walletId === wallet.id);
    const income = txForWallet
      .filter(
        (t) => t.type === "income" && !isDebtDisbursementMovement(t),
      )
      .reduce((sum, t) => sum + t.amount, 0);
    const balanceIncome = txForWallet
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = txForWallet
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      ...wallet,
      income,
      expense,
      balance: wallet.initialBalance + balanceIncome - expense,
    };
  });
}
