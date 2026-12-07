import {
  useCallback,
  useLayoutEffect,
  useRef,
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
const DEFAULT_DURATION = 360;
const EDGE_RESISTANCE = 0.22;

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

interface MobileLayoutProps {
  swipePages: Record<SwipeRoute, ReactNode>;
}

export function MobileLayout({ swipePages }: MobileLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const keyboardOpen = useKeyboardOpen();

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const animatingRef = useRef(false);
  const animTimerRef = useRef<number | null>(null);
  const swipeDurationRef = useRef(DEFAULT_DURATION);
  const isFirstLayoutRef = useRef(true);
  const suppressClickUntil = useRef(0);
  const gestureDirectionRef = useRef<"horizontal" | "vertical" | null>(null);
  const swipeStart = useRef<{
    x: number;
    y: number;
    startedOnSwipeAllowed: boolean;
    lastX: number;
    lastTime: number;
    velocityX: number;
  } | null>(null);

  // Index halaman swipe yang sedang "aktif" di track. Kalau lagi di route
  // non-swipe (/add, /detail, dst) kita simpan index terakhir supaya track
  // TIDAK pernah di-reset / di-unmount, jadi scroll tiap halaman tetap utuh.
  const routeIndex = swipeRoutes.indexOf(pathname as SwipeRoute);
  const isSwipeRoute = routeIndex !== -1;
  const lastIndexRef = useRef(Math.max(routeIndex, 0));
  if (isSwipeRoute) lastIndexRef.current = routeIndex;
  const trackIndex = lastIndexRef.current;

  const getWidth = useCallback(
    () => viewportRef.current?.clientWidth ?? window.innerWidth,
    [],
  );

  // Satu-satunya fungsi yang menyentuh transform. Animasi pakai CSS
  // transition (jalan di compositor), bukan loop requestAnimationFrame.
  const setOffset = useCallback((px: number, duration = 0) => {
    const el = trackRef.current;
    if (!el) return;
    offsetRef.current = px;

    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }

    if (duration > 0) {
      animatingRef.current = true;
      el.style.willChange = "transform";
      el.style.transition = `transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      animTimerRef.current = window.setTimeout(() => {
        animatingRef.current = false;
        animTimerRef.current = null;
        el.style.willChange = "";
        el.style.transition = "none";
      }, duration + 30);
    } else {
      animatingRef.current = false;
      el.style.transition = "none";
    }

    el.style.transform = `translate3d(${px}px, 0, 0)`;
  }, []);

  // Pindah halaman: dipicu swipe, tap nav bar, atau tombol back.
  useLayoutEffect(() => {
    const width = getWidth();
    const target = -trackIndex * width;

    if (isFirstLayoutRef.current) {
      isFirstLayoutRef.current = false;
      setOffset(target);
      return;
    }

    const distance = Math.abs(target - offsetRef.current);
    if (distance < 0.5) return;

    // Lompat >1 halaman (tap nav bar): langsung pindah, jangan geser
    // melewati halaman di tengah.
    if (distance > width * 1.5) {
      setOffset(target);
    } else {
      setOffset(target, swipeDurationRef.current);
    }
    swipeDurationRef.current = DEFAULT_DURATION;
  }, [trackIndex, getWidth, setOffset]);

  // Rotasi layar / resize webview.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    let previousWidth = viewport.clientWidth;
    const observer = new ResizeObserver(() => {
      const width = viewport.clientWidth;
      if (Math.abs(width - previousWidth) < 0.5) return;
      previousWidth = width;
      if (animatingRef.current || swipeStart.current) return;
      setOffset(-lastIndexRef.current * width);
    });

    observer.observe(viewport);
    return () => observer.disconnect();
  }, [setOffset]);

  useLayoutEffect(
    () => () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
    },
    [],
  );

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

  function snapBack() {
    setOffset(-lastIndexRef.current * getWidth(), 260);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLElement>) {
    if (
      animatingRef.current ||
      event.touches.length !== 1 ||
      !isSwipeRoute ||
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
      startedOnSwipeAllowed:
        event.target instanceof Element &&
        event.target.closest("[data-swipe-allow]") !== null,
      lastX: touch.clientX,
      lastTime: event.timeStamp,
      velocityX: 0,
    };
  }

  function handleTouchMove(event: React.TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    if (!start || event.touches.length !== 1) return;

    const touch = event.touches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (!gestureDirectionRef.current) {
      if (
        Math.max(Math.abs(deltaX), Math.abs(deltaY)) < GESTURE_LOCK_DISTANCE
      ) {
        return;
      }
      if (Math.abs(deltaX) > Math.abs(deltaY) * 1.15) {
        gestureDirectionRef.current = "horizontal";
        if (trackRef.current) trackRef.current.style.willChange = "transform";
      } else if (Math.abs(deltaY) > Math.abs(deltaX) * 1.15) {
        gestureDirectionRef.current = "vertical";
        swipeStart.current = null;
        return;
      } else {
        return;
      }
    }

    if (gestureDirectionRef.current !== "horizontal") return;

    const elapsed = event.timeStamp - start.lastTime;
    if (elapsed > 0) {
      start.velocityX = (touch.clientX - start.lastX) / elapsed;
    }
    start.lastX = touch.clientX;
    start.lastTime = event.timeStamp;

    const width = getWidth();
    const base = -lastIndexRef.current * width;
    const minOffset = -(swipeRoutes.length - 1) * width;

    // Rubber band di ujung kiri/kanan.
    let offset = base + deltaX;
    if (offset > 0) offset *= EDGE_RESISTANCE;
    else if (offset < minOffset) {
      offset = minOffset + (offset - minOffset) * EDGE_RESISTANCE;
    }

    setOffset(offset);
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;

    if (
      gestureDirectionRef.current !== "horizontal" ||
      event.changedTouches.length !== 1
    ) {
      if (gestureDirectionRef.current === "horizontal") snapBack();
      return;
    }

    const deltaX = event.changedTouches[0].clientX - start.x;
    const width = getWidth();
    const enoughDistance =
      Math.abs(deltaX) >= Math.min(MIN_SWIPE_DISTANCE, width * 0.2);
    const enoughVelocity =
      Math.sign(start.velocityX) === Math.sign(deltaX) &&
      Math.abs(start.velocityX) >= 0.45 &&
      Math.abs(deltaX) >= 24;

    if (!enoughDistance && !enoughVelocity) {
      snapBack();
      return;
    }

    const direction = deltaX < 0 ? -1 : 1;
    const nextRoute = swipeRoutes[lastIndexRef.current - direction];
    if (!nextRoute) {
      snapBack();
      return;
    }

    if (start.startedOnSwipeAllowed) {
      suppressClickUntil.current = Date.now() + 500;
    }

    swipeDurationRef.current = Math.max(
      220,
      DEFAULT_DURATION - Math.min(160, Math.abs(start.velocityX) * 160),
    );
    navigate(nextRoute, { replace: true });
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

  return (
    <div className="h-dvh relative flex flex-col bg-bg overflow-hidden">
      <BackButtonHandler />

      <div
        ref={viewportRef}
        className="relative flex-1 min-h-0 overflow-hidden"
        style={{
          touchAction: "pan-y",
          visibility: isSwipeRoute ? "visible" : "hidden",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          swipeStart.current = null;
          if (gestureDirectionRef.current === "horizontal") snapBack();
        }}
        onClickCapture={handleClickCapture}
      >
        <div
          ref={trackRef}
          className="flex h-full w-full"
          style={{ transform: "translate3d(0, 0, 0)" }}
        >
          {swipeRoutes.map((route, index) => (
            // Tiap halaman punya scroll container sendiri, jadi posisi
            // scroll disimpan oleh DOM, bukan oleh window.scrollY.
            <section
              key={route}
              aria-hidden={route !== pathname}
              className="h-full w-full shrink-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-4 pb-24"
              style={{
                touchAction: "pan-y",
                visibility:
                  Math.abs(index - trackIndex) <= 1 ? "visible" : "hidden",
              }}
            >
              {swipePages[route]}
            </section>
          ))}
        </div>
      </div>

      {/* Route non-swipe tampil sebagai layer di atas track. */}
      {!isSwipeRoute && (
        <main className="fixed inset-0 z-30 overflow-y-auto overflow-x-hidden bg-bg px-4 pt-4 pb-24">
          <Outlet />
        </main>
      )}

      {!hideBottomBar && (
        <nav
          className="fixed bottom-0 inset-x-0 z-20 bg-surface min-h-16 flex items-end justify-around border-t-2 border-border pb-[max(0.375rem,env(safe-area-inset-bottom))]"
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
