export type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "walletwise-theme";

export function isThemeMode(value: string): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function getThemeMode(): ThemeMode {
  const storedMode = localStorage.getItem(THEME_STORAGE_KEY);
  return storedMode && isThemeMode(storedMode) ? storedMode : "system";
}

export function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
}

export function saveThemeMode(mode: ThemeMode) {
  localStorage.setItem(THEME_STORAGE_KEY, mode);
  applyTheme(mode);
}
