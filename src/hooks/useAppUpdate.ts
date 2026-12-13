import { useEffect, useSyncExternalStore } from "react";
import {
  checkForAppUpdate,
  getCurrentAppUpdate,
  isNativeApp,
  publishAppUpdate,
  subscribeToAppUpdate,
} from "../utils/appUpdate";

export function useAppUpdateWatcher() {
  const update = useSyncExternalStore(
    subscribeToAppUpdate,
    getCurrentAppUpdate,
    getCurrentAppUpdate,
  );

  useEffect(() => {
    if (!isNativeApp()) return;

    let cancelled = false;
    let running = false;

    async function run(force: boolean) {
      if (running) return;
      running = true;
      try {
        const result = await checkForAppUpdate({ force });
        if (!cancelled && result.status === "available") {
          publishAppUpdate(result.update);
        }
      } finally {
        running = false;
      }
    }

    // Cek pertama setelah app siap, lalu ulangi saat app kembali dibuka.
    // checkForAppUpdate sendiri membatasi request jaringan ke 1x per 24 jam.
    void run(false);
    const handleResume = () => void run(false);
    document.addEventListener("resume", handleResume);

    return () => {
      cancelled = true;
      document.removeEventListener("resume", handleResume);
    };
  }, []);

  return update;
}
