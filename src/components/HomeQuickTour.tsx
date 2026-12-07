import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface QuickTourStep {
  id: string;
  title: string;
  description: string;
  target: HTMLElement | null;
}

interface HomeQuickTourProps {
  steps: QuickTourStep[];
  open: boolean;
  onFinish: () => void;
}

export function HomeQuickTour({ steps, open, onFinish }: HomeQuickTourProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);

  const activeStep = steps[currentIdx];

  useEffect(() => {
    if (!open || !activeStep?.target) return;

    activeStep.target.scrollIntoView({ behavior: "smooth", block: "center" });

    const syncPosition = () => {
      if (activeStep.target) {
        setBox(activeStep.target.getBoundingClientRect());
      }
    };

    syncPosition();
    window.addEventListener("resize", syncPosition);
    window.addEventListener("scroll", syncPosition, true);

    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("scroll", syncPosition, true);
    };
  }, [open, activeStep]);

  if (!open || !activeStep?.target || !box) return null;

  const showTooltipBelow = box.top < window.innerHeight * 0.55;

  const handleNext = () => {
    if (currentIdx < steps.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setCurrentIdx(0);
      onFinish();
    }
  };

  const handleSkip = () => {
    setCurrentIdx(0);
    onFinish();
  };

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div onClick={handleSkip} className="fixed inset-0 bg-neutral-dark/65" />

      <div
        style={{
          top: box.top - 6,
          left: box.left - 6,
          width: box.width + 12,
          height: box.height + 12,
        }}
        className="pointer-events-none fixed z-10 rounded-3xl border-2 border-secondary bg-white/10 transition-all duration-200"
      />

      <div
        style={{
          top: showTooltipBelow ? box.bottom + 14 : undefined,
          bottom: !showTooltipBelow
            ? window.innerHeight - box.top + 14
            : undefined,
        }}
        className="fixed inset-x-4 z-20 rounded-2xl bg-surface text-neutral-dark border border-border p-4 shadow-card space-y-3"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-primary">
            Quickstart ({currentIdx + 1}/{steps.length})
          </span>
          <button
            type="button"
            onClick={handleSkip}
            className="text-neutral-muted underline"
          >
            Lewati
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-bold">{activeStep.title}</h3>
          <p className="text-sm text-neutral-muted">{activeStep.description}</p>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-colors"
          >
            {currentIdx < steps.length - 1 ? "Lanjut" : "Selesai"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
