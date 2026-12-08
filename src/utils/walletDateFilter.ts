export type WalletDateFilterMode = "day" | "week" | "month" | "year";

export interface WalletDateFilterValue {
  mode: WalletDateFilterMode | "all";
  date: Date;
}

export function sameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function isTransactionInDateFilter(
  createdAt: string,
  filter: WalletDateFilterValue,
) {
  if (filter.mode === "all") return true;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return false;

  if (filter.mode === "year") {
    return date.getFullYear() === filter.date.getFullYear();
  }
  if (filter.mode === "month") {
    return (
      date.getFullYear() === filter.date.getFullYear() &&
      date.getMonth() === filter.date.getMonth()
    );
  }
  if (filter.mode === "day") return sameDay(date, filter.date);

  const weekStart = startOfWeek(filter.date);
  const nextWeekStart = new Date(weekStart);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);
  return date >= weekStart && date < nextWeekStart;
}
