import React, { useState } from "react";
import { usePOS } from "@/contexts/POSContext";
import { DollarSign } from "lucide-react";
import { MENU_ITEMS } from "@/Data/Menu";

const CUSTOM_MENU_KEY = "thaiplace_custom_menu";

function loadMenuItems() {
  try {
    const saved = localStorage.getItem(CUSTOM_MENU_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return MENU_ITEMS;
}

function MiscModal({ onClose }) {
  const { addToCart } = usePOS();
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");

  const handleAdd = () => {
    if (!description || !price || isNaN(parseFloat(price))) return;
    addToCart({
      menu_number: "MISC",
      name: description,
      protein: "",
      option: "",
      spice_level: "",
      extras: [],
      special_notes: "",
      quantity: 1,
      unit_price: parseFloat(price),
      total_price: parseFloat(price),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-xl w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-heading font-semibold mb-4">Misc Charge</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium">Description</label>
            <input
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="e.g. Extra sauce, Split plate..."
              className="mt-1 w-full rounded-lg bg-secondary border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Price ($)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="0.00"
              min="0"
              step="0.50"
              className="mt-1 w-full rounded-lg bg-secondary border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg bg-secondary text-sm font-medium hover:bg-secondary/80">Cancel</button>
          <button
            onClick={handleAdd}
            disabled={!description || !price}
            className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            Add to Order
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MenuGrid({ category, onItemSelect, onMiscClick }) {
  const items = loadMenuItems().filter((i) => i.category === category);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => onItemSelect(item)}
          className="group relative bg-card border border-border rounded-lg p-3 text-left hover:border-primary/50 hover:bg-primary/5 transition-all active:scale-[0.97]"
        >
          <div className="flex items-start justify-between gap-1">
            <span className="text-[11px] font-mono text-muted-foreground">#{item.num}</span>
            {item.price && (
              <span className="text-xs font-semibold text-accent">${parseFloat(item.price).toFixed(2)}</span>
            )}
          </div>
          <p className="text-sm font-medium mt-1 leading-tight">{item.name}</p>
          {item.hasProtein && (
            <span className="inline-block mt-1.5 text-[10px] text-primary/70 bg-primary/10 px-1.5 py-0.5 rounded">
              Choose Protein
            </span>
          )}
          {item.options && (
            <span className="inline-block mt-1.5 text-[10px] text-accent/80 bg-accent/10 px-1.5 py-0.5 rounded">
              Has Options
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export { MiscModal };
