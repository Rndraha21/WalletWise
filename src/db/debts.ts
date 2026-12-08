import { getDb, runTx, type SqlResultSet, type SqlTransaction } from "./core";
import type { Transaction } from "./transactions";

export type DebtPenaltyKind = "fixed" | "daily" | "tiered";
export type DebtPenaltyScope = "once" | "per_installment";

export interface DebtPenaltyTier {
  afterDays: number;
  amount: number;
}

export interface DebtPenaltyPolicy {
  kind: DebtPenaltyKind;
  graceDays: number;
  scope: DebtPenaltyScope;
  amount?: number;
  amountPerDay?: number;
  maximumAmount?: number | null;
  tiers?: DebtPenaltyTier[];
}

export interface Debt {
  id: string;
  title: string;
  description: string;
  lender: string;
  amount: number;
  dueDate: string | null;
  penaltyPolicy: DebtPenaltyPolicy | null;
  createdAt: string;
}

export interface DebtInstallment {
  id: string;
  debtId: string;
  sequence: number;
  dueDate: string;
  amount: number;
}

export type DebtFeeKind = "upfront_deduction" | "late_fee";
export type DebtFeeSettlement = "withheld" | "wallet" | null;

export interface DebtFee {
  id: string;
  debtId: string;
  title: string;
  amount: number;
  kind: DebtFeeKind;
  settlement: DebtFeeSettlement;
  installmentId: string | null;
  createdAt: string;
}

interface DebtRow extends Omit<Debt, "penaltyPolicy"> {
  penaltyPolicy: string | null;
}

export const DEBTS_FALLBACK_KEY = "walletwise_debts_dev";
export const DEBT_INSTALLMENTS_FALLBACK_KEY =
  "walletwise_debt_installments_dev";
export const DEBT_FEES_FALLBACK_KEY = "walletwise_debt_fees_dev";
const TRANSACTIONS_FALLBACK_KEY = "walletwise_transactions_dev";

function parsePenaltyPolicy(value: string | null): DebtPenaltyPolicy | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as DebtPenaltyPolicy;
  } catch (error) {
    console.error("Gagal membaca aturan denda utang:", error);
    return null;
  }
}

function queueDebtFeeInsert(tx: SqlTransaction, fee: DebtFee) {
  tx.executeSql(
    `INSERT INTO debt_fees (id, debtId, title, amount, kind, settlement, installmentId, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fee.id,
      fee.debtId,
      fee.title,
      fee.amount,
      fee.kind,
      fee.settlement,
      fee.installmentId,
      fee.createdAt,
    ],
    undefined,
    (_, err) => {
      console.error("Gagal menyimpan biaya utang:", err);
      return false;
    },
  );
}

function queueTransactionInsert(tx: SqlTransaction, item: Transaction) {
  tx.executeSql(
    `INSERT INTO transactions (id, walletId, title, type, amount, category, categoryId, paymentMethod, note, createdAt, debtId, debtMovementType, debtFeeId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.walletId,
      item.title,
      item.type,
      item.amount,
      item.category,
      item.categoryId ?? null,
      item.paymentMethod,
      item.note,
      item.createdAt,
      item.debtId ?? null,
      item.debtMovementType ?? null,
      item.debtFeeId ?? null,
    ],
    undefined,
    (_, err) => {
      console.error("Gagal mencatat transaksi utang:", err);
      return false;
    },
  );
}

