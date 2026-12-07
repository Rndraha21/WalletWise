import type { ComponentType, SVGProps } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  HomeIcon as HomeOutline,
  PlusIcon as PlusOutline,
  DocumentTextIcon as ReceiptOutline,
  WalletIcon as WalletOutline,
  BanknotesIcon as DebtOutline,
} from "@heroicons/react/24/outline";
import {
  HomeIcon as HomeSolid,
  PlusIcon as PlusSolid,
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
  isAction?: boolean;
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
    to: "/add",
    label: "Tambah",
    outlineIcon: PlusOutline,
    solidIcon: PlusSolid,
    isAction: true,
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
  const hideBottomBar =
    isAddRoute ||
    keyboardOpen ||
    isReceiptRoute ||
    isDetailRoute ||
    isAddWalletRoute ||
    isDebtFormRoute;

  return (
    <div className="min-h-dvh flex flex-col bg-bg">
      <BackButtonHandler />
      <main className="flex-1 pb-24 px-4 pt-4">
        <Outlet />
      </main>
      {!hideBottomBar && (
        <nav
          className="fixed bottom-0 inset-x-0 bg-surface min-h-16 flex items-end justify-around border-t-2 border-border pb-[max(0.375rem,env(safe-area-inset-bottom))]"
          data-tour="bottom-nav"
        >
          {navItems.map((item) => {
            const OutlineIcon = item.outlineIcon;
            const SolidIcon = item.solidIcon;

            if (item.isAction) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  replace
                  aria-label="Tambah Transaksi"
                  className="flex min-w-0 flex-1 flex-col items-center justify-end pb-1.5 text-[10px] font-medium"
                >
                  {({ isActive }) => {
                    const ActionIcon = isActive ? SolidIcon : OutlineIcon;

                    return (
                      <>
                        <div
                          className={`-mt-6 mb-1 w-14 h-10 border-2 border-border rounded-2xl flex items-center justify-center transition-transform active:scale-95 shadow-lg ${
                            isActive
                              ? "bg-primary-hover text-white"
                              : "bg-primary text-white"
                          }`}
                          data-tour="add-btn"
                        >
                          <ActionIcon className="w-6 h-6" />
                        </div>
                        <span
                          className={
                            isActive ? "text-primary" : "text-neutral-muted"
                          }
                        >
                          {item.label}
                        </span>
                      </>
                    );
                  }}
                </NavLink>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                replace
                className={({ isActive }) =>
                  `min-w-0 flex-1 text-[10px] font-medium px-0.5 py-1.5 rounded-lg transition-colors ${
                    isActive ? "text-primary" : "text-neutral-muted"
                  }`
                }
              >
                {({ isActive }) => {
                  const ActiveIcon = isActive ? SolidIcon : OutlineIcon;
                  return (
                    <div className="flex flex-col items-center justify-center gap-0.5">
                      <div
                        className={`px-4 py-1 flex justify-center ${isActive ? "bg-primary/20 rounded-2xl" : ""}`}
                      >
                        <ActiveIcon className="w-6 h-6" />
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
