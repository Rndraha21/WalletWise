import { getWalletsWithSummary, type WalletType } from "../db";

interface WalletWidgetSummary {
  wallets: {
    id: string;
    name: string;
    type: WalletType;
    accountNumber: string | null;
    balance: number;
    income: number;
    expense: number;
  }[];
}

interface WalletWiseWidgetBridge {
  updateSummary(
    summary: WalletWidgetSummary,
    success: () => void,
    error: (error: string) => void,
  ): void;
  consumePendingRoute(
    success: (route: string) => void,
    error: (error: string) => void,
  ): void;
}

declare global {
  interface Window {
    WalletWiseWidget?: WalletWiseWidgetBridge;
  }
}

export async function syncWalletWidgetSummary(): Promise<void> {
  const widget = window.WalletWiseWidget;
  if (!widget) return;

  const wallets = await getWalletsWithSummary();
  const summary: WalletWidgetSummary = {
    wallets: wallets.map((wallet) => ({
      id: wallet.id,
      name: wallet.name,
      type: wallet.type,
      accountNumber: wallet.accountNumber ?? null,
      balance: wallet.balance,
      income: wallet.income,
      expense: wallet.expense,
    })),
  };

  await new Promise<void>((resolve, reject) => {
    widget.updateSummary(
      summary,
      resolve,
      (error) => reject(new Error(error)),
    );
  });
}

export async function consumeWalletWidgetRoute(): Promise<void> {
  const widget = window.WalletWiseWidget;
  if (!widget) return;

  const route = await new Promise<string>((resolve, reject) => {
    widget.consumePendingRoute(
      resolve,
      (error) => reject(new Error(error)),
    );
  });

  const isWalletSelectionRoute = /^\/wallets\?walletId=[^&]+$/.test(route);
  if (
    route === "/" ||
    route === "/add" ||
    route === "/wallets" ||
    isWalletSelectionRoute ||
    /^\/detail\/[A-Za-z0-9_-]+$/.test(route)
  ) {
    window.location.hash = `#${route}`;
  } else if (route) {
    console.error("Rute dari widget tidak dikenali:", route);
  }
}
