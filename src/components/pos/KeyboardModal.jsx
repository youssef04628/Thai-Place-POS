// @ts-nocheck
import React, { useState } from "react";
import { X, Delete, ChevronUp } from "lucide-react";

const ROWS_LOWER = [
  ["q","w","e","r","t","y","u","i","o","p"],
  ["a","s","d","f","g","h","j","k","l"],
  ["z","x","c","v","b","n","m"],
];
const ROWS_UPPER = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["Z","X","C","V","B","N","M"],
];
const ROWS_SYMBOLS = [
  ["1","2","3","4","5","6","7","8","9","0"],
  ["-","_","@","#","$","%","&","*","(",")",],
  [".",":",",","!","?","'",'"',"/","\\"],
];

export default function KeyboardModal({
  title = "Enter Text",
  initialValue = "",
  placeholder = "",
  onConfirm,
  onClose,
}) {
  const [value, setValue] = useState(initialValue);
  const [caps, setCaps] = useState(false);
  const [symbols, setSymbols] = useState(false);

  const rows = symbols ? ROWS_SYMBOLS : caps ? ROWS_UPPER : ROWS_LOWER;

  const handleKey = (k) => setValue(v => v + k);
  const handleBackspace = () => setValue(v => v.slice(0, -1));
  const handleSpace = () => setValue(v => v + " ");
  const handleClear = () => setValue("");

  return (
    <div className="fixed inset-0 bg-black/80 z-[70] flex items-end justify-center" onClick={onClose}>
      <div className="bg-card border-t border-border w-full max-w-2xl rounded-t-2xl pb-4" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="font-heading font-bold text-base">{title}</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        {/* Display */}
        <div className="px-4 py-3 border-b border-border">
          <div className="bg-secondary rounded-lg px-3 py-2 min-h-[44px] flex items-center">
            <span className={`text-sm flex-1 ${!value ? "text-muted-foreground" : "text-foreground"}`}>
              {value || placeholder}
            </span>
            {value && (
              <button onClick={handleClear} className="text-xs text-muted-foreground hover:text-foreground ml-2">
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Keys */}
        <div className="px-3 pt-3 space-y-1.5">
          {rows.map((row, i) => (
            <div key={i} className="flex justify-center gap-1">
              {/* Shift key before last row */}
              {i === 2 && (
                <button
                  onClick={() => { setCaps(c => !c); setSymbols(false); }}
                  className={`h-10 px-3 rounded-lg text-xs font-semibold transition-all ${caps ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"}`}
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
              )}
              {row.map(k => (
                <button
                  key={k}
                  onClick={() => handleKey(k)}
                  className="h-10 min-w-[32px] px-2.5 rounded-lg bg-secondary hover:bg-secondary/80 text-sm font-medium transition-all active:scale-95 flex-1 max-w-[52px]"
                >
                  {k}
                </button>
              ))}
              {/* Backspace after last row */}
              {i === 2 && (
                <button
                  onClick={handleBackspace}
                  className="h-10 px-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-all active:scale-95"
                >
                  <Delete className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}

          {/* Bottom row */}
          <div className="flex gap-1 justify-center">
            <button
              onClick={() => { setSymbols(s => !s); setCaps(false); }}
              className={`h-10 px-4 rounded-lg text-xs font-semibold transition-all ${symbols ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"}`}
            >
              {symbols ? "ABC" : "123"}
            </button>
            <button
              onClick={handleSpace}
              className="h-10 flex-1 rounded-lg bg-secondary hover:bg-secondary/80 text-sm font-medium transition-all active:scale-95"
            >
              space
            </button>
            <button
              onClick={() => { onConfirm(value); onClose(); }}
              disabled={!value.trim()}
              className="h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
