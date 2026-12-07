import { useEffect } from "react";

interface UseUnsavedBackGuardParams {
  when: boolean;
  onAttemptLeave: () => void;
}

export function useUnsavedBackGuard({
  when,
  onAttemptLeave,
}: UseUnsavedBackGuardParams) {
  useEffect(() => {
    if (!when) return;

    const handleAndroidBack = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      onAttemptLeave();
    };

    document.addEventListener("backbutton", handleAndroidBack, {
      capture: true,
    });

    return () => {
      document.removeEventListener("backbutton", handleAndroidBack, {
        capture: true,
      });
    };
  }, [when, onAttemptLeave]);
}
