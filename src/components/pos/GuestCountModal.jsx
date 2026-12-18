import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Delete, X } from "lucide-react";
import useKeyboard from "@/lib/useKeyboard";

// Asks how many guests are at the table: type the number on the keypad.
export default function GuestCountModal({ table, initial, onConfirm, onClose }) {
  const [digits, setDigits] = useState(initial ? String(initial) : "");

  const press = (d) => setDigits((prev) => (prev.length >= 2 ? prev : prev === "" && d === "0" ? "" : prev + d));
  const back = () => setDigits((prev) => prev.slice(0, -1));
  const count = parseInt(digits, 10) || 0;

  // the real keyboard works too
  useKeyboard((e) => {
    if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === "Backspace") { back(); e.preventDefault(); }
    else if (e.key === "Delete") { setDigits(""); e.preventDefault(); }
    else if (e.key === "Enter") { if (count >= 1) onConfirm(count); e.preventDefault(); }
    else if (e.key === "Escape") { onClose(); e.preventDefault(); }
  });

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Table {table}</p>
            <h2 className="text-xl font-heading font-bold">How many guests?</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 space-y-3">
          {/* Text box */}
          <div className="h-20 rounded-xl border-2 border-primary/40 bg-background flex items-center justify-center">
            <span className={`text-5xl font-bold ${digits ? "text-foreground" : "text-muted-foreground/40"}`}>
              {digits || "0"}
            </span>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                onClick={() => press(d)}
                className="h-16 rounded-xl bg-secondary hover:bg-secondary/70 text-2xl font-bold active:scale-95 transition-all"
              >
                {d}
              </button>
            ))}
            <button
              onClick={() => setDigits("")}
              className="h-16 rounded-xl bg-secondary hover:bg-secondary/70 text-sm font-bold text-muted-foreground active:scale-95"
            >
              Clear
            </button>
            <button
              onClick={() => press("0")}
              className="h-16 rounded-xl bg-secondary hover:bg-secondary/70 text-2xl font-bold active:scale-95"
            >
              0
            </button>
            <button
              onClick={back}
              aria-label="Backspace"
              className="h-16 rounded-xl bg-secondary hover:bg-secondary/70 flex items-center justify-center active:scale-95"
            >
              <Delete className="w-6 h-6" />
            </button>
          </div>

          <Button
            onClick={() => onConfirm(count)}
            disabled={count < 1}
            className="w-full h-14 text-lg font-semibold"
          >
            {count < 1 ? "Enter number of guests" : `Start Order — ${count} ${count === 1 ? "guest" : "guests"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
