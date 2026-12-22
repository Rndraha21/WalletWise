import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import {
  deleteTransactionSummary,
  getTransactionSummary,
  getTransactionSummaryCategories,
  markTransactionSummaryRead,
  type SummaryTransactionType,
  type TransactionSummary,
  type TransactionSummaryCategory,
} from "../db/transactionSummaries";
import { PageBackHeader } from "../components/PageBackHeader";
import { TransactionSummaryPieChart } from "../components/TransactionSummaryPieChart";
import { formatRupiah } from "../utils/transactionFormat";
import { navigateBackOrFallback } from "../utils/navigation";
import { notifyTransactionSummariesUpdated } from "../utils/summaryNotifications";
import {
  formatSummaryMessage,
  formatSummaryPeriod,
  formatSummaryTime,
  getSummaryCadenceLabel,
} from "../utils/transactionSummaryFormat";

export function TransactionSummaryDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<TransactionSummary | null>(null);
  const [categories, setCategories] = useState<TransactionSummaryCategory[]>([]);
  const [type, setType] = useState<SummaryTransactionType>("expense");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      setError("");
      try {
        const [loadedSummary, loadedCategories] = await Promise.all([
          getTransactionSummary(id),
          getTransactionSummaryCategories(id),
        ]);
        if (!active) return;
        if (!loadedSummary) {
          setSummary(null);
          return;
        }
        setSummary(loadedSummary);
        setCategories(loadedCategories);
        if (!loadedSummary.readAt) {
          await markTransactionSummaryRead(id);
          if (active) {
            setSummary({ ...loadedSummary, readAt: new Date().toISOString() });
            notifyTransactionSummariesUpdated();
          }
        }
      } catch (loadError) {
        console.error("Gagal memuat detail ringkasan:", loadError);
        if (active) setError("Detail ringkasan gagal dimuat.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSummary();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteTransactionSummary(id);
      notifyTransactionSummariesUpdated();
      navigate("/notifications", { replace: true });
    } catch (deleteError) {
      console.error("Gagal menghapus ringkasan:", deleteError);
      setError("Ringkasan gagal dihapus.");
      setDeleting(false);
      setShowDeleteConfirmation(false);
    }
  }

  const selectedCategories = categories.filter((category) => category.type === type);
  const selectedTotal = type === "expense"
    ? summary?.expenseTotal ?? 0
    : summary?.incomeTotal ?? 0;

  return (
    <div className="space-y-4">
      <PageBackHeader
        title="Detail ringkasan"
        onBack={() => navigateBackOrFallback(navigate, "/notifications")}
      />

      {error && (
        <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="py-10 text-center text-sm text-neutral-muted">
          Memuat detail ringkasan...
        </p>
      ) : !summary ? (
        <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
          <p className="text-sm font-semibold text-neutral-dark">
            Ringkasan tidak ditemukan
          </p>
          <button
            type="button"
            onClick={() => navigate("/notifications", { replace: true })}
            className="mt-3 text-xs font-semibold text-primary"
          >
            Kembali ke riwayat
          </button>
        </div>
      ) : (
        <>
          <p className="px-1 text-center text-sm font-medium leading-relaxed text-neutral-dark">
            {formatSummaryMessage(summary.expenseTotal, summary.incomeTotal)}
          </p>

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4">
            <div className="space-y-1 text-center">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                {getSummaryCadenceLabel(summary.cadence)}
              </span>
              <p className="text-xs text-neutral-muted">
                {formatSummaryPeriod(summary.periodStart, summary.periodEnd)}
              </p>
              <p className="text-xs text-neutral-muted">
                Rekap pukul {formatSummaryTime(summary.periodEnd)}
              </p>
            </div>

            <div className="flex rounded-xl bg-bg p-1" role="tablist" aria-label="Jenis transaksi">
              {([
                ["expense", "Pengeluaran"],
                ["income", "Pemasukan"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={type === value}
                  onClick={() => setType(value)}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    type === value
                      ? "bg-surface text-primary shadow-sm"
                      : "text-neutral-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="text-center">
              <p className="text-xs text-neutral-muted">
                Total {type === "expense" ? "pengeluaran" : "pemasukan"}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-neutral-dark">
                {formatRupiah(selectedTotal)}
              </p>
            </div>
            <TransactionSummaryPieChart categories={selectedCategories} />
          </section>
        </>
      )}

      {summary && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div className="mx-auto w-full max-w-md">
            <button
              type="button"
              onClick={() => setShowDeleteConfirmation(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
            >
              <Trash2 className="h-4 w-4" />
              Hapus ringkasan
            </button>
          </div>
        </div>
      )}

      {showDeleteConfirmation && (
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-summary-title"
          >
            <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl">
              <div className="space-y-1">
                <h2
                  id="delete-summary-title"
                  className="text-sm font-semibold text-neutral-dark"
                >
                  Hapus ringkasan ini?
                </h2>
                <p className="text-xs leading-relaxed text-neutral-muted">
                  Ringkasan dan grafik kategori yang tersimpan akan dihapus.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setShowDeleteConfirmation(false)}
                  className="flex-1 rounded-xl border border-border px-3 py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDelete()}
                  className="flex-1 rounded-xl bg-danger px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {deleting ? "Menghapus..." : "Hapus"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      )}
    </div>
  );
}
