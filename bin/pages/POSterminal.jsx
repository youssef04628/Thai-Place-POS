import React, { useState, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { usePOS } from "@/contexts/POSContext";
import { useToast } from "@/components/ui/use-toast";
import { format } from "date-fns";
import CategoryBar from "@/components/pos/CategoryBar";
import MenuGrid, { MiscModal } from "@/components/pos/MenuGrid";
import ItemCustomizer from "@/components/pos/ItemCustomizer";
import OrderCart from "@/components/pos/OrderCart";
import ReceiptPrint from "@/components/pos/ReceiptPrint";
import { History, LogOut, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function POSTerminal() {
  const [activeCategory, setActiveCategory] = useState("appetizers");
  const [customizingItem, setCustomizingItem] = useState(null);
  const [showMisc, setShowMisc] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const receiptRef = useRef(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { cart, addToCart, clearCart, orderType, tableNumber, currentStaff, cartTotal, cartTax, cartGrandTotal } = usePOS();

  const addQuickSide = (name, price) => {
    addToCart({
      menu_number: "SIDE",
      name,
      protein: "",
      option: "",
      spice_level: "",
      extras: [],
      special_notes: "",
      quantity: 1,
      unit_price: price,
      total_price: price,
    });
    toast({ title: `${name} added` });
  };

  const printReceipt = useCallback((order) => {
    const printWindow = window.open("", "_blank", "width=350,height=600");
    if (!printWindow) return;

    const itemsHtml = order.items.map((item) => {
      let line = `<div style="display:flex;justify-content:space-between"><span>${item.quantity}x #${item.menu_number} ${item.name}</span><span><b>$${item.total_price.toFixed(2)}</b></span></div>`;
      if (item.protein) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.protein}</div>`;
      if (item.option) line += `<div style="padding-left:12px;font-size:10px">▸ ${item.option}</div>`;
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
      <div class="center" style="margin-top:6px;font-size:14px"><b>*** ${order.order_type === "takeout" ? "TAKEOUT" : "DINE IN"} ***</b></div>
      ${order.table_number ? `<div class="center" style="font-size:13px"><b>TABLE ${order.table_number}</b></div>` : ""}
      <div class="divider"></div>
      <div><b>Order #:</b> ${order.order_number}</div>
      <div><b>Date:</b> ${format(now, "MM/dd/yyyy")}</div>
      <div><b>Time:</b> ${format(now, "hh:mm a")}</div>
      <div><b>Server:</b> ${order.server_name}</div>
      <div class="divider"></div>
      ${itemsHtml}
      <div class="divider"></div>
      <div class="row"><span>Subtotal</span><span>$${order.subtotal.toFixed(2)}</span></div>
      <div class="row"><span>Tax</span><span>$${order.tax.toFixed(2)}</span></div>
      <div class="row bold" style="font-size:14px;margin-top:4px"><span>TOTAL</span><span>$${order.total.toFixed(2)}</span></div>
      <div class="divider"></div>
      <div class="center">Thank you!<br><span style="font-size:10px">www.ilovethaiplace.com</span></div>
      <script>window.onload=function(){window.print();setTimeout(function(){window.print();setTimeout(function(){window.close()},500)},1000)}</script>
    </body></html>`;

    printWindow.document.write(html);
    printWindow.document.close();
  }, []);

  const submitOrder = async () => {
    if (cart.length === 0) return;

    const today = format(new Date(), "yyyy-MM-dd");
    const todaysOrders = await base44.entities.Order.filter({ order_date: today });
    const nextNum = todaysOrders.length > 0
      ? Math.max(...todaysOrders.map((o) => o.order_number)) + 1
      : 1;

    const orderData = {
      order_number: nextNum,
      server_name: currentStaff?.name || "Unknown",
      order_type: orderType,
      table_number: orderType === "dine_in" ? (tableNumber || null) : null,
      items: cart.map((i) => ({
        menu_number: i.menu_number,
        name: i.name,
        protein: i.protein,
        option: i.option,
        spice_level: i.spice_level,
        extras: i.extras,
        special_notes: i.special_notes,
        quantity: i.quantity,
        unit_price: i.unit_price,
        total_price: i.total_price,
      })),
      subtotal: cartTotal,
      tax: cartTax,
      total: cartGrandTotal,
      status: "active",
      order_date: today,
    };

    const created = await base44.entities.Order.create(orderData);
    setLastOrder({ ...orderData, id: created.id, created_date: new Date().toISOString() });
    printReceipt({ ...orderData, created_date: new Date().toISOString() });
    clearCart();
  };

  if (!currentStaff) {
    navigate("/");
    return null;
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border shrink-0">
        <div>
          <h1 className="text-lg font-heading font-bold text-primary leading-tight">Thai Place</h1>
          <p className="text-[10px] text-muted-foreground italic font-heading leading-tight">A Taste of Thailand</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/orders")} className="gap-1.5">
            <History className="w-3.5 h-3.5" />
            Orders
          </Button>
          {currentStaff?.role === "manager" && (
            <Button variant="outline" size="sm" onClick={() => navigate("/manager")} className="gap-1.5">
              Manager
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="gap-1.5 text-muted-foreground">
            <LogOut className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Category Bar + Quick Sides + Misc */}
      <div className="px-4 pt-3 pb-2 shrink-0 border-b border-border/50 space-y-2">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />
          </div>
          <button
            onClick={() => setShowMisc(true)}
            className="shrink-0 flex flex-col items-center justify-center gap-1 px-4 py-3 rounded-xl bg-card border border-dashed border-border hover:border-accent/50 hover:bg-accent/5 transition-all text-muted-foreground hover:text-foreground"
          >
            <DollarSign className="w-5 h-5 text-accent" />
            <span className="text-[10px] font-medium">Misc</span>
          </button>
        </div>

        {/* Quick add sides - always visible in every category */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Quick Add:</span>
          <button
            onClick={() => addQuickSide("Extra Side of Rice", 2.00)}
            className="px-3 py-1.5 rounded-full bg-secondary hover:bg-primary/10 hover:text-primary text-xs font-medium transition-all border border-transparent hover:border-primary/30"
          >
            + Rice ($2.00)
          </button>
          <button
            onClick={() => addQuickSide("Extra Side of Noodles", 3.00)}
            className="px-3 py-1.5 rounded-full bg-secondary hover:bg-primary/10 hover:text-primary text-xs font-medium transition-all border border-transparent hover:border-primary/30"
          >
            + Noodles ($3.00)
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Menu Side */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 pt-3">
          <MenuGrid category={activeCategory} onItemSelect={setCustomizingItem} />
        </div>

        {/* Cart Side */}
        <div className="w-80 lg:w-96 shrink-0">
          <OrderCart onSubmitOrder={submitOrder} />
        </div>
      </div>

      {/* Modals */}
      {customizingItem && (
        <ItemCustomizer item={customizingItem} onClose={() => setCustomizingItem(null)} />
      )}
      {showMisc && <MiscModal onClose={() => setShowMisc(false)} />}

      <div className="hidden">
        <ReceiptPrint ref={receiptRef} order={lastOrder} />
      </div>
    </div>
  );
}
