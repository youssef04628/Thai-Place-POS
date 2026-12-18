// @ts-nocheck
import React from "react";
import { X } from "lucide-react";
import business from "@/config/business";

// Pick a different table for the order being entered. Tables that already have an open check are highlighted.
export default function ChangeTableModal({ current, occupied = {}, onPick, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-xl p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-heading font-bold">Change Table</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary" aria-label="Close">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          New items will go on the table you pick. Orange tables already have an open check.
        </p>

        {business.tableSections.map((sec) => (
          <div key={sec.title} className="mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">{sec.icon} {sec.title}</p>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {sec.tables.map((t) => {
                const isCurrent = String(t) === String(current);
                const open = occupied[String(t)] > 0;
                return (
                  <button
                    key={t}
                    onClick={() => onPick(String(t))}
                    className={`h-16 rounded-xl border-2 text-xl font-bold ${
                      isCurrent
                        ? "bg-primary text-primary-foreground border-primary"
                        : open
                        ? "bg-amber-100 border-amber-400 text-amber-900"
                        : "bg-secondary border-border hover:border-primary/50"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <button onClick={onClose} className="w-full h-12 mt-1 rounded-xl bg-secondary border border-border font-semibold uppercase tracking-wide">
          Cancel
        </button>
      </div>
    </div>
  );
}
