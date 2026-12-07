import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  value: string;
  variant?: "default" | "light";
}

export function CopyButton({ value, variant = "default" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // fallback untuk webview lama
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const styles =
    variant === "light"
      ? "bg-white/15 text-white hover:bg-white/25"
      : "bg-bg border border-border text-neutral-dark hover:bg-surface";

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label="Salin"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg p-1.5 transition-colors ${styles}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}
