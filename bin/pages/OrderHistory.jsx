import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Search, Printer, UtensilsCrossed, ShoppingBag } from "lucide-react";
import { Input } from "@/components/ui/input";
import { usePOS } from "@/contexts/POSContext";

export default function OrderHistory() {
  const navigate = useNavigate();
  const { currentStaff } = usePOS();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const today = format(new Date(), "yyyy-MM-dd");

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

  const reprintOrder = (order) => {
    const printWindow = window.open("", "_blank", "width=350,height=600");
    if (!printWindow) return;

    const itemsHtml = order.items
      .map((item) => {
        let line = `<div style="display:flex;justify-content:space-between"><span>${item.quantity}x #${item.menu_number} ${item.name}</span><span><b>$${item.total_price.toFixed(2)}</b></span></div>`;
        if (item.protein) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.protein}</div>`;
        if (item.option) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.option}</div>`;
        if (item.spice_level) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.spice_level}</div>`;
        if (item.extras?.length) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.extras.join(", ")}</div>`;
        if (item.special_notes) line += `<div style="padding-left:12px;font-size:10px;font-style:italic">▸ NOTE: ${item.special_notes}</div>`;
        return line;
      })
      .join("");

    const now = new Date(order.created_date || new Date());
    const html = `<!DOCTYPE html><html><head><style>
      body{font-family:monospace;width:80mm;margin:0 auto;padding:10px;font-size:12px;}
      .center{text-align:center;} .divider{border-top:1px dashed #000;margin:8px 0;} .bold{font-weight:bold;}
      .row{display:flex;justify-content:space-between;}
    </style></head><body>
      <div class="center"><b style="font-size:16px">THAI PLACE</b><br>700 Nutt Rd, Phoenixville, PA 19460<br>(610) 917-9943</div>
      <div class="center" style="margin-top:6px;font-size:14px"><b>*** ${order.order_type === "takeout" ? "TAKEOUT" : "DINE IN"} ***</b></div>
      <div class="divider"></div>
      <div><b>Order #:</b> ${order.order_number}</div>
      <div><b>Date:</b> ${format(now, "MM/dd/yyyy")}</div>
      <div><b>Time:</b> ${format(now, "hh:mm a")}</div>
      <div><b>Server:</b> ${order.server_name}</div>
      <div class="divider"></div>
      ${itemsHtml}
      <div class="divider"></div>
      <div class="row"><span>Subtotal</span><span>$${order.subtotal?.toFixed(2)}</span></div>
      <div class="row"><span>Tax</span><span>$${order.tax?.toFixed(2)}</span></div>
      <div class="row bold" style="font-size:14px;margin-top:4px"><span>TOTAL</span><span>$${order.total?.toFixed(2)}</span></div>
      <div class="divider"></div>
      <div class="center">Thank you!<br><span style="font-size:10px">www.ilovethaiplace.com</span></div>
      <script>window.onload=function(){window.print();setTimeout(function(){window.close()},1000)}</script>
    </body></html>`;

    printWindow.document.write(html);
    printWindow.document.close();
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
          <Button variant="ghost" size="icon" onClick={() => navigate("/pos")}>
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
        <div className="w-full max-w-md border-r border-border overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <p>No orders found</p>
            </div>
          ) : (
            filteredOrders.map((order) => (
              <button
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className={`w-full text-left p-4 border-b border-border hover:bg-secondary/50 transition-colors ${
                  selectedOrder?.id === order.id ? "bg-secondary" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-primary">#{order.order_number}</span>
                    {order.order_type === "takeout" ? (
                      <ShoppingBag className="w-3.5 h-3.5 text-accent" />
                    ) : (
                      <UtensilsCrossed className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <span className="font-bold text-accent">${order.total?.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-muted-foreground">{order.server_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {order.created_date && format(new Date(order.created_date), "h:mm a")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  {order.items?.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                </p>
              </button>
            ))
          )}
        </div>

        {/* Order Detail */}
        <div className="flex-1 overflow-y-auto">
          {selectedOrder ? (
            <div className="p-6 max-w-2xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-heading font-bold">Order #{selectedOrder.order_number}</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedOrder.created_date &&
                      format(new Date(selectedOrder.created_date), "MMMM d, yyyy 'at' h:mm a")}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => reprintOrder(selectedOrder)} className="gap-1.5">
                  <Printer className="w-4 h-4" />
                  Reprint
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Server</p>
                  <p className="font-semibold mt-0.5">{selectedOrder.server_name}</p>
                </div>
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Type</p>
                  <p className="font-semibold mt-0.5 capitalize">
                    {selectedOrder.order_type === "takeout" ? "Takeout" : "Dine In"}
                  </p>
                </div>
                <div className="bg-card border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Total</p>
                  <p className="font-semibold mt-0.5 text-accent">${selectedOrder.total?.toFixed(2)}</p>
                </div>
              </div>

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

              <div className="mt-6 bg-card border border-border rounded-lg p-4 space-y-1">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Subtotal</span><span>${selectedOrder.subtotal?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Tax</span><span>${selectedOrder.tax?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-base font-bold pt-1 border-t border-border">
                  <span>Total</span><span className="text-accent">${selectedOrder.total?.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <p>Select an order to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}