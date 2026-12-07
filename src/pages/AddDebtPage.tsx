import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import {
  createDebt,
  getAllDebts,
  getAllDebtFees,
  getAllDebtInstallments,
  getAllTransactions,
  getWalletsWithSummary,
  type Debt,
  type DebtFee,
  type DebtInstallment,
  type DebtPenaltyPolicy,
  type DebtFeeSettlement,
  type Transaction,
  type WalletWithBalance,
  updateDebtRecords,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { WalletDropdown } from "../section/debts/WalletDropdown";
import {
  formatThousands,
  parseDigits,
} from "../section/addTransaction/TransactionAmount";
import { invalidateDataCache } from "../utils/dataCache";
import { formatRupiah } from "../utils/transactionFormat";

type Frequency = "weekly" | "biweekly" | "monthly";
type PenaltyKind = "fixed" | "daily" | "tiered";
type PenaltyScope = "once" | "per_installment";

interface FeeDraft {
  id: string;
  title: string;
  amount: number;
  settlement: Exclude<DebtFeeSettlement, null>;
  walletId: string;
  createdAt?: string;
}

interface LateFeeDraft {
  id: string;
  title: string;
  amount: number;
  installmentSequence: number | null;
  createdAt: string;
}

interface TierDraft {
  id: string;
  afterDays: string;
  amount: number;
}

interface InstallmentDraft {
  sequence: number;
  dueDate: string;
  amount: number;
}

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: "weekly", label: "Mingguan" },
  { value: "biweekly", label: "2 Mingguan" },
  { value: "monthly", label: "Bulanan" },
];

const PENALTY_TYPES: { value: PenaltyKind; label: string }[] = [
  { value: "fixed", label: "Sekali" },
  { value: "daily", label: "Per hari" },
  { value: "tiered", label: "Bertingkat" },
];

function createId(prefix: string) {
  return crypto.randomUUID ? crypto.randomUUID() : `${prefix}-${Date.now()}`;
}

function dateForInstallment(
  firstDueDate: string,
  index: number,
  frequency: Frequency,
) {
  const [year, month, day] = firstDueDate.split("-").map(Number);
  if (!year || !month || !day) return "";

  if (frequency === "weekly" || frequency === "biweekly") {
    const date = new Date(Date.UTC(year, month - 1, day));
    date.setUTCDate(
      date.getUTCDate() + index * (frequency === "weekly" ? 7 : 14),
    );
    return date.toISOString().slice(0, 10);
  }

  const targetMonth = month - 1 + index;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0),
  ).getUTCDate();
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

function moneyInput(value: number, onChange: (amount: number) => void) {
  return {
    type: "text" as const,
    inputMode: "numeric" as const,
    value: formatThousands(value),
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      onChange(parseDigits(event.target.value)),
  };
}

