import { useEffect, useRef } from "react";

// Lets a screen also be typed on with the real keyboard (digits, Backspace, Delete, Enter, Escape...).
// handler(e) gets every key press while the screen is open; it always sees the latest state.
// Key presses inside a text box are left alone, so typing in a box never fires a keypad key too.
export default function useKeyboard(handler, enabled = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target && e.target.isContentEditable)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      ref.current(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
