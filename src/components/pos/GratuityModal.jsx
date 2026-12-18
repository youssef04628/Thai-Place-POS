// @ts-nocheck
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";

const PERCENTS = [15, 18, 20, 22, 25];
const round2 = (n) => Math.round(n * 100) / 100;

const choice = (active) =>
  `h-12 px-4 rounded-lg text-base font-semibold transition-all ${
    active ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
  }`;

// Add a gratuity to a check. It is figured on the subtotal (after any discount), is not taxed,
// and is printed on the receipt. `base` is that subtotal, used only for the preview.
export default function GratuityModal({ current, base = 0, onApply, onRemove, onClose }) {
  const [type, setType] = useState(current?.type || "percent");
  const [value, setValue] = useState(current?.value || 0);
  const [showKeypad, setShowKeypad] = useState(false);
  const [error, setError] = useState("");

  const preview = value > 0 ? (type === "percent" ? round2((base * value) / 100) : round2(value)) : 0;

  const apply = () => {
    if (!(value > 0)) { setError("Choose a gratuity amount."); return; }
    onApply({ type, value });
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-heading font-bold">Gratuity</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button className={choice(type === "percent")} onClick={() => { setType("percent"); setValue(0); }}>Percent</button>
          <button className={choice(type === "amount")} onClick={() => { setType("amount"); setValue(0); }}>Dollar amount</button>
        </div>

        {type === "percent" ? (
          <div className="grid grid-cols-5 gap-2">
            {PERCENTS.map((p) => (
              <button key={p} className={choice(value === p)} onClick={() => setValue(p)}>{p}%</button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => setShowKeypad(true)}
            className="w-full text-left px-3 h-14 rounded-lg bg-secondary border border-border hover:border-primary/40 font-mono text-lg"
          >
            {value > 0 ? `$${Number(value).toFixed(2)}` : "Tap to enter amount"}
          </button>
        )}

        <div className="text-sm text-muted-foreground flex justify-between border-t border-border pt-3">
          <span>Gratuity{type === "percent" && value > 0 ? ` (${value}% of $${Number(base).toFixed(2)})` : ""}</span>
          <span className="font-semibold text-foreground">${preview.toFixed(2)}</span>
        </div>
        <p className="text-[11px] text-muted-foreground -mt-2">Not taxed. Added to what the customer pays.</p>

        {error && <p className="text-destructive text-sm">{error}</p>}

        <Button className="w-full h-12 text-base" onClick={apply}>Apply gratuity</Button>
        {current && (
          <Button variant="outline" className="w-full h-12 text-base" onClick={onRemove}>Remove gratuity</Button>
        )}
      </div>

      {showKeypad && (
        <NumericKeypadModal
          title="Gratuity amount"
          mode="price"
          maxDigits={6}
          onConfirm={(val) => { setValue(round2(parseFloat(val) || 0)); setShowKeypad(false); }}
          onClose={() => setShowKeypad(false)}
        />
      )}
    </div>
  );
}
