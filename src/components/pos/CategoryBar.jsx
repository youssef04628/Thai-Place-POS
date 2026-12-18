import React from "react";
import { MENU_CATEGORIES } from "@/Data/Menu";
import { groupColor } from "@/lib/categoryColors";

const SIDE_IDS = ["drinks", "desserts", "sides"];

// Big colored group buttons across the top (like the old register)
export default function CategoryBar({ activeCategory, onCategoryChange }) {
  const groups = MENU_CATEGORIES.filter((c) => !SIDE_IDS.includes(c.id));
  return (
    <div className="flex gap-2">
      {groups.map((cat) => {
        const active = activeCategory === cat.id;
        return (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            style={{ backgroundColor: groupColor(cat.id) }}
            className={`flex-1 min-h-[60px] px-2 py-2 rounded-sm text-white text-sm sm:text-[15px] font-bold uppercase leading-tight text-center transition-all active:scale-[0.98] ${
              active ? "ring-4 ring-slate-900 ring-offset-2 ring-offset-background" : "opacity-95 hover:opacity-100"
            }`}
          >
            {cat.name}
          </button>
        );
      })}
    </div>
  );
}

// Stacked colored buttons on the right: Beverages, Desserts, Sides
export function SideCategoryBar({ activeCategory, onCategoryChange }) {
  const cats = SIDE_IDS.map((id) => MENU_CATEGORIES.find((c) => c.id === id)).filter(Boolean);
  return (
    <div className="flex flex-col gap-2 h-full">
      {cats.map((cat) => {
        const active = activeCategory === cat.id;
        return (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            style={{ backgroundColor: groupColor(cat.id) }}
            className={`flex-1 min-h-[80px] rounded-sm text-white text-sm font-bold uppercase text-center transition-all active:scale-[0.98] ${
              active ? "ring-4 ring-slate-900 ring-offset-2 ring-offset-background" : "opacity-95 hover:opacity-100"
            }`}
          >
            {cat.name}
          </button>
        );
      })}
    </div>
  );
}
