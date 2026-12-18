// @ts-nocheck
import business, { hasFeature } from "@/config/business";
import React, { useState } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, X, Printer, Wallet, ArrowLeftRight, Scissors, History } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getBusinessDate } from "@/lib/businessDay";
import { printChecks, printAfterPaying } from "@/lib/checkPrint";
import PaymentModal from "@/components/pos/PaymentModal";
import EditOrderModal from "@/components/pos/EditOrderModal";
import SplitChecksModal from "@/components/pos/SplitChecksModal";
import GuestCountModal from "@/components/pos/GuestCountModal";
import { moveOrdersToTable } from "@/lib/orderOps";
import { markPaid } from "@/lib/payment";
import PaidModal from "@/components/pos/PaidModal";
import { totalWithGratuity, gratuityOf, nonCashFeeFor } from "@/lib/payment";


export default function TableMap() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pos = usePOS();
  const { setTableNumber = () => {}, setOrderType = () => {}, setGuestCount = () => {} } = pos || {};
  const [guestTable, setGuestTable] = useState(null); // table waiting for a guest count
  const today = getBusinessDate();
  const [selectedTable, setSelectedTable] = useState(null);
  const [payOrder, setPayOrder] = useState(null);
  const [paidOrder, setPaidOrder] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [showSplit, setShowSplit] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const [moveTarget, setMoveTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { data: orders = [] } = useQuery({
    queryKey: ["table_orders", today],
    queryFn: () => base44.entities.Order.filter({ order_date: today, order_type: "dine_in", status: "active" }),
    refetchInterval: 15000,
  });

  const ordersForTable = (tableNum) =>
    orders.filter((o) => o.table_number === tableNum).sort((a, b) => a.order_number - b.order_number);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["table_orders"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
  };

  // Marks one check paid right away
  const quickPay = async (o) => {
    try {
      await markPaid(o);
      const fresh = (await base44.entities.Order.get(o.id)) || { ...o, status: "completed" };
      try { printAfterPaying(fresh); } catch (e) { /* printing must never stop a payment */ } // one check, unless it was already printed
      setPaidOrder(fresh);
      refresh();
      if (selectedOrders.filter((x) => x.id !== o.id).length === 0) setSelectedTable(null);
    } catch (e) {
      window.alert(e.message || "Could not mark this check paid.");
    }
  };

  const startOrder = (tableNum, guests) => {
    setGuestCount(guests || null);
    setTableNumber(tableNum);
    setOrderType("dine_in");
    navigate("/pos");
  };

  const handleTableSelect = (tableNum) => {
    setError("");
    if (ordersForTable(tableNum).length > 0) {
      setSelectedTable(tableNum);
      return;
    }
    setGuestTable(tableNum); // free table: ask how many guests first
  };

  const renderTable = (number) => {
    const tableOrders = ordersForTable(number);
    const isOccupied = tableOrders.length > 0;
    return (
      <button
        key={number}
        onClick={() => handleTableSelect(number)}
        className={`
          relative rounded-xl border-2 p-4 flex flex-col items-center justify-center gap-1
          transition-all active:scale-95 min-w-[90px] min-h-[80px]
          ${isOccupied
            ? "bg-primary/10 border-primary text-primary"
            : "bg-card border-border hover:border-primary/50 hover:bg-primary/5 text-foreground"
          }
        `}
      >
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Table</span>
        <span className="text-2xl font-bold font-heading">{number}</span>
        {isOccupied && (
          <span className="text-[10px] text-primary font-medium">
            {tableOrders.map((o) => (o.check_label ? o.check_label : `#${o.order_number}`)).join(" ")}
          </span>
        )}
        {isOccupied && <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary animate-pulse" />}
      </button>
    );
  };

  const selectedOrders = selectedTable ? ordersForTable(selectedTable) : [];
  const subOf = (o) => (typeof o.subtotal === "number" ? o.subtotal : (o.items || []).reduce((s, i) => s + (i.total_price || 0), 0));
  const selectedSubtotal = selectedOrders.reduce((sum, o) => sum + subOf(o), 0);
  const selectedTax = selectedOrders.reduce((sum, o) => sum + (o.tax || 0), 0);
  const selectedGratuity = selectedOrders.reduce((sum, o) => sum + gratuityOf(o), 0);
  const selectedTotal = selectedOrders.reduce((sum, o) => sum + totalWithGratuity(o), 0);
  // Non-cash = cash total + the 3% fee on the subtotal (less any gift card kept on the check)
  const feeOf = (o) => nonCashFeeFor({ total: totalWithGratuity(o) - gratuityOf(o), gratuity_amount: gratuityOf(o), gift_card_amount: (o.pending_gift_card && o.pending_gift_card.amount) || 0 });
  const selectedNonCash = selectedOrders.reduce((sum, o) => sum + totalWithGratuity(o) + feeOf(o), 0);
  const totalUnits = selectedOrders.reduce(
    (sum, o) => sum + (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0),
    0
  );
  const canSplit = selectedOrders.length <= 8 && totalUnits > 1;

  const doPrint = async () => {
    setBusy(true);
    try {
      await printChecks(selectedOrders);
    } finally {
      setBusy(false);
    }
  };

  // Move the whole table (all of its checks) to a free table
  const doMove = async () => {
    if (!moveTarget) return;
    setBusy(true);
    setError("");
    try {
      await moveOrdersToTable(selectedOrders, moveTarget);
      refresh();
      setShowMove(false);
      setMoveTarget(null);
      setSelectedTable(null);
    } catch (e) {
      setError(e.message || "Could not move the table.");
    } finally {
      setBusy(false);
    }
  };

  const moveGroup = (label, list) => (
    <div className="mb-3">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {list.filter((n) => n !== selectedTable).map((n) => {
          const used = ordersForTable(n).length > 0;
          return (
            <button
              key={n}
              disabled={used}
              onClick={() => setMoveTarget(n)}
              className={`min-w-[56px] px-3 py-2 rounded-lg text-sm font-semibold border-2 transition-all ${
                moveTarget === n
                  ? "bg-primary text-primary-foreground border-primary"
                  : used
                  ? "bg-secondary/50 border-transparent text-muted-foreground opacity-50"
                  : "bg-secondary border-transparent hover:border-primary/40"
              }`}
            >
              {n}
              {used && <span className="block text-[9px] font-normal">in use</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-xl font-heading font-bold">Table Map</h1>
            <p className="text-xs text-muted-foreground">
              {orders.length} open check{orders.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {pos?.secondsLeft != null && pos.secondsLeft <= 15 && (
            <span className="px-3 py-1.5 rounded-md border border-border bg-secondary text-sm font-semibold text-foreground tabular-nums mr-2">
              Auto sign-out in {pos.secondsLeft}s
            </span>
          )}
          <div className="w-3 h-3 rounded-full bg-primary/30 border-2 border-primary" />
          <span>Occupied</span>
          <div className="w-3 h-3 rounded-full bg-card border-2 border-border ml-2" />
          <span>Available</span>
          {/* Same as the Orders button on the order screen */}
          <Button variant="outline" size="sm" onClick={() => navigate("/orders")} className="gap-1.5 ml-4 text-foreground">
            <History className="w-3.5 h-3.5" />
            Orders
          </Button>
        </div>
      </div>

      {/* Restaurant Layout (from src/config/business.js) */}
      <div className="max-w-2xl mx-auto p-6 space-y-8">
        {business.tableSections.map((sec, idx) => (
          <div key={sec.title} className="space-y-8">
            {idx > 0 && (
              <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-border/50" />
                <span className="text-xs text-muted-foreground/50 px-2">— aisle —</span>
                <div className="h-px flex-1 bg-border/50" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-2">{sec.icon} {sec.title}</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="flex flex-wrap gap-3 justify-center">{sec.tables.map(renderTable)}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table window */}
      {selectedTable && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); setSelectedTable(null); }}>
          <ScrollPane className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[94vh]" innerClassName="p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-heading font-bold">Table {selectedTable}</h2>
              <button onClick={() => setSelectedTable(null)}><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>

            {/* one card per check */}
            <div className="space-y-2 mb-3">
              {selectedOrders.map((o) => (
                <div key={o.id} className="bg-background border border-border rounded-lg p-3">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      {o.check_label ? `Check ${o.check_label}` : `#${o.order_number}`} · {o.server_name}
                    </span>
                    <span className="flex items-center gap-3">
                      <button className="h-12 px-6 rounded-lg border-2 border-slate-300 bg-white text-base font-semibold text-slate-800 hover:bg-secondary" onClick={() => setEditingOrder(o)}>Edit</button>
                      <span className="text-right leading-tight">
                        <span className="block font-semibold text-accent">${totalWithGratuity(o).toFixed(2)} <span className="text-[10px] font-normal text-muted-foreground">cash</span></span>
                        <span className="block text-xs font-semibold">${(totalWithGratuity(o) + feeOf(o)).toFixed(2)} <span className="text-[10px] font-normal text-muted-foreground">non-cash</span></span>
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Subtotal ${subOf(o).toFixed(2)} · Tax ${(o.tax || 0).toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1 mb-2">
                    {(o.items || []).map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Button className="gap-1.5 h-12 text-base" onClick={() => quickPay(o)}>
                      <Wallet className="w-3.5 h-3.5" /> Mark Paid{o.check_label ? ` — ${o.check_label}` : ""}
                    </Button>
                    {(hasFeature("discounts") || hasFeature("giftCards") || hasFeature("gratuity") || hasFeature("squareTerminal")) && (
                      <Button variant="outline" className="h-12 px-3 text-base whitespace-normal leading-tight" onClick={() => setPayOrder(o)}>
                        {hasFeature("squareTerminal") ? "Pay by Card / Adjust" : "Adjust Check"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* totals: one compact line, then the two totals side by side */}
            <div className="border-t border-border pt-3 mb-3">
              <p className="text-sm text-muted-foreground mb-2">
                {selectedOrders.length > 1 ? "Table subtotal" : "Subtotal"} <span className="font-semibold text-foreground">${selectedSubtotal.toFixed(2)}</span>
                {" · "}Tax <span className="font-semibold text-foreground">${selectedTax.toFixed(2)}</span>
                {selectedGratuity > 0 && <>{" · "}Tip (gratuity) <span className="font-semibold text-foreground">${selectedGratuity.toFixed(2)}</span></>}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border px-3 py-2">
                  <p className="text-xs text-muted-foreground">{selectedOrders.length > 1 ? "Table total (cash)" : "Total (cash)"}</p>
                  <p className="text-xl font-bold text-accent">${selectedTotal.toFixed(2)}</p>
                </div>
                <div className="rounded-lg border border-border px-3 py-2">
                  <p className="text-xs text-muted-foreground">{selectedOrders.length > 1 ? "Table total (non-cash)" : "Total (non-cash)"}</p>
                  <p className="text-xl font-bold">${selectedNonCash.toFixed(2)}</p>
                </div>
              </div>
            </div>

            {/* all table actions in one row */}
            <div className={`grid gap-2 ${hasFeature("splitChecks") ? "grid-cols-3" : "grid-cols-2"}`}>
              {hasFeature("splitChecks") && (
                <Button variant="outline" className="gap-1.5 h-12 px-2 text-sm font-semibold" disabled={!canSplit} onClick={() => setShowSplit(true)}>
                  <Scissors className="w-4 h-4" /> Split
                </Button>
              )}
              <Button variant="outline" className="gap-1.5 h-12 px-2 text-sm font-semibold" disabled={busy} onClick={doPrint}>
                <Printer className="w-4 h-4" /> {selectedOrders.length > 1 ? "Print Checks" : "Print Check"}
              </Button>
              <Button variant="outline" className="gap-1.5 h-12 px-2 text-sm font-semibold" onClick={() => { setMoveTarget(null); setError(""); setShowMove(true); }}>
                <ArrowLeftRight className="w-4 h-4" /> Move Table
              </Button>
            </div>
            {selectedOrders.length > 1 && (
              <p className="text-[11px] text-muted-foreground mt-1.5">New items go on the first check. Use Split Check to move them.</p>
            )}
            {selectedOrders.length > 8 && (
              <p className="text-[11px] text-muted-foreground mt-1.5">This table has more than eight checks, so Split Check is off.</p>
            )}
            {error && <p className="text-destructive text-sm mt-2">{error}</p>}
          </ScrollPane>
        </div>
      )}

      {/* Split checks */}
      {showSplit && selectedTable && selectedOrders.length > 0 && (
        <SplitChecksModal
          table={selectedTable}
          orders={selectedOrders}
          onClose={() => setShowSplit(false)}
          onSaved={() => {
            refresh();
            setShowSplit(false);
          }}
        />
      )}

      {/* Move to a free table */}
      {showMove && selectedTable && (
        <div className="fixed inset-0 bg-black/70 z-[55] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); setShowMove(false); }}>
          <ScrollPane className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[92vh]" innerClassName="p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-heading font-bold">Move Table {selectedTable}</h2>
              <button onClick={() => setShowMove(false)}><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Pick a free table. All of this table's checks move there.</p>
            {business.tableSections.map((sec) => (
              <div key={sec.title}>{moveGroup(sec.title, sec.tables)}</div>
            ))}
            {error && <p className="text-destructive text-sm mb-2">{error}</p>}
            <Button className="w-full h-12 mt-1" disabled={!moveTarget || busy} onClick={doMove}>
              {moveTarget ? `Move Table ${selectedTable} to Table ${moveTarget}` : "Choose a free table"}
            </Button>
          </ScrollPane>
        </div>
      )}

      {editingOrder && (
        <EditOrderModal
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onAddItems={() => { const o = editingOrder; setEditingOrder(null); startOrder(o.table_number ?? selectedTable, o.guests); }}
          onSaved={() => {
            refresh();
            setEditingOrder(null);
          }}
        />
      )}

      {guestTable && (

        <GuestCountModal

          table={guestTable}

          onConfirm={(n) => { const t = guestTable; setGuestTable(null); startOrder(t, n); }}

          onClose={() => setGuestTable(null)}

        />

      )}

      {paidOrder && <PaidModal simple order={paidOrder} onClose={() => setPaidOrder(null)} />}

      {payOrder && (
        <PaymentModal
          title={payOrder.check_label ? `Check ${payOrder.check_label}` : `Table ${selectedTable}`}
          order={payOrder}
          onClose={() => { setPayOrder(null); refresh(); }}
          onDone={async () => {
            const paid = payOrder;
            refresh();
            setPayOrder(null);
            try { // paying prints the receipt
              const fresh = (await base44.entities.Order.get(paid.id)) || { ...paid, status: "completed" };
              printAfterPaying(fresh); // one check, unless it was already printed
              setPaidOrder(fresh);
            } catch (e) { /* printing must never stop a payment */ }
            // stay on the table if it still has another check open
            if (selectedOrders.filter((o) => o.id !== payOrder.id).length === 0) setSelectedTable(null);
          }}
        />
      )}
    </div>
  );
}
