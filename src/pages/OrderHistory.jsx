// @ts-nocheck
import { hasFeature } from "@/config/business";
import React, { useState } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import TicketsTable from "@/components/pos/TicketsTable";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { getBusinessDate } from "@/lib/businessDay";
import { printHtml } from "@/lib/printHtml";
import { buildCheckHtml, printAfterPaying, markCheckPrinted } from "@/lib/checkPrint";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Search, Printer, UtensilsCrossed, ShoppingBag, Wallet, Undo2, Gift } from "lucide-react";
import PaymentModal from "@/components/pos/PaymentModal";
import { markPaid } from "@/lib/payment";
import EditOrderModal from "@/components/pos/EditOrderModal";
import RefundModal from "@/components/pos/RefundModal";
import GiftCardAfterModal from "@/components/pos/GiftCardAfterModal";
import { refundableAmount } from "@/lib/refunds";
import { Input } from "@/components/ui/input";
import { usePOS } from "@/contexts/POSContext";
import { totalWithGratuity, gratuityOf, payKind, nonCashFeeOf, setPaidMethod, NON_CASH_FEE, nonCashFeeFor, computeCheck } from "@/lib/payment";

export default function OrderHistory() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentStaff } = usePOS();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [showGiftAfter, setShowGiftAfter] = useState(false);
  // Paid checks are non-cash until changed to cash here (end of the night)
  const changeMethod = async (kind) => {
    if (!selectedOrder || payKind(selectedOrder) === kind) return;
    try {
      await setPaidMethod(selectedOrder, kind, currentStaff?.name || "");
      const fresh = await base44.entities.Order.get(selectedOrder.id);
      if (fresh) setSelectedOrder(fresh);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
    } catch (e) { /* ignore */ }
  };

  const today = getBusinessDate();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders", today],
    queryFn: () => base44.entities.Order.filter({ order_date: today }, "-created_date"),
  });

  const filteredOrders = orders.filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(o.order_number).includes(q) ||
      o.server_name?.toLowerCase().includes(q) ||
      o.items?.some((i) => i.name?.toLowerCase().includes(q))
    );
  });

  const statusBadge = (order) => {
    if (order.status === "completed") {
      return (
        <Badge variant="outline" className="text-[10px] h-5 border-accent/50 text-accent capitalize">
          Paid{order.payment_method && order.payment_method !== "paid" ? ` · ${order.payment_method === "gift_card" ? "gift card" : order.payment_method}` : ""}
          {order.gift_card_amount && order.payment_method !== "gift_card" ? ` + gift $${order.gift_card_amount.toFixed(2)}` : ""}
          {order.refunded_total > 0 ? ` · refunded $${order.refunded_total.toFixed(2)}` : ""}
        </Badge>
      );
    }
    if (order.status === "cancelled") {
      return <Badge variant="outline" className="text-[10px] h-5 border-destructive/50 text-destructive">Cancelled</Badge>;
    }
    return <Badge variant="outline" className="text-[10px] h-5 border-primary/50 text-primary">Open</Badge>;
  };

  const quickPay = async () => {
    try {
      await markPaid(selectedOrder);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["table_orders"] });
      queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
      const fresh = await base44.entities.Order.get(selectedOrder.id);
      if (fresh) { setSelectedOrder(fresh); try { printAfterPaying(fresh); } catch (e) { /* ignore */ } } // paying prints, unless the dine-in check was already printed
    } catch (e) {
      window.alert(e.message || "Could not mark this order paid.");
    }
  };

  const reprintOrder = (order) => {
    printHtml(buildCheckHtml(order));
    markCheckPrinted([order]);
  };

  if (!currentStaff) {
    navigate("/");
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/pos"))}> {/* back to where you came from (order screen or table map) */}
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-heading font-bold">Today's Orders</h1>
          <Badge variant="secondary" className="text-xs">
            {orders.length} orders
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search orders..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-64 bg-secondary"
            />
          </div>
        </div>
      </div>

      <div className="flex h-[calc(100vh-57px)]">
        {/* Order List */}
        <div className="w-[62%] min-w-0 border-r border-border">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : (
            <TicketsTable orders={filteredOrders} selectedId={selectedOrder?.id} onSelect={setSelectedOrder} />
          )}
        </div>

        {/* Order Detail */}
        <ScrollPane className="flex-1 min-w-0">
          {selectedOrder ? (
            <div className="p-6 max-w-2xl min-w-0">
              {/* Title on top, buttons underneath and wrapping onto more lines, so nothing is cut off on the right */}
              <div className="flex flex-col gap-3 mb-6">
                <div>
                  <h2 className="text-2xl font-heading font-bold">Order #{selectedOrder.order_number}</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedOrder.created_date &&
                      format(new Date(selectedOrder.created_date), "MMMM d, yyyy 'at' h:mm a")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedOrder.status === "active" && (
                    <Button variant="outline" className="h-11 px-4 text-base" onClick={() => setEditing(true)}>Edit order</Button>
                  )}
                  {hasFeature("refunds") && selectedOrder.status === "completed" && refundableAmount(selectedOrder) > 0 && (
                    <Button variant="outline" onClick={() => setShowRefund(true)} className="gap-1.5 h-11 px-4 text-base">
                      <Undo2 className="w-4 h-4" /> Refund
                    </Button>
                  )}
                  {hasFeature("giftCards") && selectedOrder.status === "completed" && !selectedOrder.voided && !((selectedOrder.gift_card_amount || 0) > 0) && !((selectedOrder.refunded_total || 0) > 0) && (selectedOrder.total || 0) > 0 && (
                    <Button variant="outline" onClick={() => setShowGiftAfter(true)} className="gap-1.5 h-11 px-4 text-base">
                      <Gift className="w-4 h-4" /> Paid with gift card
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => reprintOrder(selectedOrder)} className="gap-1.5 h-11 px-4 text-base">
                    <Printer className="w-4 h-4" />
                    Reprint
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Server</p>
                  <p className="font-semibold mt-0.5">{selectedOrder.server_name}</p>
                </div>
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Type</p>
                  <p className="font-semibold mt-0.5 capitalize">
                    {selectedOrder.order_type === "takeout"
                      ? "Takeout"
                      : `Dine In${selectedOrder.table_number ? ` · Table ${selectedOrder.table_number}` : ""}`}
                  </p>
                </div>
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Total</p>
                  <p className="font-semibold mt-0.5 text-accent">${totalWithGratuity(selectedOrder).toFixed(2)}</p>
                </div>
              </div>

              {selectedOrder.status === "active" && (
                <div className="bg-card border border-border rounded-lg p-4 mb-6">
                  <p className="text-sm font-semibold mb-3">Total — ${selectedOrder.total?.toFixed(2)}</p>
                  <div className="flex gap-2">
                    <Button className="flex-1 gap-1.5 h-11" onClick={quickPay}>
                      <Wallet className="w-4 h-4" /> Mark Paid
                    </Button>
                    <Button variant="outline" className="h-11" onClick={() => setShowPayment(true)}>Adjust Check</Button>
                  </div>
                </div>
              )}

              {selectedOrder.status === "completed" && (
                <div className="bg-card border border-border rounded-lg p-4 mb-6 text-sm space-y-1">
                  <p className="font-semibold mb-1">Payment</p>
                  {payKind(selectedOrder) === "none" ? (
                    <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span>{selectedOrder.payment_method === "gift_card" ? "Gift card" : selectedOrder.payment_method === "comp" ? "Comp" : "—"}</span></div>
                  ) : (
                    <>
                      {/* Every paid check counts as non-cash (card). At the end of the night, mark the ones paid in cash. */}
                      {payKind(selectedOrder) === "cash" ? (
                        <div className="flex items-center justify-between my-1 h-12 px-3 rounded-lg bg-emerald-50 border-2 border-emerald-500">
                          <span className="font-semibold text-emerald-800">Paid cash</span>
                          <button className="text-sm underline text-muted-foreground" onClick={() => changeMethod("noncash")}>Undo</button>
                        </div>
                      ) : (
                        <button onClick={() => changeMethod("cash")} className="w-full h-12 my-1 rounded-lg border-2 border-emerald-500 bg-white text-emerald-800 text-base font-bold hover:bg-emerald-50">
                          Mark paid cash
                        </button>
                      )}
                      {payKind(selectedOrder) === "noncash" && (
                        <div className="flex justify-between"><span className="text-muted-foreground">Non-cash fee ({Math.round(NON_CASH_FEE * 100)}% of the cash total)</span><span>${nonCashFeeOf(selectedOrder).toFixed(2)}</span></div>
                      )}
                    </>
                  )}
                  {selectedOrder.discount_amount > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span>-${selectedOrder.discount_amount.toFixed(2)}</span></div>
                  )}
                  {selectedOrder.gift_card_amount > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Gift card {selectedOrder.gift_card_number}</span><span>${selectedOrder.gift_card_amount.toFixed(2)}</span></div>
                  )}
                  {selectedOrder.tip_amount > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Tip ({selectedOrder.tip_method})</span><span>${selectedOrder.tip_amount.toFixed(2)}</span></div>
                  )}
                  {selectedOrder.cash_tendered > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Cash received / change</span><span>${selectedOrder.cash_tendered.toFixed(2)} / ${(selectedOrder.change_given || 0).toFixed(2)}</span></div>
                  )}
                  {(selectedOrder.refunds || []).map((r) => (
                    <div key={r.id} className="flex justify-between text-destructive">
                      <span>Refund ({r.method}) · {r.reason}</span><span>-${r.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Items</h3>
              <div className="space-y-2">
                {selectedOrder.items?.map((item, idx) => (
                  <div key={idx} className="bg-card border border-border rounded-lg p-3">
                    <div className="flex justify-between">
                      <span className="font-medium">
                        {item.quantity}x <span className="text-muted-foreground font-mono text-xs">#{item.menu_number}</span>{" "}
                        {item.name}
                      </span>
                      <span className="font-semibold">${item.total_price?.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.protein && <Badge variant="outline" className="text-[10px] h-5">{item.protein}</Badge>}
                      {item.option && <Badge variant="outline" className="text-[10px] h-5">{item.option}</Badge>}
                      {item.spice_level && (
                        <Badge variant="outline" className="text-[10px] h-5 border-destructive/50 text-destructive">
                          {item.spice_level}
                        </Badge>
                      )}
                      {item.extras?.map((e) => (
                        <Badge key={e} variant="outline" className="text-[10px] h-5 border-accent/50 text-accent">{e}</Badge>
                      ))}
                    </div>
                    {item.special_notes && (
                      <p className="text-xs text-accent mt-1 italic">📝 {item.special_notes}</p>
                    )}
                  </div>
                ))}
              </div>

              {(() => {
                // Bottom totals: the gift card comes off before tax, then Total (cash) and Total (non-cash = cash + 3%)
                const o = selectedOrder;
                const open = o.status !== "completed";
                const c = open && (o.pending_discount || o.gratuity) ? computeCheck(o, { discount: o.pending_discount || null, gratuity: o.gratuity || null }) : null;
                const discount = c ? c.discountAmount : o.discount_amount || 0;
                const tax = c ? c.tax : o.tax || 0;
                const gift = o.gift_card_amount || 0;
                const tip = gratuityOf(o);
                const cash = Math.max(0, totalWithGratuity(o) - gift);
                const nonCash = cash + nonCashFeeFor({ total: cash });
                const line = "flex justify-between text-sm text-muted-foreground";
                return (
                  <div className="mt-6 bg-card border border-border rounded-lg p-4 space-y-1">
                    <div className={line}><span>Subtotal</span><span>${(o.subtotal || 0).toFixed(2)}</span></div>
                    {discount > 0 && <div className={line}><span>Discount</span><span>-${discount.toFixed(2)}</span></div>}
                    {gift > 0 && <div className={line}><span>Gift card {o.gift_card_number || ""}</span><span>-${gift.toFixed(2)}</span></div>}
                    <div className={line}><span>Tax</span><span>${tax.toFixed(2)}</span></div>
                    {tip > 0 && <div className={line}><span>Tip (gratuity){open ? " — added when paid" : ""}</span><span>${tip.toFixed(2)}</span></div>}
                    <div className="flex justify-between text-base font-bold pt-1 border-t border-border">
                      <span>Total (cash)</span><span className="text-accent">${cash.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold">
                      <span>Total (non-cash)</span><span>${nonCash.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <p>Select an order to view details</p>
            </div>
          )}
        </ScrollPane>
      </div>

      {editing && selectedOrder && (
        <EditOrderModal
          order={selectedOrder}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["table_orders"] });
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            const fresh = await base44.entities.Order.get(selectedOrder.id);
            if (fresh) setSelectedOrder(fresh);
            setEditing(false);
          }}
        />
      )}

      {showGiftAfter && selectedOrder && (
        <GiftCardAfterModal
          order={selectedOrder}
          onClose={() => setShowGiftAfter(false)}
          onDone={async () => {
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            const fresh = await base44.entities.Order.get(selectedOrder.id);
            if (fresh) setSelectedOrder(fresh);
            setShowGiftAfter(false);
          }}
        />
      )}

      {showRefund && selectedOrder && (
        <RefundModal
          order={selectedOrder}
          onClose={() => setShowRefund(false)}
          onDone={async () => {
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            const fresh = await base44.entities.Order.get(selectedOrder.id);
            if (fresh) setSelectedOrder(fresh);
            setShowRefund(false);
          }}
        />
      )}

      {showPayment && selectedOrder && (
        <PaymentModal
          title={`Order #${selectedOrder.order_number}`}
          order={selectedOrder}
          onClose={() => setShowPayment(false)}
          onDone={async () => {
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["table_orders"] });
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            const fresh = await base44.entities.Order.get(selectedOrder.id);
            if (fresh) { setSelectedOrder(fresh); try { printAfterPaying(fresh); } catch (e) { /* ignore */ } } // paying prints, unless the dine-in check was already printed
            setShowPayment(false);
          }}
        />
      )}
    </div>
  );
}
