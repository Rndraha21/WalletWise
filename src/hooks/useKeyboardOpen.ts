import { useEffect, useState } from "react";

// tipe input yang TIDAK memunculkan keyboard (pakai picker atau kontrol sendiri)
const NO_KEYBOARD_TYPES = [
  "checkbox",
  "radio",
  "button",
  "submit",
  "file",
  "range",
  "color",
  "date",
  "time",
  "datetime-local",
  "month",
  "week",
];

const needsKeyboard = (el: Element | null) => {
  if (!el) return false;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName === "INPUT") {
    return !NO_KEYBOARD_TYPES.includes((el as HTMLInputElement).type);
  }
  return false; // SELECT dan lainnya tidak memunculkan keyboard
};

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let blurTimer: ReturnType<typeof setTimeout>;

    const onFocusIn = (e: FocusEvent) => {
      clearTimeout(blurTimer);
      // selalu hitung ulang: pindah ke date/time/select harus memunculkan nav lagi
      setOpen(needsKeyboard(e.target as Element));
    };

    const onFocusOut = () => {
      // jeda singkat supaya pindah antar input tidak bikin nav berkedip
      blurTimer = setTimeout(() => {
        if (!needsKeyboard(document.activeElement)) setOpen(false);
      }, 100);
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      clearTimeout(blurTimer);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return open;
}
