import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Lock, Plus, Trash2, Edit2, X, Check, User, Shield, DollarSign, UtensilsCrossed, KeyRound } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { MENU_ITEMS, PROTEIN_OPTIONS, EXTRA_PROTEIN_OPTIONS } from "@/Data/Menu";

const CUSTOM_MENU_KEY = "thaiplace_custom_menu";
const PROTEIN_PRICES_KEY = "thaiplace_protein_prices";
const EXTRA_PRICES_KEY = "thaiplace_extra_prices";
const MANAGER_PIN_KEY = "thaiplace_manager_pin";
const DEFAULT_PIN = "9943";

function getManagerPin() {
  return localStorage.getItem(MANAGER_PIN_KEY) || DEFAULT_PIN;
}
function loadCustomMenu() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_MENU_KEY) || "null") || MENU_ITEMS; } catch { return MENU_ITEMS; }
}
function saveCustomMenu(items) { localStorage.setItem(CUSTOM_MENU_KEY, JSON.stringify(items)); }
function loadProteinPrices() {
  try { return JSON.parse(localStorage.getItem(PROTEIN_PRICES_KEY) || "null") || PROTEIN_OPTIONS; } catch { return PROTEIN_OPTIONS; }
}
function saveProteinPrices(items) { localStorage.setItem(PROTEIN_PRICES_KEY, JSON.stringify(items)); }
function loadExtraPrices() {
  try { return JSON.parse(localStorage.getItem(EXTRA_PRICES_KEY) || "null") || EXTRA_PROTEIN_OPTIONS; } catch { return EXTRA_PROTEIN_OPTIONS; }
}
function saveExtraPrices(items) { localStorage.setItem(EXTRA_PRICES_KEY, JSON.stringify(items)); }

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [activeTab, setActiveTab] = useState("menu");

  // Menu state
  const [menuItems, setMenuItems] = useState(loadCustomMenu);
  const [editingItem, setEditingItem] = useState(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({ num: "", name: "", price: "", category: "appetizers", hasProtein: false, hasSpice: false });
  const [menuSearch, setMenuSearch] = useState("");
  const [menuCategory, setMenuCategory] = useState("all");

  // Pricing state
  const [proteinPrices, setProteinPrices] = useState(loadProteinPrices);
  const [extraPrices, setExtraPrices] = useState(loadExtraPrices);
  const [editingProtein, setEditingProtein] = useState(null);
  const [editingExtra, setEditingExtra] = useState(null);
  const [proteinEditVal, setProteinEditVal] = useState("");
  const [extraEditVal, setExtraEditVal] = useState("");

  // Staff state
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState({ name: "", role: "server", pin: "" });

  // PIN change state
  const [currentPinInput, setCurrentPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinChangeError, setPinChangeError] = useState("");

  const handlePinSubmit = () => {
    if (pinInput === getManagerPin()) { setAccessGranted(true); setPinError(false); }
    else { setPinError(true); setPinInput(""); }
  };

  const handlePinChange = () => {
    if (currentPinInput !== getManagerPin()) { setPinChangeError("Current PIN is incorrect."); return; }
    if (newPinInput.length !== 4) { setPinChangeError("New PIN must be 4 digits."); return; }
    if (newPinInput !== confirmPinInput) { setPinChangeError("PINs do not match."); return; }
    localStorage.setItem(MANAGER_PIN_KEY, newPinInput);
    setCurrentPinInput(""); setNewPinInput(""); setConfirmPinInput(""); setPinChangeError("");
    toast({ title: "Manager PIN updated successfully" });
  };

  // Menu functions
  const saveEditingItem = () => {
    const updated = menuItems.map(item => item.id === editingItem.id ? { ...editingItem, price: parseFloat(editingItem.price) } : item);
    setMenuItems(updated); saveCustomMenu(updated); setEditingItem(null);
    toast({ title: "Item updated" });
  };
  const deleteMenuItem = (id) => {
    const updated = menuItems.filter(item => item.id !== id);
    setMenuItems(updated); saveCustomMenu(updated);
    toast({ title: "Item removed" });
  };
  const addMenuItem = () => {
    if (!newItem.name || !newItem.price) { toast({ title: "Name and price required", variant: "destructive" }); return; }
    const item = { ...newItem, id: "custom_" + Date.now(), price: parseFloat(newItem.price) };
    const updated = [...menuItems, item];
    setMenuItems(updated); saveCustomMenu(updated);
    setNewItem({ num: "", name: "", price: "", category: "appetizers", hasProtein: false, hasSpice: false });
    setShowAddItem(false);
    toast({ title: "Item added" });
  };

  // Protein price functions
  const saveProteinPrice = (label) => {
    const updated = proteinPrices.map(p => p.label === label ? { ...p, price: parseFloat(proteinEditVal) } : p);
    setProteinPrices(updated); saveProteinPrices(updated); setEditingProtein(null);
    toast({ title: `${label} price updated` });
  };
  const saveExtraPrice = (label) => {
    const updated = extraPrices.map(p => p.label === label ? { ...p, price: parseFloat(extraEditVal) } : p);
    setExtraPrices(updated); saveExtraPrices(updated); setEditingExtra(null);
    toast({ title: `${label} price updated` });
  };

  // Staff
  const { data: staff = [], isLoading: staffLoading } = useQuery({
    queryKey: ["staff"],
    queryFn: () => base44.entities.Staff.list(),
    enabled: accessGranted && activeTab === "staff",
  });
  const createStaffMutation = useMutation({
    mutationFn: (data) => base44.entities.Staff.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] }); setShowStaffForm(false); setStaffForm({ name: "", role: "server", pin: "" }); toast({ title: "Staff added" }); },
  });
  const updateStaffMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Staff.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] }); setEditingStaffId(null); setStaffForm({ name: "", role: "server", pin: "" }); toast({ title: "Staff updated" }); },
  });
  const deleteStaffMutation = useMutation({
    mutationFn: (id) => base44.entities.Staff.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["staff"] }); toast({ title: "Staff removed" }); },
  });
  const handleStaffSubmit = (e) => {
    e.preventDefault();
    if (staffForm.pin.length !== 4) { toast({ title: "PIN must be 4 digits", variant: "destructive" }); return; }
    if (editingStaffId) updateStaffMutation.mutate({ id: editingStaffId, data: { ...staffForm, active: true } });
    else createStaffMutation.mutate({ ...staffForm, active: true });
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
        <div className="bg-card border border-border rounded-2xl p-8 w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Lock className="w-7 h-7 text-accent" />
            </div>
            <h2 className="text-xl font-heading font-bold">Manager Access</h2>
            <p className="text-sm text-muted-foreground mt-1">Enter manager PIN to continue</p>
          </div>
          <div className="space-y-4">
            <Input type="password" value={pinInput}
              onChange={(e) => { setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4)); setPinError(false); }}
              onKeyDown={(e) => e.key === "Enter" && handlePinSubmit()}
              placeholder="••••" maxLength={4}
              className={`text-center text-2xl tracking-[0.5em] font-mono bg-secondary ${pinError ? "border-destructive" : ""}`}
              autoFocus
            />
            {pinError && <p className="text-destructive text-sm text-center">Incorrect PIN. Try again.</p>}
            <Button onClick={handlePinSubmit} className="w-full">Unlock</Button>
            <Button variant="ghost" onClick={() => navigate("/")} className="w-full text-muted-foreground">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="text-xl font-heading font-bold">Manager Dashboard</h1>
        </div>
        <div className="flex gap-2 flex-wrap">
          {[
            { id: "menu", label: "Menu", icon: <UtensilsCrossed className="w-3.5 h-3.5" /> },
            { id: "pricing", label: "Pricing", icon: <DollarSign className="w-3.5 h-3.5" /> },
            { id: "staff", label: "Staff", icon: <User className="w-3.5 h-3.5" /> },
            { id: "settings", label: "Settings", icon: <KeyRound className="w-3.5 h-3.5" /> },
          ].map(tab => (
            <Button key={tab.id} variant={activeTab === tab.id ? "default" : "outline"} size="sm"
              onClick={() => setActiveTab(tab.id)} className="gap-1.5">
              {tab.icon} {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* MENU TAB */}
      {activeTab === "menu" && (
        <div className="max-w-3xl mx-auto p-6">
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
              <Button variant="outline" size="sm" onClick={() => { if(confirm("Reset menu to original?")) { localStorage.removeItem(CUSTOM_MENU_KEY); setMenuItems(MENU_ITEMS); toast({ title: "Menu reset" }); } }}>Reset</Button>
              <Button size="sm" onClick={() => setShowAddItem(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Add Item</Button>
            </div>
          </div>

          {showAddItem && (
            <div className="bg-card border border-border rounded-xl p-5 mb-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">Add New Menu Item</h3>
                <button onClick={() => setShowAddItem(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Item #</Label><Input value={newItem.num} onChange={(e) => setNewItem({ ...newItem, num: e.target.value })} className="bg-secondary mt-1" placeholder="65" /></div>
                <div><Label>Price ($)</Label><Input type="number" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} className="bg-secondary mt-1" placeholder="18.50" /></div>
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
                    <input type="checkbox" checked={newItem.hasSpice} onChange={(e) => setNewItem({ ...newItem, hasSpice: e.target.checked })} /> Has Spice
                  </label>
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
                      <span className="text-xs font-mono text-muted-foreground w-8">#{item.num}</span>
                      <div>
                        <p className="font-medium text-sm">{item.name}</p>
                        <div className="flex gap-1 mt-0.5">
                          <Badge variant="outline" className="text-[9px] h-4">{item.category}</Badge>
                          {item.hasProtein && <Badge variant="outline" className="text-[9px] h-4 border-primary/50 text-primary">protein</Badge>}
                          {item.hasSpice && <Badge variant="outline" className="text-[9px] h-4 border-destructive/50 text-destructive">spice</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-accent text-sm">{item.price ? `$${parseFloat(item.price).toFixed(2)}` : "varies"}</span>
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
                localStorage.removeItem(PROTEIN_PRICES_KEY); localStorage.removeItem(EXTRA_PRICES_KEY);
                setProteinPrices(PROTEIN_OPTIONS); setExtraPrices(EXTRA_PROTEIN_OPTIONS);
                toast({ title: "Prices reset" });
              }
            }}>Reset to Default</Button>
          </div>

          <h2 className="font-heading font-bold text-lg mb-3">Protein Prices</h2>
          <p className="text-xs text-muted-foreground mb-3">These prices appear in the POS when staff select a protein for curries, noodles, and stir fries.</p>
          <div className="space-y-2 mb-8">
            {proteinPrices.map((p) => (
              <div key={p.label} className="bg-card border border-border rounded-lg p-3 flex items-center justify-between">
                {editingProtein === p.label ? (
                  <div className="flex items-center gap-3 w-full">
                    <span className="font-medium text-sm flex-1">{p.label}</span>
                    <Input type="number" value={proteinEditVal} onChange={(e) => setProteinEditVal(e.target.value)} className="w-28 h-8 bg-secondary text-sm" step="0.50" autoFocus />
                    <Button size="sm" onClick={() => saveProteinPrice(p.label)} className="gap-1 h-8"><Check className="w-3 h-3" /> Save</Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingProtein(null)} className="h-8">Cancel</Button>
                  </div>
                ) : (
                  <>
                    <span className="font-medium text-sm">{p.label}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-accent">${p.price.toFixed(2)}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingProtein(p.label); setProteinEditVal(p.price.toString()); }}><Edit2 className="w-3 h-3" /></Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <h2 className="font-heading font-bold text-lg mb-3">Extra / Add-on Prices</h2>
          <p className="text-xs text-muted-foreground mb-3">These are the extra charges when staff add additional protein or vegetables to a dish.</p>
          <div className="space-y-2">
            {extraPrices.map((p) => (
              <div key={p.label} className="bg-card border border-border rounded-lg p-3 flex items-center justify-between">
                {editingExtra === p.label ? (
                  <div className="flex items-center gap-3 w-full">
                    <span className="font-medium text-sm flex-1">{p.label}</span>
                    <Input type="number" value={extraEditVal} onChange={(e) => setExtraEditVal(e.target.value)} className="w-28 h-8 bg-secondary text-sm" step="0.50" autoFocus />
                    <Button size="sm" onClick={() => saveExtraPrice(p.label)} className="gap-1 h-8"><Check className="w-3 h-3" /> Save</Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingExtra(null)} className="h-8">Cancel</Button>
                  </div>
                ) : (
                  <>
                    <span className="font-medium text-sm">{p.label}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-accent">+${p.price.toFixed(2)}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingExtra(p.label); setExtraEditVal(p.price.toString()); }}><Edit2 className="w-3 h-3" /></Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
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
            <div className="bg-card border border-border rounded-xl p-5 mb-6">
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
                <div><Label>4-Digit PIN</Label><Input value={staffForm.pin} onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="0000" maxLength={4} required className="bg-secondary mt-1 text-center text-2xl tracking-[0.5em] font-mono" /></div>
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

      {/* SETTINGS TAB */}
      {activeTab === "settings" && (
        <div className="max-w-md mx-auto p-6">
          <div className="bg-card border border-border rounded-xl p-6">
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
                <Input
                  type="password"
                  value={currentPinInput}
                  onChange={(e) => { setCurrentPinInput(e.target.value.replace(/\D/g, "").slice(0, 4)); setPinChangeError(""); }}
                  placeholder="••••"
                  maxLength={4}
                  className="mt-1 text-center text-xl tracking-[0.5em] font-mono bg-secondary"
                />
              </div>
              <div>
                <Label>New PIN</Label>
                <Input
                  type="password"
                  value={newPinInput}
                  onChange={(e) => { setNewPinInput(e.target.value.replace(/\D/g, "").slice(0, 4)); setPinChangeError(""); }}
                  placeholder="••••"
                  maxLength={4}
                  className="mt-1 text-center text-xl tracking-[0.5em] font-mono bg-secondary"
                />
              </div>
              <div>
                <Label>Confirm New PIN</Label>
                <Input
                  type="password"
                  value={confirmPinInput}
                  onChange={(e) => { setConfirmPinInput(e.target.value.replace(/\D/g, "").slice(0, 4)); setPinChangeError(""); }}
                  placeholder="••••"
                  maxLength={4}
                  className="mt-1 text-center text-xl tracking-[0.5em] font-mono bg-secondary"
                />
              </div>
              {pinChangeError && <p className="text-destructive text-sm">{pinChangeError}</p>}
              <Button onClick={handlePinChange} className="w-full gap-2">
                <Check className="w-4 h-4" /> Update PIN
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
