import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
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

const swipeRoutes = ["/", "/transactions", "/wallets", "/debts"] as const;
type SwipeRoute = (typeof swipeRoutes)[number];
const MIN_SWIPE_DISTANCE = 64;
const GESTURE_LOCK_DISTANCE = 8;

function shouldIgnoreSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest("[data-swipe-allow]")) return false;
  if (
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

function getTrackRoutes(route: SwipeRoute): (SwipeRoute | null)[] {
  const index = swipeRoutes.indexOf(route);
  return [
    swipeRoutes[index - 1] ?? null,
    route,
    swipeRoutes[index + 1] ?? null,
  ];
}

interface MobileLayoutProps {
  swipePages: Record<SwipeRoute, ReactNode>;
}

export function MobileLayout({ swipePages }: MobileLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const keyboardOpen = useKeyboardOpen();
  const trackRef = useRef<HTMLDivElement>(null);
  const swipeOffsetRef = useRef(0);
  const pendingOffsetRef = useRef<number | null>(null);
  const moveFrameRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [trackRoutes, setTrackRoutes] = useState<(SwipeRoute | null)[]>(() =>
    getTrackRoutes(swipeRoutes.includes(pathname as SwipeRoute) ? pathname as SwipeRoute : "/"),
  );
  const swipeStart = useRef<{
    x: number;
    y: number;
    baseOffset: number;
    startedOnSwipeAllowed: boolean;
    lastX: number;
    lastTime: number;
    velocityX: number;
  } | null>(null);
  const gestureDirectionRef = useRef<"horizontal" | "vertical" | null>(null);
  const pendingSwipe = useRef<{
    route: SwipeRoute;
    direction: -1 | 1;
    duration: number;
  } | null>(null);
  const suppressClickUntil = useRef(0);

  const setTrackOffset = useCallback((offset: number) => {
    swipeOffsetRef.current = offset;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
    }
  }, []);

  const cancelTrackAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (moveFrameRef.current !== null) {
      cancelAnimationFrame(moveFrameRef.current);
      moveFrameRef.current = null;
    }
    pendingOffsetRef.current = null;
  }, []);

  const animateTrackTo = useCallback(
    (target: number, onComplete?: () => void, duration = 420) => {
      cancelTrackAnimation();
      const start = swipeOffsetRef.current;
      const startedAt = performance.now();

      const frame = (now: number) => {
        const progress = Math.min((now - startedAt) / duration, 1);
        const easedProgress = 1 - (1 - progress) ** 3;
        setTrackOffset(start + (target - start) * easedProgress);

        if (progress < 1 && Math.abs(target - swipeOffsetRef.current) > 0.5) {
          animationFrameRef.current = requestAnimationFrame(frame);
          return;
        }

        animationFrameRef.current = null;
        setTrackOffset(target);
        trackRef.current?.style.removeProperty("will-change");
        onComplete?.();
      };

      animationFrameRef.current = requestAnimationFrame(frame);
    },
    [cancelTrackAnimation, setTrackOffset],
  );

  useLayoutEffect(() => {
    if (!swipeRoutes.includes(pathname as SwipeRoute)) {
      cancelTrackAnimation();
      pendingSwipe.current = null;
      return;
    }

    const route = pathname as SwipeRoute;
    const pending = pendingSwipe.current;
    if (pending?.route === route) {
      const width = trackRef.current?.parentElement?.clientWidth ?? window.innerWidth;
      animateTrackTo(-width + pending.direction * width, () => {
        setTrackRoutes(getTrackRoutes(route));
        setTrackOffset(-width);
        pendingSwipe.current = null;
      }, pending.duration);
      return;
    }

    cancelTrackAnimation();
    pendingSwipe.current = null;
    setTrackRoutes(getTrackRoutes(route));
    setTrackOffset(-(trackRef.current?.parentElement?.clientWidth ?? window.innerWidth));
    trackRef.current?.style.removeProperty("will-change");
  }, [pathname, animateTrackTo, cancelTrackAnimation, setTrackOffset]);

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
      animationFrameRef.current !== null ||
      event.touches.length !== 1 ||
      !swipeRoutes.includes(pathname as SwipeRoute) ||
      shouldIgnoreSwipe(event.target)
    ) {
      swipeStart.current = null;
      return;
    }

    const touch = event.touches[0];
    gestureDirectionRef.current = null;
    swipeStart.current = {
      x: touch.clientX,
      y: touch.clientY,
      baseOffset: swipeOffsetRef.current,
      startedOnSwipeAllowed:
        event.target instanceof Element &&
        event.target.closest("[data-swipe-allow]") !== null,
      lastX: touch.clientX,
      lastTime: event.timeStamp,
      velocityX: 0,
    };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) {
      return;
    }
    if (event.changedTouches.length !== 1) {
      snapTrackBack();
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const width =
      trackRef.current?.parentElement?.clientWidth ?? window.innerWidth;
    const enoughDistance = Math.abs(deltaX) >= Math.min(MIN_SWIPE_DISTANCE, width * 0.2);
    const velocityFollowsSwipe =
      Math.sign(start.velocityX) === Math.sign(deltaX);
    const enoughVelocity =
      velocityFollowsSwipe &&
      Math.abs(start.velocityX) >= 0.45 &&
      Math.abs(deltaX) >= 24;
    if (
      gestureDirectionRef.current !== "horizontal" ||
      (!enoughDistance && !enoughVelocity)
    ) {
      snapTrackBack(start.baseOffset);
      return;
    }

    const currentIndex = swipeRoutes.indexOf(pathname as SwipeRoute);
    const direction = deltaX < 0 ? -1 : 1;
    const nextIndex = currentIndex - direction;
    const nextRoute = swipeRoutes[nextIndex];
    if (!nextRoute) {
      snapTrackBack(start.baseOffset);
      return;
    }

    if (start.startedOnSwipeAllowed) {
      suppressClickUntil.current = Date.now() + 500;
    }
    const currentOffset = pendingOffsetRef.current ?? swipeOffsetRef.current;
    setTrackOffset(currentOffset);
    const duration = Math.max(
      240,
      420 - Math.min(180, Math.abs(start.velocityX) * 180),
    );
    pendingSwipe.current = { route: nextRoute, direction, duration };
    navigate(nextRoute, { replace: true });
  }

  function snapTrackBack(
    target = -(trackRef.current?.parentElement?.clientWidth ?? window.innerWidth),
  ) {
    const offset = pendingOffsetRef.current ?? swipeOffsetRef.current;
    if (moveFrameRef.current !== null) {
      cancelAnimationFrame(moveFrameRef.current);
      moveFrameRef.current = null;
    }
    pendingOffsetRef.current = null;
    setTrackOffset(offset);
    if (offset !== target) {
      trackRef.current?.style.setProperty("will-change", "transform");
      animateTrackTo(target);
    } else {
      trackRef.current?.style.removeProperty("will-change");
    }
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
    if (!gestureDirectionRef.current) {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < GESTURE_LOCK_DISTANCE) {
        return;
      }
      if (Math.abs(deltaX) > Math.abs(deltaY) * 1.15) {
        gestureDirectionRef.current = "horizontal";
        trackRef.current?.style.setProperty("will-change", "transform");
      } else if (Math.abs(deltaY) > Math.abs(deltaX) * 1.15) {
        gestureDirectionRef.current = "vertical";
        swipeStart.current = null;
        return;
      } else {
        return;
      }
    }

    if (gestureDirectionRef.current !== "horizontal") return;
    event.preventDefault();

    const now = event.timeStamp;
    const elapsed = now - start.lastTime;
    if (elapsed > 0) {
      start.velocityX = (touch.clientX - start.lastX) / elapsed;
    }
    start.lastX = touch.clientX;
    start.lastTime = now;

    const width =
      trackRef.current?.parentElement?.clientWidth ?? window.innerWidth;
    const currentIndex = swipeRoutes.indexOf(pathname as SwipeRoute);
    const swipeDirection = deltaX < 0 ? -1 : 1;
    const hasNeighbor = Boolean(swipeRoutes[currentIndex - swipeDirection]);
    const dragOffset = hasNeighbor
      ? deltaX
      : Math.sign(deltaX) * Math.min(Math.abs(deltaX) * 0.22, 72);
    const offset = Math.max(
      -2 * width,
      Math.min(0, start.baseOffset + dragOffset),
    );

    pendingOffsetRef.current = offset;
    if (moveFrameRef.current === null) {
      moveFrameRef.current = requestAnimationFrame(() => {
        moveFrameRef.current = null;
        if (pendingOffsetRef.current !== null) {
          setTrackOffset(pendingOffsetRef.current);
          pendingOffsetRef.current = null;
        }
      });
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-bg">
      <BackButtonHandler />
      <main
        className="flex-1 overflow-x-clip pb-24 px-4 pt-4"
        style={{ touchAction: "pan-y" }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClickCapture={handleClickCapture}
        onTouchCancel={() => snapTrackBack()}
      >
        {swipeRoutes.includes(pathname as SwipeRoute) ? (
          <div className="relative overflow-hidden">
            <div
              ref={trackRef}
              className="flex w-full"
              style={{ transform: "translate3d(0, 0, 0)" }}
            >
              {trackRoutes.map((route, index) => (
                <div
                  key={route ?? `empty-${index}`}
                  className="w-full shrink-0"
                  style={{ touchAction: "pan-y" }}
                >
                  {route ? swipePages[route] : null}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Outlet />
        )}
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
