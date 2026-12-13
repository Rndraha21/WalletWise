import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  deleteDebt,
  getAllDebts,
  getAllDebtFees,
  getAllDebtInstallments,
  getAllTransactions,
  getWalletsWithSummary,
  insertDebtFees,
  insertTransaction,
  type Debt,
  type DebtFee,
  type DebtInstallment,
  type Transaction,
  type WalletWithBalance,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { WalletDropdown } from "../section/debts/WalletDropdown";
import {
  formatThousands,
  parseDigits,
} from "../section/addTransaction/TransactionAmount";
import {
  getCachedDebtData,
  getCachedTransactions,
  getCachedWallets,
  invalidateDataCache,
  setCachedDebtData,
  setCachedTransactions,
  setCachedWallets,
} from "../utils/dataCache";
import {
  getInstallmentTotal,
  getPenaltyEstimate,
  type PenaltyEstimate,
} from "../utils/debtAccounting";
import { formatRupiah } from "../utils/transactionFormat";
import { SYSTEM_CATEGORY_IDS } from "../utils/transactionCategories";

type DebtFilter = "all" | "unpaid" | "paid";

interface DebtSummary extends Debt {
  installments: DebtInstallment[];
  fees: DebtFee[];
  payments: Transaction[];
  disbursement?: Transaction;
  initialObligation: number;
  paidAmount: number;
  lateFees: number;
  withheldDeductions: number;
  separatelyPaidCosts: number;
  netDisbursement: number;
  remaining: number;
  nextDueDate: string | null;
  penaltyEstimate: PenaltyEstimate;
  installmentPayments: Map<string, number>;
}

interface RepaymentForm {
  debtId: string;
  amount: number;
  walletId: string;
}

interface ManualFeeForm {
  debtId: string;
  title: string;
  amount: number;
}

interface ChartPoint {
  time: number;
  balance: number;
}

function createId(prefix: string) {
  return crypto.randomUUID ? crypto.randomUUID() : `${prefix}-${Date.now()}`;
}

function formatDate(value: string) {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function allocatePayments(
  installments: DebtInstallment[],
  payments: Transaction[],
) {
  const allocation = new Map<string, number>();
  let unallocated = payments.reduce((sum, payment) => sum + payment.amount, 0);

  for (const installment of [...installments].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.sequence - b.sequence,
  )) {
    const paid = Math.min(installment.amount, unallocated);
    allocation.set(installment.id, paid);
    unallocated -= paid;
  }
  return allocation;
}

function getNextUnpaidInstallment(debt: DebtSummary) {
  return [...debt.installments]
    .sort(
      (a, b) => a.dueDate.localeCompare(b.dueDate) || a.sequence - b.sequence,
    )
    .find(
      (installment) =>
        (debt.installmentPayments.get(installment.id) ?? 0) <
        installment.amount,
    );
}

function getInstallmentActionLabel(installment?: DebtInstallment) {
  if (!installment) return "Bayar cicilan";

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dueDate = installment.dueDate.slice(0, 10);

  if (dueDate < today) return "Bayar cicilan tertunggak";
  if (dueDate.slice(0, 7) === today.slice(0, 7)) {
    return "Bayar cicilan bulan ini";
  }
  return "Bayar cicilan berikutnya";
}

function getOutstandingPoints(debts: DebtSummary[]): ChartPoint[] {
  const events: { time: number; amount: number }[] = [];

  for (const debt of debts) {
    const createdAt = new Date(debt.createdAt).getTime();
    if (Number.isFinite(createdAt)) {
      events.push({ time: createdAt, amount: debt.initialObligation });
    }

    for (const fee of debt.fees) {
      if (fee.kind !== "late_fee") continue;
      const time = new Date(fee.createdAt).getTime();
      if (Number.isFinite(time)) events.push({ time, amount: fee.amount });
    }
    for (const payment of debt.payments) {
      const time = new Date(payment.createdAt).getTime();
      if (Number.isFinite(time)) events.push({ time, amount: -payment.amount });
    }
  }

  events.sort((a, b) => a.time - b.time);
  if (events.length === 0) return [];

  const points: ChartPoint[] = [];
  let balance = 0;
  let index = 0;
  while (index < events.length) {
    const time = events[index].time;
    let change = 0;
    while (index < events.length && events[index].time === time) {
      change += events[index].amount;
      index += 1;
    }
    balance = Math.max(0, balance + change);
    points.push({ time, balance });
  }

  const now = Date.now();
  const last = points[points.length - 1];
  if (last.time < now) points.push({ time: now, balance: last.balance });
  if (points.length === 1) {
    points.push({ time: points[0].time + 1, balance: points[0].balance });
  }
  return points;
}

