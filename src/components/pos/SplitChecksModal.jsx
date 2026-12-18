// @ts-nocheck
import React, { useState } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { Button } from "@/components/ui/button";
import { X, Minus, Plus, Check, Printer } from "lucide-react";
import { round2 } from "@/lib/payment";
import { totalsFromItems, saveCheckSplit } from "@/lib/orderOps";
import { printChecks } from "@/lib/checkPrint";

const MAX_CHECKS = 8;

const sameLine = (a, b) =>
  a.menu_number === b.menu_number &&
  a.name === b.name &&
  (a.protein || "") === (b.protein || "") &&
  (a.option || "") === (b.option || "") &&
  (a.spice_level || "") === (b.spice_level || "") &&
  (a.extras || []).join("|") === (b.extras || []).join("|") &&
  (a.special_notes || "") === (b.special_notes || "") &&
  a.unit_price === b.unit_price;

// Moves the chosen quantities from one check's items to another's.
function moveItems(fromItems, sel, toItems) {
  const nextFrom = fromItems.map((i) => ({ ...i }));
  const nextTo = toItems.map((i) => ({ ...i }));
  Object.entries(sel).forEach(([idx, qty]) => {
    const line = nextFrom[Number(idx)];
    if (!line) return;
    const take = Math.min(qty, line.quantity);
    if (take <= 0) return;
    const piece = { ...line, quantity: take, total_price: round2((line.unit_price || 0) * take) };
    const match = nextTo.find((t) => sameLine(t, piece));
    if (match) {
      match.quantity += take;
      match.total_price = round2((match.unit_price || 0) * match.quantity);
    } else {
      nextTo.push(piece);
    }
    line.quantity -= take;
    line.total_price = round2((line.unit_price || 0) * line.quantity);
  });
  return { from: nextFrom.filter((i) => i.quantity > 0), to: nextTo };
}

// Puts the table's existing orders into check positions: "2.3" goes in position 3.
function buildSlots(orders) {
  const slots = [];
  const unlabeled = [];
  [...orders]
    .sort((a, b) => a.order_number - b.order_number)
    .forEach((o) => {
      const idx = o.check_label ? parseInt(String(o.check_label).split(".").pop(), 10) - 1 : NaN;
      if (Number.isInteger(idx) && idx >= 0 && idx < MAX_CHECKS && !slots[idx]) slots[idx] = o;
      else unlabeled.push(o);
    });
  unlabeled.forEach((o) => {
    let i = 0;
    while (slots[i]) i++;
    slots[i] = o;
  });
  return slots;
}

