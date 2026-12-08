import { getUserProfile } from "../db";

const DAILY_REMINDER_STORAGE_KEY = "walletwise-daily-reminder";
const DAILY_REMINDER_NOTIFICATION_ID = 741001;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export interface DailyReminderSettings {
  enabled: boolean;
  time: string;
}

interface LocalNotification {
  id: number;
  title: string;
  text: string;
  sound: string;
  androidAllowWhileIdle: boolean;
  androidChannelId: string;
  androidChannelName: string;
  androidChannelDescription: string;
  androidChannelImportance: "IMPORTANCE_HIGH";
  trigger: {
    every: {
      hour: number;
      minute: number;
    };
  };
}

interface LocalNotificationsApi {
  canScheduleExactAlarms(): Promise<boolean>;
  hasPermission(): Promise<boolean>;
  openAlarmSettings(): Promise<void>;
  requestPermission(): Promise<boolean>;
  schedule(notification: LocalNotification): Promise<unknown>;
  cancel(id: number): Promise<unknown>;
}

declare global {
  interface Window {
    cordova?: {
      plugins?: {
        notification?: {
          local?: LocalNotificationsApi;
        };
      };
    };
  }
}

const DEFAULT_SETTINGS: DailyReminderSettings = {
  enabled: false,
  time: "",
};

function isValidTime(value: string) {
  return TIME_PATTERN.test(value);
}

function validateTime(value: string) {
  if (!isValidTime(value)) {
    throw new Error("Pilih waktu pengingat yang valid.");
  }
}

async function getReminderUserName() {
  const profile = await getUserProfile();
  const name = typeof profile?.name === "string" ? profile.name.trim() : "";
  return name || "kamu";
}

function getLocalNotifications() {
  return window.cordova?.plugins?.notification?.local ?? null;
}

function createReminderNotification(
  time: string,
  userName: string,
): LocalNotification {
  validateTime(time);
  const [hour, minute] = time.split(":").map(Number);
  return {
    id: DAILY_REMINDER_NOTIFICATION_ID,
    title: `Hei ${userName}!`,
    text: "Jangan lupa catat transaksi hari ini.",
    sound: "res://reminder.wav",
    androidAllowWhileIdle: true,
    androidChannelId: "walletwise_daily_reminder_v2",
    androidChannelName: "Pengingat harian",
    androidChannelDescription: "Pengingat untuk mencatat transaksi harian.",
    androidChannelImportance: "IMPORTANCE_HIGH",
    trigger: {
      every: { hour, minute },
    },
  };
}

export function getDailyReminderSettings(): DailyReminderSettings {
  const raw = localStorage.getItem(DAILY_REMINDER_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "enabled" in parsed &&
      "time" in parsed &&
      typeof parsed.enabled === "boolean" &&
      typeof parsed.time === "string" &&
      (parsed.time === "" || isValidTime(parsed.time))
    ) {
      return { enabled: parsed.enabled, time: parsed.time };
    }

    console.error("Pengaturan pengingat harian tidak valid.");
  } catch (error) {
    console.error("Gagal membaca pengaturan pengingat harian:", error);
  }

  return { ...DEFAULT_SETTINGS };
}

export function saveDailyReminderSettings(settings: DailyReminderSettings) {
  if (settings.time !== "" && !isValidTime(settings.time)) {
    throw new Error("Pilih waktu pengingat yang valid.");
  }

  localStorage.setItem(DAILY_REMINDER_STORAGE_KEY, JSON.stringify(settings));
}

export async function scheduleDailyReminder(time: string) {
  validateTime(time);
  const localNotifications = getLocalNotifications();
  if (!localNotifications) {
    throw new Error(
      "Plugin notifikasi lokal belum tersedia. Pasang plugin Cordova dan build ulang aplikasi.",
    );
  }

  if (!(await localNotifications.requestPermission())) {
    throw new Error(
      "Izin notifikasi belum diberikan. Aktifkan izin notifikasi WalletWise di pengaturan perangkat.",
    );
  }

  if (!(await localNotifications.canScheduleExactAlarms())) return false;

  const userName = await getReminderUserName();
  await localNotifications.schedule(
    createReminderNotification(time, userName),
  );
  return true;
}

export async function cancelDailyReminder() {
  const localNotifications = getLocalNotifications();
  if (!localNotifications) return;

  await localNotifications.cancel(DAILY_REMINDER_NOTIFICATION_ID);
}

export async function openDailyReminderAlarmSettings() {
  const localNotifications = getLocalNotifications();
  if (!localNotifications) {
    throw new Error(
      "Plugin notifikasi lokal belum tersedia. Build ulang aplikasi Cordova.",
    );
  }

  await localNotifications.openAlarmSettings();
}

export async function restoreDailyReminderSchedule(): Promise<boolean> {
  const settings = getDailyReminderSettings();
  if (!settings.enabled || !settings.time) return false;

  const localNotifications = getLocalNotifications();
  if (!localNotifications) {
    console.error(
      "Pengingat harian tersimpan, tetapi plugin notifikasi lokal belum tersedia.",
    );
    return false;
  }

  if (!(await localNotifications.hasPermission())) {
    console.warn(
      "Pengingat harian belum dijadwalkan karena izin notifikasi tidak aktif.",
    );
    return false;
  }

  if (!(await localNotifications.canScheduleExactAlarms())) {
    console.warn(
      "Pengingat harian belum dijadwalkan karena akses alarm tepat tidak aktif.",
    );
    return false;
  }

  const userName = await getReminderUserName();
  await localNotifications.schedule(
    createReminderNotification(settings.time, userName),
  );
  return true;
}
