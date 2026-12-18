import React from "react";
import { X } from "lucide-react";

const TABLES = ["1","2","3","4","5","6","7","8","9","10","11","12","12a","14","15"];

export default function TableSelector({ selected, onSelect, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-card border border-border rounded-xl w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="font-heading font-semibold text-lg">Select Table</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 grid grid-cols-4 gap-2">
          {TABLES.map((t) => (
            <button
              key={t}
              onClick={() => { onSelect(t); onClose(); }}
              className={`py-4 rounded-xl text-base font-bold transition-all ${
                selected === t
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                  : "bg-secondary hover:bg-secondary/70 text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}