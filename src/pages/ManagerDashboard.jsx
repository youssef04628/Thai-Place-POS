import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Lock, Plus, Trash2, Edit2, X, Check, User, Shield, DollarSign, UtensilsCrossed, KeyRound, TrendingUp, Receipt, ShoppingBag, CreditCard, RefreshCw, Gift, Printer, Wallet, Ban } from "lucide-react";
import PaymentModal from "@/components/pos/PaymentModal";
import { markPaid, payKind, nonCashFeeOf, NON_CASH_FEE } from "@/lib/payment";
import { getPrintCopies, setPrintCopies } from "@/lib/printSettings";
import PaidModal from "@/components/pos/PaidModal";
import { printHtml, printTest } from "@/lib/printHtml";
import { buildCheckHtml, printAfterPaying } from "@/lib/checkPrint";
import { buildSalesReport } from "@/lib/salesReport";
import EditOrderModal from "@/components/pos/EditOrderModal";
import CloseGiftCardModal from "@/components/pos/CloseGiftCardModal";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { MENU_ITEMS, PROTEIN_OPTIONS, EXTRA_PROTEIN_OPTIONS, mergeIceCream } from "@/Data/Menu";
import { format } from "date-fns";
import { getBusinessDate, getBusinessDayDate } from "@/lib/businessDay";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import business, { hasFeature } from "@/config/business";
import VoidTicket from "@/components/pos/VoidTicket";
import TicketsTable from "@/components/pos/TicketsTable";
import { peekNextCheck, setNextCheck, MAX_CHECK } from "@/lib/checkNumbers";
import { usePOS } from "@/contexts/POSContext";
import { loadGiftCards, saveGiftCards, createGiftCard, updateGiftCardBalance, closeGiftCard } from "@/components/pos/GiftCardManager";
import { addGiftCard, cardLabel } from "@/lib/giftCards";
import CheckOption from "@/components/pos/CheckOption";

const CUSTOM_MENU_KEY = "thaiplace_custom_menu";
const PROTEIN_PRICES_KEY = "thaiplace_protein_prices";
const EXTRA_PRICES_KEY = "thaiplace_extra_prices";
const MANAGER_PIN_KEY = "thaiplace_manager_pin";
const DEFAULT_PIN = business.defaultManagerPin;

function getManagerPin() { return localStorage.getItem(MANAGER_PIN_KEY) || DEFAULT_PIN; }
function loadCustomMenu() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_MENU_KEY) || "null");
    // Curries now live in the combined Noodles, Curries & Pho category
    return saved ? mergeIceCream(saved).map((i) => (i.category === "curries" ? { ...i, category: "noodles" } : i.category === "duck" ? { ...i, category: "seafood" } : i)) : MENU_ITEMS;
  } catch { return MENU_ITEMS; }
}
function saveCustomMenu(items) { localStorage.setItem(CUSTOM_MENU_KEY, JSON.stringify(items)); }
// Saved list wins. Built-in options that are missing from it still show up (so new built-ins appear), except ones the manager removed or renamed.
function mergeOptions(saved, defaults, removedKey) {
  let removed = [];
  try { removed = JSON.parse(localStorage.getItem(removedKey) || "[]") || []; } catch { removed = []; }
  const base = Array.isArray(saved) ? saved : defaults;
  const have = new Set(base.map((o) => o.label));
  return [...base, ...defaults.filter((o) => !have.has(o.label) && !removed.includes(o.label))];
}
function loadProteinPrices() {
  try { return mergeOptions(JSON.parse(localStorage.getItem(PROTEIN_PRICES_KEY) || "null"), PROTEIN_OPTIONS, "thaiplace_protein_removed"); } catch { return PROTEIN_OPTIONS; }
}
function saveProteinPrices(items) { localStorage.setItem(PROTEIN_PRICES_KEY, JSON.stringify(items)); }
function loadExtraPrices() {
  try { return mergeOptions(JSON.parse(localStorage.getItem(EXTRA_PRICES_KEY) || "null"), EXTRA_PROTEIN_OPTIONS, "thaiplace_extra_removed"); } catch { return EXTRA_PROTEIN_OPTIONS; }
}
function saveExtraPrices(items) { localStorage.setItem(EXTRA_PRICES_KEY, JSON.stringify(items)); }

