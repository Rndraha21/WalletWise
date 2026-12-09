import type { Transaction } from "../db";
import { formatReceiptDateTime } from "../utils/receiptPage";
import { formatRupiah } from "../utils/transactionFormat";

interface ReceiptPaperProps {
  transaction: Transaction;
}

export function ReceiptPaper({ transaction }: ReceiptPaperProps) {
  const isIncome = transaction.type === "income";
  const isDebtDisbursement = transaction.debtMovementType === "disbursement";
  const isDebtOriginationFee =
    transaction.debtMovementType === "origination_fee";
  const items = transaction.items ?? [];

  return (
    <div className="relative mx-auto max-w-md bg-surface text-neutral-dark border-x border-border px-5 pt-5 pb-6 shadow-sm">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 left-0 right-0 h-1.5 bg-[radial-gradient(circle_at_6px_0,transparent_4px,var(--surface)_4.5px)] bg-size-[12px_6px]"
      />

      <div>
        <p className="text-xs text-center mb-4 font-mono uppercase tracking-widest text-neutral-muted">
          WALLET WISE
        </p>
        <p className="text-[12px] font-mono uppercase tracking-widest text-neutral-muted">
          <span
            className={
              transaction.type === "expense" ? "text-danger" : "text-primary"
            }
          >
            {isDebtDisbursement
              ? "Pencairan pinjaman"
              : isDebtOriginationFee
                ? "Biaya awal pinjaman"
                : transaction.type === "expense"
                  ? "Pengeluaran"
                  : "Pemasukan"}{" "}
            • {transaction.category}
          </span>
        </p>
        <h1 className="text-base font-bold text-neutral-dark">
          {transaction.title}
        </h1>
      </div>

      <div className="mt-4 space-y-1 font-mono text-xs text-neutral-muted">
        <div className="flex justify-between">
          <span>Tanggal</span>
          <span className="text-neutral-dark">
            {formatReceiptDateTime(transaction.createdAt)}
          </span>
        </div>
        {transaction.paymentMethod && (
          <div className="flex justify-between">
            <span>{isIncome ? "Ke" : "Dari"}</span>
            <span className="text-neutral-dark">
              {transaction.paymentMethod}
            </span>
          </div>
        )}
      </div>

      <hr className="my-4 border-dashed border-neutral-dark/25" />

      <div className="space-y-2.5 font-mono text-xs">
        {items.length > 0 ? (
          items.map((item) => (
            <div key={item.id} className="space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-neutral-dark truncate">
                  {item.name}
                </span>
                <span className="font-semibold text-neutral-dark tabular-nums shrink-0">
                  {formatRupiah(item.subtotal)}
                </span>
              </div>
              <p className="text-xs text-neutral-muted tabular-nums">
                {item.qty} x {formatRupiah(item.price)}
              </p>
            </div>
          ))
        ) : (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-neutral-dark truncate">
              {transaction.note || transaction.title}
            </span>
            <span className="font-semibold text-neutral-dark tabular-nums shrink-0">
              {formatRupiah(transaction.amount)}
            </span>
          </div>
        )}
      </div>

      {transaction.note && items.length > 0 && (
        <p className="mt-3 font-mono text-xs text-neutral-muted">
          Catatan: {transaction.note}
        </p>
      )}

      <hr className="my-4 border-dashed border-neutral-dark/25" />

      <div className="flex items-center justify-between font-mono">
        <span className="text-xs font-bold uppercase tracking-wider">
          Total
        </span>
        <span
          className={`text-base font-bold tabular-nums ${
            isIncome ? "text-primary" : "text-danger"
          }`}
        >
          {isIncome ? "+" : "-"}
          {formatRupiah(transaction.amount)}
        </span>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 left-0 right-0 h-1.5 bg-[radial-gradient(circle_at_6px_6px,transparent_4px,var(--surface)_4.5px)] bg-size-[12px_6px]"
      />
    </div>
  );
}
