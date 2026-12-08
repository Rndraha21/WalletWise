import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initDatabase } from "./db/index.ts";
import { restoreDailyReminderSchedule } from "./utils/dailyReminder.ts";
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
  },
  false,
);

async function bootstrap() {
  try {
    await initDatabase();
  } catch (error) {
    console.error("Gagal inisialisasi database:", error);
  }

  await systemBarsReady;

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();
