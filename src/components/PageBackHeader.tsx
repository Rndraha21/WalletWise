import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

interface PageBackHeaderProps {
  title: string;
  onBack: () => void;
  rightAction?: ReactNode;
  className?: string;
}

export function PageBackHeader({
  title,
  onBack,
  rightAction,
  className = "",
}: PageBackHeaderProps) {
  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-xs border-b border-border/60 pt-[env(safe-area-inset-top)] ${className}`}
    >
      <div className="mx-auto max-w-md px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="inline-flex items-center justify-center rounded-xl p-2 -ml-2 text-neutral-dark hover:bg-surface transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-md font-semibold text-neutral-dark truncate">
            {title}
          </h1>
        </div>

        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </div>
    </header>
  );
}
