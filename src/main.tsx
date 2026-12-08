import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initDatabase } from "./db/index.ts";
import { restoreDailyReminderSchedule } from "./utils/dailyReminder.ts";
import { applyTheme, getThemeMode } from "./utils/theme.ts";

applyTheme(getThemeMode());

document.addEventListener(
  "deviceready",
  () => {
    void restoreDailyReminderSchedule().catch((error) => {
      console.error("Gagal memulihkan pengingat harian:", error);
    });
  },
  false,
);

async function bootstrap() {
  try {
    await initDatabase();
  } catch (error) {
    console.error("Gagal inisialisasi database:", error);
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();
