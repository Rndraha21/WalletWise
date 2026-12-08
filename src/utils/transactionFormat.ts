import type { Transaction } from "../db";

export function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Math.abs(amount))
    .replace(/\u00a0/g, "");
}

export function formatTime(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function getMonthKey(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "unknown";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string) {
  if (monthKey === "unknown") return "Semua Waktu";
  const [y, m] = monthKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  return date.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
}

export function getDayGroupLabel(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.round(
    (startToday.getTime() - startTarget.getTime()) / (1000 * 60 * 60 * 24),
  );

  const formattedDate = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (diffDays === 0) return `Hari ini, ${formattedDate}`;
  if (diffDays === 1) return `Kemarin, ${formattedDate}`;
  return formattedDate;
}

export function isWalletTransferMovement(t: Transaction): boolean {
  const note = (t.note || "").trim();
  const isAdminFeeTx =
    t.category === "Biaya Admin" ||
    t.title.toLowerCase().startsWith("biaya admin transfer");

  if (isAdminFeeTx) return false;

  return note.startsWith("[Transfer]");
}

export function isDebtDisbursementMovement(t: Transaction): boolean {
  return t.debtMovementType === "disbursement";
}
