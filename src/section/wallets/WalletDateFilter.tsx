import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type {
  WalletDateFilterMode,
  WalletDateFilterValue,
} from "../../utils/walletDateFilter";
import { sameDay, startOfWeek } from "../../utils/walletDateFilter";

interface WalletDateFilterProps {
  value: WalletDateFilterValue;
  onChange: (value: WalletDateFilterValue) => void;
}

const MODES: { value: WalletDateFilterMode; label: string }[] = [
  { value: "day", label: "Hari" },
  { value: "week", label: "Minggu" },
  { value: "month", label: "Bulan" },
  { value: "year", label: "Tahun" },
];

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function addMonths(date: Date, amount: number) {
  const day = date.getDate();
  const next = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const lastDay = new Date(
    next.getFullYear(),
    next.getMonth() + 1,
    0,
  ).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

function formatPeriod(value: WalletDateFilterValue) {
  const { date, mode } = value;
  if (mode === "all") return "Semua waktu";
  if (mode === "year") return String(date.getFullYear());
  if (mode === "month") {
    return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
  if (mode === "day") {
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const start = startOfWeek(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
  };
  const startLabel = start.toLocaleDateString("id-ID", options);
  const endLabel = end.toLocaleDateString("id-ID", {
    ...options,
    year: "numeric",
  });
  return `${startLabel} – ${endLabel}`;
}

export function WalletDateFilter({ value, onChange }: WalletDateFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<WalletDateFilterMode>("month");
  const [draftDate, setDraftDate] = useState(new Date());
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [yearPage, setYearPage] = useState(new Date().getFullYear() - 5);
  const [sheetDragOffset, setSheetDragOffset] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const swiped = useRef(false);
  const sheetDrag = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  } | null>(null);

  function shiftPeriod(amount: number) {
    const nextDate = new Date(value.date);
    if (value.mode === "day") nextDate.setDate(nextDate.getDate() + amount);
    else if (value.mode === "week")
      nextDate.setDate(nextDate.getDate() + 7 * amount);
    else if (value.mode === "month") {
      const next = addMonths(nextDate, amount);
      nextDate.setTime(next.getTime());
    } else if (value.mode === "year") {
      nextDate.setFullYear(nextDate.getFullYear() + amount);
    } else {
      return;
    }
    onChange({ ...value, date: nextDate });
  }

  function openPicker() {
    setDraftMode(value.mode === "all" ? "month" : value.mode);
    setDraftDate(new Date(value.date));
    setCalendarMonth(new Date(value.date));
    setYearPage(value.date.getFullYear() - 5);
    setSheetDragOffset(0);
    setIsOpen(true);
  }

  function startSheetDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    sheetDrag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocityY: 0,
    };
    setIsDraggingSheet(true);
  }

  function moveSheetDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = sheetDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
    drag.velocityY = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    setSheetDragOffset(Math.max(0, event.clientY - drag.startY));
  }

  function endSheetDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = sheetDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const distance = Math.max(0, event.clientY - drag.startY);
    const shouldDismiss =
      distance > 112 || (distance > 28 && drag.velocityY > 0.55);
    sheetDrag.current = null;
    setIsDraggingSheet(false);
    if (shouldDismiss) {
      setIsOpen(false);
      setSheetDragOffset(0);
      return;
    }
    setSheetDragOffset(0);
  }

  function cancelSheetDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (sheetDrag.current?.pointerId !== event.pointerId) return;
    sheetDrag.current = null;
    setIsDraggingSheet(false);
    setSheetDragOffset(0);
  }

  function changeDraftMode(mode: WalletDateFilterMode) {
    setDraftMode(mode);
    if (mode === "year") setYearPage(draftDate.getFullYear() - 5);
  }

  function changeMonth(amount: number) {
    setCalendarMonth((current) => addMonths(current, amount));
  }

  function chooseCalendarDate(date: Date) {
    setDraftDate(date);
    setCalendarMonth(date);
  }

  const firstDayOffset =
    (new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      1,
    ).getDay() +
      6) %
    7;
  const daysInMonth = new Date(
    calendarMonth.getFullYear(),
    calendarMonth.getMonth() + 1,
    0,
  ).getDate();
  const calendarCellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const calendarDays = Array.from({ length: calendarCellCount }, (_, index) => {
    const day = index - firstDayOffset + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });

  return (
    <>
      <section className="flex sticky top-0 border-b border-border/60 -mt-4 bg-bg -mx-4 items-center justify-between gap-2 z-10 px-3 py-2">
        <button
          type="button"
          aria-label="Periode sebelumnya"
          disabled={value.mode === "all"}
          onClick={() => shiftPeriod(-1)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-dark hover:bg-bg disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (swiped.current) {
              swiped.current = false;
              return;
            }
            openPicker();
          }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = touchStartX.current;
            const end = event.changedTouches[0]?.clientX;
            touchStartX.current = null;
            if (start === null || end === undefined || value.mode === "all") {
              return;
            }
            const difference = end - start;
            if (Math.abs(difference) > 48) {
              swiped.current = true;
              shiftPeriod(difference > 0 ? -1 : 1);
            }
          }}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-neutral-dark active:bg-bg"
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate">{formatPeriod(value)}</span>
        </button>
        <button
          type="button"
          aria-label="Periode berikutnya"
          disabled={value.mode === "all"}
          onClick={() => shiftPeriod(1)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-dark hover:bg-bg disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </section>

      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end bg-black/45"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsOpen(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-date-filter-title"
              style={{
                transform: `translateY(${sheetDragOffset}px)`,
                transition: isDraggingSheet
                  ? "none"
                  : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
              }}
              className="max-h-[92dvh] w-full space-y-5 overflow-y-auto rounded-t-4xl bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-xl"
            >
              <div
                role="button"
                tabIndex={0}
                aria-label="Tarik ke bawah untuk menutup filter"
                onPointerDown={startSheetDrag}
                onPointerMove={moveSheetDrag}
                onPointerUp={endSheetDrag}
                onPointerCancel={cancelSheetDrag}
                className="mx-auto flex h-6 w-16 touch-none cursor-grab items-center justify-center active:cursor-grabbing"
              >
                <span className="h-1.5 w-14 rounded-full bg-border" />
              </div>
              <h2
                id="wallet-date-filter-title"
                className="text-lg font-bold text-neutral-dark"
              >
                Filter berdasarkan tanggal
              </h2>

              <div className="grid grid-cols-4 rounded-full bg-bg p-1">
                {MODES.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    aria-pressed={draftMode === mode.value}
                    onClick={() => changeDraftMode(mode.value)}
                    className={`rounded-full px-2 py-3 text-xs font-semibold transition-colors ${
                      draftMode === mode.value
                        ? "bg-primary text-white shadow-sm"
                        : "text-neutral-muted"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <p className="text-xs font-medium text-neutral-muted">
                  Pilih {draftMode === "year" ? "tahun" : "tanggal"}
                </p>

                {draftMode === "year" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        aria-label="12 tahun sebelumnya"
                        onClick={() => setYearPage((year) => year - 12)}
                        className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <span className="text-sm font-semibold text-neutral-dark">
                        {yearPage}–{yearPage + 11}
                      </span>
                      <button
                        type="button"
                        aria-label="12 tahun berikutnya"
                        onClick={() => setYearPage((year) => year + 12)}
                        className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {Array.from(
                        { length: 12 },
                        (_, index) => yearPage + index,
                      ).map((year) => (
                        <button
                          key={year}
                          type="button"
                          aria-pressed={draftDate.getFullYear() === year}
                          onClick={() =>
                            setDraftDate(
                              new Date(
                                year,
                                draftDate.getMonth(),
                                draftDate.getDate(),
                              ),
                            )
                          }
                          className={`rounded-xl py-3 text-sm font-semibold ${
                            draftDate.getFullYear() === year
                              ? "bg-primary text-white"
                              : "text-neutral-dark hover:bg-bg"
                          }`}
                        >
                          {year}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        aria-label="Bulan sebelumnya"
                        onClick={() => changeMonth(-1)}
                        className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <span className="text-sm font-semibold text-neutral-dark">
                        {MONTHS[calendarMonth.getMonth()]}{" "}
                        {calendarMonth.getFullYear()}
                      </span>
                      <button
                        type="button"
                        aria-label="Bulan berikutnya"
                        onClick={() => changeMonth(1)}
                        className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-7 text-center">
                      {WEEKDAYS.map((day) => (
                        <span
                          key={day}
                          className="py-2 text-[10px] font-semibold text-neutral-muted"
                        >
                          {day}
                        </span>
                      ))}
                      {calendarDays.map((day, index) => {
                        if (day === null)
                          return <span key={`empty-${index}`} />;
                        const date = new Date(
                          calendarMonth.getFullYear(),
                          calendarMonth.getMonth(),
                          day,
                        );
                        const isSelected = sameDay(date, draftDate);
                        const isInWeek =
                          draftMode === "week" &&
                          sameDay(startOfWeek(date), startOfWeek(draftDate));
                        return (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => chooseCalendarDate(date)}
                            className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-sm transition-colors ${
                              isSelected
                                ? "bg-primary font-bold text-white"
                                : isInWeek
                                  ? "bg-primary/10 text-primary"
                                  : "text-neutral-dark hover:bg-bg"
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-xs font-semibold text-primary"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ mode: "all", date: new Date() });
                    setIsOpen(false);
                  }}
                  className="rounded-xl border border-border px-3 py-2.5 text-xs font-semibold text-neutral-muted"
                >
                  Hapus filter
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ mode: draftMode, date: draftDate });
                    setIsOpen(false);
                  }}
                  className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white"
                >
                  Terapkan
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
