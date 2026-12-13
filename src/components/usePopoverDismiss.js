import { useEffect } from "react";

/** Dismiss a nonmodal disclosure; only Escape restores its trigger focus. */
export default function usePopoverDismiss(root, trigger, open, close) {
  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!root.current?.contains(event.target)) close();
    };
    const escape = (event) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        !root.current?.contains(event.target)
      )
        return;
      event.preventDefault();
      close();
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [root, trigger, open, close]);
}
