import {
  useLayoutEffect,
  useRef,
  type ComponentType,
  type SVGProps,
} from "react";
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
  const outletRef = useRef<HTMLDivElement>(null);
  const swipeSnapshotRef = useRef<HTMLDivElement>(null);
  const swipeOffsetRef = useRef(0);
  const swipeStart = useRef<{
    x: number;
    y: number;
    startedOnSwipeAllowed: boolean;
  } | null>(null);
  const pendingSwipe = useRef<{
    route: string;
    direction: -1 | 1;
    startOffset: number;
  } | null>(null);
  const suppressClickUntil = useRef(0);

  useLayoutEffect(() => {
    const pending = pendingSwipe.current;
    if (!pending) return;
    if (pending.route !== pathname) {
      pendingSwipe.current = null;
      swipeSnapshotRef.current?.replaceChildren();
      swipeOffsetRef.current = 0;
      if (outletRef.current) {
        outletRef.current.style.transform = "translateX(0px)";
      }
      return;
    }

    const page = outletRef.current;
    const snapshot = swipeSnapshotRef.current?.firstElementChild;
    if (!(page instanceof HTMLElement) || !(snapshot instanceof HTMLElement)) {
      pendingSwipe.current = null;
      swipeSnapshotRef.current?.replaceChildren();
      swipeOffsetRef.current = 0;
      if (page) page.style.transform = "translateX(0px)";
      return;
    }

    const width = window.innerWidth;
    const incomingOffset = -pending.direction * width;
    const duration = 280;
    if (
      typeof page.animate !== "function" ||
      typeof snapshot.animate !== "function"
    ) {
      page.style.transform = "translateX(0px)";
      pendingSwipe.current = null;
      swipeOffsetRef.current = 0;
      swipeSnapshotRef.current?.replaceChildren();
      return;
    }

    page.style.transform = "translateX(0px)";

    const incomingAnimation = page.animate(
      [
        { transform: `translateX(${incomingOffset}px)` },
        { transform: "translateX(0px)" },
      ],
      { duration, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    snapshot.animate(
      [
        { transform: `translateX(${pending.startOffset}px)` },
        { transform: `translateX(${pending.direction * width}px)` },
      ],
      { duration, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );

    incomingAnimation.onfinish = () => {
      page.style.transform = "translateX(0px)";
      incomingAnimation.cancel();
      pendingSwipe.current = null;
      swipeOffsetRef.current = 0;
      swipeSnapshotRef.current?.replaceChildren();
    };
  }, [pathname]);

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
      pendingSwipe.current ||
      event.touches.length !== 1 ||
      !swipeRoutes.includes(pathname) ||
      shouldIgnoreSwipe(event.target)
    ) {
      swipeStart.current = null;
      return;
    }

    const touch = event.touches[0];
    swipeOffsetRef.current = 0;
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
      animateSwipeBack();
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (
      Math.abs(deltaX) < MIN_SWIPE_DISTANCE ||
      Math.abs(deltaX) < Math.abs(deltaY) * 1.25
    ) {
      animateSwipeBack();
      return;
    }

    const currentIndex = swipeRoutes.indexOf(pathname);
    const direction = deltaX < 0 ? -1 : 1;
    const nextIndex = currentIndex - direction;
    const nextRoute = swipeRoutes[nextIndex];
    if (!nextRoute) {
      animateSwipeBack();
      return;
    }

    if (start.startedOnSwipeAllowed) {
      suppressClickUntil.current = Date.now() + 500;
    }
    const snapshotHost = swipeSnapshotRef.current;
    const currentPage = outletRef.current;
    if (!snapshotHost || !currentPage) {
      animateSwipeBack();
      return;
    }

    const displayedOffset = swipeOffsetRef.current;
    const snapshot = currentPage.cloneNode(true) as HTMLDivElement;
    snapshot.style.position = "absolute";
    snapshot.style.inset = "0";
    snapshot.style.width = "100%";
    snapshot.style.transform = `translateX(${displayedOffset}px)`;
    snapshot.style.transition = "none";
    snapshot.style.pointerEvents = "none";
    snapshotHost.replaceChildren(snapshot);

    pendingSwipe.current = {
      route: nextRoute,
      direction,
      startOffset: displayedOffset,
    };
    const incomingOffset = -direction * window.innerWidth;
    swipeOffsetRef.current = incomingOffset;
    currentPage.style.transform = `translateX(${incomingOffset}px)`;
    navigate(nextRoute, { replace: true });
  }

  function animateSwipeBack() {
    const page = outletRef.current;
    const offset = swipeOffsetRef.current;
    swipeStart.current = null;

    if (!page || offset === 0) return;

    if (typeof page.animate !== "function") {
      page.style.transform = "translateX(0px)";
      swipeOffsetRef.current = 0;
      return;
    }

    const animation = page.animate(
      [
        { transform: `translateX(${offset}px)` },
        { transform: "translateX(0px)" },
      ],
      { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    animation.onfinish = () => {
      page.style.transform = "translateX(0px)";
      animation.cancel();
      swipeOffsetRef.current = 0;
    };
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
      const offset = Math.max(
        -window.innerWidth,
        Math.min(window.innerWidth, deltaX),
      );
      swipeOffsetRef.current = offset;
      if (outletRef.current) {
        outletRef.current.style.transform = `translateX(${offset}px)`;
      }
    }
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
        onTouchCancel={animateSwipeBack}
      >
        <div className="relative">
          <div
            ref={swipeSnapshotRef}
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          />
          <div ref={outletRef} style={{ transform: "translateX(0px)" }}>
            <Outlet />
          </div>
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
