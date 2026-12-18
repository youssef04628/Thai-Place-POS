// @ts-nocheck
import React, { useState } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { PROTEIN_OPTIONS, EXTRA_PROTEIN_OPTIONS, SPICE_LEVELS } from "@/Data/Menu";
import { Button } from "@/components/ui/button";
import { X, Plus, Minus, Calculator } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";
import { needsProtein } from "@/components/pos/MenuGrid";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";

const PROTEIN_PRICES_KEY = "thaiplace_protein_prices";
const EXTRA_PRICES_KEY = "thaiplace_extra_prices";

// Saved list wins. Built-in options that are missing from it still show up (so new built-ins appear), except ones the manager removed or renamed.
function mergeOptions(saved, defaults, removedKey) {
  let removed = [];
  try { removed = JSON.parse(localStorage.getItem(removedKey) || "[]") || []; } catch { removed = []; }
  const base = Array.isArray(saved) ? saved : defaults;
  const have = new Set(base.map((o) => o.label));
  return [...base, ...defaults.filter((o) => !have.has(o.label) && !removed.includes(o.label))];
}
function loadProteinOptions() {
  try { const s = localStorage.getItem(PROTEIN_PRICES_KEY); return mergeOptions(s ? JSON.parse(s) : null, PROTEIN_OPTIONS, "thaiplace_protein_removed"); } catch { return PROTEIN_OPTIONS; }
}
function loadExtraOptions() {
  try { const s = localStorage.getItem(EXTRA_PRICES_KEY); return mergeOptions(s ? JSON.parse(s) : null, EXTRA_PROTEIN_OPTIONS, "thaiplace_extra_removed"); } catch { return EXTRA_PROTEIN_OPTIONS; }
}

// The vegetables we have. Each one added costs $1.00. "Any Vegetable" is for when the customer doesn't mind which.
const VEGETABLES = ["Snow Peas", "Carrots", "Broccoli", "Onion", "Baby Corn", "Potatoes", "Bamboo Shoots", "Any Vegetable"];
const VEG_PRICE = 1;

