import type { SummaryCadence } from "../db/transactionSummaries";

const STORAGE_KEY = "walletwise-summary-notifications";
const SUMMARY_UPDATED_EVENT = "walletwise:summaries-updated";

export interface SummaryNotificationSettings {
  enabled: boolean;
  cadence: SummaryCadence;
  time: string;
}

export interface SummaryNotificationStatus {
  exactAlarmAvailable: boolean;
  notificationsEnabled: boolean;
}

interface SummaryNotificationBridge {
  getSettings(
    success: (settings: SummaryNotificationSettings) => void,
    error: (error: string) => void,
  ): void;
  configure(
    settings: SummaryNotificationSettings,
    success: (result: SummaryNotificationSettings & SummaryNotificationStatus) => void,
    error: (error: string) => void,
  ): void;
  sync(
    success: (result: SummaryNotificationSettings & SummaryNotificationStatus) => void,
    error: (error: string) => void,
  ): void;
  requestNotificationPermission(
    success: (granted: number) => void,
    error: (error: string) => void,
  ): void;
  openAlarmSettings(success: () => void, error: (error: string) => void): void;
  openNotificationSettings(
    success: () => void,
    error: (error: string) => void,
  ): void;
  consumePendingRoute(success: (route: string) => void, error: (error: string) => void): void;
}

declare global {
  interface Window {
    WalletWiseSummaryNotifications?: SummaryNotificationBridge;
  }
}

export const DEFAULT_SUMMARY_NOTIFICATION_SETTINGS: SummaryNotificationSettings = {
  enabled: false,
  cadence: "weekly",
  time: "20:00",
};

function isCadence(value: unknown): value is SummaryCadence {
  return value === "daily" || value === "weekly" || value === "monthly";
}

function isValidSettings(value: unknown): value is SummaryNotificationSettings {
  if (typeof value !== "object" || value === null) return false;
  const settings = value as Record<string, unknown>;
  return (
    typeof settings.enabled === "boolean" &&
    isCadence(settings.cadence) &&
    typeof settings.time === "string" &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(settings.time)
  );
}

function getLocalSettings(): SummaryNotificationSettings {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...DEFAULT_SUMMARY_NOTIFICATION_SETTINGS };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidSettings(parsed)) return parsed;
    console.error("Pengaturan ringkasan keuangan lokal tidak valid.");
  } catch (error) {
    console.error("Gagal membaca pengaturan ringkasan keuangan:", error);
  }
  return { ...DEFAULT_SUMMARY_NOTIFICATION_SETTINGS };
}

function callBridge<T>(
  callback: (success: (value: T) => void, error: (error: string) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    callback(resolve, (error) => reject(new Error(error)));
  });
}

export async function getSummaryNotificationSettings(): Promise<SummaryNotificationSettings> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return getLocalSettings();
  const settings = await callBridge<SummaryNotificationSettings>((success, error) =>
    bridge.getSettings(success, error),
  );
  if (!isValidSettings(settings)) {
    throw new Error("Plugin mengembalikan pengaturan ringkasan yang tidak valid.");
  }
  return settings;
}

export async function configureSummaryNotifications(
  settings: SummaryNotificationSettings,
): Promise<SummaryNotificationStatus> {
  if (!isValidSettings(settings)) {
    throw new Error("Pilih frekuensi dan waktu ringkasan yang valid.");
  }
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return { exactAlarmAvailable: true, notificationsEnabled: true };
  }

  const result = await callBridge<
    SummaryNotificationSettings & SummaryNotificationStatus
  >((success, error) => bridge.configure(settings, success, error));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  return {
    exactAlarmAvailable: result.exactAlarmAvailable,
    notificationsEnabled: result.notificationsEnabled,
  };
}

export async function requestSummaryNotificationPermission(): Promise<boolean> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return true;
  const result = await callBridge<number>((success, error) =>
    bridge.requestNotificationPermission(success, error),
  );
  return result === 1;
}

export async function openSummaryAlarmSettings(): Promise<void> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return;
  await callBridge<void>((success, error) =>
    bridge.openAlarmSettings(success, error),
  );
}

export async function openSummaryNotificationSettings(): Promise<void> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return;
  await callBridge<void>((success, error) =>
    bridge.openNotificationSettings(success, error),
  );
}

export async function syncSummaryNotifications(): Promise<SummaryNotificationStatus | null> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return null;
  const result = await callBridge<SummaryNotificationSettings & SummaryNotificationStatus>(
    (success, error) => bridge.sync(success, error),
  );
  notifyTransactionSummariesUpdated();
  return {
    exactAlarmAvailable: result.exactAlarmAvailable,
    notificationsEnabled: result.notificationsEnabled,
  };
}

export async function consumeSummaryNotificationRoute(): Promise<void> {
  const bridge = window.WalletWiseSummaryNotifications;
  if (!bridge) return;
  const route = await callBridge<string>((success, error) =>
    bridge.consumePendingRoute(success, error),
  );
  if (route === "/notifications") {
    window.location.hash = `#${route}`;
  } else if (route) {
    console.error("Rute notifikasi ringkasan tidak dikenali:", route);
  }
}

export function notifyTransactionSummariesUpdated(): void {
  window.dispatchEvent(new Event(SUMMARY_UPDATED_EVENT));
}

export function addTransactionSummariesUpdatedListener(
  listener: () => void,
): () => void {
  window.addEventListener(SUMMARY_UPDATED_EVENT, listener);
  return () => window.removeEventListener(SUMMARY_UPDATED_EVENT, listener);
}
