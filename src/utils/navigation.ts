import type { NavigateFunction } from "react-router-dom";

export function navigateBackOrFallback(
  navigate: NavigateFunction,
  fallbackPath: string,
) {
  const historyState = window.history.state;
  if (
    historyState &&
    typeof historyState.idx === "number" &&
    historyState.idx > 0
  ) {
    navigate(-1);
  } else {
    navigate(fallbackPath, { replace: true });
  }
}
