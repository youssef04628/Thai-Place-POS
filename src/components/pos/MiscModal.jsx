import { useState, useRef, useEffect } from "react";
import { usePOS } from "@/contexts/POSContext";
import { Button } from "@/components/ui/button";
import { X, Delete } from "lucide-react";

const ROWS = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["Z","X","C","V","B","N","M"],
];

// Misc charge: type a description and a price.
// The on-screen keys and the real keyboard both work at the same time; there is nothing to switch.
// Tap a box (or press Enter) to choose which box is being typed in. The number pad types into the selected box,
// so numbers can go in the description too. The letter keys always type the description.
export default function MiscModal({ onClose }) {
  const { addToCart } = usePOS();
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [field, setField] = useState("desc");
  const descRef = useRef(null);
  const priceRef = useRef(null);

  useEffect(() => { descRef.current?.focus(); }, []);

  const typePrice = (p, k) => {
    if (k === ".") return p.includes(".") ? p : (p || "0") + ".";
    return /\.\d{2}$/.test(p) ? p : (p + k).slice(0, 8);
  };
  const press = (target, k) => {
    if (target === "desc") {
      setDesc((d) => (k === "BACK" ? d.slice(0, -1) : (d + k).slice(0, 40)));
    } else {
      setPrice((p) => (k === "BACK" ? p.slice(0, -1) : typePrice(p, k)));
    }
    // keep the real keyboard typing into the box that was just used
    setField(target);
    (target === "desc" ? descRef : priceRef).current?.focus();
  };

  const amount = parseFloat(price);
  const ok = amount > 0;
  const add = () => {
    if (!ok) return;
    const p = Math.round(amount * 100) / 100;
    addToCart({
      menu_number: "MISC",
      name: desc.trim() || "Misc",
      protein: "", option: "", spice_level: "", extras: [], special_notes: "",
      quantity: 1, unit_price: p, total_price: p,
    });
    onClose();
  };

  // on-screen keys react on touch-down and don't take the focus away from the box
  const tap = (fn) => ({ onPointerDown: (e) => { e.preventDefault(); fn(); } });
  const key = "h-12 rounded-lg bg-secondary text-lg font-semibold active:bg-primary/20 hover:bg-secondary/70 select-none touch-manipulation";

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Misc Charge</h2>
          <button onClick={onClose}><X className="w-6 h-6" /></button>
        </div>

        <div className="grid grid-cols-[1fr_9rem] gap-2">
          <input
            ref={descRef}
            value={desc}
            onChange={(e) => setDesc(e.target.value.slice(0, 40))}
            onFocus={() => setField("desc")}
            inputMode="none" // no pop-up Windows keyboard; the keys below are on screen already
            placeholder="Description (optional)"
            className={`h-12 rounded-lg border-2 px-3 text-lg ${field === "desc" ? "border-primary" : "border-border"}`}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); if (ok) add(); else priceRef.current?.focus(); }
              if (e.key === "Escape") onClose();
            }}
          />
          <input
            ref={priceRef}
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, "").slice(0, 8))}
            onFocus={() => setField("price")}
            inputMode="none"
            placeholder="$0.00"
            className={`h-12 rounded-lg border-2 px-3 text-lg text-right ${field === "price" ? "border-primary" : "border-border"}`}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); add(); }
              if (e.key === "Escape") onClose();
            }}
          />
        </div>

        <div className="grid grid-cols-[1fr_13rem] gap-3">
          <div className="space-y-1.5">
            {ROWS.map((r, i) => (
              <div key={i} className="flex gap-1.5 justify-center">
                {r.map((k) => (<button key={k} {...tap(() => press("desc", k))} className={`${key} flex-1`}>{k}</button>))}
              </div>
            ))}
            <div className="flex gap-1.5">
              <button {...tap(() => press("desc", " "))} className={`${key} flex-1`}>Space</button>
              <button {...tap(() => press("desc", "BACK"))} className={`${key} w-24 flex items-center justify-center`}><Delete className="w-5 h-5" /></button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 content-start">
            {["1","2","3","4","5","6","7","8","9",".","0","BACK"].map((k) => (
              <button key={k} {...tap(() => press(field, k))} className={`${key} flex items-center justify-center`}>
                {k === "BACK" ? <Delete className="w-5 h-5" /> : k}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1 h-12" onClick={onClose}>Cancel</Button>
          <Button className="flex-1 h-12 text-base" disabled={!ok} onClick={add}>Add ${ok ? amount.toFixed(2) : "0.00"}</Button>
        </div>
      </div>
    </div>
  );
}
