import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initDatabase } from "./db/index.ts";
import { restoreDailyReminderSchedule } from "./utils/dailyReminder.ts";
import {
  consumeWalletWidgetRoute,
  syncWalletWidgetSummary,
} from "./utils/walletWidget.ts";
import {
  consumeSummaryNotificationRoute,
  syncSummaryNotifications,
} from "./utils/summaryNotifications.ts";
import {
  applyTheme,
  getThemeMode,
  initializeSystemBars,
} from "./utils/theme.ts";

applyTheme(getThemeMode());

let resolveSystemBarsReady = () => {};
const systemBarsReady =
  "cordova" in window
    ? new Promise<void>((resolve) => {
        resolveSystemBarsReady = resolve;
      })
    : Promise.resolve();

document.addEventListener(
  "deviceready",
  () => {
    void initializeSystemBars().then(
      resolveSystemBarsReady,
      (error) => {
        console.error("Gagal menginisialisasi system bars:", error);
        resolveSystemBarsReady();
      },
    );
    void restoreDailyReminderSchedule().catch((error) => {
      console.error("Gagal memulihkan pengingat harian:", error);
    });
  },
  false,
);

document.addEventListener(
  "resume",
  () => {
    void initializeSystemBars();
    void consumeWalletWidgetRoute().catch((error) => {
      console.error("Gagal membuka halaman dari widget Wallet Wise:", error);
    });
    void syncWalletWidgetSummary().catch((error) => {
      console.error("Gagal memperbarui widget Wallet Wise:", error);
    });
    void syncSummaryNotifications().catch((error) => {
      console.error("Gagal memperbarui ringkasan keuangan:", error);
    });
    void consumeSummaryNotificationRoute().catch((error) => {
      console.error("Gagal membuka riwayat ringkasan:", error);
    });
  },
  false,
);

window.addEventListener("walletwise:data-invalidated", () => {
  void syncWalletWidgetSummary().catch((error) => {
    console.error("Gagal memperbarui widget Wallet Wise:", error);
  });
});

async function bootstrap() {
  try {
    await initDatabase();
  } catch (error) {
    console.error("Gagal inisialisasi database:", error);
  }

  await systemBarsReady;

  try {
    await syncSummaryNotifications();
  } catch (error) {
    console.error("Gagal memperbarui ringkasan keuangan:", error);
  }

  try {
    await consumeSummaryNotificationRoute();
  } catch (error) {
    console.error("Gagal membuka riwayat ringkasan:", error);
  }

  try {
    await consumeWalletWidgetRoute();
  } catch (error) {
    console.error("Gagal membuka halaman dari widget Wallet Wise:", error);
  }
  void syncWalletWidgetSummary().catch((error) => {
    console.error("Gagal memperbarui widget Wallet Wise:", error);
  });

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();
