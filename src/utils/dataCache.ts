import type {
  Debt,
  DebtFee,
  DebtInstallment,
  MonthlyBudget,
  Transaction,
} from "../db";
import type { getWalletsWithSummary } from "../db";

let transactionsCache: Transaction[] | null = null;
let walletsCache: WalletSummary = [];
let debtDataCache: CachedDebtData | null = null;
const monthlyBudgetsCache = new Map<string, MonthlyBudget | null>();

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

export function getCachedMonthlyBudget(
  month: string,
): MonthlyBudget | null | undefined {
  return monthlyBudgetsCache.get(month);
}

export function setCachedMonthlyBudget(
  month: string,
  budget: MonthlyBudget | null,
) {
  monthlyBudgetsCache.set(month, budget);
}

export function invalidateDataCache() {
  transactionsCache = null;
  walletsCache = [];
  debtDataCache = null;
  window.dispatchEvent(new Event("walletwise:data-invalidated"));
}

type WalletSummary = Awaited<ReturnType<typeof getWalletsWithSummary>>;
