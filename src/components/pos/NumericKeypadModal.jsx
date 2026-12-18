import React, { useState, useRef } from "react";
import { X } from "lucide-react";
import useKeyboard from "@/lib/useKeyboard";

// Number pad in the style of the old register:
//   a display box on top, keys 7-8-9 / 4-5-6 / 1-2-3 / 0 CLEAR CLEAR ALL, then OK and CANCEL.
// One keypad for the whole POS.
//   mode="price"   shows a dollar amount like $12.50 (digits are cents)
//   mode="pin"     shows dots, needs 4 digits
//   mode="percent" shows a whole percent like 12% (1 to 99)
// Keys react the moment they are touched (not when the finger lifts), and a physical keyboard works too.
const KEY =
  "h-[4.5rem] rounded-md bg-secondary border border-border text-4xl font-medium flex items-center justify-center select-none touch-manipulation active:bg-primary/25";
const SMALL = "text-sm font-semibold uppercase tracking-wide text-slate-700";

export default function NumericKeypadModal({
  title = "Enter Amount",
  subtitle = "",
  mode = "price", // "price" | "pin" | "percent"
  maxDigits = 6,
  initial = "",
  onConfirm,
  onClose,
}) {
  const [value, setValue] = useState(() => (mode === "percent" && initial ? String(Math.round(initial)) : ""));
  const valueRef = useRef(value);
  valueRef.current = value;

  const maxLen = mode === "percent" ? 2 : maxDigits;

  const numericValue =
    mode === "price" ? (value ? parseInt(value, 10) / 100 : 0) : mode === "percent" ? (value ? parseInt(value, 10) : 0) : value;
  const isValid =
    mode === "price" ? numericValue > 0 : mode === "percent" ? numericValue >= 1 && numericValue <= 99 : value.length === 4;

  const display =
    mode === "price"
      ? `$${((value ? parseInt(value, 10) : 0) / 100).toFixed(2)}`
      : mode === "percent"
      ? `${numericValue}%`
      : "•".repeat(value.length);

  const digit = (d) => setValue((v) => (v.length >= maxLen ? v : v === "0" && mode === "percent" ? d : v + d));
  const clearOne = () => setValue((v) => v.slice(0, -1));
  const clearAll = () => setValue("");
  const confirm = () => {
    const v = valueRef.current;
    const n = mode === "price" ? (v ? parseInt(v, 10) / 100 : 0) : mode === "percent" ? (v ? parseInt(v, 10) : 0) : v;
    const ok = mode === "price" ? n > 0 : mode === "percent" ? n >= 1 && n <= 99 : v.length === 4;
    if (ok) onConfirm(n);
  };

  // physical keyboard: digits, Backspace, Delete (clear all), Enter, Escape
  useKeyboard((e) => {
    if (/^[0-9]$/.test(e.key)) { digit(e.key); e.preventDefault(); }
    else if (e.key === "Backspace") { clearOne(); e.preventDefault(); }
    else if (e.key === "Delete") { clearAll(); e.preventDefault(); }
    else if (e.key === "Enter") { confirm(); e.preventDefault(); }
    else if (e.key === "Escape") { onClose && onClose(); e.preventDefault(); }
  });

  // fire on touch-down so the keys feel instant
  const press = (fn) => (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    fn();
  };

  // Not closed by tapping outside: use CANCEL or the X (a stray tap should not lose what was typed).
  return (
    // Taps inside the keypad must not reach the window underneath it (that window closes when its background is tapped)
    <div
      className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-4"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div className="bg-card border border-border rounded-lg w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border">
          <span className="text-sm text-muted-foreground">{mode === "pin" ? "LOGIN" : "ENTER"}</span>
          <button onClick={onClose} className="p-1 rounded hover:bg-secondary" aria-label="Close">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="px-4 py-3 bg-secondary/60 border-b border-border">
          <h2 className="font-heading font-bold text-xl uppercase tracking-wide text-blue-700">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>

        <div className="p-3">
          <div className="h-16 rounded border-2 border-border bg-white flex items-center px-4 text-3xl font-mono font-semibold overflow-hidden">
            {display}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 px-3">
          {[7, 8, 9, 4, 5, 6, 1, 2, 3, 0].map((d) => (
            <button key={d} onPointerDown={press(() => digit(String(d)))} className={KEY}>
              {d}
            </button>
          ))}
          <button onPointerDown={press(clearOne)} className={`${KEY} ${SMALL}`}>Clear</button>
          <button onPointerDown={press(clearAll)} className={`${KEY} ${SMALL}`}>Clear All</button>
        </div>

        <div className="flex gap-2 p-3">
          <button
            onClick={confirm}
            disabled={!isValid}
            className="flex-1 h-14 rounded-md bg-primary text-primary-foreground font-semibold uppercase tracking-wide disabled:opacity-40"
          >
            OK
          </button>
          <button
            onClick={onClose}
            className="flex-1 h-14 rounded-md bg-secondary border border-border font-semibold uppercase tracking-wide"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
