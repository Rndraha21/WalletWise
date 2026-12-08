import {
  CalendarDaysIcon,
  ClockIcon,
  ChatBubbleBottomCenterTextIcon,
} from "@heroicons/react/24/outline";

interface TransactionDetailsSectionProps {
  date: string;
  onChangeDate: (value: string) => void;

  time: string;
  onChangeTime: (value: string) => void;

  note: string;
  onChangeNote: (value: string) => void;
}

export function TransactionDetails({
  date,
  onChangeDate,
  time,
  onChangeTime,
  note,
  onChangeNote,
}: TransactionDetailsSectionProps) {
  return (
    <section className="space-y-4">
      {/* Tanggal */}
      <div>
        <label className="block text-xs font-semibold text-text mb-1.5">
          Tanggal
        </label>

        <div className="relative flex items-center rounded-xl bg-bg border border-border px-3 py-2.5">
          <CalendarDaysIcon className="w-4 h-4 text-primary mr-2.5 shrink-0" />

          <input
            type="date"
            value={date}
            onChange={(e) => onChangeDate(e.target.value)}
            className="w-full bg-transparent text-xs font-medium text-text focus:outline-none"
          />
        </div>
      </div>

      {/* Jam */}
      <div>
        <label className="block text-xs font-semibold text-text mb-1.5">
          Jam
        </label>

        <div className="relative flex items-center rounded-xl bg-bg border border-border px-3 py-2.5">
          <ClockIcon className="w-4 h-4 text-primary mr-2.5 shrink-0" />

          <input
            type="time"
            lang="id-ID"
            value={time}
            onChange={(e) => onChangeTime(e.target.value)}
            className="w-full bg-transparent text-xs font-medium text-text focus:outline-none"
          />
        </div>
      </div>

      {/* Catatan */}
      <div>
        <label className="block text-xs font-semibold text-text mb-1.5">
          Catatan (opsional)
        </label>

        <div className="flex items-center rounded-xl bg-bg border border-border px-3 py-2.5">
          <ChatBubbleBottomCenterTextIcon className="w-4 h-4 text-neutral-muted mr-2.5 shrink-0" />

          <input
            type="text"
            value={note}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="Contoh: Makan siang atau pembayaran klien"
            className="w-full bg-transparent text-xs text-text focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
