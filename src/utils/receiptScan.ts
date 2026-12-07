export interface ScannedItem {
  name: string;
  qty: number;
  price: number;
}

export interface ScanResult {
  documentType?: "receipt" | "transfer";
  merchant?: string;
  total?: number;
  date?: string;
  time?: string;
  category?: string;
  items: ScannedItem[];
  transferAmount?: number;
  adminFee?: number;
  senderName?: string;
  recipientName?: string;
}

export type ScanErrorCode =
  "offline" | "timeout" | "busy" | "unreadable" | "failed";

export class ScanError extends Error {
  code: ScanErrorCode;
  constructor(code: ScanErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

const SCAN_ENDPOINT =
  "https://walletwise-receipt-worker.walletwise.workers.dev/scan-receipt";
const TIMEOUT_MS = 55_000;

function compressImage(
  file: File,
  maxSide = 1600,
  quality = 0.8,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new ScanError("failed", "Canvas tidak tersedia"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality).split(",")[1]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ScanError("unreadable", "Gambar tidak bisa dibuka"));
    };
    img.src = url;
  });
}

export async function scanReceipt(file: File): Promise<ScanResult> {
  if (!navigator.onLine) {
    throw new ScanError("offline", "Tidak ada koneksi internet");
  }

  const image = await compressImage(file);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(SCAN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image, mimeType: "image/jpeg" }),
      signal: controller.signal,
    });

    if (res.status === 429 || res.status === 503) {
      throw new ScanError("busy", "Layanan scan sedang sibuk");
    }
    if (res.status === 504) {
      throw new ScanError("timeout", "Waktu habis");
    }
    if (!res.ok) {
      throw new ScanError("failed", `Server error ${res.status}`);
    }

    const data = (await res.json()) as ScanResult;
    if (!data || (!data.total && (!data.items || data.items.length === 0))) {
      throw new ScanError("unreadable", "Struk tidak terbaca");
    }
    return { ...data, items: data.items ?? [] };
  } catch (err) {
    if (err instanceof ScanError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ScanError("timeout", "Waktu habis");
    }
    throw new ScanError("offline", "Gagal terhubung ke server");
  } finally {
    clearTimeout(timer);
  }
}

export function scanErrorMessage(code: ScanErrorCode): string {
  switch (code) {
    case "offline":
      return "Scan struk butuh koneksi internet. Sambungkan dulu, atau isi transaksi secara manual.";
    case "timeout":
      return "Proses terlalu lama. Coba lagi atau isi manual.";
    case "busy":
      return "Layanan scan sedang sibuk. Coba lagi nanti atau isi manual.";
    case "unreadable":
      return "Struk tidak terbaca. Coba foto lebih jelas atau isi manual.";
    default:
      return "Scan gagal. Silakan isi manual.";
  }
}