function DebtOutstandingChart({ debts }: { debts: DebtSummary[] }) {
  const points = useMemo(() => getOutstandingPoints(debts), [debts]);
  const width = 360;
  const height = 152;
  const right = 12;
  const top = 14;
  const bottom = 28;
  const maximum = Math.max(1, ...points.map((point) => point.balance));
  const left = Math.max(100, formatThousands(maximum).length * 9 + 12);
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const firstTime = points[0]?.time ?? 0;
  const lastTime = points[points.length - 1]?.time ?? firstTime + 1;
  const timeRange = Math.max(1, lastTime - firstTime);
  const coordinates = points.map((point) => ({
    x: left + ((point.time - firstTime) / timeRange) * chartWidth,
    y: top + chartHeight - (point.balance / maximum) * chartHeight,
  }));
  const line = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const currentBalance = debts.reduce((sum, debt) => sum + debt.remaining, 0);

  return (
    <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-neutral-dark">
            Grafik sisa utang
          </h2>
          <p className="mt-0.5 text-xs text-neutral-muted">
            Denda yang dikonfirmasi ikut dihitung
          </p>
        </div>
        <p className="shrink-0 text-xs font-bold text-primary">
          {formatRupiah(currentBalance)}
        </p>
      </div>

      {points.length === 0 ? (
        <div className="grid h-32 place-items-center rounded-xl bg-bg text-xs text-neutral-muted">
          Grafik akan muncul setelah utang dicatat.
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Grafik perubahan total sisa utang"
            className="w-full"
          >
            {[0, 0.5, 1].map((fraction) => {
              const y = top + chartHeight * fraction;
              const value = Math.round(maximum * (1 - fraction));
              return (
                <g key={fraction}>
                  <line
                    x1={left}
                    y1={y}
                    x2={width - right}
                    y2={y}
                    stroke="currentColor"
                    className="text-border"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={left - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-neutral-muted"
                    fontSize="12"
                  >
                    {value === 0 ? "0" : formatThousands(value)}
                  </text>
                </g>
              );
            })}
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              className="text-primary"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {coordinates.map((point, index) => (
              <circle
                key={`${point.x}-${index}`}
                cx={point.x}
                cy={point.y}
                r="3"
                fill="currentColor"
                className="text-primary"
              />
            ))}
            <text
              x={left}
              y={height - 6}
              className="fill-neutral-muted"
              fontSize="12"
            >
              {formatDate(new Date(firstTime).toISOString())}
            </text>
            <text
              x={width - right}
              y={height - 6}
              textAnchor="end"
              className="fill-neutral-muted"
              fontSize="12"
            >
              {formatDate(new Date(lastTime).toISOString())}
            </text>
          </svg>
        </div>
      )}
    </section>
  );
}

export function DebtsPage() {
  const navigate = useNavigate();
  const [debts, setDebts] = useState<Debt[]>(
    () => getCachedDebtData()?.debts ?? [],
  );
  const [installments, setInstallments] = useState<DebtInstallment[]>(
    () => getCachedDebtData()?.installments ?? [],
  );
  const [fees, setFees] = useState<DebtFee[]>(
    () => getCachedDebtData()?.fees ?? [],
  );
  const [transactions, setTransactions] = useState<Transaction[]>(
    () => getCachedDebtData()?.transactions ?? getCachedTransactions(),
  );
  const [wallets, setWallets] = useState<WalletWithBalance[]>(() =>
    getCachedWallets(),
  );
  const [loading, setLoading] = useState(() => getCachedDebtData() === null);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<DebtFilter>("all");
  const [repayment, setRepayment] = useState<RepaymentForm | null>(null);
  const [manualFee, setManualFee] = useState<ManualFeeForm | null>(null);
  const [actionError, setActionError] = useState("");
  const [savingRepayment, setSavingRepayment] = useState(false);
  const [savingFee, setSavingFee] = useState(false);
  const [debtToDelete, setDebtToDelete] = useState<DebtSummary | null>(null);
  const [deletingDebt, setDeletingDebt] = useState(false);
  const [deleteDebtError, setDeleteDebtError] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const hasOpenDraft = Boolean(repayment || manualFee);

  useUnsavedBackGuard({
    when: hasOpenDraft || savingRepayment || savingFee,
    onAttemptLeave: () => {
      if (!savingRepayment && !savingFee) setShowCancelModal(true);
    },
  });

  const loadData = useCallback(async () => {
    try {
      const [debtList, installmentList, feeList, transactionList, walletList] =
        await Promise.all([
          getAllDebts(),
          getAllDebtInstallments(),
          getAllDebtFees(),
          getAllTransactions(),
          getWalletsWithSummary(),
        ]);
      setCachedDebtData({
        debts: debtList,
        installments: installmentList,
        fees: feeList,
        transactions: transactionList,
      });
      setCachedTransactions(transactionList);
      setCachedWallets(walletList);
      setLoadError("");
      setDebts(debtList);
      setInstallments(installmentList);
      setFees(feeList);
      setTransactions(transactionList);
      setWallets(walletList);
    } catch (err) {
      console.error("Gagal memuat data utang:", err);
      setLoadError("Data utang gagal dimuat. Coba muat ulang halaman.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAllDebts(),
      getAllDebtInstallments(),
      getAllDebtFees(),
      getAllTransactions(),
      getWalletsWithSummary(),
    ])
      .then(
        ([debtList, installmentList, feeList, transactionList, walletList]) => {
          if (!active) return;
          setCachedDebtData({
            debts: debtList,
            installments: installmentList,
            fees: feeList,
            transactions: transactionList,
          });
          setCachedTransactions(transactionList);
          setCachedWallets(walletList);
          setDebts(debtList);
          setInstallments(installmentList);
          setFees(feeList);
          setTransactions(transactionList);
          setWallets(walletList);
        },
      )
      .catch((err) => {
        console.error("Gagal memuat data utang:", err);
        if (active) {
          setLoadError("Data utang gagal dimuat. Coba muat ulang halaman.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const debtSummaries = useMemo<DebtSummary[]>(
    () =>
      debts.map((debt) => {
        const debtInstallments = installments
          .filter((installment) => installment.debtId === debt.id)
          .sort((a, b) => a.sequence - b.sequence);
        const debtFees = fees.filter((fee) => fee.debtId === debt.id);
        const linkedTransactions = transactions.filter(
          (transaction) => transaction.debtId === debt.id,
        );
        const payments = linkedTransactions
          .filter(
            (transaction) =>
              transaction.debtMovementType === "repayment" &&
              transaction.type === "expense",
          )
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const baseScheduleTotal = getInstallmentTotal(debtInstallments);
        const initialObligation = Math.max(debt.amount, baseScheduleTotal);
        const paidAmount = payments.reduce(
          (sum, payment) => sum + payment.amount,
          0,
        );
        const installmentPayments = allocatePayments(
          debtInstallments,
          payments,
        );
        const nextDueDate =
          debtInstallments.length > 0
            ? (debtInstallments.find(
                (installment) =>
                  (installmentPayments.get(installment.id) ?? 0) <
                  installment.amount,
              )?.dueDate ?? null)
            : debt.dueDate;
        const lateFees = debtFees
          .filter((fee) => fee.kind === "late_fee")
          .reduce((sum, fee) => sum + fee.amount, 0);
        const withheldDeductions = debtFees
          .filter(
            (fee) =>
              fee.kind === "upfront_deduction" && fee.settlement === "withheld",
          )
          .reduce((sum, fee) => sum + fee.amount, 0);
        const separatelyPaidCosts = debtFees
          .filter(
            (fee) =>
              fee.kind === "upfront_deduction" && fee.settlement === "wallet",
          )
          .reduce((sum, fee) => sum + fee.amount, 0);
        const remaining = Math.max(
          0,
          initialObligation + lateFees - paidAmount,
        );
        const penaltyEstimate = getPenaltyEstimate(
          debt.penaltyPolicy,
          debt.id,
          initialObligation,
          debt.dueDate,
          debtInstallments,
          payments,
          debtFees,
        );

        return {
          ...debt,
          installments: debtInstallments,
          fees: debtFees,
          payments,
          disbursement: linkedTransactions.find(
            (transaction) => transaction.debtMovementType === "disbursement",
          ),
          initialObligation,
          paidAmount,
          lateFees,
          withheldDeductions,
          separatelyPaidCosts,
          netDisbursement: Math.max(0, debt.amount - withheldDeductions),
          remaining,
          nextDueDate,
          penaltyEstimate,
          installmentPayments,
        };
      }),
    [debts, fees, installments, transactions],
  );

  const visibleDebts = debtSummaries.filter((debt) => {
    if (filter === "unpaid") return debt.remaining > 0;
    if (filter === "paid") return debt.remaining === 0;
    return true;
  });
  const totalOutstanding = debtSummaries.reduce(
    (sum, debt) => sum + debt.remaining,
    0,
  );
  const totalPaid = debtSummaries.reduce(
    (sum, debt) => sum + debt.paidAmount,
    0,
  );
  const selectedDebt = debtSummaries.find(
    (debt) => debt.id === repayment?.debtId,
  );
  const selectedWallet = wallets.find(
    (wallet) => wallet.id === repayment?.walletId,
  );
  const isRepaymentValid = Boolean(
    selectedDebt &&
    selectedWallet &&
    repayment &&
    Number.isSafeInteger(repayment.amount) &&
    repayment.amount > 0 &&
    repayment.amount <= selectedDebt.remaining &&
    repayment.amount <= selectedWallet.balance,
  );

  function openRepaymentForm(debt: DebtSummary) {
    setActionError("");
    setManualFee(null);
    const nextInstallment = getNextUnpaidInstallment(debt);
    const installmentBalance = nextInstallment
      ? nextInstallment.amount -
        (debt.installmentPayments.get(nextInstallment.id) ?? 0)
      : 0;
    setRepayment((current) =>
      current?.debtId === debt.id
        ? null
        : {
            debtId: debt.id,
            amount: installmentBalance,
            walletId: wallets[0]?.id ?? "",
          },
    );
  }

  async function handleSaveRepayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !repayment ||
      !selectedDebt ||
      !selectedWallet ||
      !isRepaymentValid ||
      savingRepayment
    ) {
      return;
    }

    setSavingRepayment(true);
    setActionError("");
    const transaction: Transaction = {
      id: createId("debt-repayment"),
      walletId: selectedWallet.id,
      title: `Cicilan: ${selectedDebt.title}`,
      type: "expense",
      amount: repayment.amount,
      category: "Pembayaran Utang",
      categoryId: SYSTEM_CATEGORY_IDS.debtRepayment,
      paymentMethod: selectedWallet.name,
      note: `${selectedDebt.title}`,
      createdAt: new Date().toISOString(),
      debtId: selectedDebt.id,
      debtMovementType: "repayment",
    };

    try {
      await insertTransaction(transaction);
      invalidateDataCache();
      setRepayment(null);
      await loadData();
    } catch (err) {
      console.error("Gagal mencatat pembayaran utang:", err);
      setActionError("Pembayaran gagal disimpan. Coba lagi.");
    } finally {
      setSavingRepayment(false);
    }
  }

  async function saveDebtFees(newFees: DebtFee[]) {
    if (savingFee || newFees.length === 0) return;
    setSavingFee(true);
    setActionError("");
    try {
      await insertDebtFees(newFees);
      setManualFee(null);
      invalidateDataCache();
      await loadData();
    } catch (err) {
      console.error("Gagal mencatat biaya utang:", err);
      setActionError("Biaya gagal disimpan. Coba lagi.");
    } finally {
      setSavingFee(false);
    }
  }

  function handleAddManualFee(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const debt = debtSummaries.find((item) => item.id === manualFee?.debtId);
    if (
      !manualFee ||
      !debt ||
      !manualFee.title.trim() ||
      !Number.isSafeInteger(manualFee.amount) ||
      manualFee.amount <= 0
    ) {
      return;
    }

    void saveDebtFees([
      {
        id: createId("debt-late-fee"),
        debtId: debt.id,
        title: manualFee.title.trim(),
        amount: manualFee.amount,
        kind: "late_fee",
        settlement: null,
        installmentId: null,
        createdAt: new Date().toISOString(),
      },
    ]);
  }

  function confirmPenaltyEstimate(debt: DebtSummary) {
    if (debt.penaltyEstimate.items.length === 0) return;
    const now = new Date().toISOString();
    const confirmedFees = debt.penaltyEstimate.items.map((item) => {
      const installment = debt.installments.find(
        (row) => row.id === item.installmentId,
      );
      return {
        id: createId("debt-late-fee"),
        debtId: debt.id,
        title: installment
          ? `Denda keterlambatan cicilan ${installment.sequence}`
          : "Denda keterlambatan",
        amount: item.amount,
        kind: "late_fee" as const,
        settlement: null,
        installmentId: item.installmentId,
        createdAt: now,
      };
    });
    void saveDebtFees(confirmedFees);
  }

  async function handleDeleteDebt() {
    if (!debtToDelete || deletingDebt || savingRepayment || savingFee) {
      return;
    }

    setDeletingDebt(true);
    setDeleteDebtError("");
    try {
      await deleteDebt(debtToDelete.id);
      invalidateDataCache();
      setRepayment((current) =>
        current?.debtId === debtToDelete.id ? null : current,
      );
      setManualFee((current) =>
        current?.debtId === debtToDelete.id ? null : current,
      );
      setDebtToDelete(null);
      await loadData();
    } catch (err) {
      console.error("Gagal menghapus utang:", err);
      setDeleteDebtError("Utang gagal dihapus. Coba lagi.");
    } finally {
      setDeletingDebt(false);
    }
  }

  function handleBackRequest() {
    if (savingRepayment || savingFee) return;
    if (hasOpenDraft) {
      setShowCancelModal(true);
      return;
    }
    navigate("/");
  }

  function handleConfirmLeave() {
    setShowCancelModal(false);
    navigate("/");
  }

  return (
    <div className="h-auto bg-bg space-y-4">
      <PageBackHeader
        title="Utang"
        showBackButton={false}
        onBack={handleBackRequest}
      />

      <div className="flex items-center justify-center gap-2 p-3 text-xs text-warning text-center">
        Utang sebaiknya dihindari. Aplikasi ini hanya membantu Anda mengelola
        utang agar lebih baik.
      </div>

      {loadError && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger">
          <p role="alert">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadData();
            }}
            className="mt-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}
      {actionError && (
        <p
          className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {loading && debtSummaries.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-border p-5 text-xs text-neutral-muted">
          Memuat utang...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary p-4 text-white shadow-sm">
              <div className="flex items-center gap-2 text-white/80">
                <CircleDollarSign className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Sisa Utang
                </span>
              </div>
              <p className="mt-2 text-base font-bold tabular-nums">
                {formatRupiah(totalOutstanding)}
              </p>
            </div>
            <div className="rounded-2xl bg-surface border border-border p-4 shadow-sm">
              <div className="flex items-center gap-2 text-neutral-muted">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Sudah Dibayar
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-neutral-dark tabular-nums">
                {formatRupiah(totalPaid)}
              </p>
            </div>
          </div>

          <DebtOutstandingChart debts={debtSummaries} />

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-neutral-dark">
                Daftar utang
              </h2>
              <div className="flex rounded-lg bg-surface border border-border p-0.5">
                {(
                  [
                    ["all", "Semua"],
                    ["unpaid", "Belum lunas"],
                    ["paid", "Lunas"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-md px-2 py-1 text-sm font-semibold transition-colors ${
                      filter === value
                        ? "bg-primary text-white"
                        : "text-neutral-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleDebts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center">
                <p className="text-xs font-semibold text-neutral-dark">
                  {debtSummaries.length === 0
                    ? "Belum ada utang dicatat"
                    : "Tidak ada utang pada filter ini"}
                </p>
                <p className="mt-1 text-xs text-neutral-muted">
                  Catat pinjaman supaya sisa kewajiban dan pembayarannya mudah
                  dipantau.
                </p>
              </div>
            ) : (
              visibleDebts.map((debt) => {
                const isPaid = debt.remaining === 0;
                const nextInstallment = getNextUnpaidInstallment(debt);
                const repaymentLabel =
                  getInstallmentActionLabel(nextInstallment);
                const isOverdue =
                  Boolean(debt.nextDueDate) &&
                  debt.nextDueDate! <
                    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}` &&
                  !isPaid;
                const progress =
                  debt.initialObligation > 0
                    ? Math.min(
                        100,
                        (debt.paidAmount / debt.initialObligation) * 100,
                      )
                    : 0;
                const isRepaying = repayment?.debtId === debt.id;
                const isAddingFee = manualFee?.debtId === debt.id;

                return (
                  <article
                    key={debt.id}
                    className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span
                          className={`shrink-0 mb-2 inline-block rounded-full px-2 py-1 text-xs font-semibold ${
                            isPaid
                              ? "bg-primary/10 text-primary"
                              : isOverdue
                                ? "bg-danger/10 text-danger"
                                : "bg-warning/10 text-warning"
                          }`}
                        >
                          {isPaid
                            ? "Lunas"
                            : isOverdue
                              ? "Jatuh tempo"
                              : "Belum lunas"}
                        </span>
                        <h3 className="truncate text-sm font-bold text-neutral-dark">
                          {debt.title}
                        </h3>
                        {debt.lender && (
                          <p className="mt-0.5 text-xs text-neutral-muted">
                            Pemberi pinjaman: {debt.lender}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Edit utang ${debt.title}`}
                          title="Edit utang"
                          disabled={
                            deletingDebt || savingRepayment || savingFee
                          }
                          onClick={() => navigate(`/debts/${debt.id}/edit`)}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-neutral-muted transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus utang ${debt.title}`}
                          title="Hapus utang"
                          disabled={
                            deletingDebt || savingRepayment || savingFee
                          }
                          onClick={() => {
                            setDeleteDebtError("");
                            setDebtToDelete(debt);
                            setRepayment(null);
                            setManualFee(null);
                          }}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-danger/5 text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {debt.description && (
                      <p className="text-xs leading-relaxed text-neutral-muted">
                        {debt.description}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-bg p-3">
                      <div>
                        <p className="text-[12px] text-neutral-muted">
                          Pokok pinjaman
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-neutral-dark tabular-nums">
                          {formatRupiah(debt.amount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] text-neutral-muted">
                          Dana bersih
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-neutral-dark tabular-nums">
                          {formatRupiah(debt.netDisbursement)}
                        </p>
                      </div>
                      {debt.initialObligation > debt.amount && (
                        <div>
                          <p className="text-[12px] text-neutral-muted">
                            Total jadwal
                          </p>
                          <p className="mt-0.5 text-xs font-semibold text-neutral-dark tabular-nums">
                            {formatRupiah(debt.initialObligation)}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-[12px] text-neutral-muted">
                          Denda dikonfirmasi
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-neutral-dark tabular-nums">
                          {formatRupiah(debt.lateFees)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] text-neutral-muted">
                          Sudah dibayar
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-neutral-dark tabular-nums">
                          {formatRupiah(debt.paidAmount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] text-neutral-muted">
                          Sisa kewajiban
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-primary tabular-nums">
                          {formatRupiah(debt.remaining)}
                        </p>
                      </div>
                    </div>

                    {debt.withheldDeductions > 0 && (
                      <p className="text-[12px] text-neutral-muted">
                        Potongan saat pencairan:{" "}
                        <span className="font-semibold text-neutral-dark">
                          {formatRupiah(debt.withheldDeductions)}
                        </span>
                      </p>
                    )}
                    {debt.separatelyPaidCosts > 0 && (
                      <p className="text-[12px] text-neutral-muted">
                        Biaya awal dibayar dari dompet:{" "}
                        <span className="font-semibold text-neutral-dark">
                          {formatRupiah(debt.separatelyPaidCosts)}
                        </span>
                      </p>
                    )}

                    <div className="h-1.5 overflow-hidden rounded-full bg-bg">
                      <div
                        className="h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-neutral-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        Dicatat {formatDate(debt.createdAt)}
                      </span>
                      {debt.nextDueDate && (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            isOverdue ? "text-danger" : ""
                          }`}
                        >
                          <Clock3 className="h-3 w-3" />
                          Jatuh tempo {formatDate(debt.nextDueDate)}
                        </span>
                      )}
                      {debt.disbursement && (
                        <span>
                          Dana masuk: {debt.disbursement.paymentMethod}
                        </span>
                      )}
                    </div>

                    {debt.installments.length > 0 && (
                      <details className="rounded-xl border border-border px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold text-neutral-dark">
                          Jadwal cicilan ({debt.installments.length})
                        </summary>
                        <div className="mt-2 divide-y divide-border">
                          {debt.installments.map((installment) => {
                            const paid =
                              debt.installmentPayments.get(installment.id) ?? 0;
                            const remaining = Math.max(
                              0,
                              installment.amount - paid,
                            );
                            return (
                              <div
                                key={installment.id}
                                className="flex items-center justify-between gap-3 py-2 text-xs"
                              >
                                <span className="min-w-0 text-neutral-muted">
                                  Cicilan {installment.sequence} ·{" "}
                                  {formatDate(installment.dueDate)}
                                </span>
                                <span className="shrink-0 text-right">
                                  <span className="block font-semibold text-neutral-dark">
                                    {formatRupiah(installment.amount)}
                                  </span>
                                  <span
                                    className={
                                      remaining === 0
                                        ? "text-primary"
                                        : "text-neutral-muted"
                                    }
                                  >
                                    {remaining === 0
                                      ? "Lunas"
                                      : `Sisa ${formatRupiah(remaining)}`}
                                  </span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}

                    {debt.fees.length > 0 && (
                      <details className="rounded-xl border border-border px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold text-neutral-dark">
                          Rincian biaya ({debt.fees.length})
                        </summary>
                        <div className="mt-2 divide-y divide-border">
                          {debt.fees.map((fee) => (
                            <div
                              key={fee.id}
                              className="flex items-center justify-between gap-3 py-2 text-xs"
                            >
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-neutral-dark">
                                  {fee.title}
                                </span>
                                <span className="block text-neutral-muted">
                                  {fee.kind === "upfront_deduction"
                                    ? fee.settlement === "withheld"
                                      ? "Potongan pencairan"
                                      : "Dibayar dari dompet"
                                    : "Denda keterlambatan"}
                                  {" · "}
                                  {formatDate(fee.createdAt)}
                                </span>
                              </span>
                              <span className="shrink-0 font-semibold text-neutral-dark">
                                {formatRupiah(fee.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    {debt.penaltyEstimate.total > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                        <p className="text-xs font-semibold text-amber-900">
                          Estimasi denda belum masuk ke sisa kewajiban
                        </p>
                        <p className="mt-1 text-xs font-bold text-amber-900">
                          {formatRupiah(debt.penaltyEstimate.total)}
                        </p>
                        <button
                          type="button"
                          disabled={savingFee}
                          onClick={() => confirmPenaltyEstimate(debt)}
                          className="mt-2 w-full rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Konfirmasi denda sesuai tagihan
                        </button>
                      </div>
                    )}

                    {debt.payments.length > 0 && (
                      <details className="rounded-xl border border-border px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold text-neutral-dark">
                          Riwayat pembayaran ({debt.payments.length})
                        </summary>
                        <div className="mt-2 divide-y divide-border">
                          {[...debt.payments].reverse().map((payment) => (
                            <button
                              key={payment.id}
                              type="button"
                              onClick={() =>
                                navigate(`/receipt/${payment.id}`, {
                                  state: { transaction: payment },
                                })
                              }
                              className="flex w-full items-center justify-between gap-3 py-2 text-left"
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-semibold text-neutral-dark">
                                  {payment.paymentMethod}
                                </span>
                                <span className="block text-xs text-neutral-muted">
                                  {formatDate(payment.createdAt)}
                                </span>
                              </span>
                              <span className="shrink-0 text-xs font-semibold text-danger">
                                -{formatRupiah(payment.amount)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </details>
                    )}

                    {!isPaid && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setManualFee((current) =>
                              current?.debtId === debt.id
                                ? null
                                : {
                                    debtId: debt.id,
                                    title: "Denda keterlambatan",
                                    amount: 0,
                                  },
                            );
                            setRepayment(null);
                            setActionError("");
                          }}
                          className="rounded-xl border border-warning/25 bg-warning/20 px-3 py-2.5 text-xs font-semibold text-warning/70"
                        >
                          {isAddingFee ? "Tutup denda" : "Catat denda"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openRepaymentForm(debt)}
                          className="rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary/15"
                        >
                          {isRepaying ? "Tutup pembayaran" : repaymentLabel}
                        </button>
                      </div>
                    )}

                    {isAddingFee && manualFee && (
                      <form
                        noValidate
                        onSubmit={handleAddManualFee}
                        className="space-y-3 rounded-xl border border-border bg-bg p-3"
                      >
                        <div className="space-y-1">
                          <label
                            htmlFor={`fee-title-${debt.id}`}
                            className="block text-xs font-semibold text-neutral-dark"
                          >
                            Jenis denda / biaya
                          </label>
                          <input
                            id={`fee-title-${debt.id}`}
                            type="text"
                            value={manualFee.title}
                            onChange={(event) =>
                              setManualFee((current) =>
                                current
                                  ? { ...current, title: event.target.value }
                                  : current,
                              )
                            }
                            className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-neutral-dark"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`fee-amount-${debt.id}`}
                            className="block text-xs font-semibold text-neutral-dark"
                          >
                            Nominal aktual
                          </label>
                          <div className="flex items-center rounded-xl border border-border bg-surface px-3">
                            <span className="mr-2 text-xs text-neutral-muted">
                              Rp
                            </span>
                            <input
                              id={`fee-amount-${debt.id}`}
                              type="text"
                              inputMode="numeric"
                              value={formatThousands(manualFee.amount)}
                              onChange={(event) =>
                                setManualFee((current) =>
                                  current
                                    ? {
                                        ...current,
                                        amount: parseDigits(event.target.value),
                                      }
                                    : current,
                                )
                              }
                              placeholder="0"
                              className="w-full bg-transparent py-2.5 text-xs text-neutral-dark"
                            />
                          </div>
                        </div>
                        <button
                          type="submit"
                          disabled={
                            savingFee ||
                            !manualFee.title.trim() ||
                            !Number.isSafeInteger(manualFee.amount) ||
                            manualFee.amount <= 0
                          }
                          className="w-full rounded-xl bg-amber-700 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Simpan denda aktual
                        </button>
                      </form>
                    )}

                    {isRepaying && repayment && (
                      <form
                        noValidate
                        onSubmit={handleSaveRepayment}
                        className="space-y-3 rounded-xl border border-border bg-bg p-3"
                      >
                        <div className="space-y-1">
                          <label
                            htmlFor={`repayment-amount-${debt.id}`}
                            className="block text-xs font-semibold text-neutral-dark"
                          >
                            Nominal pembayaran
                          </label>
                          <div className="flex items-center rounded-xl border border-border bg-surface px-3">
                            <span className="mr-2 text-xs font-semibold text-neutral-muted">
                              Rp
                            </span>
                            <input
                              id={`repayment-amount-${debt.id}`}
                              type="text"
                              inputMode="numeric"
                              value={formatThousands(repayment.amount)}
                              onChange={(event) => {
                                setRepayment((current) =>
                                  current
                                    ? {
                                        ...current,
                                        amount: parseDigits(event.target.value),
                                      }
                                    : current,
                                );
                                setActionError("");
                              }}
                              placeholder="0"
                              aria-invalid={repayment.amount > debt.remaining}
                              className="w-full bg-transparent py-2.5 text-xs text-neutral-dark focus:outline-none tabular-nums"
                            />
                          </div>
                          {nextInstallment && (
                            <p className="text-xs text-neutral-muted">
                              {repaymentLabel}. Jatuh tempo{" "}
                              {formatDate(nextInstallment.dueDate)}; sisa
                              cicilan{" "}
                              {formatRupiah(
                                nextInstallment.amount -
                                  (debt.installmentPayments.get(
                                    nextInstallment.id,
                                  ) ?? 0),
                              )}
                              .
                            </p>
                          )}
                          <p className="text-xs text-neutral-muted">
                            Maksimal {formatRupiah(debt.remaining)}. Pembayaran
                            otomatis dialokasikan ke tagihan tertua.
                          </p>
                        </div>

                        <WalletDropdown
                          wallets={wallets}
                          value={repayment.walletId}
                          onChange={(walletId) => {
                            setRepayment((current) =>
                              current ? { ...current, walletId } : current,
                            );
                            setActionError("");
                          }}
                          label="Bayar dari dompet"
                        />

                        {repayment.amount > 0 &&
                          selectedWallet &&
                          repayment.amount > selectedWallet.balance && (
                            <p className="text-xs text-danger">
                              Saldo {selectedWallet.name} tidak mencukupi.
                            </p>
                          )}
                        <button
                          type="submit"
                          disabled={!isRepaymentValid || savingRepayment}
                          className="w-full rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {savingRepayment
                            ? "Menyimpan..."
                            : "Simpan Pembayaran"}
                        </button>
                      </form>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </>
      )}

      {debtToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-debt-title"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl">
            <div className="space-y-1.5">
              <h2
                id="delete-debt-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Hapus Utang?
              </h2>
              <p className="text-xs leading-relaxed text-neutral-muted">
                Utang{" "}
                <span className="font-semibold text-neutral-dark">
                  "{debtToDelete.title}"
                </span>{" "}
                beserta jadwal, rincian biaya, dan transaksi pencairan maupun
                pembayaran terkait akan dihapus permanen. Saldo dompet akan
                disesuaikan. Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            {deleteDebtError && (
              <p className="text-xs font-medium text-danger" role="alert">
                {deleteDebtError}
              </p>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={deletingDebt}
                onClick={() => {
                  setDebtToDelete(null);
                  setDeleteDebtError("");
                }}
                className="flex-1 rounded-xl border border-border bg-bg py-2.5 text-xs font-semibold text-neutral-dark disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingDebt}
                onClick={() => void handleDeleteDebt()}
                className="flex-1 rounded-xl bg-danger py-2.5 text-xs font-semibold text-white hover:bg-danger/80 disabled:opacity-50"
              >
                {deletingDebt ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CancelTransactionModal
        open={showCancelModal}
        kindLabel={manualFee ? "pencatatan denda" : "pembayaran utang"}
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={handleConfirmLeave}
      />

      <button
        type="button"
        aria-label="Tambah utang"
        title="Tambah utang"
        onClick={() => navigate("/debts/new")}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition hover:bg-primary-hover active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
