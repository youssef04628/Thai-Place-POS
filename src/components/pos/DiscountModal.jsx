// @ts-nocheck
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import PercentPadModal from "@/components/pos/PercentPadModal";
import { usePOS } from "@/contexts/POSContext";

const PERCENTS = [10, 15, 20, 25, 50]; // 100% is not offered; use Custom for any other percent

const choice = (active) =>
  `px-3 py-2 rounded-lg text-sm font-medium transition-all ${
    active ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
  }`;

// Pick a discount while building the order. It is applied when the check is paid.
export default function DiscountModal({ current, onApply, onRemove, onClose }) {
  const { currentStaff } = usePOS();
  const [type, setType] = useState(current?.type || "percent");
  const [value, setValue] = useState(current?.value || 0);
  const [showKeypad, setShowKeypad] = useState(false);
  const [showPercentPad, setShowPercentPad] = useState(false);
  const [error, setError] = useState("");

  const apply = () => {
    if (!(value > 0)) { setError("Choose a discount amount."); return; }
    if (type === "percent" && value >= 100) { setError("Discounts must be under 100%."); return; }
    onApply({ type, value, reason: "", approvedBy: currentStaff?.name || "" });
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-heading font-bold">Discount</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        <div className="flex gap-1.5">
          <button className={choice(type === "percent")} onClick={() => { setType("percent"); setValue(0); }}>Percent</button>
          <button className={choice(type === "amount")} onClick={() => { setType("amount"); setValue(0); }}>Dollar amount</button>
        </div>

        {type === "percent" ? (
          <div className="flex flex-wrap gap-1.5">
            {PERCENTS.map((p) => (
              <button key={p} className={choice(value === p)} onClick={() => setValue(p)}>{p}%</button>
            ))}
            <button className={choice(value > 0 && !PERCENTS.includes(value))} onClick={() => setShowPercentPad(true)}>
              {value > 0 && !PERCENTS.includes(value) ? `${value}%` : "Custom %"}
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowKeypad(true)}
            className="w-full text-left px-3 py-2 rounded-lg bg-secondary border border-border hover:border-primary/40 font-mono text-lg"
          >
            {value > 0 ? `$${Number(value).toFixed(2)}` : "Tap to enter amount"}
          </button>
        )}

        {error && <p className="text-destructive text-sm">{error}</p>}

        <Button className="w-full h-12" onClick={apply}>Apply discount</Button>
        {current && (
          <Button variant="outline" className="w-full" onClick={onRemove}>Remove discount</Button>
        )}
      </div>

      {showPercentPad && (
        <PercentPadModal initial={!PERCENTS.includes(value) && value > 0 ? value : ""} onConfirm={(v) => { setValue(v); setShowPercentPad(false); }} onClose={() => setShowPercentPad(false)} />
      )}
      {showKeypad && (
        <NumericKeypadModal
          title="Discount amount"
          mode="price"
          maxDigits={6}
          onConfirm={(val) => { setValue(Math.round((parseFloat(val) || 0) * 100) / 100); setShowKeypad(false); }}
          onClose={() => setShowKeypad(false)}
        />
      )}
    </div>
  );
}
