export interface AppUpdateInfo {
  version: string;
  versionCode: number;
  apkUrl: string;
  notes: string[];
  mandatory?: boolean;
  sizeBytes?: number;
  publishedAt?: string;
}

export type AppUpdateCheckResult =
  | { status: "unsupported" }
  | { status: "skipped" }
  | { status: "latest" }
  | { status: "available"; update: AppUpdateInfo }
  | { status: "error"; message: string; update: AppUpdateInfo | null };

interface StoredUpdateState {
  checkedAt: number;
  snoozedVersionCode: number | null;
  latest: AppUpdateInfo | null;
}

// Ganti lewat VITE_UPDATE_MANIFEST_URL kalau landing page tidak di-deploy
// ke Vercel. Nilainya harus URL absolut karena app berjalan dari origin
// https://localhost, bukan dari domain landing page.
export const UPDATE_MANIFEST_URL =
  import.meta.env.VITE_UPDATE_MANIFEST_URL?.trim() ||
  "https://landing-page-wallet-wise.vercel.app/updates/latest.json";

export const APP_VERSION =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";
export const APP_VERSION_CODE =
  typeof __APP_VERSION_CODE__ !== "undefined" ? __APP_VERSION_CODE__ : 0;

const STORAGE_KEY = "walletwise:app-update";
const CHECK_INTERVAL = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT = 8000;

let currentUpdate: AppUpdateInfo | null = null;
const listeners = new Set<() => void>();

export function subscribeToAppUpdate(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCurrentAppUpdate() {
  return currentUpdate;
}

export function publishAppUpdate(update: AppUpdateInfo | null) {
  currentUpdate = update;
  listeners.forEach((listener) => listener());
}

export function isNativeApp() {
  return typeof window !== "undefined" && "cordova" in window;
}

function emptyState(): StoredUpdateState {
  return { checkedAt: 0, snoozedVersionCode: null, latest: null };
}

function readStoredState(): StoredUpdateState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();

    const parsed = JSON.parse(raw) as Partial<StoredUpdateState>;
    return {
      checkedAt:
        typeof parsed.checkedAt === "number" &&
        Number.isFinite(parsed.checkedAt)
          ? parsed.checkedAt
          : 0,
      snoozedVersionCode:
        typeof parsed.snoozedVersionCode === "number"
          ? parsed.snoozedVersionCode
          : null,
      latest: normalizeUpdateInfo(parsed.latest),
    };
  } catch {
    return emptyState();
  }
}

function writeStoredState(state: StoredUpdateState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Penyimpanan bisa penuh atau diblokir. Pengecekan tetap boleh jalan.
  }
}

function normalizeUpdateInfo(value: unknown): AppUpdateInfo | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.version !== "string" ||
    !record.version.trim() ||
    typeof record.versionCode !== "number" ||
    !Number.isFinite(record.versionCode) ||
    record.versionCode <= 0 ||
    typeof record.apkUrl !== "string" ||
    !record.apkUrl.trim()
  ) {
    return null;
  }

  const rawNotes = Array.isArray(record.notes) ? record.notes : [];
  const notes = rawNotes
    .filter((note): note is string => typeof note === "string")
    .map((note) => note.trim())
    .filter(Boolean);

  let apkUrl: string;
  try {
    apkUrl = new URL(record.apkUrl, UPDATE_MANIFEST_URL).toString();
  } catch {
    return null;
  }
  if (!apkUrl.startsWith("https://")) return null;

  return {
    version: record.version.trim(),
    versionCode: record.versionCode,
    apkUrl,
    notes,
    mandatory: record.mandatory === true,
    sizeBytes:
      typeof record.sizeBytes === "number" && record.sizeBytes > 0
        ? record.sizeBytes
        : undefined,
    publishedAt:
      typeof record.publishedAt === "string" ? record.publishedAt : undefined,
  };
}

function availableFrom(
  state: StoredUpdateState,
  ignoreSnooze = false,
): AppUpdateInfo | null {
  const latest = state.latest;
  if (!latest || latest.versionCode <= APP_VERSION_CODE) return null;
  if (
    !ignoreSnooze &&
    !latest.mandatory &&
    latest.versionCode === state.snoozedVersionCode
  ) {
    return null;
  }
  return latest;
}

async function fetchUpdateManifest(): Promise<AppUpdateInfo> {
  if (!UPDATE_MANIFEST_URL) {
    throw new Error("URL manifest update belum dikonfigurasi.");
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  try {
    const url = new URL(UPDATE_MANIFEST_URL);
    url.searchParams.set("t", String(Date.now()));
    const response = await fetch(url.toString(), {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Server membalas ${response.status}.`);

    const update = normalizeUpdateInfo(await response.json());
    if (!update) throw new Error("Format manifest update tidak valid.");
    return update;
  } finally {
    window.clearTimeout(timeout);
  }
}

function describeUpdateError(error: unknown) {
  if (error instanceof Error && error.name === "AbortError") {
    return "Koneksi ke server update terlalu lama.";
  }
  if (error instanceof TypeError) {
    return "Tidak dapat terhubung ke server update.";
  }
  return error instanceof Error
    ? error.message
    : "Gagal memeriksa pembaruan aplikasi.";
}

export async function checkForAppUpdate({
  force = false,
}: {
  force?: boolean;
} = {}): Promise<AppUpdateCheckResult> {
  if (!isNativeApp()) return { status: "unsupported" };

  const state = readStoredState();
  const now = Date.now();

  if (!force && now - state.checkedAt < CHECK_INTERVAL) {
    const update = availableFrom(state);
    return update ? { status: "available", update } : { status: "skipped" };
  }

  try {
    const latest = await fetchUpdateManifest();
    const nextState: StoredUpdateState = {
      checkedAt: now,
      snoozedVersionCode: state.snoozedVersionCode,
      latest,
    };
    writeStoredState(nextState);

    const update = availableFrom(nextState, force);
    return update ? { status: "available", update } : { status: "latest" };
  } catch (error) {
    const cached = availableFrom(state);
    return {
      status: "error",
      message: describeUpdateError(error),
      update: cached,
    };
  }
}

export function dismissAppUpdate(update: AppUpdateInfo) {
  if (update.mandatory) return;

  const state = readStoredState();
  writeStoredState({
    ...state,
    snoozedVersionCode: update.versionCode,
  });
  publishAppUpdate(null);
}

export function openAppUpdateDownload(apkUrl: string) {
  const navigatorWithApp = window.navigator as Navigator & {
    app?: {
      loadUrl?: (url: string, props?: { openExternal?: boolean }) => void;
    };
  };

  // navigator.app.loadUrl tersedia di Cordova tanpa plugin tambahan dan
  // membuka browser sistem, jadi unduhan APK tidak terhalang CORS WebView.
  if (navigatorWithApp.app?.loadUrl) {
    try {
      navigatorWithApp.app.loadUrl(apkUrl, { openExternal: true });
      return;
    } catch {
      // Kalau intent eksternal ditolak, coba cara biasa di bawah.
    }
  }

  window.open(apkUrl, "_blank", "noopener,noreferrer");
}
