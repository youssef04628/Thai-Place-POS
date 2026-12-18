// @ts-nocheck
import React from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Printer, Gift } from "lucide-react";
import { hasFeature } from "@/config/business";
import { base44 } from "@/api/base44Client";
import GiftCardAfterModal from "@/components/pos/GiftCardAfterModal";
import { printHtml } from "@/lib/printHtml";
import { buildCheckHtml } from "@/lib/checkPrint";
import { nonCashFeeFor } from "@/lib/payment";

// Shown right after a check is marked paid. The receipt has already printed; Done closes this, and another copy can be printed if needed.
// simple = true (used by the table map): just the check mark, the order and a Done button
export default function PaidModal({ order: paidOrder, onClose, simple = false }) {
  // the order shown here (updated if a gift card is added after paying)
  const [order, setOrder] = React.useState(paidOrder);
  const [showGift, setShowGift] = React.useState(false);
  const canAddGift = hasFeature("giftCards") && order.status === "completed" && !((order.gift_card_amount || 0) > 0) && (order.total || 0) > 0;
  // Wait a moment after Mark Paid before showing this screen, so the printer can catch up with the system
  const SHOW_AFTER_MS = 750;
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => { const t = setTimeout(() => setReady(true), SHOW_AFTER_MS); return () => clearTimeout(t); }, []);

  const where = order.order_type === "dine_in"
    ? `Table ${order.table_number ?? "?"}${order.check_label ? ` — check ${order.check_label}` : ""}`
    : "Takeout";

  return (
    <div className="fixed inset-0 bg-black/70 z-[80] flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      {ready && (
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 text-center">
        <CheckCircle2 className="w-12 h-12 text-accent mx-auto mb-2" />
        <h2 className="text-xl font-heading font-bold">Paid</h2>
        <p className="text-sm text-muted-foreground mb-1">Order #{order.order_number} · {where}</p>
        {/* Both totals, so whoever is at the register can read off the right one for how the customer pays */}
        {!simple && (() => {
          const cash = Math.max(0, (order.total || 0) - (order.gift_card_amount || 0) + (order.gratuity_amount || 0));
          const nonCash = cash + nonCashFeeFor({ total: order.total, gift_card_amount: order.gift_card_amount, gratuity_amount: order.gratuity_amount });
          return (
            <div className="grid grid-cols-2 gap-2 mb-5">
              <div className="rounded-xl border border-border px-3 py-2">
                <p className="text-xs text-muted-foreground">Total (cash)</p>
                <p className="text-2xl font-bold text-accent">${cash.toFixed(2)}</p>
              </div>
              <div className="rounded-xl border border-border px-3 py-2">
                <p className="text-xs text-muted-foreground">Total (non-cash)</p>
                <p className="text-2xl font-bold">${nonCash.toFixed(2)}</p>
              </div>
            </div>
          );
        })()}


        {simple ? (
          // Table map: just Done
          <Button className="w-full h-12 mt-4 text-base font-semibold" onClick={onClose}>Done</Button>
        ) : (
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <Button className="h-12 text-base font-semibold gap-1.5 bg-slate-700 hover:bg-slate-800 text-white" onClick={() => printHtml(buildCheckHtml(order))}>
              <Printer className="w-4 h-4" /> Print
            </Button>
            <Button className="h-12 text-base font-semibold" onClick={onClose}>Done</Button>
          </div>
        )}
        {canAddGift && !simple && (
          <Button variant="outline" className="w-full h-11 mt-2 text-base gap-1.5" onClick={() => setShowGift(true)}>
            <Gift className="w-4 h-4" /> Paid with gift card
          </Button>
        )}
        {(order.gift_card_amount || 0) > 0 && (
          <p className="text-sm text-muted-foreground mt-2">Gift card {order.gift_card_number}: -${order.gift_card_amount.toFixed(2)}</p>
        )}
      </div>
      )}
      {showGift && (
        <GiftCardAfterModal
          order={order}
          onClose={() => setShowGift(false)}
          onDone={async () => {
            setShowGift(false);
            const fresh = await base44.entities.Order.get(order.id);
            if (fresh) setOrder(fresh);
          }}
        />
      )}
    </div>
  );
}
