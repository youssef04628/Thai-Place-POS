// @ts-nocheck
import React from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default function CloseGiftCardModal({ card, onConfirm, onCancel }) {
  const balance = Number(card.remainingBalance || 0);

  return (
    <div className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); onCancel(); }}>
      <div
        className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-7 h-7 text-destructive" />
        </div>

        <h2 className="text-xl font-heading font-bold">Close this gift card?</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {card.name || "Gift card"} · <span className="font-mono">{card.cardNumber}</span>
        </p>

        <div className="bg-background border border-border rounded-xl p-4 my-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider">Balance that will be removed</p>
          <p className="text-3xl font-bold text-destructive mt-1">${balance.toFixed(2)}</p>
        </div>

        <p className="text-xs text-muted-foreground mb-5">
          The balance is set to $0.00 and the card is marked closed. This can't be undone from here.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onCancel}>Keep card</Button>
          <Button variant="destructive" onClick={onConfirm}>Close card</Button>
        </div>
      </div>
    </div>
  );
}