export async function initDebtsTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS debts (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        lender TEXT NOT NULL DEFAULT '',
        amount INTEGER NOT NULL,
        dueDate TEXT,
        penaltyPolicy TEXT,
        createdAt TEXT NOT NULL
      )`,
    );

    tx.executeSql(
      "ALTER TABLE debts ADD COLUMN penaltyPolicy TEXT",
      [],
      undefined,
      () => false,
    );

    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS debt_installments (
        id TEXT PRIMARY KEY,
        debtId TEXT NOT NULL,
        sequence INTEGER NOT NULL,
        dueDate TEXT NOT NULL,
        amount INTEGER NOT NULL
      )`,
    );

    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS debt_fees (
        id TEXT PRIMARY KEY,
        debtId TEXT NOT NULL,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL,
        kind TEXT NOT NULL,
        settlement TEXT,
        installmentId TEXT,
        createdAt TEXT NOT NULL
      )`,
    );
  });
}

export async function getAllDebts(): Promise<Debt[]> {
  const db = await getDb();
  if (!db) {
    const stored = JSON.parse(
      localStorage.getItem(DEBTS_FALLBACK_KEY) || "[]",
    ) as (Omit<Debt, "penaltyPolicy"> & {
      penaltyPolicy?: DebtPenaltyPolicy | null;
    })[];
    return stored.map((debt) => ({
      ...debt,
      penaltyPolicy:
        typeof debt.penaltyPolicy === "string"
          ? parsePenaltyPolicy(debt.penaltyPolicy)
          : (debt.penaltyPolicy ?? null),
    }));
  }

  let rows: DebtRow[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<DebtRow>(
      "SELECT * FROM debts ORDER BY createdAt DESC",
      [],
      (_, result: SqlResultSet<DebtRow>) => {
        rows = [];
        for (let i = 0; i < result.rows.length; i++) {
          rows.push(result.rows.item(i));
        }
      },
      (_, err) => {
        console.error("Gagal mengambil daftar utang:", err);
        return false;
      },
    );
  });
  return rows.map(({ penaltyPolicy, ...debt }) => ({
    ...debt,
    penaltyPolicy: parsePenaltyPolicy(penaltyPolicy),
  }));
}

export async function getAllDebtInstallments(): Promise<DebtInstallment[]> {
  const db = await getDb();
  if (!db) {
    return JSON.parse(
      localStorage.getItem(DEBT_INSTALLMENTS_FALLBACK_KEY) || "[]",
    ) as DebtInstallment[];
  }

  let rows: DebtInstallment[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<DebtInstallment>(
      "SELECT * FROM debt_installments ORDER BY dueDate ASC, sequence ASC",
      [],
      (_, result: SqlResultSet<DebtInstallment>) => {
        rows = [];
        for (let i = 0; i < result.rows.length; i++) {
          rows.push(result.rows.item(i));
        }
      },
      (_, err) => {
        console.error("Gagal mengambil jadwal cicilan:", err);
        return false;
      },
    );
  });
  return rows;
}

export async function getAllDebtFees(): Promise<DebtFee[]> {
  const db = await getDb();
  if (!db) {
    return JSON.parse(
      localStorage.getItem(DEBT_FEES_FALLBACK_KEY) || "[]",
    ) as DebtFee[];
  }

  let rows: DebtFee[] = [];
  await runTx(db, (tx) => {
    tx.executeSql<DebtFee>(
      "SELECT * FROM debt_fees ORDER BY createdAt DESC",
      [],
      (_, result: SqlResultSet<DebtFee>) => {
        rows = [];
        for (let i = 0; i < result.rows.length; i++) {
          rows.push(result.rows.item(i));
        }
      },
      (_, err) => {
        console.error("Gagal mengambil rincian biaya utang:", err);
        return false;
      },
    );
  });
  return rows;
}

export async function createDebt(
  debt: Debt,
  installments: DebtInstallment[],
  fees: DebtFee[],
  transactions: Transaction[],
): Promise<void> {
  const db = await getDb();
  if (!db) {
    const oldValues = {
      debts: localStorage.getItem(DEBTS_FALLBACK_KEY),
      installments: localStorage.getItem(DEBT_INSTALLMENTS_FALLBACK_KEY),
      fees: localStorage.getItem(DEBT_FEES_FALLBACK_KEY),
      transactions: localStorage.getItem(TRANSACTIONS_FALLBACK_KEY),
    };
    try {
      const currentDebts = JSON.parse(oldValues.debts || "[]") as Debt[];
      const currentInstallments = JSON.parse(
        oldValues.installments || "[]",
      ) as DebtInstallment[];
      const currentFees = JSON.parse(oldValues.fees || "[]") as DebtFee[];
      const currentTransactions = JSON.parse(
        oldValues.transactions || "[]",
      ) as Transaction[];
      localStorage.setItem(
        DEBTS_FALLBACK_KEY,
        JSON.stringify([debt, ...currentDebts]),
      );
      localStorage.setItem(
        DEBT_INSTALLMENTS_FALLBACK_KEY,
        JSON.stringify([...installments, ...currentInstallments]),
      );
      localStorage.setItem(
        DEBT_FEES_FALLBACK_KEY,
        JSON.stringify([...fees, ...currentFees]),
      );
      localStorage.setItem(
        TRANSACTIONS_FALLBACK_KEY,
        JSON.stringify([...transactions, ...currentTransactions]),
      );
    } catch (error) {
      for (const [key, previous] of [
        [DEBTS_FALLBACK_KEY, oldValues.debts],
        [DEBT_INSTALLMENTS_FALLBACK_KEY, oldValues.installments],
        [DEBT_FEES_FALLBACK_KEY, oldValues.fees],
        [TRANSACTIONS_FALLBACK_KEY, oldValues.transactions],
      ] as const) {
        try {
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
        } catch (restoreError) {
          console.error("Gagal memulihkan data utang:", restoreError);
        }
      }
      throw error;
    }
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `INSERT INTO debts (id, title, description, lender, amount, dueDate, penaltyPolicy, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        debt.id,
        debt.title,
        debt.description,
        debt.lender,
        debt.amount,
        debt.dueDate,
        debt.penaltyPolicy ? JSON.stringify(debt.penaltyPolicy) : null,
        debt.createdAt,
      ],
      undefined,
      (_, err) => {
        console.error("Gagal menyimpan utang:", err);
        return false;
      },
    );

    for (const installment of installments) {
      tx.executeSql(
        `INSERT INTO debt_installments (id, debtId, sequence, dueDate, amount)
         VALUES (?, ?, ?, ?, ?)`,
        [
          installment.id,
          installment.debtId,
          installment.sequence,
          installment.dueDate,
          installment.amount,
        ],
        undefined,
        (_, err) => {
          console.error("Gagal menyimpan jadwal cicilan:", err);
          return false;
        },
      );
    }

    fees.forEach((fee) => queueDebtFeeInsert(tx, fee));
    transactions.forEach((transaction) =>
      queueTransactionInsert(tx, transaction),
    );
  });
}

