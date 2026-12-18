import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, CheckCircle, Printer, X, Scissors } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

const BOOTHS = ["2", "3", "4", "5", "6", "7"];
const MIDDLE = ["8", "9", "10", "11", "12"];
const BACK = ["13", "14", "15"];

function printItems(items, order, label) {
  const printWindow = window.open("", "_blank", "width=350,height=600");
  if (!printWindow) return;
  const subtotal = items.reduce((s, i) => s + (i.total_price || 0), 0);
  const tax = subtotal * 0.06;
  const total = subtotal + tax;
  const itemsHtml = items.map((item) => {
    let line = `<div style="display:flex;justify-content:space-between"><span>${item.quantity}x #${item.menu_number} ${item.name}</span><span><b>$${item.total_price.toFixed(2)}</b></span></div>`;
    if (item.protein) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.protein}</div>`;
    if (item.spice_level) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.spice_level}</div>`;
    if (item.extras?.length) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.extras.join(", ")}</div>`;
    if (item.special_notes) line += `<div style="padding-left:12px;font-size:10px;font-style:italic">▸ NOTE: ${item.special_notes}</div>`;
    return line;
  }).join("");
  const now = new Date(order.created_date || new Date());
  const html = `<!DOCTYPE html><html><head><style>
    body{font-family:monospace;width:80mm;margin:0 auto;padding:10px;font-size:12px;}
    .center{text-align:center;} .divider{border-top:1px dashed #000;margin:8px 0;} .bold{font-weight:bold;}
    .row{display:flex;justify-content:space-between;}
  </style></head><body>
    <div class="center"><b style="font-size:16px">THAI PLACE</b><br>700 Nutt Rd, Phoenixville, PA 19460<br>(610) 917-9943</div>
    <div class="center" style="margin-top:6px;font-size:14px"><b>*** DINE IN ***</b></div>
    <div class="center" style="font-size:13px"><b>TABLE ${order.table_number}${label ? ` — ${label}` : ""}</b></div>
    <div class="divider"></div>
    <div><b>Order #:</b> ${order.order_number}</div>
    <div><b>Date:</b> ${format(now, "MM/dd/yyyy")}</div>
    <div><b>Time:</b> ${format(now, "hh:mm a")}</div>
    <div><b>Server:</b> ${order.server_name}</div>
    <div class="divider"></div>
    ${itemsHtml}
    <div class="divider"></div>
    <div class="row"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
    <div class="row"><span>Tax (6%)</span><span>$${tax.toFixed(2)}</span></div>
    <div class="row bold" style="font-size:14px;margin-top:4px"><span>TOTAL</span><span>$${total.toFixed(2)}</span></div>
    <div class="divider"></div>
    <div class="center">Thank you!<br><span style="font-size:10px">www.ilovethaiplace.com</span></div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close()},1000)}</script>
  </body></html>`;
  printWindow.document.write(html);
  printWindow.document.close();
}

export default function TableMap() {
  const navigate = useNavigate();
  const { setTableNumber, setOrderType } = usePOS();
  const today = format(new Date(), "yyyy-MM-dd");
  const [selectedTable, setSelectedTable] = useState(null);
  const [cashingOut, setCashingOut] = useState(false);
  const [splitMode, setSplitMode] = useState(false);
  const [selectedItemIndices, setSelectedItemIndices] = useState([]);

  const { data: orders = [], refetch } = useQuery({
    queryKey: ["orders", today],
    queryFn: () => base44.entities.Order.filter({ order_date: today, order_type: "dine_in", status: "active" }),
    refetchInterval: 15000,
  });

  // Also load ALL orders for the table (including earlier ones today)
  const { data: allTableOrders = [] } = useQuery({
    queryKey: ["all_orders", today, selectedTable?.number],
    queryFn: () => base44.entities.Order.filter({ order_date: today, order_type: "dine_in" }),
    enabled: !!selectedTable,
  });

  const getTableOrders = (tableNum) =>
    allTableOrders.filter((o) => o.table_number === tableNum && o.status === "active");

  const getTableLatestOrder = (tableNum) =>
    orders.find((o) => o.table_number === tableNum);

  const handleTableSelect = (tableNum) => {
    const order = getTableLatestOrder(tableNum);
    if (order) {
      setSelectedTable({ number: tableNum, order });
      setSplitMode(false);
      setSelectedItemIndices([]);
    } else {
      setTableNumber(tableNum);
      setOrderType("dine_in");
      navigate("/pos");
    }
  };

  const handleAddItems = () => {
    setTableNumber(selectedTable.number);
    setOrderType("dine_in");
    navigate("/pos");
  };

  const handleCashOut = async () => {
    setCashingOut(true);
    try {
      const tableOrders = getTableOrders(selectedTable.number);
      for (const o of tableOrders) {
        await base44.entities.Order.update(o.id, { status: "completed" });
      }
      printItems(selectedTable.order.items, selectedTable.order, null);
      await refetch();
      setSelectedTable(null);
    } catch (e) { console.error(e); }
    setCashingOut(false);
  };

  const toggleItemSelection = (idx) => {
    setSelectedItemIndices(prev =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const printSplitCheck = () => {
    if (selectedItemIndices.length === 0) return;
    const splitItems = selectedItemIndices.map(i => selectedTable.order.items[i]);
    const remainingItems = selectedTable.order.items.filter((_, i) => !selectedItemIndices.includes(i));
    printItems(splitItems, selectedTable.order, "Split Check");
    if (remainingItems.length > 0) {
      setTimeout(() => printItems(remainingItems, selectedTable.order, "Remaining"), 1500);
    }
    setSplitMode(false);
    setSelectedItemIndices([]);
  };

  // Combine all active orders for a table into one item list
  const getAllItemsForTable = (tableNum) => {
    const tableOrders = allTableOrders.filter(o => o.table_number === tableNum && o.status === "active");
    return tableOrders.flatMap(o => o.items || []);
  };

  const TableCard = ({ number }) => {
    const order = getTableLatestOrder(number);
    const isOccupied = !!order;
    const tableOrders = allTableOrders.filter(o => o.table_number === number && o.status === "active");
    const itemCount = tableOrders.reduce((s, o) => s + (o.items?.length || 0), 0);

    return (
      <button
        onClick={() => handleTableSelect(number)}
        className={`
          relative rounded-xl border-2 p-3 flex flex-col items-center justify-center gap-1
          transition-all active:scale-95 min-w-[90px] min-h-[90px]
          ${isOccupied
            ? "bg-destructive/20 border-destructive text-destructive shadow-lg shadow-destructive/20"
            : "bg-card border-border hover:border-primary/50 hover:bg-primary/5 text-foreground"
          }
        `}
      >
        {isOccupied && (
          <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive flex items-center justify-center">
            <span className="text-[9px] text-white font-bold">{itemCount}</span>
          </div>
        )}
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Table</span>
        <span className="text-2xl font-bold font-heading">{number}</span>
        {isOccupied && (
          <>
            <span className="text-[10px] font-semibold text-destructive">OCCUPIED</span>
            <span className="text-[9px] text-muted-foreground">#{order.order_number}</span>
          </>
        )}
      </button>
    );
  };

  // Get all items across all active orders for selected table
  const allSelectedItems = selectedTable ? getAllItemsForTable(selectedTable.number) : [];
  const splitSubtotal = selectedItemIndices.reduce((s, i) => s + (allSelectedItems[i]?.total_price || 0), 0);
  const splitTotal = splitSubtotal * 1.06;

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}><ArrowLeft className="w-5 h-5" /></Button>
          <div>
            <h1 className="text-xl font-heading font-bold">Table Map</h1>
            <p className="text-xs text-muted-foreground">{orders.length} active table{orders.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-lg bg-destructive/20 border-2 border-destructive" />
            <span>Occupied</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-lg bg-card border-2 border-border" />
            <span>Available</span>
          </div>
        </div>
      </div>

      <div className="flex h-[calc(100vh-57px)]">
        {/* Table Map */}
        <div className={`${selectedTable ? "w-1/2" : "w-full"} overflow-y-auto p-6 space-y-8`}>
          {/* Booths */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-2">Front — Booths</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              {BOOTHS.map((n) => <TableCard key={n} number={n} />)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-border/50" />
            <span className="text-xs text-muted-foreground/50 px-2">— aisle —</span>
            <div className="h-px flex-1 bg-border/50" />
          </div>
          {/* Middle */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-2">Middle</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              {MIDDLE.map((n) => <TableCard key={n} number={n} />)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-border/50" />
            <span className="text-xs text-muted-foreground/50 px-2">— aisle —</span>
            <div className="h-px flex-1 bg-border/50" />
          </div>
          {/* Back */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-2">Back</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              {BACK.map((n) => <TableCard key={n} number={n} />)}
            </div>
          </div>
        </div>

        {/* Order Detail Panel */}
        {selectedTable && (
          <div className="w-1/2 border-l border-border flex flex-col bg-card">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-lg">Table {selectedTable.number}</h2>
                <p className="text-xs text-muted-foreground">
                  {allSelectedItems.length} items · Order #{selectedTable.order.order_number}
                </p>
              </div>
              <button onClick={() => { setSelectedTable(null); setSplitMode(false); setSelectedItemIndices([]); }}>
                <X className="w-5 h-5 text-muted-foreground hover:text-foreground" />
              </button>
            </div>

            {/* Split mode banner */}
            {splitMode && (
              <div className="px-4 py-2 bg-accent/10 border-b border-accent/30 flex items-center justify-between">
                <p className="text-xs text-accent font-semibold">
                  Tap items to include in split check ({selectedItemIndices.length} selected)
                  {selectedItemIndices.length > 0 && ` — $${splitTotal.toFixed(2)}`}
                </p>
                <button onClick={() => { setSplitMode(false); setSelectedItemIndices([]); }} className="text-xs text-muted-foreground underline">Cancel</button>
              </div>
            )}

            {/* All items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">All Items Ordered</p>
              {allSelectedItems.map((item, idx) => {
                const isSelected = selectedItemIndices.includes(idx);
                return (
                  <div
                    key={idx}
                    onClick={() => splitMode && toggleItemSelection(idx)}
                    className={`bg-background border rounded-lg p-3 transition-all ${
                      splitMode ? "cursor-pointer" : ""
                    } ${
                      splitMode && isSelected
                        ? "border-accent bg-accent/10"
                        : splitMode
                        ? "border-border hover:border-accent/50"
                        : "border-border"
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        {splitMode && (
                          <div className={`w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center ${isSelected ? "bg-accent border-accent" : "border-muted-foreground"}`}>
                            {isSelected && <span className="text-[8px] text-white font-bold">✓</span>}
                          </div>
                        )}
                        <span className="font-medium text-sm">
                          {item.quantity}x <span className="text-muted-foreground font-mono text-xs">#{item.menu_number}</span> {item.name}
                        </span>
                      </div>
                      <span className="font-semibold text-sm">${item.total_price?.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1 ml-6">
                      {item.protein && <Badge variant="outline" className="text-[10px] h-5">{item.protein}</Badge>}
                      {item.spice_level && <Badge variant="outline" className="text-[10px] h-5 border-destructive/50 text-destructive">{item.spice_level}</Badge>}
                      {item.extras?.map((e) => <Badge key={e} variant="outline" className="text-[10px] h-5 border-accent/50 text-accent">{e}</Badge>)}
                    </div>
                    {item.special_notes && <p className="text-xs text-muted-foreground italic mt-1 ml-6">Note: {item.special_notes}</p>}
                  </div>
                );
              })}
            </div>

            {/* Totals */}
            <div className="p-4 border-t border-border space-y-1">
              {(() => {
                const subtotal = allSelectedItems.reduce((s, i) => s + (i.total_price || 0), 0);
                const tax = subtotal * 0.06;
                const total = subtotal + tax;
                return <>
                  <div className="flex justify-between text-sm text-muted-foreground"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
                  <div className="flex justify-between text-sm text-muted-foreground"><span>Tax (6%)</span><span>${tax.toFixed(2)}</span></div>
                  <div className="flex justify-between font-bold text-lg pt-1 border-t border-border"><span>Total</span><span className="text-accent">${total.toFixed(2)}</span></div>
                </>;
              })()}
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-border space-y-2">
              {splitMode ? (
                <Button
                  onClick={printSplitCheck}
                  disabled={selectedItemIndices.length === 0}
                  className="w-full gap-2 bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  <Scissors className="w-4 h-4" />
                  Print Split Check ({selectedItemIndices.length} items)
                </Button>
              ) : (
                <>
                  <Button onClick={handleAddItems} variant="outline" className="w-full gap-2">
                    <Plus className="w-4 h-4" /> Add More Items
                  </Button>
                  <div className="flex gap-2">
                    <Button onClick={() => setSplitMode(true)} variant="outline" className="flex-1 gap-2">
                      <Scissors className="w-4 h-4" /> Split Check
                    </Button>
                    <Button onClick={() => printItems(allSelectedItems, selectedTable.order, null)} variant="outline" className="flex-1 gap-2">
                      <Printer className="w-4 h-4" /> Print Check
                    </Button>
                  </div>
                  <Button onClick={handleCashOut} disabled={cashingOut} className="w-full gap-2 bg-destructive hover:bg-destructive/90 text-white">
                    <CheckCircle className="w-4 h-4" />
                    {cashingOut ? "Cashing Out..." : "Cash Out Table"}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
