import { ArrowDownToLine, Check } from "lucide-react";
import { useAppUpdateWatcher } from "../hooks/useAppUpdate";
import {
  APP_VERSION,
  dismissAppUpdate,
  openAppUpdateDownload,
  type AppUpdateInfo,
} from "../utils/appUpdate";

function formatSize(bytes?: number) {
  if (!bytes) return null;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function AppUpdateSheet({
  update,
  onDismiss,
}: {
  update: AppUpdateInfo;
  onDismiss: () => void;
}) {
  const mandatory = Boolean(update.mandatory);
  const size = formatSize(update.sizeBytes);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-neutral-dark/60 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-title"
      aria-describedby="app-update-description"
    >
      <button
        type="button"
        aria-label="Tutup pemberitahuan update"
        onClick={mandatory ? undefined : onDismiss}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative w-full max-w-sm rounded-3xl border border-border bg-surface p-5 shadow-xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border sm:hidden" />

        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <ArrowDownToLine className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="app-update-title"
                className="text-base font-bold text-neutral-dark"
              >
                Versi baru tersedia
              </h2>
              {mandatory && (
                <span className="rounded-full bg-tertiary-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-tertiary-hover">
                  Wajib
                </span>
              )}
            </div>
            <p
              id="app-update-description"
              className="mt-1 text-xs leading-relaxed text-neutral-muted"
            >
              Wallet Wise {update.version} sudah bisa dipasang.
              {size ? ` Ukuran ${size}.` : ""}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-border/70 bg-bg/70 px-3 py-2.5">
            <p className="text-[10px] font-medium uppercase tracking-wide text-neutral-muted">
              Terpasang
            </p>
            <p className="mt-0.5 text-sm font-bold text-neutral-dark">
              v{APP_VERSION}
            </p>
          </div>
          <div className="rounded-2xl border border-primary/25 bg-primary/5 px-3 py-2.5">
            <p className="text-[10px] font-medium uppercase tracking-wide text-primary">
              Terbaru
            </p>
            <p className="mt-0.5 text-sm font-bold text-primary">
              v{update.version}
            </p>
          </div>
        </div>

        {update.notes.length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-muted">
              Yang baru
            </p>
            <ul className="mt-2 space-y-2">
              {update.notes.map((note) => (
                <li
                  key={note}
                  className="flex items-start gap-2 text-xs leading-relaxed text-neutral-dark"
                >
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Check className="h-3 w-3" />
                  </span>
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          {!mandatory && (
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-neutral-dark transition-colors hover:bg-surface"
            >
              Nanti
            </button>
          )}
          <button
            type="button"
            onClick={() => openAppUpdateDownload(update.apkUrl)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-hover"
          >
            <ArrowDownToLine className="h-4 w-4" />
            Update sekarang
          </button>
        </div>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-neutral-muted">
          APK diunduh lewat browser. Buka file-nya, lalu izinkan pemasangan dari
          browser jika diminta. Data Wallet Wise tetap aman.
        </p>
      </div>
    </div>
  );
}

export function AppUpdateGate() {
  const update = useAppUpdateWatcher();
  if (!update) return null;

  return (
    <AppUpdateSheet
      update={update}
      onDismiss={() => dismissAppUpdate(update)}
    />
  );
}