export async function insertDebtFees(fees: DebtFee[]): Promise<void> {
  if (fees.length === 0) return;
  const db = await getDb();
  if (!db) {
    const current: DebtFee[] = JSON.parse(
      localStorage.getItem(DEBT_FEES_FALLBACK_KEY) || "[]",
    );
    localStorage.setItem(
      DEBT_FEES_FALLBACK_KEY,
      JSON.stringify([...fees, ...current]),
    );
    return;
  }

  await runTx(db, (tx) => {
    fees.forEach((fee) => queueDebtFeeInsert(tx, fee));
  });
}

export async function updateDebt(
  debt: Debt,
  installments: DebtInstallment[],
  fees: DebtFee[],
  transactions: Transaction[],
): Promise<void> {
  const db = await getDb();
  if (!db) {
    const previousValues = {
      debts: localStorage.getItem(DEBTS_FALLBACK_KEY),
      installments: localStorage.getItem(DEBT_INSTALLMENTS_FALLBACK_KEY),
      fees: localStorage.getItem(DEBT_FEES_FALLBACK_KEY),
      transactions: localStorage.getItem(TRANSACTIONS_FALLBACK_KEY),
    };
    try {
      const currentDebts = JSON.parse(previousValues.debts || "[]") as Debt[];
      const currentInstallments = JSON.parse(
        previousValues.installments || "[]",
      ) as DebtInstallment[];
      const currentFees = JSON.parse(previousValues.fees || "[]") as DebtFee[];
      const currentTransactions = JSON.parse(
        previousValues.transactions || "[]",
      ) as Transaction[];
      const debtIndex = currentDebts.findIndex((item) => item.id === debt.id);
      if (debtIndex === -1) throw new Error("Utang tidak ditemukan.");

      const retainedInstallmentIds = new Set(installments.map((item) => item.id));
      const removedInstallmentIds = new Set(
        currentInstallments
          .filter(
            (item) =>
              item.debtId === debt.id && !retainedInstallmentIds.has(item.id),
          )
          .map((item) => item.id),
      );
      currentDebts[debtIndex] = debt;
      localStorage.setItem(DEBTS_FALLBACK_KEY, JSON.stringify(currentDebts));
      localStorage.setItem(
        DEBT_INSTALLMENTS_FALLBACK_KEY,
        JSON.stringify([
          ...currentInstallments.filter((item) => item.debtId !== debt.id),
          ...installments,
        ]),
      );
      localStorage.setItem(
        DEBT_FEES_FALLBACK_KEY,
        JSON.stringify([
          ...currentFees
            .filter(
              (fee) =>
                fee.debtId !== debt.id || fee.kind !== "upfront_deduction",
            )
            .map((fee) =>
              fee.installmentId && removedInstallmentIds.has(fee.installmentId)
                ? { ...fee, installmentId: null }
                : fee,
            ),
          ...fees,
        ]),
      );
      localStorage.setItem(
        TRANSACTIONS_FALLBACK_KEY,
        JSON.stringify([
          ...currentTransactions.filter(
            (item) =>
              item.debtId !== debt.id ||
              (item.debtMovementType !== "disbursement" &&
                item.debtMovementType !== "origination_fee"),
          ),
          ...transactions,
        ]),
      );
    } catch (error) {
      for (const [key, previous] of [
        [DEBTS_FALLBACK_KEY, previousValues.debts],
        [DEBT_INSTALLMENTS_FALLBACK_KEY, previousValues.installments],
        [DEBT_FEES_FALLBACK_KEY, previousValues.fees],
        [TRANSACTIONS_FALLBACK_KEY, previousValues.transactions],
      ] as const) {
        try {
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
        } catch (restoreError) {
          console.error("Gagal memulihkan data utang:", restoreError);
        }
      }
      throw error;
    }
    return;
  }

  const previousInstallments = (await getAllDebtInstallments()).filter(
    (item) => item.debtId === debt.id,
  );
  const retainedInstallmentIds = new Set(installments.map((item) => item.id));
  const removedInstallmentIds = previousInstallments
    .filter((item) => !retainedInstallmentIds.has(item.id))
    .map((item) => item.id);

  await runTx(db, (tx) => {
    tx.executeSql(
      `UPDATE debts
       SET title = ?, description = ?, lender = ?, amount = ?, dueDate = ?,
           penaltyPolicy = ?, createdAt = ?
       WHERE id = ?`,
      [
        debt.title,
        debt.description,
        debt.lender,
        debt.amount,
        debt.dueDate,
        debt.penaltyPolicy ? JSON.stringify(debt.penaltyPolicy) : null,
        debt.createdAt,
        debt.id,
      ],
      undefined,
      (_, err) => {
        console.error("Gagal memperbarui utang:", err);
        return false;
      },
    );
    for (const installmentId of removedInstallmentIds) {
      tx.executeSql(
        "UPDATE debt_fees SET installmentId = NULL WHERE installmentId = ?",
        [installmentId],
        undefined,
        (_, err) => {
          console.error("Gagal memperbarui referensi denda utang:", err);
          return false;
        },
      );
    }
    tx.executeSql(
      "DELETE FROM debt_installments WHERE debtId = ?",
      [debt.id],
      undefined,
      (_, err) => {
        console.error("Gagal memperbarui jadwal cicilan utang:", err);
        return false;
      },
    );
    for (const installment of installments) {
      tx.executeSql(
        `INSERT INTO debt_installments (id, debtId, sequence, dueDate, amount)
         VALUES (?, ?, ?, ?, ?)`,
        [
          installment.id,
          installment.debtId,
          installment.sequence,
          installment.dueDate,
          installment.amount,
        ],
        undefined,
        (_, err) => {
          console.error("Gagal menyimpan jadwal cicilan:", err);
          return false;
        },
      );
    }
    tx.executeSql(
      `DELETE FROM transaction_items
       WHERE transactionId IN (
         SELECT id FROM transactions
         WHERE debtId = ? AND debtMovementType IN ('disbursement', 'origination_fee')
       )`,
      [debt.id],
      undefined,
      (_, err) => {
        console.error("Gagal memperbarui item transaksi utang:", err);
        return false;
      },
    );
    tx.executeSql(
      `DELETE FROM transactions
       WHERE debtId = ? AND debtMovementType IN ('disbursement', 'origination_fee')`,
      [debt.id],
      undefined,
      (_, err) => {
        console.error("Gagal memperbarui transaksi pencairan utang:", err);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM debt_fees WHERE debtId = ? AND kind = 'upfront_deduction'",
      [debt.id],
      undefined,
      (_, err) => {
        console.error("Gagal memperbarui biaya awal utang:", err);
        return false;
      },
    );
    fees.forEach((fee) => queueDebtFeeInsert(tx, fee));
    transactions.forEach((transaction) =>
      queueTransactionInsert(tx, transaction),
    );
  });
}

export async function deleteDebt(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const previousValues = {
      debts: localStorage.getItem(DEBTS_FALLBACK_KEY),
      installments: localStorage.getItem(DEBT_INSTALLMENTS_FALLBACK_KEY),
      fees: localStorage.getItem(DEBT_FEES_FALLBACK_KEY),
      transactions: localStorage.getItem(TRANSACTIONS_FALLBACK_KEY),
    };

    try {
      const debts = JSON.parse(previousValues.debts || "[]") as Debt[];
      const installments = JSON.parse(
        previousValues.installments || "[]",
      ) as DebtInstallment[];
      const fees = JSON.parse(previousValues.fees || "[]") as DebtFee[];
      const transactions = JSON.parse(
        previousValues.transactions || "[]",
      ) as Transaction[];

      localStorage.setItem(
        DEBTS_FALLBACK_KEY,
        JSON.stringify(debts.filter((debt) => debt.id !== id)),
      );
      localStorage.setItem(
        DEBT_INSTALLMENTS_FALLBACK_KEY,
        JSON.stringify(installments.filter((item) => item.debtId !== id)),
      );
      localStorage.setItem(
        DEBT_FEES_FALLBACK_KEY,
        JSON.stringify(fees.filter((fee) => fee.debtId !== id)),
      );
      localStorage.setItem(
        TRANSACTIONS_FALLBACK_KEY,
        JSON.stringify(transactions.filter((item) => item.debtId !== id)),
      );
    } catch (error) {
      for (const [key, previous] of [
        [DEBTS_FALLBACK_KEY, previousValues.debts],
        [DEBT_INSTALLMENTS_FALLBACK_KEY, previousValues.installments],
        [DEBT_FEES_FALLBACK_KEY, previousValues.fees],
        [TRANSACTIONS_FALLBACK_KEY, previousValues.transactions],
      ] as const) {
        try {
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
        } catch (restoreError) {
          console.error("Gagal memulihkan data utang:", restoreError);
        }
      }
      throw error;
    }
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `DELETE FROM transaction_items
       WHERE transactionId IN (SELECT id FROM transactions WHERE debtId = ?)`,
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus item transaksi utang:", err);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM transactions WHERE debtId = ?",
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus transaksi utang:", err);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM debt_fees WHERE debtId = ?",
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus rincian biaya utang:", err);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM debt_installments WHERE debtId = ?",
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus jadwal cicilan utang:", err);
        return false;
      },
    );
    tx.executeSql(
      "DELETE FROM debts WHERE id = ?",
      [id],
      undefined,
      (_, err) => {
        console.error("Gagal menghapus utang:", err);
        return false;
      },
    );
  });
}
