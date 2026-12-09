import { useLayoutEffect, useRef } from "react";
import { formatRupiah } from "../utils/transactionFormat";

interface ResponsiveRupiahProps {
  amount: number;
  sign?: string;
  className?: string;
  align?: "left" | "right";
}

export function ResponsiveRupiah({
  amount,
  sign = "",
  className = "",
  align = "right",
}: ResponsiveRupiahProps) {
  const formatted = formatRupiah(amount);
  const containerRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const containerElement = containerRef.current;
    if (!containerElement || !valueRef.current) return;

    function fitValue() {
      const container = containerRef.current;
      const value = valueRef.current;
      if (!container || !value) return;

      value.style.fontSize = "1em";
      const availableWidth = container.clientWidth;
      const naturalWidth = value.scrollWidth;
      if (availableWidth === 0 || naturalWidth === 0) return;

      const scale = Math.min(1, (availableWidth / naturalWidth) * 0.98);
      const baseFontSize = Number.parseFloat(
        window.getComputedStyle(value).fontSize,
      );
      value.style.fontSize = `${Math.max(12, baseFontSize * scale)}px`;
    }

    fitValue();
    const observer = new ResizeObserver(fitValue);
    observer.observe(containerElement);
    return () => observer.disconnect();
  }, [formatted, sign]);

  return (
    <span
      ref={containerRef}
      className={`block w-full min-w-0 whitespace-nowrap ${
        align === "left" ? "text-left" : "text-right"
      } ${className}`}
    >
      <span ref={valueRef} className="inline-block whitespace-nowrap">
        {sign}
        {formatted}
      </span>
    </span>
  );
}
