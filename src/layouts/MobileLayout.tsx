import { useRef, useState, type ComponentType, type SVGProps } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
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

const swipeRoutes = ["/", "/transactions", "/wallets", "/debts"];
const MIN_SWIPE_DISTANCE = 64;

function shouldIgnoreSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  const isSwipeAllowed = target.closest("[data-swipe-allow]");
  if (
    !isSwipeAllowed &&
    target.closest(
      "a, button, input, textarea, select, [role='button'], [data-swipe-ignore]",
    )
  ) {
    return true;
  }

  for (
    let element: Element | null = target;
    element;
    element = element.parentElement
  ) {
    const { overflowX } = window.getComputedStyle(element);
    if (
      (overflowX === "auto" || overflowX === "scroll") &&
      element.scrollWidth > element.clientWidth
    ) {
      return true;
    }
  }

  return false;
}

export function MobileLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const keyboardOpen = useKeyboardOpen();
  const swipeStart = useRef<{
    x: number;
    y: number;
    startedOnSwipeAllowed: boolean;
  } | null>(null);
  const pendingSwipe = useRef<{ route: string; direction: -1 | 1 } | null>(
    null,
  );
  const suppressClickUntil = useRef(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [animateSwipe, setAnimateSwipe] = useState(false);

  const isAddRoute = pathname.startsWith("/add");
  const isReceiptRoute = pathname.startsWith("/receipt");
  const isDetailRoute = pathname.startsWith("/detail");
  const isAddWalletRoute = pathname.startsWith("/add-wallet");
  const isDebtFormRoute =
    pathname === "/debts/new" || /^\/debts\/[^/]+\/edit$/.test(pathname);
  const hideBottomBar =
    isAddRoute ||
    keyboardOpen ||
    isReceiptRoute ||
    isDetailRoute ||
    isAddWalletRoute ||
    isDebtFormRoute;

  function handleTouchStart(event: React.TouchEvent<HTMLElement>) {
    if (
      event.touches.length !== 1 ||
      !swipeRoutes.includes(pathname) ||
      shouldIgnoreSwipe(event.target)
    ) {
      swipeStart.current = null;
      return;
    }

    const touch = event.touches[0];
    swipeStart.current = {
      x: touch.clientX,
      y: touch.clientY,
      startedOnSwipeAllowed:
        event.target instanceof Element &&
        event.target.closest("[data-swipe-allow]") !== null,
    };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.changedTouches.length !== 1) {
      setAnimateSwipe(true);
      setSwipeOffset(0);
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (
      Math.abs(deltaX) < MIN_SWIPE_DISTANCE ||
      Math.abs(deltaX) < Math.abs(deltaY) * 1.25
    ) {
      setAnimateSwipe(true);
      setSwipeOffset(0);
      return;
    }

    const currentIndex = swipeRoutes.indexOf(pathname);
    const direction = deltaX < 0 ? -1 : 1;
    const nextIndex = currentIndex - direction;
    const nextRoute = swipeRoutes[nextIndex];
    if (!nextRoute) {
      setAnimateSwipe(true);
      setSwipeOffset(0);
      return;
    }

    if (start.startedOnSwipeAllowed) {
      suppressClickUntil.current = Date.now() + 500;
    }
    pendingSwipe.current = { route: nextRoute, direction };
    setAnimateSwipe(true);
    setSwipeOffset(direction * window.innerWidth);
  }

  function handleClickCapture(event: React.MouseEvent<HTMLElement>) {
    if (
      Date.now() > suppressClickUntil.current ||
      !(event.target instanceof Element) ||
      !event.target.closest("[data-swipe-allow]")
    ) {
      return;
    }
    suppressClickUntil.current = 0;
    event.preventDefault();
    event.stopPropagation();
  }

  function handleTouchMove(event: React.TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    if (!start || event.touches.length !== 1) return;

    const touch = event.touches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
      setSwipeOffset(
        Math.max(-window.innerWidth, Math.min(window.innerWidth, deltaX)),
      );
    }
  }

  function handleSwipeTransitionEnd(
    event: React.TransitionEvent<HTMLDivElement>,
  ) {
    if (event.propertyName !== "transform") return;

    const pending = pendingSwipe.current;
    if (pending) {
      pendingSwipe.current = null;
      setAnimateSwipe(false);
      setSwipeOffset(-pending.direction * window.innerWidth);
      navigate(pending.route, { replace: true });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimateSwipe(true);
          setSwipeOffset(0);
        });
      });
      return;
    }

    setAnimateSwipe(false);
  }

  return (
    <div className="min-h-dvh flex flex-col bg-bg">
      <BackButtonHandler />
      <main
        className="flex-1 overflow-x-clip pb-24 px-4 pt-4"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClickCapture={handleClickCapture}
        onTouchCancel={() => {
          swipeStart.current = null;
          setAnimateSwipe(true);
          setSwipeOffset(0);
        }}
      >
        <div
          onTransitionEnd={handleSwipeTransitionEnd}
          style={{
            transform: `translateX(${swipeOffset}px)`,
            transition: animateSwipe
              ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
        >
          <Outlet />
        </div>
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
                          className={`text-[12px] whitespace-nowrap
                            ${isActive ? "text-primary" : "text-neutral-muted"}
                          `}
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
                      <span className="whitespace-nowrap text-[12px]">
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
