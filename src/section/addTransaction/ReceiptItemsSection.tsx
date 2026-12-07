import { PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import type { ReceiptLineItem } from "../../utils/transactionFormType";
import { formatThousands, parseDigits } from "./TransactionAmount";

interface ReceiptItemsSectionProps {
  items: ReceiptLineItem[];
  onChangeItems: (next: ReceiptLineItem[]) => void;
  onApplyTotalToAmount: (total: number) => void;
}

export function ReceiptItemsSection({
  items,
  onChangeItems,
  onApplyTotalToAmount,
}: ReceiptItemsSectionProps) {
  function handleAddItem() {
    const next: ReceiptLineItem[] = [
      ...items,
      {
        id: crypto.randomUUID
          ? crypto.randomUUID()
          : String(Date.now() + Math.random()),
        name: "",
        qty: 1,
        unitPrice: 0,
      },
    ];
    onChangeItems(next);
  }

  function handleUpdateItem(
    id: string,
    patch: Partial<Pick<ReceiptLineItem, "name" | "qty" | "unitPrice">>,
  ) {
    const next = items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    onChangeItems(next);

    const computedTotal = next.reduce(
      (sum, item) => sum + Math.max(0, item.qty) * Math.max(0, item.unitPrice),
      0,
    );
    if (computedTotal > 0) {
      onApplyTotalToAmount(computedTotal);
    }
  }

  function handleRemoveItem(id: string) {
    const next = items.filter((item) => item.id !== id);
    onChangeItems(next);
    if (next.length > 0) {
      const computedTotal = next.reduce(
        (sum, item) =>
          sum + Math.max(0, item.qty) * Math.max(0, item.unitPrice),
        0,
      );
      if (computedTotal > 0) onApplyTotalToAmount(computedTotal);
    }
  }

  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, item.qty) * Math.max(0, item.unitPrice),
    0,
  );

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-text">Rincian Item</h2>
          <p className="text-[11px] text-neutral-muted">
            Catat 1 atau lebih item untuk pengeluaran maupun pemasukan
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 transition-colors"
        >
          <PlusIcon className="w-4 h-4" />
          Tambah
        </button>
      </div>

      {items.length > 0 && (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const lineTotal =
              Math.max(0, item.qty) * Math.max(0, item.unitPrice);
            return (
              <div
                key={item.id}
                className="rounded-xl bg-bg p-3 border border-border space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-neutral-muted">
                    Item #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label="Hapus item"
                    className="text-red-600 hover:text-red-700 p-1"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  value={item.name}
                  onChange={(e) =>
                    handleUpdateItem(item.id, { name: e.target.value })
                  }
                  placeholder="Nama item (contoh: Kopi Susu, Jasa Desain)"
                  className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 text-xs text-text focus:outline-none focus:border-primary"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-neutral-muted mb-1">
                      Jumlah (Qty)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={item.qty === 0 ? "" : item.qty}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          qty: Math.max(
                            0,
                            Math.floor(Number(e.target.value) || 0),
                          ),
                        })
                      }
                      onBlur={() => {
                        if (item.qty < 1) handleUpdateItem(item.id, { qty: 1 });
                      }}
                      className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-neutral-muted mb-1">
                      Harga Satuan (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      min={0}
                      step={500}
                      value={formatThousands(item.unitPrice) || ""}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          unitPrice: parseDigits(e.target.value),
                        })
                      }
                      placeholder="0"
                      className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 text-xs text-text focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center pt-1 text-xs">
                  <span className="text-neutral-muted">Subtotal Item</span>
                  <span className="font-semibold text-text">
                    {formatThousands(lineTotal)}
                  </span>
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between px-1 pt-1 text-xs font-semibold text-text">
            <span>Total Semua Item ({items.length})</span>
            <span className="text-primary">{formatThousands(subtotal)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
