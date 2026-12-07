import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initDatabase } from "./db/index.ts";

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
