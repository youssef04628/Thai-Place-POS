// @ts-nocheck
import business from "@/config/business";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Minus, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

const TAX_RATE = business.taxRate; // same rate the order screen uses
const round2 = (n) => Math.round(n * 100) / 100;

// onAddItems (optional): shows an "Add items" button that keeps any changes made here, then goes to the order screen
export default function EditOrderModal({ order, onClose, onSaved, onAddItems }) {
  const [items, setItems] = useState(() => (order.items || []).map((i) => ({ ...i })));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setQty = (idx, qty) =>
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx ? { ...it, quantity: qty, total_price: round2((it.unit_price || 0) * qty) } : it
      )
    );
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const subtotal = round2(items.reduce((sum, i) => sum + (i.total_price || 0), 0));
  const tax = round2(subtotal * TAX_RATE);
  const total = round2(subtotal + tax);

  const save = async (afterSave) => {
    if (items.length === 0) {
      setError("An order needs at least one item. To remove the whole order, cancel it from the Manager Dashboard.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      // Re-check right before saving, in case it was paid or cancelled in the meantime
      const fresh = await base44.entities.Order.get(order.id);
      if (!fresh || fresh.status !== "active") {
        throw new Error("This order was already paid or cancelled, so it can't be edited.");
      }
      await base44.entities.Order.update(order.id, {
        items,
        subtotal,
        tax,
        total,
        edited_at: new Date().toISOString(),
      });
      if (afterSave) afterSave();
      else onSaved();
    } catch (e) {
      setError(e.message || "Could not save the changes.");
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div
        className="bg-card border border-border rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-xl font-heading font-bold">Edit Order #{order.order_number}</h2>
            <p className="text-xs text-muted-foreground">
              {order.order_type === "dine_in" ? `Table ${order.table_number ?? "?"}` : "Takeout"} · {order.server_name}
            </p>
          </div>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">All items removed.</p>
          ) : (
            items.map((item, idx) => (
              <div key={idx} className="bg-background border border-border rounded-lg p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm">
                      <span className="text-muted-foreground font-mono text-xs">#{item.menu_number}</span> {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[item.protein, item.option, item.spice_level, ...(item.extras || [])].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <p className="font-semibold text-accent shrink-0">${(item.total_price || 0).toFixed(2)}</p>
                </div>

                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-10 w-10"
                      disabled={item.quantity <= 1}
                      onClick={() => setQty(idx, item.quantity - 1)}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </Button>
                    <span className="w-8 text-center font-bold">{item.quantity}</span>
                    <Button size="icon" variant="outline" className="h-10 w-10" onClick={() => setQty(idx, item.quantity + 1)}>
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive gap-1 h-10 px-4 text-base"
                    onClick={() => removeItem(idx)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-4 border-t border-border shrink-0">
          <div className="space-y-1 text-sm mb-3">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>${tax.toFixed(2)}</span></div>
            <div className="flex justify-between text-base font-bold">
              <span>Total</span><span className="text-accent">${total.toFixed(2)}</span>
            </div>
          </div>
          {total !== round2(order.total || 0) && (
            <p className="text-xs text-muted-foreground mb-2">
              Was ${(order.total || 0).toFixed(2)}
            </p>
          )}
          {error && <p className="text-destructive text-sm mb-2">{error}</p>}
          {onAddItems && (
            <Button variant="outline" className="w-full h-12 mb-2 text-base font-semibold" disabled={saving} onClick={() => save(onAddItems)}>
              + Add items
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-12 text-base" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button className="h-12 text-base" onClick={() => save()} disabled={saving}>Save changes</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
