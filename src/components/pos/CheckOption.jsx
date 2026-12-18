import React from "react";
import { Check } from "lucide-react";

// A large, easy-to-tap yes/no choice: a box with a check mark, a title and an optional line underneath.
// The whole row is the button.
export default function CheckOption({ checked, onChange, title, detail, className = "" }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!checked}
      onClick={() => onChange(!checked)}
      className={`w-full flex items-center gap-3 rounded-lg border-2 px-3 py-2.5 text-left touch-manipulation select-none ${
        checked ? "border-primary bg-primary/5" : "border-border bg-white hover:border-slate-400"
      } ${className}`}
    >
      <span
        className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${
          checked ? "bg-primary border-primary text-primary-foreground" : "bg-white border-slate-400"
        }`}
      >
        {checked && <Check className="w-4 h-4" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        {detail && <span className="block text-xs text-muted-foreground mt-0.5">{detail}</span>}
      </span>
    </button>
  );
}