export default function ManagerDashboard() {
  const navigate = useNavigate();

  const queryClient = useQueryClient();
  const { shift, endShift, clearShift, currentStaff } = usePOS();
  // A manager who is signed in on the POS doesn't type the PIN again. After they sign out, the PIN is needed.
  const managerSignedIn = currentStaff?.role === "manager";
  const [pinEntered, setAccessGranted] = useState(false);
  const accessGranted = pinEntered || managerSignedIn;
  const [showAccessKeypad, setShowAccessKeypad] = useState(false);
  const [activeTab, setActiveTab] = useState("sales");
  const [printCopies, setPrintCopiesState] = useState(() => getPrintCopies());
  const [nextCheck, setNextCheckState] = useState(() => String(peekNextCheck()));
  const [nextCheckSaved, setNextCheckSaved] = useState(false);
  const [payingOrder, setPayingOrder] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [closingGC, setClosingGC] = useState(null);

  // Menu
  const [menuItems, setMenuItems] = useState(loadCustomMenu);
  const [editingItem, setEditingItem] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({ num: "", name: "", price: "", category: "appetizers", hasProtein: false, hasSpice: false, customPrice: false, options: [], special: false });
  const [optDraft, setOptDraft] = useState({ label: "", price: "" }); // an option being typed for the new item
  const [menuSearch, setMenuSearch] = useState("");
  const [menuCategory, setMenuCategory] = useState("all");

  // Pricing
  const [proteinPrices, setProteinPrices] = useState(loadProteinPrices);
  const [extraPrices, setExtraPrices] = useState(loadExtraPrices);
  const [editingProtein, setEditingProtein] = useState(null);
  const [editingExtra, setEditingExtra] = useState(null);
  const [proteinEditVal, setProteinEditVal] = useState("");
  const [extraEditVal, setExtraEditVal] = useState("");
  // add / rename / delete protein and extra options
  const [optEdit, setOptEdit] = useState(null); // { kind, label } of the row being edited
  const [optName, setOptName] = useState("");
  const [optPrice, setOptPrice] = useState("");
  const [newOpt, setNewOpt] = useState({ protein: { name: "", price: "" }, extra: { name: "", price: "" } });
  const [optError, setOptError] = useState("");

  // Staff
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState({ name: "", role: "server", pin: "" });
  const [showStaffPinKeypad, setShowStaffPinKeypad] = useState(false);

  // PIN change
  const [currentPinInput, setCurrentPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinChangeError, setPinChangeError] = useState("");
  const [showChangePinKeypad, setShowChangePinKeypad] = useState(null);

  // Shift
  const [showEndShiftKeypad, setShowEndShiftKeypad] = useState(false);
  const [shiftSummary, setShiftSummary] = useState(null);

  // Gift cards
  const [giftCards, setGiftCards] = useState(loadGiftCards);
  const [showAddGC, setShowAddGC] = useState(false);
  const [gcForm, setGcForm] = useState({ name: "", cardNumber: "", amount: "", existing: false });
  const [gcError, setGcError] = useState("");
  const [showGCAmountKeypad, setShowGCAmountKeypad] = useState(false);
  const [editingGC, setEditingGC] = useState(null);
  const [showEditBalanceKeypad, setShowEditBalanceKeypad] = useState(false);
  const [gcFilter, setGcFilter] = useState("active");

  const today = getBusinessDate();

  const { data: allOrders = [], isLoading: salesLoading } = useQuery({
    queryKey: ["all_orders_sales", today],
    queryFn: () => base44.entities.Order.filter({ order_date: today }),
    enabled: accessGranted && (activeTab === "sales" || activeTab === "tickets"),
  });

  // Sales calcs
  const completedOrders = allOrders.filter(o => o.status === "completed");
  const activeOrders = allOrders.filter(o => o.status === "active");
  const cancelledOrders = allOrders.filter(o => o.status === "cancelled");
  const totalSales = completedOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const totalSubtotal = completedOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const totalTax = completedOrders.reduce((sum, o) => sum + (o.tax || 0), 0);
  const dineInOrders = completedOrders.filter(o => o.order_type === "dine_in");
  const takeoutOrders = completedOrders.filter(o => o.order_type === "takeout");
  const dineInTotal = dineInOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const takeoutTotal = takeoutOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const cashOrders = completedOrders.filter(o => o.payment_method === "cash");
  const cardOrders = completedOrders.filter(o => o.payment_method === "card");
  // Cash/card totals only count what was actually paid that way (total minus any gift card portion)
  const cashTotal = cashOrders.reduce((sum, o) => sum + (o.total || 0) - (o.gift_card_amount || 0), 0);
  const cardTotal = cardOrders.reduce((sum, o) => sum + (o.total || 0) - (o.gift_card_amount || 0), 0);
  const giftOrders = completedOrders.filter(o => (o.gift_card_amount || 0) > 0);
  const giftTotal = giftOrders.reduce((sum, o) => sum + (o.gift_card_amount || 0), 0);
  // Cash / non-cash: a paid check is non-cash (card) unless a server changed it to cash in Orders
  const paidAmount = (o) => (o.total || 0) - (o.gift_card_amount || 0) + (o.gratuity_amount || 0);
  const cashPaid = completedOrders.filter((o) => payKind(o) === "cash");
  const nonCashPaid = completedOrders.filter((o) => payKind(o) === "noncash");
  const feeTotal = nonCashPaid.reduce((sum, o) => sum + nonCashFeeOf(o), 0);
  const discountOrders = completedOrders.filter(o => (o.discount_amount || 0) > 0);
  const discountTotal = discountOrders.reduce((sum, o) => sum + (o.discount_amount || 0), 0);
  const refundOrders = completedOrders.filter(o => (o.refunded_total || 0) > 0);
  const refundTotal = refundOrders.reduce((sum, o) => sum + (o.refunded_total || 0), 0);
  const activeDineIn = activeOrders.filter(o => o.order_type === "dine_in").length;
  const activeTakeout = activeOrders.filter(o => o.order_type === "takeout").length;
  const salesByServer = {};
  completedOrders.forEach(o => {
    const name = o.server_name || "Unknown";
    if (!salesByServer[name]) salesByServer[name] = { count: 0, total: 0 };
    salesByServer[name].count += 1;
    salesByServer[name].total += o.total || 0;
  });

  // Mark orders paid / cancelled
  const updateOrderMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Order.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] }),
  });
  const cancelOrder = (order) => {
    if (confirm(`Cancel order #${order.order_number}?`)) {
      updateOrderMutation.mutate({ id: order.id, data: { status: "cancelled" } });
    }
  };

  const printReport = () => {
    printHtml(buildSalesReport({ orders: allOrders, shift, giftCards: loadGiftCards() }));
  };

  const [paidOrder, setPaidOrder] = useState(null);
  const quickPay = async (o) => {
    try {
      await markPaid(o);
      const fresh = (await base44.entities.Order.get(o.id)) || { ...o, status: "completed" };
      try { printAfterPaying(fresh); } catch (e) { /* printing must never stop a payment */ } // one check, unless it was already printed
      setPaidOrder(fresh);
      queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["table_orders"] });
    } catch (e) {
      window.alert(e.message || "Could not mark this order paid.");
    }
  };

  const handleEndShift = (endAmount) => {
    const summary = endShift(endAmount);
    setShiftSummary({ ...summary, totalSales, totalOrders: completedOrders.length });
    setShowEndShiftKeypad(false);
  };

  // Menu fns
  const saveEditingItem = () => {
    const updated = menuItems.map(item => item.id === editingItem.id ? { ...editingItem, price: parseFloat(editingItem.price) } : item);
    setMenuItems(updated); saveCustomMenu(updated); setEditingItem(null);

  };
  const deleteMenuItem = (id) => {
    const updated = menuItems.filter(item => item.id !== id);
    setMenuItems(updated); saveCustomMenu(updated);

  };
  const addMenuItem = () => {
    const ownOptions = newItem.options || [];
    // needs a price, unless it is a market price item or every option carries its own price
    const priced = newItem.price || ownOptions.length > 0 && ownOptions.every((o) => o.price > 0);
    if (!newItem.name || (!newItem.customPrice && !priced)) {  return; }
    // Market price: no fixed price, the server types the price in when ordering
    const item = { ...newItem, id: "custom_" + Date.now(), price: newItem.customPrice ? 0 : (parseFloat(newItem.price) || 0) };
    if (!ownOptions.length) delete item.options;
    // Special buttons have no number and always sit after the last numbered item in their category
    if (newItem.special) { item.num = ""; item.special = true; } else delete item.special;
    const updated = [...menuItems, item];
    setMenuItems(updated); saveCustomMenu(updated);
    setNewItem({ num: "", name: "", price: "", category: "appetizers", hasProtein: false, hasSpice: false, customPrice: false, options: [], special: false });
    setOptDraft({ label: "", price: "" });
    setShowAddItem(false);
  };

  // Protein fns
  const saveProteinPrice = (label) => {
    const updated = proteinPrices.map(p => p.label === label ? { ...p, price: parseFloat(proteinEditVal) } : p);
    setProteinPrices(updated); saveProteinPrices(updated); setEditingProtein(null);

  };
  const saveExtraPrice = (label) => {
    const updated = extraPrices.map(p => p.label === label ? { ...p, price: parseFloat(extraEditVal) } : p);
    setExtraPrices(updated); saveExtraPrices(updated); setEditingExtra(null);

  };

  // Option lists (kind is "protein" or "extra")
  const optLists = { protein: [proteinPrices, setProteinPrices, saveProteinPrices, "thaiplace_protein_removed"], extra: [extraPrices, setExtraPrices, saveExtraPrices, "thaiplace_extra_removed"] };
  const rememberRemoved = (key, label) => {
    try {
      const r = JSON.parse(localStorage.getItem(key) || "[]") || [];
      if (!r.includes(label)) localStorage.setItem(key, JSON.stringify([...r, label]));
    } catch { /* ignore */ }
  };
  const commitOptions = (kind, list) => { const [, set, save] = optLists[kind]; set(list); save(list); };
  const saveOption = () => {
    const { kind, label } = optEdit;
    const [list, , , removedKey] = optLists[kind];
    const name = optName.trim(); const price = parseFloat(optPrice);
    if (!name) { setOptError("Enter a name."); return; }
    if (isNaN(price) || price < 0) { setOptError("Enter a price."); return; }
    if (name !== label && list.some((o) => o.label.toLowerCase() === name.toLowerCase())) { setOptError("That name is already in the list."); return; }
    if (name !== label) rememberRemoved(removedKey, label);
    commitOptions(kind, list.map((o) => (o.label === label ? { label: name, price } : o)));
    setOptEdit(null); setOptError("");
  };
  const deleteOption = (kind, label) => {
    if (!confirm(`Remove "${label}" from the list?`)) return;
    const [list, , , removedKey] = optLists[kind];
    rememberRemoved(removedKey, label);
    commitOptions(kind, list.filter((o) => o.label !== label));
  };
  const addOption = (kind) => {
    const [list] = optLists[kind];
    const name = newOpt[kind].name.trim(); const price = parseFloat(newOpt[kind].price);
    if (!name) { setOptError("Enter a name."); return; }
    if (isNaN(price) || price < 0) { setOptError("Enter a price."); return; }
    if (list.some((o) => o.label.toLowerCase() === name.toLowerCase())) { setOptError("That name is already in the list."); return; }
    commitOptions(kind, [...list, { label: name, price }]);
    setNewOpt((n) => ({ ...n, [kind]: { name: "", price: "" } }));
    setOptError("");
  };
  const renderOptions = (kind, title, prefix) => (
    <>
      <h2 className="font-heading font-bold text-lg mb-3">{title}</h2>
      <div className="space-y-2 mb-3">
        {optLists[kind][0].map((p) => (
          <div key={p.label} className="bg-card border border-border rounded-lg p-3 flex items-center justify-between">
            {optEdit && optEdit.kind === kind && optEdit.label === p.label ? (
              <div className="flex items-center gap-2 w-full">
                <Input value={optName} onChange={(e) => setOptName(e.target.value)} className="flex-1 h-9 bg-secondary text-sm" autoFocus />
                <Input type="number" value={optPrice} onChange={(e) => setOptPrice(e.target.value)} className="w-24 h-9 bg-secondary text-sm" step="0.50" />
                <Button size="sm" onClick={saveOption} className="gap-1 h-9"><Check className="w-3 h-3" /> Save</Button>
                <Button size="sm" variant="outline" onClick={() => { setOptEdit(null); setOptError(""); }} className="h-9">Cancel</Button>
              </div>
            ) : (
              <>
                <span className="font-medium text-sm">{p.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-accent">{prefix}${p.price.toFixed(2)}</span>
                  <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => { setOptEdit({ kind, label: p.label }); setOptName(p.label); setOptPrice(String(p.price)); setOptError(""); }}><Edit2 className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => deleteOption(kind, p.label)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mb-8">
        <Input placeholder={kind === "protein" ? "New protein name" : "New extra name (e.g. Extra Seafood)"} value={newOpt[kind].name} onChange={(e) => setNewOpt((n) => ({ ...n, [kind]: { ...n[kind], name: e.target.value } }))} className="flex-1 h-10 bg-secondary text-sm" />
        <Input type="number" placeholder="Price" value={newOpt[kind].price} onChange={(e) => setNewOpt((n) => ({ ...n, [kind]: { ...n[kind], price: e.target.value } }))} className="w-24 h-10 bg-secondary text-sm" step="0.50" />
        <Button onClick={() => addOption(kind)} className="gap-1 h-10"><Plus className="w-4 h-4" /> Add</Button>
      </div>
    </>
  );

  // Gift card fns
  const handleAddGiftCard = () => {
    try { addGiftCard(gcForm); } catch (e) { setGcError(e.message); return; }
    setGcError("");
    setGiftCards(loadGiftCards());
    setGcForm({ name: "", cardNumber: "", amount: "", existing: false });
    setShowAddGC(false);

  };
  const handleUpdateBalance = (newBalance) => {
    updateGiftCardBalance(editingGC.id, newBalance);
    setGiftCards(loadGiftCards());
    setEditingGC(null);

  };
  const handleCloseGC = (card) => setClosingGC(card);
  const confirmCloseGC = () => {
    closeGiftCard(closingGC.id);
    setGiftCards(loadGiftCards());
    setClosingGC(null);
  };
  const filteredGC = giftCards.filter(c => gcFilter === "all" ? true : gcFilter === "active" ? c.isActive : !c.isActive);

  // Staff
  const { data: staff = [], isLoading: staffLoading } = useQuery({
    queryKey: ["staff"],
    queryFn: () => base44.entities.Staff.list(),
    enabled: accessGranted && activeTab === "staff",
  });
  const createStaffMutation = useMutation({
    mutationFn: (data) => base44.entities.Staff.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] }); setShowStaffForm(false); setStaffForm({ name: "", role: "server", pin: "" });  },
  });
  const updateStaffMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Staff.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] }); setEditingStaffId(null); setStaffForm({ name: "", role: "server", pin: "" });  },
  });
  const deleteStaffMutation = useMutation({
    mutationFn: (id) => base44.entities.Staff.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] });  },
  });
  const handleStaffSubmit = (e) => {
    e.preventDefault();
    if (staffForm.pin.length !== 4) {  return; }
    if (editingStaffId) updateStaffMutation.mutate({ id: editingStaffId, data: { ...staffForm, active: true } });
    else createStaffMutation.mutate({ ...staffForm, active: true });
  };

  const handlePinChange = () => {
    if (currentPinInput !== getManagerPin()) { setPinChangeError("Current PIN is incorrect."); return; }
    if (newPinInput.length !== 4) { setPinChangeError("New PIN must be 4 digits."); return; }
    if (newPinInput !== confirmPinInput) { setPinChangeError("PINs do not match."); return; }
    localStorage.setItem(MANAGER_PIN_KEY, newPinInput);
    setCurrentPinInput(""); setNewPinInput(""); setConfirmPinInput(""); setPinChangeError("");

  };

  const allCategories = [...new Set(menuItems.map(i => i.category))];
  const filteredMenu = menuItems.filter(item => {
    const matchCat = menuCategory === "all" || item.category === menuCategory;
    const matchSearch = !menuSearch || item.name.toLowerCase().includes(menuSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  if (!accessGranted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="bg-card border border-border rounded-2xl p-8 w-full max-w-sm text-center">
          <div className="w-14 h-14 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-3">
            <Lock className="w-7 h-7 text-accent" />
          </div>
          <h2 className="text-xl font-heading font-bold">Manager Access</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-6">Tap below to enter your manager PIN</p>
          <Button onClick={() => setShowAccessKeypad(true)} className="w-full">Enter PIN</Button>
          <Button variant="ghost" onClick={() => navigate("/")} className="w-full text-muted-foreground mt-2">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </div>
        {showAccessKeypad && (
          <NumericKeypadModal title="Manager PIN" mode="pin" maxDigits={4}
            onConfirm={(val) => {
              if (String(val) === getManagerPin()) { setAccessGranted(true); }
              else {  }
              setShowAccessKeypad(false);
            }}
            onClose={() => setShowAccessKeypad(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-11 w-11" onClick={() => (managerSignedIn && window.history.length > 1 ? navigate(-1) : navigate("/"))}><ArrowLeft className="w-5 h-5" /></Button>
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Shield className="w-5 h-5" /></div>
          <div>
            <h1 className="text-xl font-heading font-bold leading-tight">Manager Dashboard</h1>
            <p className="text-xs text-muted-foreground">{business.name}</p>
          </div>
        </div>
        <div className="px-4 pb-3 flex gap-2 flex-wrap">
          {[
            { id: "sales", label: "Sales", icon: <TrendingUp className="w-4 h-4" /> },
            { id: "tickets", label: "Tickets", icon: <Receipt className="w-4 h-4" /> },
            { id: "void", label: "Void", icon: <Ban className="w-4 h-4" /> },
            ...(hasFeature("giftCards") ? [{ id: "giftcards", label: "Gift Cards", icon: <CreditCard className="w-4 h-4" /> }] : []),
            { id: "menu", label: "Menu", icon: <UtensilsCrossed className="w-4 h-4" /> },
            { id: "pricing", label: "Pricing", icon: <DollarSign className="w-4 h-4" /> },
            { id: "staff", label: "Staff", icon: <User className="w-4 h-4" /> },
            { id: "settings", label: "Settings", icon: <KeyRound className="w-4 h-4" /> },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`h-11 px-5 rounded-full text-base font-semibold flex items-center gap-2 transition-colors ${
                activeTab === tab.id ? "bg-primary text-primary-foreground shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SALES TAB */}
      {activeTab === "sales" && (
        <div className="max-w-4xl mx-auto p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-heading font-bold text-lg">Tonight's Sales</h2>
              <p className="text-xs text-muted-foreground">{format(getBusinessDayDate(), "MMMM d, yyyy")}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={printReport} className="gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Print Report
              </Button>
              <Button variant="outline" size="sm" onClick={printTest}>
                Test Print
              </Button>
              {shift && !shift.endTime && (
                <Button variant="destructive" size="sm" onClick={() => setShowEndShiftKeypad(true)}>
                  End Shift
                </Button>
              )}
              {shift?.endTime && (
                <Button variant="outline" size="sm" onClick={() => { clearShift(); setShiftSummary(null); }}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> New Shift
                </Button>
              )}
            </div>
          </div>

          {/* Shift info */}
          {shift && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Shift Started</p>
                  <p className="font-semibold">{format(new Date(shift.startTime), "h:mm a")}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Opening Register</p>
                  <p className="font-semibold">${shift.registerAmount?.toFixed(2)}</p>
                </div>
                {shift.endTime && (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">Shift Ended</p>
                      <p className="font-semibold">{format(new Date(shift.endTime), "h:mm a")}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">Closing Register</p>
                      <p className="font-semibold">${shift.endRegisterAmount?.toFixed(2)}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {salesLoading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : (
            <>
              {/* The main numbers for the night */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 border-t-4 border-t-emerald-500">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Sales</p>
                  <p className="text-3xl font-bold text-accent">${totalSales.toFixed(2)}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{completedOrders.length} paid checks</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 border-t-4 border-t-sky-500">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Non-cash Fees ({Math.round(NON_CASH_FEE * 100)}%)</p>
                  <p className="text-3xl font-bold">${feeTotal.toFixed(2)}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{nonCashPaid.length} non-cash checks</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 border-t-4 border-t-amber-500">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Tax Collected</p>
                  <p className="text-3xl font-bold">${totalTax.toFixed(2)}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Dine In</p>
                    <p className="font-bold">{dineInOrders.length} orders — ${dineInTotal.toFixed(2)}</p>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex items-center gap-3">
                  <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Takeout</p>
                    <p className="font-bold">{takeoutOrders.length} orders — ${takeoutTotal.toFixed(2)}</p>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Paid by Gift Card</p>
                    <p className="font-bold">{giftOrders.length} orders — ${giftTotal.toFixed(2)}</p>
                  </div>
                </div>
              </div>

              {activeOrders.length > 0 && (
                <>
                  <h3 className="font-heading font-bold mb-2">Open Orders</h3>
                  <div className="space-y-2 mb-6">
                    {activeOrders.map(o => (
                      <div key={o.id} className="bg-card border border-border rounded-lg p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-sm">
                              #{o.order_number} · {o.order_type === "dine_in" ? `Table ${o.table_number ?? "?"}${o.check_label ? ` (check ${o.check_label})` : ""}` : "Takeout"} · {o.server_name}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {(o.items || []).map(i => `${i.quantity}x ${i.name}`).join(", ")}
                            </p>
                          </div>
                          <p className="font-bold text-accent">${(o.total || 0).toFixed(2)}</p>
                        </div>
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" className="flex-1 gap-1" onClick={() => quickPay(o)}>
                            <Wallet className="w-3.5 h-3.5" /> Mark Paid
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setPayingOrder(o)}>Adjust Check</Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingOrder(o)}>Edit</Button>
                          <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => cancelOrder(o)}>Cancel</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {completedOrders.length > 0 && (
                <>
                  <h3 className="font-heading font-bold mb-2">Paid Orders</h3>
                  <div className="space-y-2 mb-6">
                    {completedOrders.map(o => (
                      <div key={o.id} className="bg-card border border-border rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-sm">
                            #{o.order_number} · {o.order_type === "dine_in" ? `Table ${o.table_number ?? "?"}${o.check_label ? ` (check ${o.check_label})` : ""}` : "Takeout"} · {o.server_name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {(o.items || []).map(i => `${i.quantity}x ${i.name}`).join(", ")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant="outline" className="text-[10px] h-5">{o.payment_method === "gift_card" ? "Gift card" : o.payment_method === "comp" ? "Comp" : o.payment_method === "cash" ? "Cash" : "Non-cash"}{(o.gift_card_amount || 0) > 0 && o.payment_method !== "gift_card" ? ` + gift $${o.gift_card_amount.toFixed(2)}` : ""}{(o.refunded_total || 0) > 0 ? ` · refunded $${o.refunded_total.toFixed(2)}` : ""}</Badge>
                          <span className="font-bold text-accent">${(o.total || 0).toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <h3 className="font-heading font-bold mb-2">Sales by Server</h3>
              <div className="space-y-2 mb-4">
                {Object.keys(salesByServer).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No completed sales yet tonight.</p>
                ) : (
                  Object.entries(salesByServer).sort((a, b) => b[1].total - a[1].total).map(([name, data]) => (
                    <div key={name} className="bg-card border border-border rounded-lg p-3 flex items-center justify-between">
                      <span className="font-medium text-sm">{name}</span>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="text-muted-foreground">{data.count} orders</span>
                        <span className="font-semibold text-accent">${data.total.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Receipt className="w-3.5 h-3.5" /> {completedOrders.length} completed</span>
                <span>{activeOrders.length} active</span>
                {cancelledOrders.length > 0 && <span>{cancelledOrders.length} cancelled</span>}
              </div>
            </>
          )}
        </div>
      )}

      {/* GIFT CARDS TAB */}
      {activeTab === "giftcards" && (
        <div className="max-w-2xl mx-auto p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-2">
              {["active", "closed", "all"].map(f => (
                <button key={f} onClick={() => setGcFilter(f)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-all ${gcFilter === f ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                  {f}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => setShowAddGC(true)} className="gap-1.5">
              <Plus className="w-4 h-4" /> New Gift Card
            </Button>
          </div>

          {showAddGC && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">Create Gift Card</h3>
                <button onClick={() => setShowAddGC(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="space-y-3">
                <div><Label>Name (optional)</Label><Input value={gcForm.name} onChange={(e) => setGcForm({ ...gcForm, name: e.target.value })} placeholder="John Smith" className="bg-secondary mt-1" /></div>
                <div><Label>Card Number / Code</Label><Input value={gcForm.cardNumber} onChange={(e) => setGcForm({ ...gcForm, cardNumber: e.target.value })} placeholder="e.g. GC-1234" className="bg-secondary mt-1" /></div>
                <div>
                  <Label>Amount</Label>
                  <button onClick={() => setShowGCAmountKeypad(true)}
                    className="mt-1 w-full text-left px-3 py-2 rounded-lg bg-secondary border border-border hover:border-primary/40 font-mono text-lg">
                    {gcForm.amount ? `$${parseFloat(gcForm.amount).toFixed(2)}` : "Tap to enter amount"}
                  </button>
                </div>
              </div>
              <CheckOption
                className="mt-3"
                checked={!!gcForm.existing}
                onChange={(v) => setGcForm({ ...gcForm, existing: v })}
                title="Card already exists (sold before)"
                detail="Saved to the system, but not counted as a gift card sale today"
              />
              {gcError && <p className="text-destructive text-sm mt-2">{gcError}</p>}
              <Button onClick={handleAddGiftCard} className="w-full mt-4 gap-1.5"><Check className="w-4 h-4" /> Create Gift Card</Button>
            </div>
          )}

          <div className="space-y-2">
            {filteredGC.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No gift cards yet</p>
              </div>
            ) : filteredGC.map(card => (
              <div key={card.id} className={`bg-card border rounded-xl p-4 ${!card.isActive ? "opacity-60 border-border" : "border-border"}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{cardLabel(card)}{card.existing ? <span className="ml-2 text-[10px] font-medium text-muted-foreground">(sold before)</span> : null}</p>
                      <Badge variant="outline" className={`text-[10px] h-4 ${card.isActive ? "border-accent/50 text-accent" : "border-muted-foreground/50"}`}>
                        {card.isActive ? "Active" : "Closed"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{card.cardNumber}</p>
                    <p className="text-xs text-muted-foreground mt-1">Created {format(new Date(card.createdDate), "MMM d, yyyy")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Balance</p>
                    <p className="text-xl font-bold text-accent">${card.remainingBalance.toFixed(2)}</p>
                    <p className="text-[10px] text-muted-foreground">of ${card.originalAmount.toFixed(2)}</p>
                  </div>
                </div>
                {card.isActive && (
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => { setEditingGC(card); setShowEditBalanceKeypad(true); }}>
                      Update Balance
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => handleCloseGC(card)}>
                      Close
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MENU TAB */}
      {activeTab === "menu" && (
        <div className="max-w-4xl mx-auto p-6">
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
            <div className="flex gap-2 flex-wrap">
              <Input placeholder="Search menu..." value={menuSearch} onChange={(e) => setMenuSearch(e.target.value)} className="w-48 bg-secondary" />
              <Select value={menuCategory} onValueChange={setMenuCategory}>
                <SelectTrigger className="w-44 bg-secondary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { if(confirm("This will ERASE every menu change you made and go back to the original menu. Are you sure?")) { localStorage.removeItem(CUSTOM_MENU_KEY); setMenuItems(MENU_ITEMS);  } }}>Reset</Button>
              <Button size="sm" onClick={() => setShowAddItem(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Add Item</Button>
            </div>
          </div>
          {showAddItem && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">Add New Menu Item</h3>
                <button onClick={() => setShowAddItem(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Item #</Label><Input value={newItem.special ? "" : newItem.num} disabled={!!newItem.special} onChange={(e) => setNewItem({ ...newItem, num: e.target.value })} className="bg-secondary mt-1" placeholder={newItem.special ? "No number" : "65"} /></div>
                <div><Label>Price ($)</Label><Input type="number" value={newItem.customPrice ? "" : newItem.price} disabled={!!newItem.customPrice} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} className="bg-secondary mt-1" placeholder={newItem.customPrice ? "Market price" : "18.50"} /></div>
                <div className="col-span-2"><Label>Name</Label><Input value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} className="bg-secondary mt-1" placeholder="Dish name" /></div>
                <div>
                  <Label>Category</Label>
                  <Select value={newItem.category} onValueChange={(v) => setNewItem({ ...newItem, category: v })}>
                    <SelectTrigger className="bg-secondary mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>{allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex items-end gap-4 pb-1">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={newItem.hasProtein} onChange={(e) => setNewItem({ ...newItem, hasProtein: e.target.checked })} /> Has Protein
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={!!newItem.special} onChange={(e) => setNewItem({ ...newItem, special: e.target.checked })} /> Special button (no number, goes last)
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={!!newItem.customPrice} onChange={(e) => setNewItem({ ...newItem, customPrice: e.target.checked })} /> Market Price
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={newItem.hasSpice} onChange={(e) => setNewItem({ ...newItem, hasSpice: e.target.checked })} /> Has Spice
                  </label>
                </div>
                <div className="col-span-2 border-t border-border pt-3">
                  <Label>Own options (optional) — like Ice Cream flavors, instead of the standard proteins</Label>
                  <p className="text-xs text-muted-foreground mt-1">Leave an option's price empty to use the item price. Type a price to make that option cost its own price.</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(newItem.options || []).map((o, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 bg-secondary rounded-full pl-3 pr-1 py-1 text-sm">
                        {o.label}{o.price > 0 ? ` $${o.price.toFixed(2)}` : ""}
                        <button type="button" className="h-6 w-6 rounded-full hover:bg-background flex items-center justify-center" onClick={() => setNewItem({ ...newItem, options: newItem.options.filter((_, j) => j !== idx) })}><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Input placeholder="Option name (e.g. Mango)" value={optDraft.label} onChange={(e) => setOptDraft({ ...optDraft, label: e.target.value })} className="flex-1 h-10 bg-secondary text-sm" />
                    <Input type="number" placeholder="Price" value={optDraft.price} onChange={(e) => setOptDraft({ ...optDraft, price: e.target.value })} className="w-24 h-10 bg-secondary text-sm" step="0.50" />
                    <Button type="button" variant="outline" className="h-10 gap-1" onClick={() => {
                      const label = optDraft.label.trim();
                      if (!label) return;
                      if ((newItem.options || []).some((o) => o.label.toLowerCase() === label.toLowerCase())) return;
                      setNewItem({ ...newItem, options: [...(newItem.options || []), { label, price: parseFloat(optDraft.price) || 0 }] });
                      setOptDraft({ label: "", price: "" });
                    }}><Plus className="w-4 h-4" /> Add option</Button>
                  </div>
                </div>
              </div>
              <Button onClick={addMenuItem} className="w-full mt-4 gap-1.5"><Check className="w-4 h-4" /> Add to Menu</Button>
            </div>
          )}
          <div className="space-y-2">
            {filteredMenu.map((item) => (
              <div key={item.id} className="bg-card border border-border rounded-lg p-3">
                {editingItem?.id === item.id ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div><Label className="text-xs">Name</Label><Input value={editingItem.name} onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })} className="bg-secondary mt-1 h-8 text-sm" /></div>
                      <div><Label className="text-xs">Price ($)</Label><Input type="number" value={editingItem.price} onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })} className="bg-secondary mt-1 h-8 text-sm" /></div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="outline" onClick={() => setEditingItem(null)}>Cancel</Button>
                      <Button size="sm" onClick={saveEditingItem} className="gap-1"><Check className="w-3 h-3" /> Save</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground w-8">{item.special || !item.num ? "★" : `#${item.num}`}</span>
                      <div>
                        <p className="font-medium text-sm">{item.name}</p>
                        <div className="flex gap-1 mt-0.5">
                          <Badge variant="outline" className="text-[9px] h-4">{item.category}</Badge>
                          {item.hasProtein && <Badge variant="outline" className="text-[9px] h-4 border-primary/50 text-primary">protein</Badge>}
                          {item.hasSpice && <Badge variant="outline" className="text-[9px] h-4 border-destructive/50 text-destructive">spice</Badge>}
                          {item.customPrice && <Badge variant="outline" className="text-[9px] h-4">market price</Badge>}
                          {item.options && item.options.length > 0 && <Badge variant="outline" className="text-[9px] h-4">{item.options.length} options</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-accent text-sm">{item.price ? `$${parseFloat(item.price).toFixed(2)}` : "market"}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingItem({ ...item })}><Edit2 className="w-3 h-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMenuItem(item.id)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRICING TAB */}
      {activeTab === "pricing" && (
        <div className="max-w-2xl mx-auto p-6">
          <div className="flex justify-end mb-4">
            <Button variant="outline" size="sm" onClick={() => {
              if(confirm("Reset all protein prices to default?")) {
                localStorage.removeItem(PROTEIN_PRICES_KEY); localStorage.removeItem(EXTRA_PRICES_KEY); localStorage.removeItem("thaiplace_protein_removed"); localStorage.removeItem("thaiplace_extra_removed");
                setProteinPrices(PROTEIN_OPTIONS); setExtraPrices(EXTRA_PROTEIN_OPTIONS);

              }
            }}>Reset to Default</Button>
          </div>
          {optError && <p className="text-destructive text-sm mb-3">{optError}</p>}
          {renderOptions("protein", "Proteins (choices when ordering)", "")}
          {renderOptions("extra", "Extras / Add-ons (Extra Tofu, Extra Chicken...)", "+")}
        </div>
      )}

      {/* STAFF TAB */}
      {activeTab === "staff" && (
        <div className="max-w-2xl mx-auto p-6">
          <div className="flex justify-end mb-4">
            <Button size="sm" onClick={() => { setShowStaffForm(true); setEditingStaffId(null); setStaffForm({ name: "", role: "server", pin: "" }); }} className="gap-1.5">
              <Plus className="w-4 h-4" /> Add Staff
            </Button>
          </div>
          {showStaffForm && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold">{editingStaffId ? "Edit Staff" : "Add New Staff"}</h2>
                <button onClick={() => { setShowStaffForm(false); setEditingStaffId(null); }}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <form onSubmit={handleStaffSubmit} className="space-y-4">
                <div><Label>Name</Label><Input value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="Enter name" required className="bg-secondary mt-1" /></div>
                <div>
                  <Label>Role</Label>
                  <Select value={staffForm.role} onValueChange={(v) => setStaffForm({ ...staffForm, role: v })}>
                    <SelectTrigger className="bg-secondary mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="server">Server</SelectItem><SelectItem value="manager">Manager</SelectItem></SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>4-Digit PIN</Label>
                  <button type="button" onClick={() => setShowStaffPinKeypad(true)}
                    className="mt-1 w-full text-center text-2xl tracking-[0.5em] font-mono bg-secondary rounded-lg py-3 border border-border hover:border-primary/40">
                    {staffForm.pin ? "••••" : "Tap to set PIN"}
                  </button>
                </div>
                <Button type="submit" className="w-full gap-1.5"><Check className="w-4 h-4" /> {editingStaffId ? "Update" : "Add Staff Member"}</Button>
              </form>
            </div>
          )}
          {staffLoading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : staff.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground"><User className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No staff members yet</p></div>
          ) : (
            <div className="space-y-2">
              {staff.map((s) => (
                <div key={s.id} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${s.role === "manager" ? "bg-accent/10" : "bg-primary/10"}`}>
                      {s.role === "manager" ? <Shield className="w-5 h-5 text-accent" /> : <User className="w-5 h-5 text-primary" />}
                    </div>
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-[10px] capitalize h-5">{s.role}</Badge>
                        <span className="text-[10px] text-muted-foreground font-mono">PIN: {s.pin}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingStaffId(s.id); setStaffForm({ name: s.name, role: s.role, pin: s.pin }); setShowStaffForm(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteStaffMutation.mutate(s.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VOID TAB */}
      {activeTab === "tickets" && (
        <div className="h-[calc(100vh-125px)] bg-white">
          <TicketsTable orders={[...allOrders].sort((a, b) => (b.order_number || 0) - (a.order_number || 0))} />
        </div>
      )}
      {activeTab === "void" && <VoidTicket />}

      {/* SETTINGS TAB */}
      {activeTab === "settings" && (
        <div className="max-w-md mx-auto p-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 mb-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                <Receipt className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h2 className="font-heading font-bold">Next Check Number</h2>
                <p className="text-xs text-muted-foreground">Check numbers keep counting from day to day and wrap back to 1 after {MAX_CHECK}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="number" min="1" max={MAX_CHECK} value={nextCheck}
                onChange={(e) => { setNextCheckState(e.target.value); setNextCheckSaved(false); }}
                className="flex-1 h-12 rounded-lg border border-border bg-background px-3 text-lg font-bold tabular-nums"
              />
              <Button className="h-12 px-6" onClick={() => { setNextCheckState(String(setNextCheck(nextCheck))); setNextCheckSaved(true); }}>Save</Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {nextCheckSaved ? "Saved. The next ticket will use this number." : "The next ticket placed gets this number."}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 mb-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                <Printer className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h2 className="font-heading font-bold">Receipts on Place Order</h2>
                <p className="text-xs text-muted-foreground">How many copies print the first time an order is placed</p>
              </div>
            </div>
            <div className="flex gap-2">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => { setPrintCopies(n); setPrintCopiesState(n); }}
                  className={`flex-1 h-12 rounded-lg text-lg font-bold transition-all ${
                    printCopies === n ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {printCopies === 0 ? "Nothing prints when an order is placed." : `${printCopies} ${printCopies === 1 ? "copy" : "copies"} will print. Reprints always print one.`}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                <KeyRound className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h2 className="font-heading font-bold">Change Manager PIN</h2>
                <p className="text-xs text-muted-foreground">Update the PIN used to access this dashboard</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label>Current PIN</Label>
                <button onClick={() => setShowChangePinKeypad("current")}
                  className="mt-1 w-full text-center text-xl tracking-[0.5em] font-mono bg-secondary rounded-lg py-2 border border-border hover:border-primary/40">
                  {currentPinInput ? "••••" : "Tap to enter"}
                </button>
              </div>
              <div>
                <Label>New PIN</Label>
                <button onClick={() => setShowChangePinKeypad("new")}
                  className="mt-1 w-full text-center text-xl tracking-[0.5em] font-mono bg-secondary rounded-lg py-2 border border-border hover:border-primary/40">
                  {newPinInput ? "••••" : "Tap to enter"}
                </button>
              </div>
              <div>
                <Label>Confirm New PIN</Label>
                <button onClick={() => setShowChangePinKeypad("confirm")}
                  className="mt-1 w-full text-center text-xl tracking-[0.5em] font-mono bg-secondary rounded-lg py-2 border border-border hover:border-primary/40">
                  {confirmPinInput ? "••••" : "Tap to enter"}
                </button>
              </div>
              {pinChangeError && <p className="text-destructive text-sm">{pinChangeError}</p>}
              <Button onClick={handlePinChange} className="w-full gap-2"><Check className="w-4 h-4" /> Update PIN</Button>
            </div>
          </div>
        </div>
      )}

      {editingOrder && (
        <EditOrderModal
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["table_orders"] });
            setEditingOrder(null);
          }}
        />
      )}

      {closingGC && (
        <CloseGiftCardModal card={closingGC} onConfirm={confirmCloseGC} onCancel={() => setClosingGC(null)} />
      )}

      {paidOrder && <PaidModal order={paidOrder} onClose={() => setPaidOrder(null)} />}

      {payingOrder && (
        <PaymentModal
          title={`Order #${payingOrder.order_number}`}
          order={payingOrder}
          onClose={() => setPayingOrder(null)}
          onDone={async () => {
            const paid = payingOrder;
            queryClient.invalidateQueries({ queryKey: ["all_orders_sales"] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["table_orders"] });
            setPayingOrder(null);
            try { // paying prints the receipt
              const fresh = (await base44.entities.Order.get(paid.id)) || { ...paid, status: "completed" };
              printAfterPaying(fresh); // one check, unless it was already printed
              setPaidOrder(fresh);
            } catch (e) { /* printing must never stop a payment */ }
          }}
        />
      )}

      {/* KEYPADS */}
      {showStaffPinKeypad && (
        <NumericKeypadModal title="Set Staff PIN" mode="pin" maxDigits={4}
          onConfirm={(val) => { setStaffForm(f => ({ ...f, pin: String(val) })); setShowStaffPinKeypad(false); }}
          onClose={() => setShowStaffPinKeypad(false)} />
      )}
      {showChangePinKeypad && (
        <NumericKeypadModal
          title={showChangePinKeypad === "current" ? "Current PIN" : showChangePinKeypad === "new" ? "New PIN" : "Confirm New PIN"}
          mode="pin" maxDigits={4}
          onConfirm={(val) => {
            if (showChangePinKeypad === "current") setCurrentPinInput(String(val));
            if (showChangePinKeypad === "new") setNewPinInput(String(val));
            if (showChangePinKeypad === "confirm") setConfirmPinInput(String(val));
            setPinChangeError(""); setShowChangePinKeypad(null);
          }}
          onClose={() => setShowChangePinKeypad(null)} />
      )}
      {showEndShiftKeypad && (
        <NumericKeypadModal title="End of Shift" subtitle="How much money is in the register now?" mode="price" maxDigits={8}
          onConfirm={handleEndShift}
          onClose={() => setShowEndShiftKeypad(false)} />
      )}
      {showGCAmountKeypad && (
        <NumericKeypadModal title="Gift Card Amount" mode="price" maxDigits={6}
          onConfirm={(val) => { setGcForm(f => ({ ...f, amount: String(val) })); setShowGCAmountKeypad(false); }}
          onClose={() => setShowGCAmountKeypad(false)} />
      )}
      {showEditBalanceKeypad && editingGC && (
        <NumericKeypadModal title={`Update Balance`} subtitle={`${cardLabel(editingGC)} ${editingGC.cardNumber} — Current: $${editingGC.remainingBalance.toFixed(2)}`} mode="price" maxDigits={6}
          onConfirm={handleUpdateBalance}
          onClose={() => { setShowEditBalanceKeypad(false); setEditingGC(null); }} />
      )}
    </div>
  );
}
