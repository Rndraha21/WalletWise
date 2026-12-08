import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { attemptUnsavedBack } from "../hooks/useUnvsavedBackGuardParams";
import { navigateBackOrFallback } from "../utils/navigation";

declare global {
  interface Navigator {
    app?: { exitApp: () => void };
  }
}

export function BackButtonHandler() {
  const location = useLocation();
  const navigate = useNavigate();
  const pathRef = useRef(location.pathname);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    const onBack = (e: Event) => {
      e.preventDefault();
      if (attemptUnsavedBack()) return;

      if (pathRef.current === "/") {
        if (navigator.app?.exitApp) {
          navigator.app.exitApp();
        } else {
          return;
        }
      } else {
        navigateBackOrFallback(navigate, "/");
      }
    };

    document.addEventListener("backbutton", onBack, false);

    return () => {
      document.removeEventListener("backbutton", onBack, false);
    };
  }, [navigate]);

  return null;
}
