import type { ComponentType, SVGProps } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  ChartPieIcon as BudgetOutline,
  HomeIcon as HomeOutline,
  DocumentTextIcon as ReceiptOutline,
  WalletIcon as WalletOutline,
  BanknotesIcon as DebtOutline,
} from "@heroicons/react/24/outline";
import {
  ChartPieIcon as BudgetSolid,
  HomeIcon as HomeSolid,
  DocumentTextIcon as ReceiptSolid,
  WalletIcon as WalletSolid,
  BanknotesIcon as DebtSolid,
} from "@heroicons/react/24/solid";
import { BackButtonHandler } from "../components/BackButtonHandler";
import { useKeyboardOpen } from "../hooks/useKeyboardOpen";

type HeroIcon = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
  to: string;
  label: string;
  outlineIcon: HeroIcon;
  solidIcon: HeroIcon;
}

const navItems: NavItem[] = [
  {
    to: "/",
    label: "Beranda",
    outlineIcon: HomeOutline,
    solidIcon: HomeSolid,
  },
  {
    to: "/transactions",
    label: "Transaksi",
    outlineIcon: ReceiptOutline,
    solidIcon: ReceiptSolid,
  },
  {
    to: "/budget",
    label: "Budget",
    outlineIcon: BudgetOutline,
    solidIcon: BudgetSolid,
  },
  {
    to: "/wallets",
    label: "Dompet",
    outlineIcon: WalletOutline,
    solidIcon: WalletSolid,
  },
  {
    to: "/debts",
    label: "Utang",
    outlineIcon: DebtOutline,
    solidIcon: DebtSolid,
  },
];

export function MobileLayout() {
  const { pathname } = useLocation();
  const keyboardOpen = useKeyboardOpen();

  const isAddRoute = pathname.startsWith("/add");
  const isReceiptRoute = pathname.startsWith("/receipt");
  const isDetailRoute = pathname.startsWith("/detail");
  const isAddWalletRoute = pathname.startsWith("/add-wallet");
  const isDebtFormRoute = pathname === "/debts/new";
  const isBudgetFormRoute = pathname === "/budget/add";
  const isSettingsRoute = pathname.startsWith("/settings");
  const hideBottomBar =
    isAddRoute ||
    keyboardOpen ||
    isReceiptRoute ||
    isDetailRoute ||
    isAddWalletRoute ||
    isDebtFormRoute ||
    isSettingsRoute ||
    isBudgetFormRoute;

  return (
    <div className="min-h-dvh flex flex-col bg-bg">
      <BackButtonHandler />
      <main className="flex-1 pb-24 px-4 pt-4">
        <Outlet />
      </main>
      {!hideBottomBar && (
        <nav
          className="fixed bottom-0 inset-x-0 bg-surface min-h-16 flex items-end justify-around border-t-2 border-border"
          data-tour="bottom-nav"
        >
          {navItems.map((item) => {
            const OutlineIcon = item.outlineIcon;
            const SolidIcon = item.solidIcon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                replace
                className={({ isActive }) =>
                  `min-w-0 flex-1 text-center text-[12px] font-medium px-0.5 py-1.5 rounded-lg transition-colors ${
                    isActive ? "text-primary" : "text-neutral-muted"
                  }`
                }
              >
                {({ isActive }) => {
                  const ActiveIcon = isActive ? SolidIcon : OutlineIcon;
                  return (
                    <div className="flex flex-col items-center justify-center gap-0.5">
                      <div
                        className={`flex justify-center rounded-xl px-4 py-1 ${isActive ? "bg-primary/20" : ""}`}
                      >
                        <ActiveIcon className="h-6 w-6" />
                      </div>
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                  );
                }}
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
