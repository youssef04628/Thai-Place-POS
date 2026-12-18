// @ts-nocheck
import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Ban, Delete } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getBusinessDate } from "@/lib/businessDay";
import { voidBlocker, voidTicket } from "@/lib/voidTicket";

// Manager Dashboard > Void: type a check number, review the ticket, void it.
export default function VoidTicket() {
  const queryClient = useQueryClient();
  const [digits, setDigits] = useState("");
  const [order, setOrder] = useState(null);
  const [looked, setLooked] = useState(false);
      const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reset = () => { setOrder(null); setLooked(false); setError(""); };
  const press = (d) => { if (digits.length < 4) { setDigits(digits + d); reset(); setMessage(""); } };

  const find = async () => {
    if (!digits) return;
    setError(""); setMessage("");
    const todays = await base44.entities.Order.filter({ order_date: getBusinessDate() });
    setOrder(todays.find((o) => Number(o.order_number) === Number(digits)) || null);
    setLooked(true);
  };

  const doVoid = async () => {
    setBusy(true); setError("");
    try {
      const { restored } = await voidTicket(order, { reason: "" });
      queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
      queryClient.invalidateQueries({ queryKey: ["pos_table_check"] });
      queryClient.invalidateQueries({ queryKey: ["table_orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setMessage(`Ticket #${order.order_number} voided.${restored > 0 ? ` $${restored.toFixed(2)} was put back on the gift card.` : ""}`);
      setDigits(""); reset();
    } catch (e) {
      setError(e.message || "Could not void this ticket.");
    }
    setBusy(false);
  };

  const blocker = looked ? voidBlocker(order) : "";
  const canVoid = order && !blocker;

  return (
    <div className="max-w-md mx-auto p-6">
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-destructive/10 rounded-full flex items-center justify-center">
            <Ban className="w-5 h-5 text-destructive" />
          </div>
          <div>
            <h2 className="font-heading font-bold">Void a Ticket</h2>
            <p className="text-xs text-muted-foreground">Type the check number (CHK#) from the receipt. Today's tickets only.</p>
          </div>
        </div>

        <div className="rounded-xl bg-secondary text-center py-3 mb-3">
          <p className="text-xs text-muted-foreground">Check #</p>
          <p className="text-4xl font-bold tabular-nums h-11">{digits || "—"}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button key={d} onClick={() => press(String(d))} className="h-14 rounded-xl bg-card border border-border hover:border-primary/40 text-2xl font-semibold active:scale-[0.97] transition-all">{d}</button>
          ))}
          <button onClick={() => { setDigits(""); reset(); setMessage(""); }} className="h-14 rounded-xl bg-secondary text-sm font-medium active:scale-95">Clear</button>
          <button onClick={() => press("0")} className="h-14 rounded-xl bg-card border border-border hover:border-primary/40 text-2xl font-semibold active:scale-[0.97]">0</button>
          <button onClick={() => { setDigits(digits.slice(0, -1)); reset(); setMessage(""); }} className="h-14 rounded-xl bg-secondary flex items-center justify-center active:scale-95"><Delete className="w-5 h-5" /></button>
        </div>

        <Button className="w-full h-12" disabled={!digits} onClick={find}>Find Ticket</Button>

        {message && <p className="mt-3 text-sm font-medium text-accent text-center">{message}</p>}

        {looked && !order && <p className="mt-3 text-sm text-destructive text-center">No ticket #{digits} found for today.</p>}

        {order && (
          <div className="mt-4 border-t border-border pt-4">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="font-bold text-lg">Check #{order.order_number}{order.check_label ? ` (${order.check_label})` : ""}</p>
                <p className="text-xs text-muted-foreground">
                  {order.order_type === "dine_in" ? `Dine in${order.table_number ? ` · Table ${order.table_number}` : ""}` : "Takeout"} · {order.server_name}
                </p>
              </div>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${order.status === "completed" ? "bg-accent/10 text-accent" : order.status === "active" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>
                {order.status === "completed" ? "Paid" : order.status === "active" ? "Open" : order.status === "cancelled" ? "Voided" : order.status}
              </span>
            </div>
            <div className="space-y-1 text-sm mb-2">
              {(order.items || []).map((i, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{i.quantity}x {i.name}{[i.protein, i.option].filter(Boolean).length ? ` (${[i.protein, i.option].filter(Boolean).join(", ")})` : ""}</span>
                  <span className="text-muted-foreground">${(i.total_price || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-bold border-t border-border pt-2 mb-3">
              <span>Total</span><span>${(order.total || 0).toFixed(2)}</span>
            </div>

            {blocker && <p className="text-sm text-destructive">{blocker}</p>}

            {canVoid && (
              <>
                {error && <p className="text-sm text-destructive mb-2">{error}</p>}
                <Button className="w-full h-12 bg-destructive hover:bg-destructive/90 text-white gap-2" disabled={busy} onClick={doVoid}>
                  <Ban className="w-4 h-4" /> Void Ticket #{order.order_number}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