export function AddDebtPage() {
  const navigate = useNavigate();
  const { debtId: editDebtId } = useParams<{ debtId: string }>();
  const isEditing = Boolean(editDebtId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [lender, setLender] = useState("");
  const [amount, setAmount] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [disbursementWalletId, setDisbursementWalletId] = useState("");
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [walletError, setWalletError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loadingDebt, setLoadingDebt] = useState(Boolean(editDebtId));
  const [loadedDebtId, setLoadedDebtId] = useState<string | null>(null);
  const [originalDebt, setOriginalDebt] = useState<Debt | null>(null);
  const [originalInstallments, setOriginalInstallments] = useState<
    DebtInstallment[]
  >([]);
  const [originalTransactions, setOriginalTransactions] = useState<
    Transaction[]
  >([]);
  const [fees, setFees] = useState<FeeDraft[]>([]);
  const [lateFees, setLateFees] = useState<LateFeeDraft[]>([]);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [installmentCount, setInstallmentCount] = useState(3);
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [firstDueDate, setFirstDueDate] = useState("");
  const [installmentAmounts, setInstallmentAmounts] = useState<
    Record<number, number>
  >({});
  const [installmentDates, setInstallmentDates] = useState<
    Record<number, string>
  >({});
  const [penaltyEnabled, setPenaltyEnabled] = useState(false);
  const [penaltyKind, setPenaltyKind] = useState<PenaltyKind>("fixed");
  const [penaltyScope, setPenaltyScope] =
    useState<PenaltyScope>("per_installment");
  const [graceDays, setGraceDays] = useState(0);
  const [fixedPenalty, setFixedPenalty] = useState(0);
  const [dailyPenalty, setDailyPenalty] = useState(0);
  const [maximumDailyPenalty, setMaximumDailyPenalty] = useState(0);
  const [tiers, setTiers] = useState<TierDraft[]>([
    { id: createId("tier"), afterDays: "1", amount: 0 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadFormData() {
      try {
        const walletList = await getWalletsWithSummary();
        if (!active) return;
        setWallets(walletList);
        if (!editDebtId) return;

        const [debtList, installmentList, feeList, transactionList] =
          await Promise.all([
            getAllDebts(),
            getAllDebtInstallments(),
            getAllDebtFees(),
            getAllTransactions(),
          ]);
        if (!active) return;

        const debt = debtList.find((item) => item.id === editDebtId);
        if (!debt) {
          setLoadError("Utang tidak ditemukan.");
          setOriginalDebt(null);
          setLoadedDebtId(editDebtId);
          return;
        }

        const debtInstallments = installmentList
          .filter((item) => item.debtId === debt.id)
          .sort((a, b) => a.sequence - b.sequence);
        const debtFees = feeList.filter((item) => item.debtId === debt.id);
        const debtTransactions = transactionList.filter(
          (item) => item.debtId === debt.id,
        );
        const debtUpfrontFees = debtFees.filter(
          (fee) => fee.kind === "upfront_deduction",
        );
        const debtLateFees = debtFees.filter((fee) => fee.kind === "late_fee");
        const policy = debt.penaltyPolicy;

        setOriginalDebt(debt);
        setOriginalInstallments(debtInstallments);
        setOriginalTransactions(debtTransactions);
        setTitle(debt.title);
        setDescription(debt.description);
        setLender(debt.lender);
        setAmount(debt.amount);
        setDueDate(debt.dueDate ?? "");
        setDisbursementWalletId(
          debtTransactions.find(
            (item) => item.debtMovementType === "disbursement",
          )?.walletId ?? "",
        );
        setFees(
          debtUpfrontFees.map((fee) => ({
            id: fee.id,
            title: fee.title,
            amount: fee.amount,
            settlement: fee.settlement === "wallet" ? "wallet" : "withheld",
            walletId:
              debtTransactions.find((item) => item.debtFeeId === fee.id)
                ?.walletId ?? "",
            createdAt: fee.createdAt,
          })),
        );
        setLateFees(
          debtLateFees.map((fee) => ({
            id: fee.id,
            title: fee.title,
            amount: fee.amount,
            installmentSequence:
              debtInstallments.find(
                (installment) => installment.id === fee.installmentId,
              )?.sequence ?? null,
            createdAt: fee.createdAt,
          })),
        );
        setScheduleEnabled(debtInstallments.length > 0);
        setInstallmentCount(Math.max(1, debtInstallments.length));
        setFirstDueDate(debtInstallments[0]?.dueDate ?? debt.dueDate ?? "");
        setInstallmentDates(
          Object.fromEntries(
            debtInstallments.map((item) => [item.sequence, item.dueDate]),
          ),
        );
        setInstallmentAmounts(
          Object.fromEntries(
            debtInstallments.map((item) => [item.sequence, item.amount]),
          ),
        );
        if (policy) {
          setPenaltyEnabled(true);
          setPenaltyKind(policy.kind);
          setPenaltyScope(policy.scope);
          setGraceDays(policy.graceDays);
          setFixedPenalty(policy.amount ?? 0);
          setDailyPenalty(policy.amountPerDay ?? 0);
          setMaximumDailyPenalty(policy.maximumAmount ?? 0);
          if (policy.tiers?.length) {
            setTiers(
              policy.tiers.map((tier) => ({
                id: createId("tier"),
                afterDays: String(tier.afterDays),
                amount: tier.amount,
              })),
            );
          }
        }
        setLoadedDebtId(editDebtId);
      } catch (err) {
        console.error("Gagal memuat data utang:", err);
        if (active) {
          if (editDebtId) {
            setLoadError("Data utang gagal dimuat. Coba lagi.");
            setOriginalDebt(null);
            setLoadedDebtId(editDebtId);
          } else {
            setWalletError("Daftar dompet gagal dimuat.");
          }
        }
      } finally {
        if (active) setLoadingDebt(false);
      }
    }

    void loadFormData();

    return () => {
      active = false;
    };
  }, [editDebtId]);

  const schedule = useMemo<InstallmentDraft[]>(() => {
    if (
      !scheduleEnabled ||
      !firstDueDate ||
      !Number.isSafeInteger(installmentCount) ||
      installmentCount < 1 ||
      installmentCount > 120 ||
      amount < 1
    ) {
      return [];
    }

    const baseAmount = Math.floor(amount / installmentCount);
    const remainder = amount % installmentCount;
    return Array.from({ length: installmentCount }, (_, index) => ({
      sequence: index + 1,
      dueDate:
        installmentDates[index + 1] ??
        dateForInstallment(firstDueDate, index, frequency),
      amount:
        installmentAmounts[index + 1] ??
        baseAmount + (index < remainder ? 1 : 0),
    }));
  }, [
    amount,
    firstDueDate,
    frequency,
    installmentAmounts,
    installmentDates,
    installmentCount,
    scheduleEnabled,
  ]);

  const scheduledTotal = schedule.reduce(
    (sum, installment) => sum + installment.amount,
    0,
  );
  const withheldTotal = fees
    .filter((fee) => fee.settlement === "withheld")
    .reduce((sum, fee) => sum + fee.amount, 0);
  const netDisbursement = amount - withheldTotal;
  const disbursementWallet = wallets.find(
    (wallet) => wallet.id === disbursementWalletId,
  );
  const invalidFee = fees.some(
    (fee) =>
      !fee.title.trim() ||
      !Number.isSafeInteger(fee.amount) ||
      fee.amount <= 0 ||
      (fee.settlement === "wallet" &&
        (!fee.walletId ||
          !wallets.some((wallet) => wallet.id === fee.walletId))),
  );
  const invalidTier =
    penaltyKind === "tiered" &&
    (tiers.length === 0 ||
      tiers.some(
        (tier) =>
          !Number.isSafeInteger(Number(tier.afterDays)) ||
          Number(tier.afterDays) < 1 ||
          !Number.isSafeInteger(tier.amount) ||
          tier.amount <= 0,
      ) ||
      new Set(tiers.map((tier) => Number(tier.afterDays))).size !==
        tiers.length);
  const penaltyValid =
    !penaltyEnabled ||
    (graceDays >= 0 &&
      Number.isSafeInteger(graceDays) &&
      Boolean(scheduleEnabled ? firstDueDate : dueDate) &&
      (penaltyKind !== "fixed" ||
        (Number.isSafeInteger(fixedPenalty) && fixedPenalty > 0)) &&
      (penaltyKind !== "daily" ||
        (Number.isSafeInteger(dailyPenalty) &&
          dailyPenalty > 0 &&
          (maximumDailyPenalty === 0 ||
            (Number.isSafeInteger(maximumDailyPenalty) &&
              maximumDailyPenalty > 0)))) &&
      !invalidTier);
  const feePaymentsByWallet = fees
    .filter((fee) => fee.settlement === "wallet")
    .reduce<Record<string, number>>((totals, fee) => {
      totals[fee.walletId] = (totals[fee.walletId] ?? 0) + fee.amount;
      return totals;
    }, {});
  const insufficientFeeWallet = wallets.find((wallet) => {
    const feeTotal = feePaymentsByWallet[wallet.id] ?? 0;
    const previousCashflow = originalTransactions
      .filter(
        (transaction) =>
          transaction.walletId === wallet.id &&
          (transaction.debtMovementType === "disbursement" ||
            transaction.debtMovementType === "origination_fee"),
      )
      .reduce(
        (sum, transaction) =>
          sum + (transaction.type === "income" ? transaction.amount : -transaction.amount),
        0,
      );
    const incoming =
      wallet.id === disbursementWalletId ? Math.max(0, netDisbursement) : 0;
    return feeTotal > wallet.balance - previousCashflow + incoming;
  });
  const scheduleValid =
    !scheduleEnabled ||
    (schedule.length === installmentCount &&
      schedule.every(
        (installment) =>
          installment.dueDate &&
          Number.isSafeInteger(installment.amount) &&
          installment.amount > 0,
      ) &&
      scheduledTotal >= amount);
  const invalidLateFee = lateFees.some(
    (fee) =>
      !fee.title.trim() ||
      !Number.isSafeInteger(fee.amount) ||
      fee.amount <= 0 ||
      (fee.installmentSequence !== null &&
        (!scheduleEnabled ||
          !schedule.some(
            (installment) =>
              installment.sequence === fee.installmentSequence,
          ))),
  );
  const isFormValid =
    title.trim().length > 0 &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    netDisbursement > 0 &&
    !invalidFee &&
    !invalidLateFee &&
    scheduleValid &&
    penaltyValid &&
    !insufficientFeeWallet &&
    !loadingDebt &&
    (!isEditing || Boolean(originalDebt));

  function addFee() {
    setFees((current) => [
      ...current,
      {
        id: createId("debt-fee"),
        title: "",
        amount: 0,
        settlement: "withheld",
        walletId: "",
      },
    ]);
  }

  function addLateFee() {
    setLateFees((current) => [
      ...current,
      {
        id: createId("debt-late-fee"),
        title: "",
        amount: 0,
        installmentSequence: null,
        createdAt: new Date().toISOString(),
      },
    ]);
  }

  function updateFee(id: string, patch: Partial<FeeDraft>) {
    setFees((current) =>
      current.map((fee) => (fee.id === id ? { ...fee, ...patch } : fee)),
    );
  }

  function addTier() {
    setTiers((current) => [
      ...current,
      {
        id: createId("tier"),
        afterDays: String(
          Math.max(1, ...current.map((tier) => Number(tier.afterDays) || 0)) +
            1,
        ),
        amount: 0,
      },
    ]);
  }

  function updateTier(id: string, patch: Partial<TierDraft>) {
    setTiers((current) =>
      current.map((tier) => (tier.id === id ? { ...tier, ...patch } : tier)),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !isFormValid) return;

    setSaving(true);
    setError("");

    const now = new Date().toISOString();
    const debtId = originalDebt?.id ?? createId("debt");
    const installmentRows: DebtInstallment[] = schedule.map((installment) => ({
      id:
        originalInstallments.find(
          (item) => item.sequence === installment.sequence,
        )?.id ?? createId("installment"),
      debtId,
      sequence: installment.sequence,
      dueDate: installment.dueDate,
      amount: installment.amount,
    }));
    const penaltyPolicy: DebtPenaltyPolicy | null = penaltyEnabled
      ? {
          kind: penaltyKind,
          graceDays,
          scope: penaltyScope,
          ...(penaltyKind === "fixed" ? { amount: fixedPenalty } : {}),
          ...(penaltyKind === "daily"
            ? {
                amountPerDay: dailyPenalty,
                maximumAmount: maximumDailyPenalty || null,
              }
            : {}),
          ...(penaltyKind === "tiered"
            ? {
                tiers: tiers
                  .map((tier) => ({
                    afterDays: Number(tier.afterDays),
                    amount: tier.amount,
                  }))
                  .sort((a, b) => a.afterDays - b.afterDays),
              }
            : {}),
        }
      : null;
    const debt: Debt = {
      id: debtId,
      title: title.trim(),
      description: description.trim(),
      lender: lender.trim(),
      amount,
      dueDate: scheduleEnabled ? firstDueDate || null : dueDate || null,
      penaltyPolicy,
      createdAt: originalDebt?.createdAt ?? now,
    };
    const feeRows: DebtFee[] = [
      ...fees.map((fee) => ({
        id: fee.id,
        debtId,
        title: fee.title.trim(),
        amount: fee.amount,
        kind: "upfront_deduction" as const,
        settlement: fee.settlement,
        installmentId: null,
        createdAt: fee.createdAt ?? now,
      })),
      ...lateFees.map((fee) => ({
        id: fee.id,
        debtId,
        title: fee.title.trim(),
        amount: fee.amount,
        kind: "late_fee" as const,
        settlement: null,
        installmentId:
          fee.installmentSequence === null
            ? null
            : (installmentRows.find(
                (item) => item.sequence === fee.installmentSequence,
              )?.id ?? null),
        createdAt: fee.createdAt,
      })),
    ];
    const transactions: Transaction[] = [];
    const existingDisbursement = originalTransactions.find(
      (item) => item.debtMovementType === "disbursement",
    );

    if (disbursementWallet && netDisbursement > 0) {
      transactions.push({
        id: existingDisbursement?.id ?? createId("debt-disbursement"),
        walletId: disbursementWallet.id,
        title: `Pencairan: ${debt.title}`,
        type: "income",
        amount: netDisbursement,
        category: "Pencairan Utang",
        paymentMethod: disbursementWallet.name,
        note: `Pencairan bersih dari pinjaman ${debt.title}`,
        createdAt: existingDisbursement?.createdAt ?? now,
        debtId,
        debtMovementType: "disbursement",
      });
    }

    for (const fee of fees.filter((item) => item.settlement === "wallet")) {
      const wallet = wallets.find((item) => item.id === fee.walletId);
      if (!wallet) continue;
      const existingFeeTransaction = originalTransactions.find(
        (item) => item.debtFeeId === fee.id,
      );
      transactions.push({
        id: existingFeeTransaction?.id ?? createId("debt-origination-fee"),
        walletId: wallet.id,
        title: `Biaya pinjaman: ${fee.title.trim()}`,
        type: "expense",
        amount: fee.amount,
        category: "Biaya Pinjaman",
        paymentMethod: wallet.name,
        note: `Biaya awal untuk pinjaman ${debt.title}`,
        createdAt: existingFeeTransaction?.createdAt ?? now,
        debtId,
        debtMovementType: "origination_fee",
        debtFeeId: fee.id,
      });
    }

    try {
      if (originalDebt) {
        await updateDebtRecords(debt, installmentRows, feeRows, transactions);
      } else {
        await createDebt(debt, installmentRows, feeRows, transactions);
      }
      invalidateDataCache();
      navigate("/debts", { replace: true });
    } catch (err) {
      console.error(
        isEditing ? "Gagal memperbarui utang:" : "Gagal menambahkan utang:",
        err,
      );
      setError(
        isEditing
          ? "Gagal menyimpan perubahan utang. Coba lagi."
          : "Gagal menyimpan utang. Coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (isEditing && (loadingDebt || loadedDebtId !== editDebtId)) {
    return (
      <div className="h-auto bg-bg space-y-4">
        <PageBackHeader title="Edit Utang" onBack={() => navigate("/debts")} />
        <div className="rounded-2xl bg-surface border border-border p-5 text-xs text-neutral-muted">
          Memuat data utang...
        </div>
      </div>
    );
  }

  if (isEditing && !originalDebt) {
    return (
      <div className="h-auto bg-bg space-y-4">
        <PageBackHeader title="Edit Utang" onBack={() => navigate("/debts")} />
        <div className="space-y-3 rounded-2xl bg-surface border border-border p-5 text-xs">
          <p className="text-danger" role="alert">
            {loadError || "Data utang tidak tersedia."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/debts")}
            className="font-semibold text-primary"
          >
            Kembali ke daftar utang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-auto bg-bg space-y-4">
      <PageBackHeader
        title={isEditing ? "Edit Utang" : "Tambah Utang"}
        onBack={() => navigate("/debts")}
      />

      {isEditing && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-relaxed text-amber-900">
          Riwayat pembayaran tetap dipertahankan. Perubahan jadwal dapat
          mengubah alokasi pembayaran dan estimasi denda; transaksi pencairan
          serta biaya awal akan disesuaikan dengan data baru.
        </p>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-5"
      >
        <section className="space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="debt-title"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Judul utang <span className="text-danger">*</span>
            </label>
            <input
              id="debt-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Contoh: Pinjaman biaya kuliah"
              className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="debt-amount"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Nominal pinjaman / pokok kewajiban{" "}
              <span className="text-danger">*</span>
            </label>
            <div className="flex items-center rounded-xl bg-bg border border-border px-3 focus-within:border-primary">
              <span className="mr-2 text-xs font-semibold text-neutral-muted">
                Rp
              </span>
              <input
                id="debt-amount"
                {...moneyInput(amount, setAmount)}
                placeholder="0"
                className="w-full bg-transparent py-2.5 text-xs text-neutral-dark focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="debt-lender"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Pemberi pinjaman (opsional)
            </label>
            <input
              id="debt-lender"
              type="text"
              value={lender}
              onChange={(event) => setLender(event.target.value)}
              placeholder="Contoh: Teman, keluarga, atau aplikasi"
              className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="debt-description"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Deskripsi (opsional)
            </label>
            <textarea
              id="debt-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              placeholder="Catatan tambahan tentang utang ini"
              className="w-full resize-y rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>
        </section>

        {isEditing && (
          <section className="space-y-3 rounded-xl border border-border p-3">
            <div>
              <h2 className="text-xs font-bold text-neutral-dark">
                Denda yang dikonfirmasi
              </h2>
              <p className="mt-1 text-[10px] leading-relaxed text-neutral-muted">
                Denda ini sudah masuk ke sisa kewajiban. Mengubah nominal atau
                menghapusnya akan memperbarui sisa utang.
              </p>
            </div>
            {lateFees.map((fee, index) => (
              <div key={fee.id} className="space-y-2 rounded-xl bg-bg p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold text-neutral-dark">
                    Denda {index + 1}
                  </p>
                  <button
                    type="button"
                    aria-label={`Hapus denda ${index + 1}`}
                    onClick={() =>
                      setLateFees((current) =>
                        current.filter((item) => item.id !== fee.id),
                      )
                    }
                    className="rounded-lg p-1 text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={fee.title}
                  onChange={(event) =>
                    setLateFees((current) =>
                      current.map((item) =>
                        item.id === fee.id
                          ? { ...item, title: event.target.value }
                          : item,
                      ),
                    )
                  }
                  aria-label={`Nama denda ${index + 1}`}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-neutral-dark"
                />
                <div className="flex items-center rounded-xl border border-border bg-surface px-3">
                  <span className="mr-2 text-xs font-semibold text-neutral-muted">
                    Rp
                  </span>
                  <input
                    {...moneyInput(fee.amount, (value) =>
                      setLateFees((current) =>
                        current.map((item) =>
                          item.id === fee.id
                            ? { ...item, amount: value }
                            : item,
                        ),
                      ),
                    )}
                    aria-label={`Nominal denda ${index + 1}`}
                    className="w-full bg-transparent py-2.5 text-xs text-neutral-dark"
                  />
                </div>
                <select
                  value={fee.installmentSequence ?? ""}
                  onChange={(event) =>
                    setLateFees((current) =>
                      current.map((item) =>
                        item.id === fee.id
                          ? {
                              ...item,
                              installmentSequence: event.target.value
                                ? Number(event.target.value)
                                : null,
                            }
                          : item,
                      ),
                    )
                  }
                  aria-label={`Tagihan denda ${index + 1}`}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-neutral-dark"
                >
                  <option value="">Tanpa tagihan spesifik</option>
                  {schedule.map((installment) => (
                    <option
                      key={installment.sequence}
                      value={installment.sequence}
                    >
                      Cicilan {installment.sequence}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {invalidLateFee && (
              <p className="text-[10px] text-danger" role="alert">
                Isi nama dan nominal denda dengan benar, lalu pilih jadwal
                cicilan yang tersedia atau tanpa tagihan spesifik.
              </p>
            )}
            <button
              type="button"
              onClick={addLateFee}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-primary"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah denda terkonfirmasi
            </button>
          </section>
        )}

        <section className="space-y-3 rounded-xl border border-border p-3">
          <div>
            <h2 className="text-xs font-bold text-neutral-dark">
              Pencairan dan potongan awal
            </h2>
            <p className="mt-1 text-[10px] leading-relaxed text-neutral-muted">
              Pokok tetap mengikuti kontrak. Potongan yang ditahan mengurangi
              dana masuk, bukan sisa kewajiban.
            </p>
          </div>

          <WalletDropdown
            wallets={wallets}
            value={disbursementWalletId}
            onChange={setDisbursementWalletId}
            label="Dana bersih masuk ke dompet (opsional)"
            optional
          />
          <p className="-mt-2 text-[10px] text-neutral-muted">
            {formatRupiah(Math.max(0, netDisbursement))} akan masuk jika dompet
            dipilih.
          </p>

          {fees.map((fee) => (
            <div key={fee.id} className="space-y-3 rounded-xl bg-bg p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold text-neutral-dark">
                  Rincian potongan
                </p>
                <button
                  type="button"
                  aria-label="Hapus potongan"
                  onClick={() =>
                    setFees((current) =>
                      current.filter((item) => item.id !== fee.id),
                    )
                  }
                  className="rounded-lg p-1 text-danger hover:bg-danger/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={fee.title}
                onChange={(event) =>
                  updateFee(fee.id, { title: event.target.value })
                }
                placeholder="Contoh: Biaya admin"
                aria-label="Nama biaya awal"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
              />
              <div className="flex items-center rounded-xl border border-border bg-surface px-3">
                <span className="mr-2 text-xs font-semibold text-neutral-muted">
                  Rp
                </span>
                <input
                  {...moneyInput(fee.amount, (value) =>
                    updateFee(fee.id, { amount: value }),
                  )}
                  aria-label="Nominal biaya awal"
                  placeholder="0"
                  className="w-full bg-transparent py-2.5 text-xs text-neutral-dark focus:outline-none tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["withheld", "Dipotong dari pencairan"],
                    ["wallet", "Dibayar dari dompet"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      updateFee(fee.id, {
                        settlement: value,
                        walletId: value === "wallet" ? fee.walletId : "",
                      })
                    }
                    className={`rounded-lg border px-2 py-2 text-[9px] font-semibold ${
                      fee.settlement === value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-neutral-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {fee.settlement === "wallet" && (
                <WalletDropdown
                  wallets={wallets}
                  value={fee.walletId}
                  onChange={(walletId) => updateFee(fee.id, { walletId })}
                  label="Dompet untuk membayar biaya"
                />
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={addFee}
            className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah potongan / biaya awal
          </button>

          {withheldTotal >= amount && amount > 0 && (
            <p className="text-[10px] text-danger" role="alert">
              Total potongan yang ditahan harus lebih kecil dari nominal
              pinjaman.
            </p>
          )}
          {insufficientFeeWallet && (
            <p className="text-[10px] text-danger" role="alert">
              Saldo {insufficientFeeWallet.name} tidak cukup untuk membayar
              biaya awal.
            </p>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-border p-3">
          <div className="flex items-start gap-2">
            <input
              id="schedule-enabled"
              type="checkbox"
              checked={scheduleEnabled}
              onChange={(event) => {
                const enabled = event.target.checked;
                setScheduleEnabled(enabled);
                if (enabled && !firstDueDate) {
                  setFirstDueDate(
                    dueDate || new Date().toISOString().slice(0, 10),
                  );
                }
              }}
              className="mt-0.5 accent-primary"
            />
            <label htmlFor="schedule-enabled" className="space-y-0.5">
              <span className="block text-xs font-bold text-neutral-dark">
                Pakai jadwal cicilan (opsional)
              </span>
              <span className="block text-[10px] leading-relaxed text-neutral-muted">
                Cocok untuk pinjaman aplikasi. Nominal setiap cicilan dapat
                disesuaikan dengan tagihan.
              </span>
            </label>
          </div>

          {scheduleEnabled ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="installment-count"
                    className="block text-[10px] font-semibold text-neutral-dark"
                  >
                    Jumlah cicilan
                  </label>
                  <input
                    id="installment-count"
                    type="text"
                    inputMode="numeric"
                    value={installmentCount}
                    onChange={(event) =>
                      setInstallmentCount(parseDigits(event.target.value))
                    }
                    className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="first-due-date"
                    className="block text-[10px] font-semibold text-neutral-dark"
                  >
                    Tagihan pertama
                  </label>
                  <input
                    id="first-due-date"
                    type="date"
                    value={firstDueDate}
                    onChange={(event) => setFirstDueDate(event.target.value)}
                    className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-semibold text-neutral-dark">
                  Frekuensi
                </p>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-bg p-1">
                  {FREQUENCIES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setFrequency(option.value);
                        setInstallmentDates({});
                      }}
                      className={`rounded-lg px-2 py-2 text-[9px] font-semibold ${
                        frequency === option.value
                          ? "bg-primary text-white"
                          : "text-neutral-muted"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {schedule.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold text-neutral-dark">
                      Rincian tagihan
                    </p>
                    <p className="text-[10px] font-semibold text-primary">
                      Total {formatRupiah(scheduledTotal)}
                    </p>
                  </div>
                  {schedule.map((installment) => (
                    <div
                      key={installment.sequence}
                      className="grid grid-cols-[1fr_1fr] items-center gap-2"
                    >
                      <label
                        htmlFor={`installment-date-${installment.sequence}`}
                        className="text-[10px] text-neutral-muted"
                      >
                        Cicilan {installment.sequence}
                      </label>
                      <input
                        id={`installment-date-${installment.sequence}`}
                        type="date"
                        value={installment.dueDate}
                        onChange={(event) => {
                          const newDate = event.target.value;
                          if (installment.sequence === 1) {
                            setFirstDueDate(newDate);
                            setInstallmentDates({});
                          } else {
                            setInstallmentDates((current) => ({
                              ...current,
                              [installment.sequence]: newDate,
                            }));
                          }
                        }}
                        className="w-full rounded-lg border border-border bg-bg px-2 py-2 text-[10px] text-neutral-dark"
                      />
                      <span className="text-[10px] text-neutral-muted">
                        Nominal
                      </span>
                      <div className="flex items-center rounded-lg border border-border bg-bg px-2">
                        <span className="mr-1 text-[9px] text-neutral-muted">
                          Rp
                        </span>
                        <input
                          {...moneyInput(installment.amount, (value) =>
                            setInstallmentAmounts((current) => ({
                              ...current,
                              [installment.sequence]: value,
                            })),
                          )}
                          aria-label={`Nominal cicilan ${installment.sequence}`}
                          className="w-full bg-transparent py-2 text-[10px] text-neutral-dark focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                  {scheduledTotal < amount && (
                    <p className="text-[10px] text-danger">
                      Total jadwal tidak boleh kurang dari pokok kewajiban.
                      Sesuaikan nominal cicilan jika total kontrak termasuk
                      bunga.
                    </p>
                  )}
                  {scheduledTotal > amount && (
                    <p className="text-[10px] text-neutral-muted">
                      Selisih {formatRupiah(scheduledTotal - amount)} akan
                      dihitung sebagai bunga/biaya dalam jadwal.
                    </p>
                  )}
                </div>
              )}
              {installmentCount < 1 || installmentCount > 120 ? (
                <p className="text-[10px] text-danger">
                  Jumlah cicilan harus antara 1 dan 120.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-1">
              <label
                htmlFor="debt-due-date"
                className="block text-[10px] font-semibold text-neutral-dark"
              >
                Jatuh tempo (opsional)
              </label>
              <input
                id="debt-due-date"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary"
              />
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-border p-3">
          <div className="flex items-start gap-2">
            <input
              id="penalty-enabled"
              type="checkbox"
              checked={penaltyEnabled}
              onChange={(event) => setPenaltyEnabled(event.target.checked)}
              className="mt-0.5 accent-primary"
            />
            <label htmlFor="penalty-enabled" className="space-y-0.5">
              <span className="block text-xs font-bold text-neutral-dark">
                Atur estimasi denda (opsional)
              </span>
              <span className="block text-[10px] leading-relaxed text-neutral-muted">
                Atur sesuai ketentuan pinjaman. Estimasi tidak menambah utang
                sampai dikonfirmasi.
              </span>
            </label>
          </div>

          {penaltyEnabled && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-bg p-1">
                {PENALTY_TYPES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setPenaltyKind(option.value)}
                    className={`rounded-lg px-2 py-2 text-[9px] font-semibold ${
                      penaltyKind === option.value
                        ? "bg-primary text-white"
                        : "text-neutral-muted"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="penalty-grace-days"
                    className="block text-[10px] font-semibold text-neutral-dark"
                  >
                    Masa tenggang (hari)
                  </label>
                  <input
                    id="penalty-grace-days"
                    type="text"
                    inputMode="numeric"
                    value={graceDays}
                    onChange={(event) =>
                      setGraceDays(parseDigits(event.target.value))
                    }
                    className="w-full rounded-xl bg-bg border border-border px-3 py-2.5 text-xs text-neutral-dark"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold text-neutral-dark">
                    Aturan berlaku
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {(
                      [
                        ["per_installment", "Per tagihan"],
                        ["once", "Sekali total"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPenaltyScope(value)}
                        className={`rounded-lg border px-2 py-1.5 text-[9px] font-semibold ${
                          penaltyScope === value
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-neutral-muted"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {penaltyKind === "fixed" && (
                <div className="space-y-1">
                  <label className="block text-[10px] font-semibold text-neutral-dark">
                    Denda sekali
                  </label>
                  <div className="flex items-center rounded-xl border border-border bg-bg px-3">
                    <span className="mr-2 text-xs text-neutral-muted">Rp</span>
                    <input
                      {...moneyInput(fixedPenalty, setFixedPenalty)}
                      aria-label="Nominal denda sekali"
                      placeholder="0"
                      className="w-full bg-transparent py-2.5 text-xs text-neutral-dark"
                    />
                  </div>
                </div>
              )}

              {penaltyKind === "daily" && (
                <>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-neutral-dark">
                      Denda per hari
                    </label>
                    <div className="flex items-center rounded-xl border border-border bg-bg px-3">
                      <span className="mr-2 text-xs text-neutral-muted">
                        Rp
                      </span>
                      <input
                        {...moneyInput(dailyPenalty, setDailyPenalty)}
                        aria-label="Denda per hari"
                        placeholder="0"
                        className="w-full bg-transparent py-2.5 text-xs text-neutral-dark"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-neutral-dark">
                      Batas maksimum (opsional)
                    </label>
                    <div className="flex items-center rounded-xl border border-border bg-bg px-3">
                      <span className="mr-2 text-xs text-neutral-muted">
                        Rp
                      </span>
                      <input
                        {...moneyInput(
                          maximumDailyPenalty,
                          setMaximumDailyPenalty,
                        )}
                        aria-label="Batas maksimum denda harian"
                        placeholder="Tanpa batas"
                        className="w-full bg-transparent py-2.5 text-xs text-neutral-dark"
                      />
                    </div>
                  </div>
                </>
              )}

              {penaltyKind === "tiered" && (
                <div className="space-y-2">
                  <p className="text-[10px] leading-relaxed text-neutral-muted">
                    Masukkan tambahan denda pada ambang hari keterlambatan,
                    misalnya hari ke-1 tambah Rp50.000 lalu hari ke-8 tambah
                    Rp30.000.
                  </p>
                  {tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
                    >
                      <div className="space-y-1">
                        <label className="block text-[9px] text-neutral-muted">
                          Mulai hari ke-
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={tier.afterDays}
                          onChange={(event) =>
                            updateTier(tier.id, {
                              afterDays: event.target.value.replace(/\D/g, ""),
                            })
                          }
                          className="w-full rounded-lg border border-border bg-bg px-2 py-2 text-[10px] text-neutral-dark"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[9px] text-neutral-muted">
                          Tambahan denda
                        </label>
                        <div className="flex items-center rounded-lg border border-border bg-bg px-2">
                          <span className="mr-1 text-[9px] text-neutral-muted">
                            Rp
                          </span>
                          <input
                            {...moneyInput(tier.amount, (value) =>
                              updateTier(tier.id, { amount: value }),
                            )}
                            aria-label="Tambahan denda bertingkat"
                            className="w-full bg-transparent py-2 text-[10px] text-neutral-dark"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Hapus tingkat denda"
                        onClick={() =>
                          setTiers((current) =>
                            current.filter((item) => item.id !== tier.id),
                          )
                        }
                        className="mb-1 rounded-lg p-1.5 text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addTier}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah tingkat denda
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {walletError && (
          <p className="text-xs text-danger" role="alert">
            {walletError}
          </p>
        )}
        {error && (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!isFormValid || saving}
          className="w-full rounded-xl bg-primary px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Menyimpan..."
            : isEditing
              ? "Simpan Perubahan"
              : "Simpan Utang"}
        </button>
      </form>
    </div>
  );
}
