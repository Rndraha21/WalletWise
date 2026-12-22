import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCheck, ChevronRight } from "lucide-react";
import {
  getTransactionSummaries,
  markAllTransactionSummariesRead,
  type TransactionSummary,
} from "../db/transactionSummaries";
import { PageBackHeader } from "../components/PageBackHeader";
import { navigateBackOrFallback } from "../utils/navigation";
import {
  addTransactionSummariesUpdatedListener,
  notifyTransactionSummariesUpdated,
} from "../utils/summaryNotifications";
import {
  formatSummaryMessage,
  formatSummaryTimestamp,
  getSummaryCadenceLabel,
} from "../utils/transactionSummaryFormat";

export function TransactionSummaryHistoryPage() {
  const navigate = useNavigate();
  const [summaries, setSummaries] = useState<TransactionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummaries = useCallback(async () => {
    setError("");
    try {
      setSummaries(await getTransactionSummaries());
    } catch (loadError) {
      console.error("Gagal memuat riwayat ringkasan:", loadError);
      setError("Riwayat ringkasan gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getTransactionSummaries()
      .then((loadedSummaries) => {
        if (active) setSummaries(loadedSummaries);
      })
      .catch((loadError) => {
        console.error("Gagal memuat riwayat ringkasan:", loadError);
        if (active) setError("Riwayat ringkasan gagal dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const refresh = () => void loadSummaries();
    const removeListener = addTransactionSummariesUpdatedListener(refresh);
    document.addEventListener("resume", refresh, false);
    return () => {
      removeListener();
      document.removeEventListener("resume", refresh, false);
    };
  }, [loadSummaries]);

  const unreadCount = summaries.filter((summary) => !summary.readAt).length;

  async function handleMarkAllRead() {
    try {
      await markAllTransactionSummariesRead();
      await loadSummaries();
      notifyTransactionSummariesUpdated();
    } catch (markError) {
      console.error("Gagal menandai ringkasan sebagai dibaca:", markError);
      setError("Ringkasan gagal ditandai sudah dibaca.");
    }
  }

  return (
    <div className="space-y-4">
      <PageBackHeader
        title="Riwayat notifikasi"
        onBack={() => navigateBackOrFallback(navigate, "/")}
        rightAction={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-primary hover:bg-surface"
            >
              <CheckCheck className="h-4 w-4" />
              Tandai dibaca
            </button>
          ) : undefined
        }
      />

      {error && (
        <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="py-10 text-center text-sm text-neutral-muted">
          Memuat riwayat ringkasan...
        </p>
      ) : summaries.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-sm font-semibold text-neutral-dark">
            Belum ada ringkasan
          </p>
          <p className="mt-1 text-xs leading-relaxed text-neutral-muted">
            Aktifkan Ringkasan keuangan di Pengaturan untuk membuat riwayat
            otomatis.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          {summaries.map((summary, index) => (
            <Link
              key={summary.id}
              to={`/notifications/${encodeURIComponent(summary.id)}`}
              className={`flex items-center gap-3 p-4 transition-colors hover:bg-bg/60 ${
                index < summaries.length - 1 ? "border-b border-border/70" : ""
              }`}
            >
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {summary.cadence === "daily"
                  ? "H"
                  : summary.cadence === "weekly"
                    ? "M"
                    : "B"}
                {!summary.readAt && (
                  <span
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-danger"
                    aria-label="Belum dibaca"
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-dark">
                  <span>{formatSummaryTimestamp(summary.generatedAt)}</span>
                  <span className="text-neutral-muted">·</span>
                  <span className="text-neutral-muted">
                    {getSummaryCadenceLabel(summary.cadence)}
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-neutral-muted">
                  {formatSummaryMessage(summary.expenseTotal, summary.incomeTotal)}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-neutral-muted" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
