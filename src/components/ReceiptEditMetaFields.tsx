interface ReceiptEditMetaFieldsProps {
  date: string;
  time: string;
  note: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  onNoteChange: (note: string) => void;
}

export function ReceiptEditMetaFields({
  date,
  time,
  note,
  onDateChange,
  onTimeChange,
  onNoteChange,
}: ReceiptEditMetaFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="block font-medium text-neutral-muted">Tanggal</label>
          <input
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
            className="w-full rounded-xl bg-bg border border-border px-2.5 py-2 font-semibold text-neutral-dark focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block font-medium text-neutral-muted">Jam</label>
          <input
            type="time"
            lang="id-ID"
            value={time}
            onChange={(event) => onTimeChange(event.target.value)}
            className="w-full rounded-xl bg-bg border border-border px-2.5 py-2 font-semibold text-neutral-dark focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="block font-medium text-neutral-muted">Catatan</label>
        <input
          type="text"
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
          placeholder="Opsional"
          className="w-full rounded-xl bg-bg border border-border px-3 py-2 text-neutral-dark focus:outline-none"
        />
      </div>
    </>
  );
}
