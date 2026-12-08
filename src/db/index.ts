import { initProfileTable } from "./profile";
import { initTransactionsTable } from "./transactions";
import { initWalletsTable } from "./wallets";
import { initDebtsTable } from "./debts";
import { initBudgetsTable } from "./budgets";

export * from "./core";
export * from "./profile";
export * from "./transactions";
export * from "./wallets";
export * from "./debts";
export * from "./budgets";

export async function initDatabase(): Promise<void> {
  await initWalletsTable();
  await initTransactionsTable();
  await initDebtsTable();
  await initBudgetsTable();
  await initProfileTable();
}
