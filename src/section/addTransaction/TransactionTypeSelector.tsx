import {
  ArrowUpRightIcon,
  ArrowDownLeftIcon,
  ArrowsRightLeftIcon,
} from "@heroicons/react/24/outline";

import type { TransactionKind } from "../../utils/transactionFormType";

interface TransactionTypeSelectorProps {
  kind: TransactionKind;
  onChange: (kind: TransactionKind) => void;
}

export function TransactionTypeSelector({
  kind,
  onChange,
}: TransactionTypeSelectorProps) {
  const options = [
    {
      value: "expense" as const,
      label: "Pengeluaran",
      icon: ArrowUpRightIcon,
    },
    {
      value: "income" as const,
      label: "Pemasukan",
      icon: ArrowDownLeftIcon,
    },
    {
      value: "transfer" as const,
      label: "Transfer",
      icon: ArrowsRightLeftIcon,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-1.5 rounded-full bg-surface p-1.5 shadow-sm border border-border/60">
      {options.map((option) => {
        const Icon = option.icon;
        const isActive = kind === option.value;

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors ${
              isActive
                ? "bg-primary text-white"
                : "text-neutral-muted hover:text-text"
            }`}
          >
            <Icon className="w-4 h-4" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
