// @ts-nocheck
import React, { useState } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Wallet } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PaidModal from "@/components/pos/PaidModal";
import { markPaid, computeCheck } from "@/lib/payment";

export default function OrderPlacedModal({ order, onClose }) {
  const queryClient = useQueryClient();
  const [paidOrder, setPaidOrder] = useState(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["pos_table_check"] });
    queryClient.invalidateQueries({ queryKey: ["table_orders"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
  };

  const quickPay = async () => {
    try {
      await markPaid(order);
      refresh();
      setPaidOrder((await base44.entities.Order.get(order.id)) || { ...order, status: "completed" });
    } catch (e) {
      window.alert(e.message || "Could not mark this order paid.");
    }
  };

  const pd = order.pending_discount ? computeCheck(order, { discount: order.pending_discount, gratuity: order.gratuity }) : null;
  const gr = order.gratuity ? (pd || computeCheck(order, { gratuity: order.gratuity })).gratuityAmount : 0;
  const where = order.order_type === "dine_in" ? `Table ${order.table_number ?? "?"}` : "Takeout";

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[92vh] flex flex-col">
        <div className="px-5 pt-5 pb-3 text-center shrink-0">
          <CheckCircle2 className="w-10 h-10 text-accent mx-auto mb-2" />
          <h2 className="text-xl font-heading font-bold">Order #{order.order_number} placed</h2>
          <p className="text-sm text-muted-foreground">{where} · {order.server_name}</p>
        </div>

        <ScrollPane className="flex-1 min-h-0" innerClassName="px-5 space-y-1.5">
          {(order.items || []).map((item, idx) => (
            <div key={idx} className="flex justify-between text-sm">
              <span>{item.quantity}x {item.name}</span>
              <span className="text-muted-foreground">${(item.total_price || 0).toFixed(2)}</span>
            </div>
          ))}
        </ScrollPane>

        <div className="px-5 pt-3 pb-5 shrink-0">
          <div className="border-t border-border pt-3 mb-3 space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>${(order.subtotal || 0).toFixed(2)}</span></div>
            {pd && pd.discountAmount > 0 && (
              <div className="flex justify-between text-accent"><span>Discount ({order.pending_discount.reason})</span><span>-${pd.discountAmount.toFixed(2)}</span></div>
            )}
            <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>${(pd ? pd.tax : order.tax || 0).toFixed(2)}</span></div>
            <div className="flex justify-between text-lg font-bold"><span>Total</span><span className="text-accent">${(pd ? pd.total : order.total || 0).toFixed(2)}</span></div>
            {gr > 0 && (
              <>
                <div className="flex justify-between text-muted-foreground"><span>Gratuity</span><span>${gr.toFixed(2)}</span></div>
                <div className="flex justify-between text-lg font-bold"><span>Total with gratuity</span><span className="text-accent">${((pd ? pd.total : order.total || 0) + gr).toFixed(2)}</span></div>
              </>
            )}
          </div>

          <Button className="w-full h-14 text-lg font-semibold gap-2 mb-3" onClick={quickPay}>
            <Wallet className="w-5 h-5" /> Mark Paid
          </Button>
          <Button variant="outline" className="w-full h-12 text-base font-semibold border-2 border-primary/40 text-primary hover:bg-primary/10" onClick={() => { refresh(); onClose(); }}>
            Done — pay later
          </Button>
        </div>
      </div>

      {paidOrder && <PaidModal order={paidOrder} onClose={() => { refresh(); onClose(); }} />}
    </div>
  );
}