// Up to 8 checks for one table (2.1 ... 2.8). Pick items, then move them to another check.
export default function SplitChecksModal({ table, orders, onClose, onSaved }) {
  const [slots] = useState(() => buildSlots(orders));
  const [checks, setChecks] = useState(() => {
    const n = Math.max(slots.length, 2);
    return Array.from({ length: n }, (_, i) => ((slots[i] && slots[i].items) || []).map((it) => ({ ...it })));
  });
  const [view, setView] = useState(0);
  const [sel, setSel] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const label = (i) => `${table}.${i + 1}`;
  const items = checks[view] || [];
  const picked = Object.values(sel).reduce((sum, q) => sum + q, 0);

  const goTo = (i) => { setView(i); setSel({}); setError(""); };

  const moveTo = (to) => {
    setChecks((prev) => {
      const r = moveItems(prev[view], sel, prev[to]);
      return prev.map((c, i) => (i === view ? r.from : i === to ? r.to : c));
    });
    setSel({});
    setError("");
  };

  const moveToNew = () => {
    if (checks.length >= MAX_CHECKS) return;
    setChecks((prev) => {
      const next = [...prev, []];
      const last = next.length - 1;
      const r = moveItems(prev[view], sel, next[last]);
      next[view] = r.from;
      next[last] = r.to;
      return next;
    });
    setSel({});
    setError("");
  };

  const save = async (andPrint) => {
    setBusy(true);
    setError("");
    try {
      const open = await saveCheckSplit({ table, slots, checks });
      if (andPrint) await printChecks(open);
      onSaved();
    } catch (e) {
      setError(e.message || "Could not save the checks.");
      setBusy(false);
    }
  };

  const step = (n, text) => (
    <div className="flex items-center gap-2 mb-2">
      <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">{n}</span>
      <span className="text-sm font-semibold text-slate-800">{text}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <ScrollPane className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[94vh]" innerClassName="p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-heading font-bold">Split checks — Table {table}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary" aria-label="Close"><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        {/* STEP 1: which check you are taking items FROM */}
        {step(1, "Pick the check to take items from")}
        <div className="flex flex-wrap gap-2 mb-4">
          {checks.map((c, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={`min-w-[5.5rem] px-3 py-2 rounded-lg border-2 text-left touch-manipulation ${
                view === i ? "bg-slate-800 border-slate-800 text-white" : "bg-white border-slate-300 text-slate-800 hover:border-slate-500"
              }`}
            >
              <span className="block text-sm font-bold">Check {label(i)}</span>
              <span className={`block text-xs ${view === i ? "text-slate-200" : "text-muted-foreground"}`}>
                {c.length === 0 ? "empty" : `$${totalsFromItems(c).total.toFixed(2)}`}
              </span>
            </button>
          ))}
        </div>

        {/* STEP 2: tap the items to move */}
        {step(2, `Tap the items to move off check ${label(view)}`)}
        <div className="border border-border rounded-xl p-2 mb-4 bg-slate-50">
          <ScrollPane className="max-h-64" innerClassName="space-y-1.5">
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No items on this check</p>
            ) : (
              items.map((it, i) => {
                const n = sel[i] || 0;
                const on = n > 0;
                return (
                  <div key={i} className={`rounded-lg border-2 px-3 py-2 flex items-center gap-3 ${on ? "border-sky-500 bg-sky-50" : "border-slate-200 bg-white"}`}>
                    <button
                      className="flex-1 min-w-0 flex items-center gap-3 text-left touch-manipulation"
                      onClick={() => setSel({ ...sel, [i]: on ? 0 : it.quantity })}
                    >
                      <span className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${on ? "bg-sky-500 border-sky-500 text-white" : "bg-white border-slate-400"}`}>
                        {on && <Check className="w-4 h-4" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-tight">{it.quantity}x {it.name}</span>
                        {[it.protein, it.option, it.spice_level].filter(Boolean).length > 0 && (
                          <span className="block text-xs text-muted-foreground">{[it.protein, it.option, it.spice_level].filter(Boolean).join(" · ")}</span>
                        )}
                      </span>
                      <span className="ml-auto text-sm text-slate-600 shrink-0">${(it.total_price || 0).toFixed(2)}</span>
                    </button>
                    {it.quantity > 1 && (
                      // move only some of them (e.g. 1 of 3)
                      <div className="flex items-center gap-1 shrink-0">
                        <button className="w-9 h-9 rounded-md bg-white border border-slate-300 flex items-center justify-center" onClick={() => setSel({ ...sel, [i]: Math.max(0, n - 1) })} aria-label="One fewer">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-bold w-12 text-center">{n} of {it.quantity}</span>
                        <button className="w-9 h-9 rounded-md bg-white border border-slate-300 flex items-center justify-center" onClick={() => setSel({ ...sel, [i]: Math.min(it.quantity, n + 1) })} aria-label="One more">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </ScrollPane>
        </div>

        {/* STEP 3: where they go */}
        {step(3, picked > 0 ? `Move the ${picked} selected item${picked === 1 ? "" : "s"} to:` : "Then pick the check to move them to")}
        <div className="flex flex-wrap gap-2 mb-4">
          {checks.map((c, i) =>
            i === view ? null : (
              <button
                key={i}
                disabled={picked === 0}
                onClick={() => moveTo(i)}
                className="min-w-[7rem] h-14 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-left disabled:bg-slate-200 disabled:text-slate-400 touch-manipulation"
              >
                <span className="block text-sm font-bold">→ Check {label(i)}</span>
                <span className="block text-xs opacity-90">{c.length === 0 ? "empty" : `$${totalsFromItems(c).total.toFixed(2)}`}</span>
              </button>
            )
          )}
          {checks.length < MAX_CHECKS && (
            <button
              disabled={picked === 0}
              onClick={moveToNew}
              className="min-w-[7rem] h-14 px-4 rounded-lg border-2 border-dashed border-sky-600 text-sky-700 bg-white text-left disabled:border-slate-300 disabled:text-slate-400 touch-manipulation"
            >
              <span className="block text-sm font-bold">+ New check</span>
              <span className="block text-xs">{label(checks.length)}</span>
            </button>
          )}
        </div>

        {error && <p className="text-destructive text-sm mb-2">{error}</p>}

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
          <Button variant="outline" className="h-12 text-base" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button className="h-12 text-base font-semibold bg-slate-800 hover:bg-slate-900 text-white" disabled={busy} onClick={() => save(false)}>Save checks</Button>
          <Button className="h-12 text-base font-semibold bg-green-600 hover:bg-green-700 text-white gap-1.5" disabled={busy} onClick={() => save(true)}>
            <Printer className="w-4 h-4" /> Save &amp; print all
          </Button>
        </div>
      </ScrollPane>
    </div>
  );
}
