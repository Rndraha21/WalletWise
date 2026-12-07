import type {
  DebtFee,
  DebtInstallment,
  DebtPenaltyPolicy,
} from "../db/debts";
import type { Transaction } from "../db/transactions";

export interface PenaltyEstimateItem {
  installmentId: string | null;
  amount: number;
}

export interface PenaltyEstimate {
  total: number;
  items: PenaltyEstimateItem[];
}

function daysLate(dueDate: string, graceDays: number, today: Date): number {
  const due = Date.parse(`${dueDate.slice(0, 10)}T00:00:00Z`);
  const current = Date.parse(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}T00:00:00Z`,
  );
  if (!Number.isFinite(due) || !Number.isFinite(current)) return 0;
  return Math.max(0, Math.floor((current - due) / 86_400_000) - graceDays);
}

function amountForLateDays(
  policy: DebtPenaltyPolicy,
  lateDays: number,
): number {
  if (lateDays <= 0) return 0;

  if (policy.kind === "fixed") return Math.max(0, policy.amount ?? 0);
  if (policy.kind === "daily") {
    const calculated = Math.max(0, policy.amountPerDay ?? 0) * lateDays;
    return policy.maximumAmount
      ? Math.min(calculated, policy.maximumAmount)
      : calculated;
  }

  return (policy.tiers ?? [])
    .filter((tier) => lateDays >= tier.afterDays)
    .reduce((sum, tier) => sum + tier.amount, 0);
}

export function getPenaltyEstimate(
  policy: DebtPenaltyPolicy | null,
  debtId: string,
  baseAmount: number,
  dueDate: string | null,
  installments: DebtInstallment[],
  payments: Transaction[],
  fees: DebtFee[],
  today = new Date(),
): PenaltyEstimate {
  if (!policy) return { total: 0, items: [] };

  const schedule =
    installments.length > 0
      ? [...installments].sort(
          (a, b) =>
            a.dueDate.localeCompare(b.dueDate) || a.sequence - b.sequence,
        )
      : dueDate
        ? [{ id: "", debtId, sequence: 1, dueDate, amount: baseAmount }]
        : [];
  if (schedule.length === 0) return { total: 0, items: [] };

  let remainingPayment = payments.reduce(
    (sum, payment) => sum + payment.amount,
    0,
  );
  const unpaid = schedule.map((installment) => {
    const paid = Math.min(installment.amount, remainingPayment);
    remainingPayment -= paid;
    return {
      id: installment.id || null,
      lateDays: daysLate(installment.dueDate, policy.graceDays, today),
      remaining: installment.amount - paid,
    };
  });
  const lateItems = unpaid.filter(
    (item) => item.remaining > 0 && item.lateDays > 0,
  );
  if (lateItems.length === 0) return { total: 0, items: [] };

  const confirmedFees = fees.filter(
    (fee) => fee.kind === "late_fee" && fee.debtId === debtId,
  );

  if (policy.scope === "once") {
    const latestOverdue = lateItems.reduce((latest, item) =>
      item.lateDays > latest.lateDays ? item : latest,
    );
    const expected = amountForLateDays(policy, latestOverdue.lateDays);
    const alreadyConfirmed = confirmedFees.reduce(
      (sum, fee) => sum + fee.amount,
      0,
    );
    const amount = Math.max(0, expected - alreadyConfirmed);
    return {
      total: amount,
      items: amount > 0 ? [{ installmentId: null, amount }] : [],
    };
  }

  const items = lateItems
    .map((item) => {
      const expected = amountForLateDays(policy, item.lateDays);
      const alreadyConfirmed = item.id
        ? confirmedFees
            .filter((fee) => fee.installmentId === item.id)
            .reduce((sum, fee) => sum + fee.amount, 0)
        : 0;
      return {
        installmentId: item.id,
        amount: Math.max(0, expected - alreadyConfirmed),
      };
    })
    .filter((item) => item.amount > 0);

  const unassignedFees = confirmedFees
    .filter((fee) => !fee.installmentId)
    .reduce((sum, fee) => sum + fee.amount, 0);
  let unassignedToApply = unassignedFees;
  for (const item of items) {
    if (unassignedToApply <= 0) break;
    const offset = Math.min(item.amount, unassignedToApply);
    item.amount -= offset;
    unassignedToApply -= offset;
  }

  const filteredItems = items.filter((item) => item.amount > 0);
  return {
    total: filteredItems.reduce((sum, item) => sum + item.amount, 0),
    items: filteredItems,
  };
}

export function getInstallmentTotal(installments: DebtInstallment[]) {
  return installments.reduce((sum, installment) => sum + installment.amount, 0);
}
