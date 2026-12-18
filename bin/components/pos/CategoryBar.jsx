import React from "react";
import { MENU_CATEGORIES } from "@/Data/Menu";

export default function CategoryBar({ activeCategory, onCategoryChange }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {MENU_CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onCategoryChange(cat.id)}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl whitespace-nowrap text-sm sm:text-base font-semibold transition-all ${
            activeCategory === cat.id
              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-[1.02]"
              : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
          }`}
        >
          <span className="text-lg sm:text-xl">{cat.icon}</span>
          <span>{cat.name}</span>
        </button>
      ))}
    </div>
  );
}
