import type { Transaction } from "../db";
import type { getWalletsWithSummary } from "../db";

let transactionsCache: Transaction[] | null = null;
let walletsCache: WalletSummary = [];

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

export function invalidateDataCache() {
  transactionsCache = null;
  walletsCache = [];
}

type WalletSummary = Awaited<ReturnType<typeof getWalletsWithSummary>>;
