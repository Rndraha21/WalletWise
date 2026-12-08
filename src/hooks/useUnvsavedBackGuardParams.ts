import { useEffect } from "react";

interface UseUnsavedBackGuardParams {
  when: boolean;
  onAttemptLeave: () => void;
}

const backGuardCallbacks = new Set<() => void>();

export function attemptUnsavedBack() {
  const callbacks = Array.from(backGuardCallbacks);
  const onAttemptLeave = callbacks[callbacks.length - 1];
  if (!onAttemptLeave) return false;

  onAttemptLeave();
  return true;
}

export function useUnsavedBackGuard({
  when,
  onAttemptLeave,
}: UseUnsavedBackGuardParams) {
  useEffect(() => {
    if (!when) return;

    backGuardCallbacks.add(onAttemptLeave);
    return () => {
      backGuardCallbacks.delete(onAttemptLeave);
    };
  }, [when, onAttemptLeave]);
}
