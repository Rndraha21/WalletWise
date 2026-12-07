import type {
  Debt,
  DebtFee,
  DebtInstallment,
  Transaction,
} from "../db";
import type { getWalletsWithSummary } from "../db";

let transactionsCache: Transaction[] | null = null;
let walletsCache: WalletSummary = [];
let debtDataCache: CachedDebtData | null = null;

export interface CachedDebtData {
  debts: Debt[];
  installments: DebtInstallment[];
  fees: DebtFee[];
  transactions: Transaction[];
}

export function getCachedTransactions(): Transaction[] {
  return transactionsCache ?? [];
}

export function setCachedTransactions(items: Transaction[]) {
  transactionsCache = items;
}

export function getCachedWallets(): WalletSummary {
  return walletsCache ?? [];
}

export function setCachedWallets(items: WalletSummary) {
  walletsCache = items;
}

export function getCachedDebtData(): CachedDebtData | null {
  return debtDataCache;
}

export function setCachedDebtData(data: CachedDebtData) {
  debtDataCache = data;
}

export function invalidateDataCache() {
  transactionsCache = null;
  walletsCache = [];
  debtDataCache = null;
}

type WalletSummary = Awaited<ReturnType<typeof getWalletsWithSummary>>;
