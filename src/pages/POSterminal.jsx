import React, { useState, useRef, useCallback, useEffect } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { usePOS } from "@/contexts/POSContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PaymentModal from "@/components/pos/PaymentModal";
import PaidModal from "@/components/pos/PaidModal";

import { format } from "date-fns";
import { getBusinessDate } from "@/lib/businessDay";
import { printHtml } from "@/lib/printHtml";
import { buildCheckHtml, markCheckPrinted, checkAlreadyPrinted } from "@/lib/checkPrint";
import { getPrintCopies } from "@/lib/printSettings";
import { takeCheckNumber } from "@/lib/checkNumbers";
import { computeCheck } from "@/lib/payment";
import CategoryBar, { SideCategoryBar } from "@/components/pos/CategoryBar";
import MenuGrid from "@/components/pos/MenuGrid";
import ChangeTableModal from "@/components/pos/ChangeTableModal";
import RegularsModal from "@/components/pos/RegularsModal";
import MiscModal from "@/components/pos/MiscModal";
import business, { hasFeature } from "@/config/business";
import GuestCountModal from "@/components/pos/GuestCountModal";
import ItemCustomizer from "@/components/pos/ItemCustomizer";
import OrderCart from "@/components/pos/OrderCart";
import DiscountModal from "@/components/pos/DiscountModal";
import GratuityModal from "@/components/pos/GratuityModal";
import ReceiptPrint from "@/components/pos/ReceiptPrint";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import CloseGiftCardModal from "@/components/pos/CloseGiftCardModal";
import { loadGiftCards, createGiftCard, updateGiftCardBalance, closeGiftCard } from "@/components/pos/GiftCardManager";
import { addGiftCard, cardLabel } from "@/lib/giftCards";
import { History, LayoutDashboard, Star, LogOut, DollarSign, CreditCard, X, Search, Plus, Check, Users, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CheckOption from "@/components/pos/CheckOption";

const TAX_RATE = business.taxRate;
// Print a ticket when items are ADDED to a table that already has an order? (false = print only the first time)
const PRINT_ADDONS = false;
const round2 = (n) => Math.round(n * 100) / 100;

function GiftCardPanel({ onClose }) {
  const [cards, setCards] = useState(loadGiftCards);
  const [search, setSearch] = useState("");
  const [editingCard, setEditingCard] = useState(null);
  const [closingCard, setClosingCard] = useState(null);
  const [showBalanceKeypad, setShowBalanceKeypad] = useState(false);
  const [showAmountKeypad, setShowAmountKeypad] = useState(false);
  const [filter, setFilter] = useState("active");
  const [showAddForm, setShowAddForm] = useState(false);
  const [gcForm, setGcForm] = useState({ name: "", cardNumber: "", amount: "", existing: false });
  const [gcError, setGcError] = useState("");

  const filtered = cards.filter(c => {
    const matchFilter = filter === "all" ? true : filter === "active" ? c.isActive : !c.isActive;
    const matchSearch = !search || String(c.name || "").toLowerCase().includes(search.toLowerCase()) || String(c.cardNumber || "").toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const handleAddCard = () => {
    try { addGiftCard(gcForm); } catch (e) { setGcError(e.message); return; }
    setGcError("");
    setCards(loadGiftCards());
    setGcForm({ name: "", cardNumber: "", amount: "", existing: false });
    setShowAddForm(false);
  };

  const handleUpdateBalance = (newBalance) => {
    updateGiftCardBalance(editingCard.id, newBalance);
    setCards(loadGiftCards());
    setEditingCard(null);
    setShowBalanceKeypad(false);
  };

  const handleClose = (card) => setClosingCard(card);
  const confirmClose = () => {
    closeGiftCard(closingCard.id);
    setCards(loadGiftCards());
    setClosingCard(null);
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bg-card border border-border rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-accent" />
            <h2 className="font-heading font-bold text-lg">Gift Cards</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setShowAddForm(!showAddForm)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Card
            </Button>
            <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
          </div>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <div className="px-4 py-3 border-b border-border shrink-0 bg-secondary/30 space-y-3">
            <h3 className="font-semibold text-sm">Create New Gift Card</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Name (optional)</Label>
                <Input value={gcForm.name} onChange={e => setGcForm({ ...gcForm, name: e.target.value })}
                  placeholder="John Smith" className="bg-card mt-1 h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Card Number</Label>
                <Input value={gcForm.cardNumber} onChange={e => setGcForm({ ...gcForm, cardNumber: e.target.value })}
                  placeholder="GC-1234" className="bg-card mt-1 h-8 text-sm" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Amount</Label>
              <button onClick={() => setShowAmountKeypad(true)}
                className="mt-1 w-full text-left px-3 py-2 rounded-lg bg-card border border-border hover:border-primary/40 font-mono text-sm">
                {gcForm.amount ? `$${parseFloat(gcForm.amount).toFixed(2)}` : "Tap to enter amount →"}
              </button>
            </div>
            <CheckOption
              className=""
              checked={!!gcForm.existing}
              onChange={(v) => setGcForm({ ...gcForm, existing: v })}
              title="Card already exists (sold before)"
              detail="Saved to the system, but not counted as a gift card sale today"
            />
            {gcError && <p className="text-destructive text-sm">{gcError}</p>}
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { setShowAddForm(false); setGcError(""); setGcForm({ name: "", cardNumber: "", amount: "", existing: false }); }} className="flex-1">
                Cancel
              </Button>
              <Button size="sm" onClick={handleAddCard}
                disabled={!gcForm.cardNumber || !gcForm.amount}
                className="flex-1 gap-1.5">
                <Check className="w-3.5 h-3.5" /> Create Card
              </Button>
            </div>
          </div>
        )}

        {/* Search + filter */}
        <div className="px-4 py-3 border-b border-border shrink-0 space-y-2">
          <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or card number..."
              className="bg-transparent text-sm outline-none flex-1" />
          </div>
          <div className="flex gap-2">
            {["active", "closed", "all"].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-all ${filter === f ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Card list */}
        <ScrollPane className="flex-1 min-h-0" innerClassName="p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CreditCard className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No gift cards found</p>
              <p className="text-xs mt-1">Tap "New Card" above to create one</p>
            </div>
          ) : filtered.map(card => (
            <div key={card.id} className={`bg-background border rounded-xl p-4 ${!card.isActive ? "opacity-60" : "border-border"}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{cardLabel(card)}{card.existing ? <span className="ml-2 text-[10px] font-medium text-muted-foreground">(sold before)</span> : null}</p>
                    <Badge variant="outline" className={`text-[10px] h-4 ${card.isActive ? "border-accent/50 text-accent" : "border-muted-foreground/50"}`}>
                      {card.isActive ? "Active" : "Closed"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{card.cardNumber}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Created {format(new Date(card.createdDate), "MMM d, yyyy")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Balance</p>
                  <p className="text-2xl font-bold text-accent">${card.remainingBalance.toFixed(2)}</p>
                  <p className="text-[10px] text-muted-foreground">of ${card.originalAmount.toFixed(2)}</p>
                </div>
              </div>
              {card.isActive && (
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" className="flex-1"
                    onClick={() => { setEditingCard(card); setShowBalanceKeypad(true); }}>
                    Update Balance
                  </Button>
                  <Button size="sm" variant="outline" className="text-destructive hover:text-destructive"
                    onClick={() => handleClose(card)}>
                    Close Card
                  </Button>
                </div>
              )}
            </div>
          ))}
        </ScrollPane>
      </div>

      {closingCard && (
        <CloseGiftCardModal card={closingCard} onConfirm={confirmClose} onCancel={() => setClosingCard(null)} />
      )}

      {showBalanceKeypad && editingCard && (
        <NumericKeypadModal
          title="Update Balance"
          subtitle={`${cardLabel(editingCard)} ${editingCard.cardNumber} — Current: $${editingCard.remainingBalance.toFixed(2)}`}
          mode="price" maxDigits={6}
          onConfirm={handleUpdateBalance}
          onClose={() => { setShowBalanceKeypad(false); setEditingCard(null); }}
        />
      )}

      {showAmountKeypad && (
        <NumericKeypadModal
          title="Gift Card Amount"
          mode="price" maxDigits={6}
          onConfirm={(val) => { setGcForm(f => ({ ...f, amount: String(val) })); setShowAmountKeypad(false); }}
          onClose={() => setShowAmountKeypad(false)}
        />
      )}
    </div>
  );
}

export default function POSTerminal() {
  const [activeCategory, setActiveCategory] = useState("appetizers");
  const [customizingItem, setCustomizingItem] = useState(null);
  const [showMisc, setShowMisc] = useState(false);
  const [showRegulars, setShowRegulars] = useState(false);
  const [showGiftCards, setShowGiftCards] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const receiptRef = useRef(null);
  const navigate = useNavigate();
  
  const { cart, addToCart, updateQuantity, clearCart, orderType, tableNumber, currentStaff, cartTotal, cartTax, cartGrandTotal, shift, startShift, guestCount, setGuestCount, secondsLeft, setTableNumber } = usePOS();
  // The first person in must count the register before anything else can be done
  const needsShiftStart = !!currentStaff && (!shift || !!shift.endTime);
  const queryClient = useQueryClient();
  const [cartDiscount, setCartDiscount] = useState(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [cartGratuity, setCartGratuity] = useState(null);
  const [showGratuity, setShowGratuity] = useState(false);
  const [payingOrder, setPayingOrder] = useState(null); // order just placed with "Paid"
  const [paidOrder, setPaidOrder] = useState(null);

  // "Paid" opens the payment screen WITHOUT saving anything: the order is only saved when Mark Paid is pressed,
  // so backing out leaves the cart exactly as it was.
  const prepRef = useRef(null);   // what will be saved when payment goes through
  const savedRef = useRef(null);  // the order once it has been saved (so it is never saved twice)
  const afterPlace = (order) => {
    if (order.order_type === "dine_in") navigate("/tables");
  };
  const refreshOrders = () => {
    ["pos_table_check", "table_orders", "orders", "all_orders_sales"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  };

  // Items already on this table's check, shown next to the cart
  const { data: openDineIn = [] } = useQuery({
    queryKey: ["pos_table_check", getBusinessDate(), tableNumber],
    queryFn: () => base44.entities.Order.filter({ order_date: getBusinessDate(), order_type: "dine_in", status: "active" }),
    enabled: orderType === "dine_in" && !!tableNumber,
    refetchInterval: 5000,
  });
  const currentCheck = orderType === "dine_in" && tableNumber
    ? openDineIn.filter((o) => o.table_number === tableNumber)
    : [];
  // Guests at this table: what was just entered, else what is saved on the open check
  const guests = guestCount || currentCheck.find((o) => o.guests)?.guests || null;
  const [showGuests, setShowGuests] = useState(false);
  // Change the table the order being entered goes on (bottom bar, like the old register)
  const [showTables, setShowTables] = useState(false);
  const occupiedTables = {};
  for (const o of openDineIn) if (o.table_number) occupiedTables[String(o.table_number)] = (occupiedTables[String(o.table_number)] || 0) + 1;
  const pickTable = (t) => {
    setShowTables(false);
    if (String(t) === String(tableNumber)) return;
    const keep = guests; // the number of guests stays the same when the table changes
    setTableNumber(t);
    setGuestCount(keep || null);
  };
  const changeGuests = async (n) => {
    setGuestCount(n);
    setShowGuests(false);
    await Promise.all(currentCheck.map((o) => base44.entities.Order.update(o.id, { guests: n })));
    queryClient.invalidateQueries({ queryKey: ["pos_table_check"] });
    queryClient.invalidateQueries({ queryKey: ["table_orders"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };
  // Prints the table's open check(s) without having to add anything first
  const printCurrentCheck = async () => {
    for (const o of currentCheck) {
      const fresh = (await base44.entities.Order.get(o.id)) || o;
      await printHtml(buildCheckHtml(fresh));
      await markCheckPrinted([fresh]);
    }
  };
  // What the dine-in Print button last printed (table + subtotal), so saving the same order afterwards
  // remembers that its check was already printed.
  const printedRef = useRef(null);
  const doneTapRef = useRef(0);
  const miscTapRef = useRef(0);
  // Nothing is kept unless it was saved (Done / Paid / takeout Print): leaving this screen any other way
  // (back arrow, Exit, signing out) empties the cart, so the next table starts clean.
  const clearCartRef = useRef(clearCart);
  clearCartRef.current = clearCart;
  useEffect(() => () => { clearCartRef.current(); }, []);
  const checkItems = currentCheck.flatMap((o) => o.items || []);
  const checkTotal = currentCheck.reduce((sum, o) => sum + (o.total || 0), 0);

  const addQuickSide = (name, price) => {
    // Same side already on the order (e.g. rice)? Just raise its quantity.
    const existing = cart.find((i) => i.menu_number === "SIDE" && i.name === name && i.unit_price === price);
    if (existing) {
      updateQuantity(existing.cartId, existing.quantity + 1);
      return;
    }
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
    
  };

  // Tapping a menu item: add it straight to the order when nothing has to be chosen.
  // Items that need a protein, an option, or a typed-in price still open the choice screen.
  const handleItemSelect = (item) => {
    const price = parseFloat(item.price); // menu prices can be saved as text
    const needsChoice =
      item.hasProtein ||
      item.customPrice ||
      (item.options && item.options.length > 0) ||
      !(price > 0);
    if (needsChoice) {
      setCustomizingItem(item);
      return;
    }

    // Same plain item already in the cart? Just raise its quantity.
    const existing = cart.find(
      (i) =>
        i.menu_number === item.num &&
        i.name === item.name &&
        !i.protein &&
        !i.option &&
        !i.spice_level &&
        !(i.extras || []).length &&
        !i.special_notes
    );
    if (existing) {
      updateQuantity(existing.cartId, existing.quantity + 1);
      return;
    }

    addToCart({
      menu_number: item.num,
      name: item.name,
      protein: "",
      option: "",
      spice_level: "",
      extras: [],
      special_notes: "",
      quantity: 1,
      unit_price: price,
      total_price: price,
      hasSpice: !!item.hasSpice, // lets the cart offer spice buttons for this line
    });
  };

  const printReceipt = useCallback(async (order, copiesOverride) => {
    const copies = copiesOverride ?? getPrintCopies(); // set in Manager Dashboard > Settings
    for (let i = 0; i < copies; i++) {
      await printHtml(buildCheckHtml(order));
    }
  }, []);

  // Only one order can be sent at a time, so a double tap can't make two orders
  const submittingRef = useRef(false);
  const submitOrder = async (mode = "done") => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await submitOrderInner(mode);
    } finally {
      submittingRef.current = false;
    }
  };

  // Lines of the cart, with identical ones combined (same item + choices) so the check has fewer lines
  const buildNewItems = () => {
    const keyOf = (i) => JSON.stringify([i.menu_number, i.name, i.protein, i.option, i.spice_level, i.extras, i.special_notes, i.unit_price]);
    const combined = [];
    for (const i of cart) {
      const hit = combined.find((c) => keyOf(c) === keyOf(i));
      if (hit) { hit.quantity += i.quantity; hit.total_price = Math.round(hit.unit_price * hit.quantity * 100) / 100; }
      else combined.push({ ...i });
    }
    return combined.map((i) => ({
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
    }));
  };

  // Dine-in: if this table already has an open order, new items are added to it so the table closes out as ONE order.
  const findOpenTableOrder = async () => {
    if (orderType !== "dine_in" || !tableNumber) return null;
    const openOrders = await base44.entities.Order.filter({ order_date: getBusinessDate(), order_type: "dine_in", status: "active" });
    return openOrders.filter((o) => o.table_number === tableNumber).sort((a, b) => a.order_number - b.order_number)[0] || null;
  };

  // Saves the cart as an order (or adds it to the table's open order). Returns the saved order.
  // Does not touch the cart or the screen.
  const saveOrder = async (newItems) => {
    const today = getBusinessDate();
    const existing = await findOpenTableOrder();

    if (existing) {
      const items = [...(existing.items || []), ...newItems];
      const subtotal = round2(items.reduce((sum, i) => sum + (i.total_price || 0), 0));
      const tax = round2(subtotal * TAX_RATE);
      const total = round2(subtotal + tax);
      const extra = { ...(cartDiscount ? { pending_discount: cartDiscount } : {}), ...(cartGratuity ? { gratuity: cartGratuity } : {}) };
      const printedNow = printedRef.current && String(printedRef.current.table) === String(tableNumber) && Math.abs(printedRef.current.subtotal - subtotal) < 0.005;
      if (printedNow) { extra.check_printed_subtotal = subtotal; printedRef.current = null; }
      await base44.entities.Order.update(existing.id, { items, subtotal, tax, total, ...extra, edited_at: new Date().toISOString() });
      const merged = { ...existing, items, subtotal, tax, total, ...extra };
      if (PRINT_ADDONS) {
        // Ticket shows only what was just added
        const addSubtotal = round2(cartTotal);
        const addTax = round2(cartTax);
        printReceipt({ ...existing, items: newItems, subtotal: addSubtotal, tax: addTax, total: round2(addSubtotal + addTax), is_addon: true, created_date: new Date().toISOString() });
      }
      return merged;
    }

    const todaysOrders = await base44.entities.Order.filter({ order_date: today });
    // Check numbers keep counting from day to day, like Micros
    const nextNum = takeCheckNumber(todaysOrders.map((o) => o.order_number));
    const orderData = {
      order_number: nextNum,
      server_name: currentStaff?.name || "Unknown",
      order_type: orderType,
      table_number: orderType === "dine_in" ? (tableNumber || null) : null,
      guests: orderType === "dine_in" ? (guestCount || null) : null,
      items: newItems,
      subtotal: cartTotal,
      tax: cartTax,
      total: cartGrandTotal,
      status: "active",
      order_date: today,
      ...(cartDiscount ? { pending_discount: cartDiscount } : {}),
      ...(cartGratuity ? { gratuity: cartGratuity } : {}),
    };
    if (orderType === "dine_in" && printedRef.current && String(printedRef.current.table) === String(tableNumber) && Math.abs(printedRef.current.subtotal - round2(cartTotal)) < 0.005) {
      orderData.check_printed_subtotal = round2(cartTotal); // the guest's check was already printed with the Print button
      printedRef.current = null;
    }
    const created = await base44.entities.Order.create(orderData);
    return { ...orderData, id: created.id, created_date: new Date().toISOString() };
  };

  const resetCart = () => {
    clearCart();
    setCartDiscount(null);
    setCartGratuity(null);
    queryClient.invalidateQueries({ queryKey: ["pos_table_check"] });
  };

  const submitOrderInner = async (mode) => {
    // "Print" (dine in AND takeout): just prints the order as it stands (for dine in, what's already on the
    // table + the cart; for takeout, the cart). Nothing is saved or closed, the cart stays, the screen doesn't
    // change, and more items can still be added. The order is only saved with Done / Paid.
    if (mode === "print") {
      try {
        const dineIn = orderType === "dine_in";
        const existing = dineIn ? await findOpenTableOrder() : null;
        const items = [...(existing?.items || []), ...buildNewItems()];
        if (!items.length) return;
        const subtotal = round2(items.reduce((sum, i) => sum + (i.total_price || 0), 0));
        const tax = round2(subtotal * TAX_RATE);
        printReceipt({
          ...(existing || {}),
          order_number: existing?.order_number ?? null,
          order_type: dineIn ? "dine_in" : "takeout",
          table_number: dineIn ? tableNumber : null,
          server_name: existing?.server_name || currentStaff?.name || "",
          created_date: existing?.created_date || new Date().toISOString(),
          items, subtotal, tax, total: round2(subtotal + tax),
          status: "active",
          pending_discount: cartDiscount || existing?.pending_discount || null,
          gratuity: cartGratuity || existing?.gratuity || null, // gratuity picked on this screen shows on the printout
        }, 1); // Print = one copy (the copies setting is only used when a check is paid)
        if (existing && cart.length === 0) await markCheckPrinted([existing]);
        if (dineIn) printedRef.current = { table: tableNumber, subtotal };
      } catch (e) { /* printing must never break the order screen */ }
      return;
    }

    if (cart.length === 0) return;
    const newItems = buildNewItems();

    if (mode === "paid") {
      // Show what the check would be, but save nothing yet
      const existing = await findOpenTableOrder();
      const items = [...(existing?.items || []), ...newItems];
      const subtotal = round2(items.reduce((sum, i) => sum + (i.total_price || 0), 0));
      const tax = round2(subtotal * TAX_RATE);
      prepRef.current = { newItems };
      savedRef.current = null;
      setPayingOrder({
        ...(existing || {}),
        draft: true,
        order_number: existing?.order_number ?? null,
        order_type: orderType,
        table_number: orderType === "dine_in" ? tableNumber : null,
        server_name: existing?.server_name || currentStaff?.name || "",
        items, subtotal, tax, total: round2(subtotal + tax),
        pending_discount: cartDiscount || existing?.pending_discount || null,
        gratuity: cartGratuity || existing?.gratuity || null,
      });
      return;
    }

    // "Done" / "Print": save now
    const placed = await saveOrder(newItems);
    setLastOrder(placed);
    // "Done" prints nothing; takeout "Print" places the order and prints the ticket
    if (mode === "print") printReceipt(placed);
    resetCart();
    afterPlace(placed);
  };

  if (!currentStaff) {
    navigate("/");
    return null;
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border shrink-0">
        {business.hasLogo ? (
          <div className="bg-white rounded-md px-2 py-0.5">
            <img src={business.logoUrl} alt={business.name} className="h-11 w-auto" />
          </div>
        ) : (
          <div className="text-xl font-heading font-bold text-primary px-1">{business.shortName}</div>
        )}
        <div className="flex items-center gap-2">
          {secondsLeft !== null && secondsLeft <= 15 && (
            <span className="px-3 py-1.5 rounded-md border border-border bg-secondary text-sm font-semibold tabular-nums">
              Auto sign-out in {secondsLeft}s
            </span>
          )}
          {hasFeature("giftCards") && (
            <Button variant="outline" onClick={() => setShowGiftCards(true)} className="h-11 px-4 gap-2 text-base font-semibold">
              <CreditCard className="w-5 h-5" />
              Gift Cards
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate("/orders")} className="h-11 px-4 gap-2 text-base font-semibold">
            <History className="w-5 h-5" />
            Orders
          </Button>
          {currentStaff?.role === "manager" && (
            <Button onClick={() => navigate("/manager")} className="h-11 px-4 gap-2 text-base font-semibold bg-slate-800 hover:bg-slate-900 text-white">
              <LayoutDashboard className="w-5 h-5" />
              Manager
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate("/")} className="h-11 px-4 gap-2 text-base font-semibold" aria-label="Exit">
            <LogOut className="w-5 h-5" />
            Exit
          </Button>
        </div>
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0 border-b border-border/50 space-y-2">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="order-2 flex-1 min-w-0 min-h-0 flex flex-col bg-slate-100">
          {/* The menu buttons resize themselves to fit this space, so there is no scrolling */}
          <div className="flex-1 min-h-0 px-3 pt-2 pb-2">
            <MenuGrid key={activeCategory} category={activeCategory} onItemSelect={handleItemSelect} onQuickAdd={addQuickSide} />
          </div>
          {/* Bottom bar: table, guests and Misc, like the old register */}
          <div className="shrink-0 border-t border-slate-300 bg-slate-100 px-3 py-2 flex items-center gap-2">
            {orderType === "dine_in" && tableNumber && (
              <>
                <Button variant="outline" className="h-12 px-3 text-base font-semibold bg-white" onClick={() => setShowTables(true)}>
                  Table: {tableNumber}
                </Button>
                <Button variant="outline" className="h-12 px-3 text-base font-semibold bg-white" onClick={() => setShowGuests(true)}>
                  Guests: {guests || "—"}
                </Button>
              </>
            )}
            <div className="flex-1" />
            {/* Regulars: usual orders of regular customers, by day */}
            <Button
              variant="outline"
              onClick={() => setShowRegulars(true)}
              className="relative z-10 h-14 px-4 text-lg font-bold gap-1.5 bg-white touch-manipulation select-none after:content-[''] after:absolute after:-inset-x-1 after:-top-2 after:-bottom-3"
            >
              <Star className="w-5 h-5 text-accent pointer-events-none" />
              <span className="pointer-events-none">Regulars</span>
            </Button>
            {/* Set up exactly like Done (which works everywhere on the button): same size, same tap margin, fires on touch */}
            <Button
              variant="outline"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                miscTapRef.current = Date.now();
                const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener("click", swallow, true); };
                window.addEventListener("click", swallow, true);
                setTimeout(() => window.removeEventListener("click", swallow, true), 700);
                setShowMisc(true);
              }}
              onClick={() => { if (Date.now() - miscTapRef.current < 800) return; miscTapRef.current = Date.now(); setShowMisc(true); }}
              className="relative z-10 h-14 px-4 text-lg font-bold gap-1.5 bg-white touch-manipulation select-none after:content-[''] after:absolute after:-inset-x-1 after:-top-2 after:-bottom-3"
            >
              <DollarSign className="w-5 h-5 text-accent pointer-events-none" />
              <span className="pointer-events-none">Misc</span>
            </Button>
            {/* Cancel: drop what's in the cart (nothing is saved) and leave. Dine in: back to the table map.
                Takeout: back to the staff login. Orders already saved on a table are not touched. */}
            <Button
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener("click", swallow, true); };
                window.addEventListener("click", swallow, true);
                setTimeout(() => window.removeEventListener("click", swallow, true), 700);
                clearCart();
                navigate(orderType === "dine_in" ? "/tables" : "/");
              }}
              className="relative z-10 h-14 px-5 text-lg font-bold bg-red-600 hover:bg-red-700 active:bg-red-800 text-white touch-manipulation select-none after:content-[''] after:absolute after:-inset-x-2 after:-top-2 after:-bottom-3"
            >
              Cancel
            </Button>
            {orderType === "dine_in" && (
              <Button
                disabled={cart.length === 0}
                // Goes the moment the button is touched (like the keypad keys), and a second tap is ignored.
                // The leftover "click" from this same tap is swallowed so it can't land on the table map.
                onPointerDown={(e) => {
                  if (e.button !== 0 || cart.length === 0) return;
                  e.preventDefault();
                  doneTapRef.current = Date.now();
                  const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener("click", swallow, true); };
                  window.addEventListener("click", swallow, true);
                  setTimeout(() => window.removeEventListener("click", swallow, true), 700);
                  submitOrder("done");
                }}
                onClick={() => { if (Date.now() - doneTapRef.current < 800) return; doneTapRef.current = Date.now(); submitOrder("done"); }}
                className="relative z-10 h-14 px-9 text-xl font-bold bg-green-600 hover:bg-green-700 active:bg-green-800 text-white disabled:opacity-40 touch-manipulation select-none after:content-[''] after:absolute after:-inset-x-2 after:-top-2 after:-bottom-3"
              >
                Done
              </Button>
            )}
          </div>
        </div>
        <div className="order-3 w-32 shrink-0 py-3 pr-3 pb-4 bg-slate-100">
          <SideCategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />
        </div>
        <div className="order-1 w-80 lg:w-96 shrink-0 flex flex-col min-h-0">
          {currentCheck.length > 0 && (
            <ScrollPane className="shrink-0 border-b border-border bg-primary/5 max-h-36" innerClassName="px-3 py-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Already on Table {tableNumber}'s check
                </p>
                <p className="text-xs font-bold text-accent">${checkTotal.toFixed(2)}</p>
              </div>
              <Button size="sm" variant="outline" className="w-full h-9 mb-2 gap-1.5 font-semibold" onClick={printCurrentCheck}>
                <Printer className="w-4 h-4" /> Print Check
              </Button>
              {checkItems.map((item, idx) => (
                <div key={idx} className="flex justify-between text-xs py-0.5">
                  <span className="min-w-0 break-words pr-2">{item.quantity}x {item.name}</span>
                  <span className="text-muted-foreground shrink-0">${(item.total_price || 0).toFixed(2)}</span>
                </div>
              ))}
            </ScrollPane>
          )}
          <div className="flex-1 min-h-0">
            <OrderCart onSubmitOrder={submitOrder} cartDiscount={cartDiscount} onDiscount={() => setShowDiscount(true)} cartGratuity={cartGratuity} onGratuity={() => setShowGratuity(true)} />
          </div>
        </div>
      </div>

      {showDiscount && (
        <DiscountModal
          current={cartDiscount}
          onApply={(d) => { setCartDiscount(d); setShowDiscount(false); }}
          onRemove={() => { setCartDiscount(null); setShowDiscount(false); }}
          onClose={() => setShowDiscount(false)}
        />
      )}

      {showGratuity && (
        <GratuityModal
          current={cartGratuity}
          base={computeCheck({ subtotal: cartTotal, tax: cartTax, total: cartGrandTotal }, { discount: cartDiscount }).net}
          onApply={(g) => { setCartGratuity(g); setShowGratuity(false); }}
          onRemove={() => { setCartGratuity(null); setShowGratuity(false); }}
          onClose={() => setShowGratuity(false)}
        />
      )}

      {needsShiftStart && (
        <NumericKeypadModal
          title="Start of Shift"
          subtitle="How much money is in the register right now?"
          mode="price"
          maxDigits={8}
          onConfirm={(val) => startShift(val)}
          onClose={() => navigate("/")}
        />
      )}

      {paidOrder && (
        <PaidModal
          order={paidOrder}
          onClose={() => { setPaidOrder(null); if (paidOrder.order_type === "dine_in") navigate("/tables"); }}
        />
      )}
      {payingOrder && (
        <PaymentModal
          title={payingOrder.order_type === "dine_in" ? `Table ${payingOrder.table_number ?? "?"}` : "Takeout"}
          order={payingOrder}
          // Saved only now, when Mark Paid is pressed (never twice)
          beforePay={async () => {
            if (savedRef.current) return savedRef.current;
            const placed = await saveOrder(prepRef.current.newItems);
            savedRef.current = placed;
            setLastOrder(placed);
            resetCart();
            return placed;
          }}
          // Closing without paying changes nothing: the cart is still full
          onClose={() => {
            const saved = savedRef.current;
            setPayingOrder(null);
            if (saved) { refreshOrders(); afterPlace(saved); } // only if it was saved but the payment failed
            savedRef.current = null;
          }}
          onDone={async () => {
            const o = savedRef.current;
            setPayingOrder(null);
            refreshOrders();
            const fresh = (await base44.entities.Order.get(o.id)) || { ...o, status: "completed" };
            // paying prints the receipt: one copy for dine-in
            printReceipt(fresh, fresh.order_type === "dine_in" ? 1 : undefined);
            setPaidOrder(fresh);
            savedRef.current = null;
          }}
        />
      )}
      {customizingItem && <ItemCustomizer item={customizingItem} onClose={() => setCustomizingItem(null)} />}
      {showGuests && (
        <GuestCountModal table={tableNumber} initial={guests} onConfirm={changeGuests} onClose={() => setShowGuests(false)} />
      )}
      {showMisc && <MiscModal onClose={() => setShowMisc(false)} />}
      {showRegulars && <RegularsModal onClose={() => setShowRegulars(false)} />}
      {showTables && <ChangeTableModal current={tableNumber} occupied={occupiedTables} onPick={pickTable} onClose={() => setShowTables(false)} />}
      {showGiftCards && <GiftCardPanel onClose={() => setShowGiftCards(false)} />}

      <div className="hidden">
        <ReceiptPrint ref={receiptRef} order={lastOrder} />
      </div>
    </div>
  );
}