export default function ItemCustomizer({ item, onClose }) {
  const { addToCart } = usePOS();
  const [protein, setProtein] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [spice, setSpice] = useState(null);
  const [extras, setExtras] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [manualPrice, setManualPrice] = useState(0);
  const [showKeypad, setShowKeypad] = useState(!!item.customPrice);

  const proteinOptions = loadProteinOptions();
  const extraOptions = loadExtraOptions();

  const toggleExtra = (extra) => {
    setExtras((prev) =>
      prev.find((e) => e.label === extra.label) ? prev.filter((e) => e.label !== extra.label) : [...prev, extra]
    );
  };

  const calculatePrice = () => {
    let base = 0;
    if (item.customPrice) {
      base = manualPrice || 0;
    } else if (item.hasProtein && protein) {
      base = protein.price;
    } else if (item.options && selectedOption) {
      base = selectedOption.price > 0 ? selectedOption.price : (item.price || 0);
    } else {
      base = item.price || 0;
    }
    return base + extras.reduce((s, e) => s + e.price, 0);
  };

  const handleAdd = () => {
    if (item.hasProtein && !protein) return;
    if (item.options && !selectedOption && !item.price && !item.customPrice) return;
    if (item.customPrice && manualPrice <= 0) return;
    const unitPrice = calculatePrice();
    addToCart({
      menu_number: item.num,
      name: item.name,
      protein: protein?.label || "",
      option: selectedOption?.label || "",
      spice_level: spice || "",
      extras: extras.map((e) => e.label),
      special_notes: "",
      quantity,
      unit_price: unitPrice,
      total_price: unitPrice * quantity,
    });
    onClose();
  };

  const unitPrice = calculatePrice();

  // One group at a time (tabs), so nothing needs scrolling
  const isVegExtra = (e) => VEGETABLES.some((v) => e.label === `Add ${v}`);
  const vegCount = extras.filter(isVegExtra).length;
  const otherExtraCount = extras.length - vegCount;
  const needsProteinPick = item.hasProtein && !protein;
  const needsOptionPick = item.options && !selectedOption && !item.price && !item.customPrice;
  const needsPrice = item.customPrice && manualPrice <= 0;
  const tabs = [
    item.customPrice && { id: "price", label: "Price", hint: manualPrice > 0 ? `$${manualPrice.toFixed(2)}` : "", need: needsPrice },
    item.hasProtein && { id: "protein", label: "Protein & Extras", hint: [protein?.label, otherExtraCount ? `+${otherExtraCount} extra${otherExtraCount > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · "), need: needsProteinPick },
    item.options && {
      id: "option",
      label: !item.hasProtein && needsProtein(item) ? "Protein & Extras" : needsProtein(item) ? "Protein" : "Option",
      hint: [selectedOption?.label, !item.hasProtein && needsProtein(item) && otherExtraCount ? `+${otherExtraCount} extra${otherExtraCount > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · "),
      need: needsOptionPick,
    },
    (item.hasProtein || (item.options && needsProtein(item))) && { id: "veg", label: "Vegetables", hint: vegCount ? `${vegCount} (+$${(vegCount * VEG_PRICE).toFixed(2)})` : "" },
    item.hasSpice && { id: "spice", label: "Spice", hint: spice || "" },
  ].filter(Boolean);
  const [tab, setTab] = useState(null);
  const active = tabs.find((t) => t.id === tab) ? tab : tabs[0]?.id;

  const qtyBox = (
    <div className="flex items-center gap-2 bg-secondary rounded-lg px-1 shrink-0">
      <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="p-3 hover:text-primary"><Minus className="w-5 h-5" /></button>
      <span className="text-xl font-bold w-8 text-center">{quantity}</span>
      <button onClick={() => setQuantity(quantity + 1)} className="p-3 hover:text-primary"><Plus className="w-5 h-5" /></button>
    </div>
  );

  const choiceBtn = (on, cls = "") =>
    `rounded-xl font-semibold transition-all ${on ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"} ${cls}`;

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="bg-card border border-border rounded-xl w-full max-w-4xl max-h-[95vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-3 border-b border-border shrink-0">
          <div>
            {item.num ? <span className="text-xs text-muted-foreground font-mono">#{item.num}</span> : null}
            <h2 className="text-lg font-heading font-semibold">{item.name}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary"><X className="w-5 h-5" /></button>
        </div>

        {tabs.length > 1 && (
          <div className="flex gap-1.5 p-2 border-b border-border bg-secondary/40 shrink-0 flex-wrap">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all border-2 ${
                  active === t.id ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary/40"
                }`}>
                {t.label}{t.need && <span className="text-destructive ml-0.5">*</span>}
                {t.hint && <span className={`block text-[10px] font-normal ${active === t.id ? "opacity-90" : "text-muted-foreground"}`}>{t.hint}</span>}
              </button>
            ))}
          </div>
        )}

        <ScrollPane className="flex-1 min-h-0" innerClassName="p-3">
          {active === "price" && (
            <div>
              <h3 className="text-sm font-semibold mb-2 text-accent">Price *</h3>
              <button onClick={() => setShowKeypad(true)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-secondary border border-border hover:border-primary/40 transition-all">
                <span className="text-2xl font-bold font-mono">
                  {manualPrice > 0 ? `$${manualPrice.toFixed(2)}` : "Tap to enter price"}
                </span>
                <Calculator className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
          )}

          {active === "protein" && (
            <div className="space-y-2">
              <div className="grid grid-cols-5 gap-1.5">
                {proteinOptions.map((p) => (
                  <button key={p.label} onClick={() => setProtein(p)} className={choiceBtn(protein?.label === p.label, "px-2 py-3 text-base")}>
                    {p.label}
                    <span className="block text-xs opacity-70">${p.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
              <h3 className="text-sm font-semibold pt-1">Extras</h3>
              <div className="grid grid-cols-5 gap-1.5">
                {extraOptions.map((e) => (
                  <button key={e.label} onClick={() => toggleExtra(e)}
                    className={`px-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${extras.find((x) => x.label === e.label) ? "bg-accent text-accent-foreground" : "bg-secondary hover:bg-secondary/80"}`}>
                    {e.label}
                    <span className="block text-[11px] opacity-70">+${e.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {active === "option" && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 lg:grid-cols-4 gap-2">
                {item.options.map((opt) => (
                  <button key={opt.label} onClick={() => setSelectedOption(opt)} className={choiceBtn(selectedOption?.label === opt.label, "px-3 py-4 text-sm")}>
                    {opt.label}
                    {opt.price > 0 && <span className="block text-[11px] opacity-70">${opt.price.toFixed(2)}</span>}
                  </button>
                ))}
              </div>
              {/* Soups and other dishes whose choices are proteins: extras right underneath, same as "Protein & Extras" */}
              {!item.hasProtein && needsProtein(item) && (
                <>
                  <h3 className="text-sm font-semibold pt-1">Extras</h3>
                  <div className="grid grid-cols-5 gap-1.5">
                    {extraOptions.map((e) => (
                      <button key={e.label} onClick={() => toggleExtra(e)}
                        className={`px-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${extras.find((x) => x.label === e.label) ? "bg-accent text-accent-foreground" : "bg-secondary hover:bg-secondary/80"}`}>
                        {e.label}
                        <span className="block text-[11px] opacity-70">+${e.price.toFixed(2)}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {active === "veg" && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Tap any vegetables to add. Each one is +${VEG_PRICE.toFixed(2)}.</p>
              <div className="grid grid-cols-4 lg:grid-cols-5 gap-2">
                {VEGETABLES.map((v) => {
                  const veg = { label: `Add ${v}`, price: VEG_PRICE };
                  const on = !!extras.find((x) => x.label === veg.label);
                  return (
                    <button key={v} onClick={() => toggleExtra(veg)}
                      className={`px-2 py-5 rounded-xl text-base font-semibold transition-all ${on ? "bg-accent text-accent-foreground" : "bg-secondary hover:bg-secondary/80"}`}>
                      {v}
                      <span className="block text-xs opacity-70">+${VEG_PRICE.toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {active === "spice" && (
            <div className="grid grid-cols-4 gap-2">
              {SPICE_LEVELS.map((sp) => (
                <button key={sp} onClick={() => setSpice(spice === sp ? null : sp)}
                  className={`px-2 py-6 rounded-xl text-base font-semibold transition-all ${spice === sp ? "bg-destructive/80 text-white" : "bg-secondary hover:bg-secondary/80"}`}>
                  {sp}
                </button>
              ))}
            </div>
          )}

          {tabs.length === 0 && (
            <p className="text-center text-muted-foreground py-6">No choices for this item. Set the quantity and add it.</p>
          )}
        </ScrollPane>

        <div className="p-3 border-t border-border shrink-0 bg-card flex items-center gap-3">
          {qtyBox}
          <Button onClick={handleAdd}
            disabled={needsProteinPick || needsOptionPick || needsPrice}
            className="flex-1 h-14 text-lg font-semibold bg-primary hover:bg-primary/90">
            Add to Order — ${(unitPrice * quantity).toFixed(2)}
          </Button>
        </div>
      </div>

      {showKeypad && (
        <NumericKeypadModal title="Enter Price" subtitle={item.name} mode="price"
          onConfirm={(val) => { setManualPrice(val); setShowKeypad(false); }}
          onClose={() => setShowKeypad(false)} />
      )}

    </div>
  );
}
