import type { SummaryCadence } from "../db/transactionSummaries";
import { formatRupiah } from "./transactionFormat";

export function getSummaryCadenceLabel(cadence: SummaryCadence) {
  if (cadence === "daily") return "Harian";
  if (cadence === "weekly") return "Mingguan";
  return "Bulanan";
}

export function formatSummaryMessage(expense: number, income: number) {
  const net = income - expense;
  const totals = `Kamu menerima ${formatRupiah(income)} dan mengeluarkan ${formatRupiah(expense)} selama periode ini.`;

  if (net > 0) {
    return `${totals} Pemasukanmu lebih besar ${formatRupiah(net)} dari pengeluaran.`;
  }
  if (net < 0) {
    return `${totals} Pengeluaranmu lebih besar ${formatRupiah(-net)} dari pemasukan.`;
  }
  return `${totals} Pemasukan dan pengeluaranmu seimbang.`;
}

export function formatSummaryTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function formatSummaryPeriod(start: string, end: string) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${start} – ${end}`;
  }
  const dateOptions: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  const startLabel = startDate.toLocaleDateString("id-ID", dateOptions);
  const endLabel = endDate.toLocaleDateString("id-ID", dateOptions);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function formatSummaryTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
