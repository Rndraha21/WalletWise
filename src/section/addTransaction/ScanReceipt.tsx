import { useRef, useState } from "react";
import { CameraIcon, PhotoIcon } from "@heroicons/react/24/outline";
import {
  scanReceipt,
  scanErrorMessage,
  ScanError,
  type ScanResult,
} from "../../utils/receiptScan";

interface ScanReceiptSectionProps {
  onResult: (result: ScanResult) => void;
}

export function ScanReceipt({ onResult }: ScanReceiptSectionProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function open(ref: React.RefObject<HTMLInputElement | null>) {
    setError(null);
    setDone(false);
    // cek koneksi SEBELUM membuka kamera/galeri
    if (!navigator.onLine) {
      setError(scanErrorMessage("offline"));
      return;
    }
    ref.current?.click();
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya foto yang sama bisa dipilih lagi
    if (!file) return;

    setLoading(true);
    setError(null);
    try {
      const result = await scanReceipt(file);
      onResult(result);
      setDone(true);
    } catch (err) {
      const code = err instanceof ScanError ? err.code : "failed";
      setError(scanErrorMessage(code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <label className="block text-xs font-semibold text-text mb-1.5">
        Atau scan struk agar lebih cepat
      </label>

      <div className="rounded-2xl bg-bg border border-dashed border-border p-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => open(cameraRef)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-primary text-white py-2.5 text-xs font-semibold disabled:opacity-50 hover:bg-primary-hover transition-colors"
          >
            <CameraIcon className="w-4 h-4" />
            Kamera
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => open(galleryRef)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-primary/10 text-primary py-2.5 text-xs font-semibold disabled:opacity-50 hover:bg-primary/15 transition-colors"
          >
            <PhotoIcon className="w-4 h-4" />
            Galeri
          </button>
        </div>

        {loading && (
          <p className="text-xs text-primary font-medium text-center">
            Membaca struk...
          </p>
        )}
        {done && !loading && (
          <p className="text-xs text-primary font-medium text-center">
            Struk terbaca. Periksa kembali data sebelum menyimpan.
          </p>
        )}
        {error && <p className="text-xs text-red-600 text-center">{error}</p>}

        <p className="text-[10px] text-neutral-muted text-center">
          Foto dikirim ke layanan AI untuk dibaca dan tidak disimpan di
          aplikasi.
        </p>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFile}
          className="hidden"
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />
      </div>
    </div>
  );
}
