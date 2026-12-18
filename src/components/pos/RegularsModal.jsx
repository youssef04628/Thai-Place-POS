// @ts-nocheck
import React, { useState } from "react";
import { X, Trash2, Delete, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePOS } from "@/contexts/POSContext";
import { DAYS, DAY_NAMES, todayIndex, regularsForDay, addRegular, deleteRegular, regularTotal, regularItemsForCart } from "@/lib/regulars";

const ROWS = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["Z","X","C","V","B","N","M"],
];

// Regulars: the usual orders of regular customers, by day of the week.
// Tap a regular to put their usual order in the cart. "Save current order as a regular" stores what's in the cart.
export default function RegularsModal({ onClose }) {
  const { cart, addToCart, currentStaff } = usePOS();
  const [day, setDay] = useState(todayIndex);
  const [list, setList] = useState(() => regularsForDay(todayIndex()));
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [days, setDays] = useState([todayIndex()]);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  const showDay = (d) => { setDay(d); setList(regularsForDay(d)); setConfirmId(null); setError(""); };
  const refresh = () => setList(regularsForDay(day));

  const useRegular = (r) => {
    regularItemsForCart(r).forEach((item) => addToCart(item));
    onClose();
  };

  const remove = (r) => {
    if (confirmId !== r.id) { setConfirmId(r.id); return; } // tap twice to delete
    try { deleteRegular(r.id); refresh(); setConfirmId(null); } catch (e) { setError(e.message); }
  };

  const save = () => {
    try {
      addRegular({ name, days, items: cart, by: currentStaff?.name || "" });
      setSaving(false);
      setName("");
      showDay(days.includes(day) ? day : days[0]);
    } catch (e) { setError(e.message); }
  };

  const toggleDay = (d) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  const tap = (fn) => ({ onPointerDown: (e) => { e.preventDefault(); fn(); } });
  const key = "h-11 rounded-lg bg-secondary text-base font-semibold active:bg-primary/20 select-none touch-manipulation";

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-2xl p-5 flex flex-col max-h-[94vh]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-heading font-bold flex items-center gap-2"><Star className="w-5 h-5 text-accent" /> Regulars</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary" aria-label="Close"><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        {!saving ? (
          <>
            {/* days of the week; today is picked to start */}
            <div className="grid grid-cols-7 gap-1.5 mb-3">
              {DAYS.map((d, i) => (
                <button key={d} onClick={() => showDay(i)}
                  className={`h-12 rounded-lg border-2 text-sm font-bold touch-manipulation ${day === i ? "bg-slate-800 border-slate-800 text-white" : "bg-white border-slate-300 text-slate-800"}`}>
                  {d}{i === todayIndex() && <span className="block text-[10px] font-medium opacity-80">today</span>}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 mb-3">
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No regulars saved for {DAY_NAMES[day]} yet.</p>
              ) : (
                list.map((r) => (
                  <div key={r.id} className="flex items-stretch gap-2">
                    <button onClick={() => useRegular(r)} className="flex-1 min-w-0 text-left rounded-lg border-2 border-slate-200 bg-white hover:border-sky-500 px-3 py-2 touch-manipulation">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-base">{r.name}</span>
                        <span className="text-sm font-semibold text-accent shrink-0">${regularTotal(r).toFixed(2)}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground mt-0.5 break-words">
                        {r.items.map((i) => `${i.quantity}x ${i.name}${i.protein || i.option ? ` (${i.protein || i.option})` : ""}`).join(", ")}
                      </span>
                      <span className="block text-[11px] text-muted-foreground mt-0.5">{(r.days || []).map((d) => DAYS[d]).join(" · ")}</span>
                    </button>
                    <button onClick={() => remove(r)} aria-label="Remove"
                      className={`w-16 shrink-0 rounded-lg border-2 text-xs font-semibold flex flex-col items-center justify-center gap-0.5 touch-manipulation ${confirmId === r.id ? "bg-red-600 border-red-600 text-white" : "bg-white border-slate-200 text-slate-500"}`}>
                      <Trash2 className="w-4 h-4" />{confirmId === r.id ? "Sure?" : "Remove"}
                    </button>
                  </div>
                ))
              )}
            </div>

            {error && <p className="text-destructive text-sm mb-2">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-12 text-base" onClick={onClose}>Close</Button>
              <Button className="h-12 text-base font-semibold bg-slate-800 hover:bg-slate-900 text-white" disabled={cart.length === 0}
                onClick={() => { setSaving(true); setDays([day]); setError(""); }}>
                Save current order as a regular
              </Button>
            </div>
            {cart.length === 0 && <p className="text-xs text-muted-foreground mt-1.5 text-right">Add items to the order first to save them as a regular.</p>}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground mb-2">
              Saving {cart.reduce((n, i) => n + (i.quantity || 1), 0)} item(s): {cart.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
            </p>
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} inputMode="none" autoFocus
              placeholder="Customer name" className="h-12 rounded-lg border-2 border-primary px-3 text-lg mb-2"
              onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setSaving(false); }} />
            <div className="space-y-1.5 mb-3">
              {ROWS.map((r, i) => (
                <div key={i} className="flex gap-1.5 justify-center">
                  {r.map((k) => <button key={k} {...tap(() => setName((n) => (n + k).slice(0, 40)))} className={`${key} flex-1`}>{k}</button>)}
                </div>
              ))}
              <div className="flex gap-1.5">
                <button {...tap(() => setName((n) => (n + " ").slice(0, 40)))} className={`${key} flex-1`}>Space</button>
                <button {...tap(() => setName((n) => n.slice(0, -1)))} className={`${key} w-24 flex items-center justify-center`}><Delete className="w-5 h-5" /></button>
              </div>
            </div>
            <p className="text-sm font-semibold mb-1.5">Show on these days</p>
            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {DAYS.map((d, i) => (
                <button key={d} onClick={() => toggleDay(i)}
                  className={`h-12 rounded-lg border-2 text-sm font-bold touch-manipulation ${days.includes(i) ? "bg-sky-600 border-sky-600 text-white" : "bg-white border-slate-300 text-slate-800"}`}>{d}</button>
              ))}
            </div>
            <button onClick={() => setDays(days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6])} className="text-sm underline text-muted-foreground mb-3 self-start">
              {days.length === 7 ? "Clear all days" : "Every day"}
            </button>
            {error && <p className="text-destructive text-sm mb-2">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-12 text-base" onClick={() => { setSaving(false); setError(""); }}>Back</Button>
              <Button className="h-12 text-base font-semibold bg-green-600 hover:bg-green-700 text-white" onClick={save}>Save regular</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
