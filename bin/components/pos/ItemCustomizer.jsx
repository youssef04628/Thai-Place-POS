import React, { useState } from "react";
import { PROTEIN_OPTIONS, EXTRA_PROTEIN_OPTIONS, SPICE_LEVELS } from "@/Data/Menu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { X, Plus, Minus } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";

const PROTEIN_PRICES_KEY = "thaiplace_protein_prices";
const EXTRA_PRICES_KEY = "thaiplace_extra_prices";

function loadProteinOptions() {
  try {
    const saved = localStorage.getItem(PROTEIN_PRICES_KEY);
    return saved ? JSON.parse(saved) : PROTEIN_OPTIONS;
  } catch { return PROTEIN_OPTIONS; }
}

function loadExtraOptions() {
  try {
    const saved = localStorage.getItem(EXTRA_PRICES_KEY);
    return saved ? JSON.parse(saved) : EXTRA_PROTEIN_OPTIONS;
  } catch { return EXTRA_PROTEIN_OPTIONS; }
}

export default function ItemCustomizer({ item, onClose }) {
  const { addToCart } = usePOS();
  const [protein, setProtein] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [spice, setSpice] = useState(null);
  const [extras, setExtras] = useState([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);

  const proteinOptions = loadProteinOptions();
  const extraOptions = loadExtraOptions();

  const toggleExtra = (extra) => {
    setExtras((prev) =>
      prev.find((e) => e.label === extra.label)
        ? prev.filter((e) => e.label !== extra.label)
        : [...prev, extra]
    );
  };

  const calculatePrice = () => {
    let base = 0;
    if (item.hasProtein && protein) {
      base = protein.price;
    } else if (item.options && selectedOption) {
      base = selectedOption.price > 0 ? selectedOption.price : (item.price || 0);
    } else {
      base = item.price || 0;
    }
    const extrasTotal = extras.reduce((s, e) => s + e.price, 0);
    return base + extrasTotal;
  };

  const handleAdd = () => {
    if (item.hasProtein && !protein) return;
    if (item.options && !selectedOption && !item.price) return;

    const unitPrice = calculatePrice();
    const cartItem = {
      menu_number: item.num,
      name: item.name,
      protein: protein?.label || "",
      option: selectedOption?.label || "",
      spice_level: spice || "",
      extras: extras.map((e) => e.label),
      special_notes: notes,
      quantity,
      unit_price: unitPrice,
      total_price: unitPrice * quantity,
    };
    addToCart(cartItem);
    onClose();
  };

  const unitPrice = calculatePrice();
  const needsProtein = item.hasProtein && !protein;
  const needsOption = item.options && !selectedOption && !item.price;

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div>
            <span className="text-xs text-muted-foreground font-mono">#{item.num}</span>
            <h2 className="text-lg font-heading font-semibold">{item.name}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          {/* Protein Selection */}
          {item.hasProtein && (
            <div>
              <h3 className="text-sm font-semibold mb-2 text-accent">Choose Protein *</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {proteinOptions.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => setProtein(p)}
                    className={`px-2 py-2 rounded-lg text-xs font-medium transition-all ${
                      protein?.label === p.label
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary hover:bg-secondary/80"
                    }`}
                  >
                    {p.label}
                    <span className="block text-[10px] opacity-70">${p.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Options Selection */}
          {item.options && (
            <div>
              <h3 className="text-sm font-semibold mb-2 text-accent">
                Choose Option {!item.price && "*"}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {item.options.map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => setSelectedOption(opt)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      selectedOption?.label === opt.label
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary hover:bg-secondary/80"
                    }`}
                  >
                    {opt.label}
                    {opt.price > 0 && (
                      <span className="block text-[10px] opacity-70">${opt.price.toFixed(2)}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Spice Level */}
          {item.hasSpice && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Spice Level</h3>
              <div className="flex gap-1.5">
                {SPICE_LEVELS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSpice(spice === s ? null : s)}
                    className={`flex-1 px-2 py-2 rounded-lg text-xs font-medium transition-all ${
                      spice === s
                        ? "bg-destructive/80 text-white"
                        : "bg-secondary hover:bg-secondary/80"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Extra Proteins */}
          {item.hasProtein && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Extras</h3>
              <div className="grid grid-cols-3 gap-1.5">
                {extraOptions.map((e) => (
                  <button
                    key={e.label}
                    onClick={() => toggleExtra(e)}
                    className={`px-2 py-2 rounded-lg text-xs font-medium transition-all ${
                      extras.find((x) => x.label === e.label)
                        ? "bg-accent text-accent-foreground"
                        : "bg-secondary hover:bg-secondary/80"
                    }`}
                  >
                    {e.label}
                    <span className="block text-[10px] opacity-70">+${e.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Special Notes */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Special Notes</h3>
            <Textarea
              placeholder="No peanuts, extra spicy, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-16 bg-secondary border-border text-sm"
            />
          </div>

          {/* Quantity */}
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Quantity</h3>
            <div className="flex items-center gap-3 bg-secondary rounded-lg px-1">
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="p-2 hover:text-primary">
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-lg font-bold w-8 text-center">{quantity}</span>
              <button onClick={() => setQuantity(quantity + 1)} className="p-2 hover:text-primary">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border">
          <Button
            onClick={handleAdd}
            disabled={needsProtein || needsOption}
            className="w-full h-12 text-base font-semibold bg-primary hover:bg-primary/90"
          >
            Add to Order — ${(unitPrice * quantity).toFixed(2)}
          </Button>
        </div>
      </div>
    </div>
  );
}
