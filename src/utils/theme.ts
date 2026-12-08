export type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "walletwise-theme";

interface CordovaStatusBar {
  backgroundColorByHexString(color: string): void;
  styleDefault(): void;
  styleLightContent(): void;
}

interface WalletWiseSystemBars {
  setColors(color: string, isDark: boolean): void;
  getSystemTheme(
    success: (isDark: boolean) => void,
    error: (error: string) => void,
  ): void;
}

declare global {
  interface Window {
    StatusBar?: CordovaStatusBar;
    WalletWiseSystemBars?: WalletWiseSystemBars;
  }
}

let statusBarReady = false;
let systemThemeIsDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
  if (!window.WalletWiseSystemBars && getThemeMode() === "system") {
    systemThemeIsDark = event.matches;
    applyTheme("system");
  }
});

export function isThemeMode(value: string): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function getThemeMode(): ThemeMode {
  const storedMode = localStorage.getItem(THEME_STORAGE_KEY);
  return storedMode && isThemeMode(storedMode) ? storedMode : "system";
}

export function applyTheme(mode: ThemeMode) {
  const isDark = mode === "dark" || (mode === "system" && systemThemeIsDark);
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  updateSystemBars();
}

export function initializeSystemBars(): Promise<void> {
  statusBarReady = true;
  const systemBars = window.WalletWiseSystemBars;
  if (!systemBars) {
    applyTheme(getThemeMode());
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    try {
      systemBars.getSystemTheme(
        (isDark) => {
          systemThemeIsDark = isDark;
          applyTheme(getThemeMode());
          resolve();
        },
        (error) => {
          console.error("Gagal membaca tema sistem Android:", error);
          applyTheme(getThemeMode());
          resolve();
        },
      );
    } catch (error) {
      console.error("Gagal membaca tema sistem Android:", error);
      applyTheme(getThemeMode());
      resolve();
    }
  });
}

function updateSystemBars() {
  if (!statusBarReady) return;
  const rootStyle = getComputedStyle(document.documentElement);
  const backgroundColor = rootStyle.getPropertyValue("--bg").trim();
  if (!backgroundColor) {
    console.error("Warna latar tema untuk system bars tidak ditemukan.");
    return;
  }

  const isDark = rootStyle.colorScheme === "dark";
  if (window.WalletWiseSystemBars) {
    window.WalletWiseSystemBars.setColors(backgroundColor, isDark);
    return;
  }

  const statusBar = window.StatusBar;
  if (statusBar) {
    statusBar.backgroundColorByHexString(backgroundColor);
    if (isDark) {
      statusBar.styleLightContent();
    } else {
      statusBar.styleDefault();
    }
  }
}

export function saveThemeMode(mode: ThemeMode) {
  localStorage.setItem(THEME_STORAGE_KEY, mode);
  applyTheme(mode);
}
