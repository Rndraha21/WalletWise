import { Plus, Trash2 } from "lucide-react";
import type { TransactionItem } from "../db";
import { formatThousands, parseDigits } from "../section/addTransaction/TransactionAmount";
import { formatRupiah } from "../utils/transactionFormat";

interface ReceiptEditItemsSectionProps {
  items: TransactionItem[];
  amount: number;
  onAmountChange: (amount: number) => void;
  onAddItem: () => void;
  onRemoveItem: (itemId: string) => void;
  onItemChange: (
    itemId: string,
    field: "name" | "qty" | "price",
    value: string | number,
  ) => void;
}

export function ReceiptEditItemsSection({
  items,
  amount,
  onAmountChange,
  onAddItem,
  onRemoveItem,
  onItemChange,
}: ReceiptEditItemsSectionProps) {
  const itemsTotal = items.reduce((sum, item) => sum + item.qty * item.price, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block font-medium text-neutral-muted">
          Rincian Item {items.length > 0 && `(${items.length})`}
        </label>
        <button
          type="button"
          onClick={onAddItem}
          className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Item</span>
        </button>
      </div>

      {items.length > 0 ? (
        <div className="space-y-2.5">
          {items.map((item, index) => {
            const subtotal = item.qty * item.price;
            return (
              <div
                key={item.id}
                className="rounded-xl bg-bg border border-border p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-neutral-muted">
                  <span>Item #{index + 1}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-neutral-dark tabular-nums">
                      {formatRupiah(subtotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Hapus Item ${index + 1}`}
                      className="p-1 rounded-lg text-danger hover:bg-danger/10 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-neutral-muted">
                    Nama Item
                  </label>
                  <input
                    type="text"
                    value={item.name}
                    onChange={(event) =>
                      onItemChange(item.id, "name", event.target.value)
                    }
                    placeholder="Contoh: Kopi Susu"
                    className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 font-semibold text-neutral-dark focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-neutral-muted">
                      Qty
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(event) =>
                        onItemChange(
                          item.id,
                          "qty",
                          Number(event.target.value) || 1,
                        )
                      }
                      className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 font-semibold text-neutral-dark focus:outline-none tabular-nums"
                    />
                  </div>

                  <div className="col-span-2 space-y-1">
                    <label className="block text-[11px] text-neutral-muted">
                      Harga Satuan (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatThousands(item.price)}
                      onChange={(event) =>
                        onItemChange(
                          item.id,
                          "price",
                          parseDigits(event.target.value) || 0,
                        )
                      }
                      className="w-full rounded-lg bg-surface border border-border px-2.5 py-1.5 font-semibold text-neutral-dark focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-0.5 text-[11px]">
            <span className="text-neutral-muted">Total dari Item</span>
            <span className="font-bold text-primary tabular-nums">
              {formatRupiah(itemsTotal)}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-1 pt-1">
          <label className="block font-medium text-neutral-muted">
            Nominal (Rp)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={formatThousands(amount)}
            onChange={(event) =>
              onAmountChange(parseDigits(event.target.value) || 0)
            }
            className="w-full rounded-xl bg-bg border border-border px-3 py-2 font-semibold text-neutral-dark focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}
