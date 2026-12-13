import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Versi aplikasi diambil dari config.xml supaya bundle tidak pernah beda
// dengan APK yang sedang dibangun. Cordova membaca `android-versionCode`,
// bukan `android:versionCode`, jadi kalau atribut itu tidak ada kita pakai
// pola yang sama seperti Cordova: major * 10000 + minor * 100 + patch.
function readAppVersion() {
  const configPath = fileURLToPath(
    new URL("../myApp/config.xml", import.meta.url),
  );
  const xml = readFileSync(configPath, "utf8");
  const version = /<widget[^>]*\sversion="([^"]+)"/.exec(xml)?.[1] ?? "0.0.0";
  const explicitCode = /android-versionCode="(\d+)"/.exec(xml)?.[1];
  const parts = version
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  const [major = 0, minor = 0, patch = 0] = parts;

  return {
    version,
    versionCode: explicitCode
      ? Number.parseInt(explicitCode, 10)
      : major * 10000 + minor * 100 + patch,
  };
}

const appVersion = readAppVersion();

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(appVersion.version),
    __APP_VERSION_CODE__: JSON.stringify(appVersion.versionCode),
  },
});
