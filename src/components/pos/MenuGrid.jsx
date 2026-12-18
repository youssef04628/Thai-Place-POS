import React, { useState } from "react";
import { usePOS } from "@/contexts/POSContext";
import { DollarSign } from "lucide-react";
import { MENU_ITEMS, MENU_CATEGORIES, mergeIceCream } from "@/Data/Menu";
import { tileColor, groupColor } from "@/lib/categoryColors";

const CUSTOM_MENU_KEY = "thaiplace_custom_menu";

// One-time update for menus the manager already saved: Mixed Vegetables (#43) now asks for a protein
// like the other stir fries. Runs once, so a manager can still change it later.
function upgradeSavedMenu() {
  const FLAG = "thaiplace_upgrade_mixedveg";
  try {
    if (localStorage.getItem(FLAG)) return;
    const saved = localStorage.getItem(CUSTOM_MENU_KEY);
    if (saved) {
      const list = JSON.parse(saved);
      if (Array.isArray(list)) {
        let changed = false;
        const next = list.map((i) => {
          if (String(i.num) === "43" && /mixed veg/i.test(i.name || "") && !i.hasProtein) {
            changed = true;
            const { price, ...rest } = i; // the price now comes from the protein picked
            return { ...rest, hasProtein: true };
          }
          return i;
        });
        if (changed) localStorage.setItem(CUSTOM_MENU_KEY, JSON.stringify(next));
      }
    }
    localStorage.setItem(FLAG, "1");
  } catch { /* leave the menu as it is */ }
}

function loadMenuItems() {
  upgradeSavedMenu();
  try {
    const saved = localStorage.getItem(CUSTOM_MENU_KEY);
    // Curries now live in the combined Noodles, Curries & Pho category
    if (saved) return mergeIceCream(JSON.parse(saved)).map((i) => (i.category === "curries" ? { ...i, category: "noodles" } : i.category === "duck" ? { ...i, category: "seafood" } : i));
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
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onClose(); }}>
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

// True for every dish that needs a protein picked, whether it is set up with
// the protein list (hasProtein) or with its own options like Chicken / Pork / Shrimp.
const PROTEIN_WORDS = /\b(chicken|pork|beef|shrimp|prawn|tofu|duck|squid|seafood|fish|salmon|crab|lamb|veggie|vegetable|combo|steak|scallop|egg)\b/i;
export function needsProtein(item) {
  if (item.hasProtein) return true;
  if (!item.options || !item.options.length) return false;
  const hits = item.options.filter((o) => PROTEIN_WORDS.test(String(o.label || ""))).length;
  return hits >= 2; // most of the options are proteins
}

// Orders dishes by their menu number: 2, 10, 15, 15a, 16 ...
// Special buttons (no menu number) always go after the last numbered item; they stay in the order they were added.
const isSpecial = (i) => !!i.special || !/^\d/.test(String(i.num ?? "").trim());
function byMenuNumber(a, b) {
  const sa = isSpecial(a), sb = isSpecial(b);
  if (sa || sb) return sa === sb ? 0 : sa ? 1 : -1;
  const pa = String(a.num).match(/^(\d+)(.*)$/) || [];
  const pb = String(b.num).match(/^(\d+)(.*)$/) || [];
  const na = parseInt(pa[1], 10), nb = parseInt(pb[1], 10);
  if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
  return String(pa[2] || a.num).localeCompare(String(pb[2] || b.num));
}

// Extra side buttons at the end of some groups, like the old register
const QUICK_ADDS = {
  noodles: [["Add RICE", "Extra Side of Rice", 2.0], ["Add NOODLES", "Extra Side of Noodles", 3.0]],
  stir_fries: [["Add RICE", "Extra Side of Rice", 2.0]],
  seafood: [["Add RICE", "Extra Side of Rice", 2.0]],
};

// Fits every button of a category on screen with no scrolling.
// It measures the space it has, then picks how many buttons go on a row (6 like the old register, more when a
// category has a lot of items) and how tall each one is, so all the rows fit. Text gets a little smaller as
// buttons get smaller. Only if a category is huge (more than 10 rows of 10) does it fall back to scrolling.
const GAP = 8;           // px between buttons
const MAX_TILE_H = 110;  // buttons never get taller than this
const MIN_TILE_H = 56;   // ...or shorter than this (still easy to press)

function pickLayout(count, width, height) {
  if (!count || !width || !height) return { cols: 6, tileH: 88 };
  for (let cols = 6; cols <= 10; cols++) {
    const rows = Math.ceil(count / cols);
    const tileH = Math.floor((height - GAP * (rows - 1)) / rows);
    const tileW = (width - GAP * (cols - 1)) / cols;
    if (tileH >= MIN_TILE_H && tileW >= 80) return { cols, tileH: Math.min(tileH, MAX_TILE_H) };
  }
  return { cols: 10, tileH: MIN_TILE_H }; // too many to fit: scrolls
}

export default function MenuGrid({ category, onItemSelect, onQuickAdd }) {
  const [allItems] = React.useState(loadMenuItems); // read the menu once, not on every redraw
  const items = React.useMemo(
    () => allItems.filter((i) => i.category === category).sort(byMenuNumber),
    [allItems, category]
  );
  const quick = onQuickAdd ? QUICK_ADDS[category] || [] : [];

  // measure the space available
  const boxRef = React.useRef(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const count = items.length + quick.length;
  const { cols, tileH } = pickLayout(count, size.w, size.h);
  const small = tileH < 76 || cols > 7;
  const tileStyle = { width: `calc((100% - ${GAP * (cols - 1)}px) / ${cols})`, height: tileH };

  return (
    <div ref={boxRef} style={{ height: "100%", width: "100%", overflowY: "auto" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "flex-start", gap: GAP }}>
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onItemSelect(item)}
            style={{ ...tileStyle, backgroundColor: tileColor(item) }}
            className="rounded-md px-1.5 py-1 flex flex-col items-center justify-center text-center text-white shadow-md ring-1 ring-inset ring-white/25 border-b-4 border-black/20 overflow-hidden active:brightness-90 touch-manipulation"
          >
            <span className={`${small ? "text-[12px]" : "text-[15px]"} font-bold uppercase leading-tight`}>
              {isSpecial(item) ? "" : `${item.num}. `}{item.name}
            </span>
            {needsProtein(item) && !small && (
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-white/80">Choose Protein</span>
            )}
          </button>
        ))}
        {quick.map(([label, name, price]) => (
          <button
            key={label}
            onClick={() => onQuickAdd(name, price)}
            style={{ ...tileStyle, backgroundColor: "#8FA3C7" }}
            className={`rounded-md ring-1 ring-inset ring-white/25 border-b-4 border-black/20 shadow-md px-1.5 py-1 flex items-center justify-center text-center text-white ${small ? "text-[12px]" : "text-[14px]"} font-semibold overflow-hidden active:brightness-90 touch-manipulation`}
          >
            {label} (+${price.toFixed(2)})
          </button>
        ))}
      </div>
    </div>
  );
}

export { MiscModal };
