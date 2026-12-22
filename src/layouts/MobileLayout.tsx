import { NavLink, Outlet, useLocation } from "react-router-dom";
import { IonIcon } from "@ionic/react";
import {
  cash,
  cashOutline,
  home,
  homeOutline,
  pieChart,
  pieChartOutline,
  receipt,
  receiptOutline,
  wallet,
  walletOutline,
} from "ionicons/icons";
import { BackButtonHandler } from "../components/BackButtonHandler";
import { useKeyboardOpen } from "../hooks/useKeyboardOpen";

interface NavItem {
  to: string;
  label: string;
  outlineIcon: string;
  solidIcon: string;
}

const navItems: NavItem[] = [
  {
    to: "/",
    label: "Beranda",
    outlineIcon: homeOutline,
    solidIcon: home,
  },
  {
    to: "/transactions",
    label: "Transaksi",
    outlineIcon: receiptOutline,
    solidIcon: receipt,
  },
  {
    to: "/budget",
    label: "Budget",
    outlineIcon: pieChartOutline,
    solidIcon: pieChart,
  },
  {
    to: "/wallets",
    label: "Dompet",
    outlineIcon: walletOutline,
    solidIcon: wallet,
  },
  {
    to: "/debts",
    label: "Utang",
    outlineIcon: cashOutline,
    solidIcon: cash,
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
  const isNotificationDetailRoute = pathname.startsWith("/notifications/");
  const isNotificationRoute = pathname.startsWith("/notifications");
  const hideBottomBar =
    isAddRoute ||
    keyboardOpen ||
    isReceiptRoute ||
    isDetailRoute ||
    isAddWalletRoute ||
    isDebtFormRoute ||
    isSettingsRoute ||
    isNotificationDetailRoute ||
    isNotificationRoute ||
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
                        <IonIcon
                          icon={ActiveIcon}
                          className="h-6 w-6"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="whitespace-nowrap text-[11px] font-medium">
                        {item.label}
                      </span>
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
