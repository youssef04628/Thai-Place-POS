// @ts-nocheck
import React, { useState } from "react";
import { X, Gift, Search, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import { loadGiftCards } from "@/components/pos/GiftCardManager";
import { addGiftCard, cardLabel } from "@/lib/giftCards";
import { giftAfterPaidCheck, applyGiftCardAfterPaid, round2, nonCashFeeFor } from "@/lib/payment";
import { usePOS } from "@/contexts/POSContext";

// For a check that was already marked paid: the customer paid (all or part) with a gift card after all.
// Pick the card (or add one that was sold before it was in the system), pick the amount, Apply.
export default function GiftCardAfterModal({ order, onClose, onDone }) {
  const { currentStaff } = usePOS();
  const activeCards = () => loadGiftCards().filter((c) => c.isActive && c.remainingBalance > 0);
  const [cards, setCards] = useState(activeCards);
  const [search, setSearch] = useState("");
  const [card, setCard] = useState(null);
  const [amount, setAmount] = useState(0);
  const [showKeypad, setShowKeypad] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newCard, setNewCard] = useState({ cardNumber: "", name: "", amount: 0 });
  const [showNewKeypad, setShowNewKeypad] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const maxGift = giftAfterPaidCheck(order, 0).maxGift;
  const choose = (c) => {
    setCard(c);
    setAmount(round2(Math.min(c.remainingBalance, maxGift))); // as much of the check as the card covers
    setError("");
  };
  const check = card ? giftAfterPaidCheck(order, amount) : null;

  const q = search.trim().toLowerCase();
  const shown = cards.filter((c) => !q || String(c.name || "").toLowerCase().includes(q) || String(c.cardNumber || "").toLowerCase().includes(q));

  const apply = async () => {
    if (!card || busy) return;
    setBusy(true);
    try {
      await applyGiftCardAfterPaid(order, { giftCard: card, giftAmount: amount, by: currentStaff?.name || "" });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const field = "w-full h-10 px-3 rounded-md border border-border bg-white text-sm";
  return (
    <div className="fixed inset-0 bg-black/70 z-[85] flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-md p-5 space-y-3 max-h-[94vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-heading font-bold flex items-center gap-2"><Gift className="w-5 h-5 text-accent" /> Paid with gift card</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary" aria-label="Close"><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>
        <p className="text-sm text-muted-foreground">
          Order #{order.order_number} · Total ${(order.original_total ?? order.total ?? 0).toFixed(2)}. This check is already paid; this records the gift card on it and takes the amount off the card.
        </p>

        {!card ? (
          <>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search card number or name" className={field + " pl-9"} />
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {shown.length === 0 && <p className="text-sm text-muted-foreground py-2 text-center">No gift cards found</p>}
              {shown.map((c) => (
                <button key={c.id} onClick={() => choose(c)} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-secondary hover:border-primary/50 text-left">
                  <span><span className="block text-sm font-medium">{cardLabel(c)}</span><span className="block text-xs font-mono text-muted-foreground">{c.cardNumber}</span></span>
                  <span className="font-semibold text-accent">${c.remainingBalance.toFixed(2)}</span>
                </button>
              ))}
            </div>
            {!adding ? (
              <button className="w-full h-11 rounded-lg border-2 border-dashed border-border text-sm font-semibold hover:border-primary/50" onClick={() => { setAdding(true); setError(""); }}>
                + Card not in the system yet (sold before)
              </button>
            ) : (
              <div className="border border-border rounded-lg p-2.5 space-y-2 bg-secondary/40">
                <input value={newCard.cardNumber} onChange={(e) => setNewCard({ ...newCard, cardNumber: e.target.value })} placeholder="Gift card number (required)" className={field + " font-mono"} />
                <input value={newCard.name} onChange={(e) => setNewCard({ ...newCard, name: e.target.value })} placeholder="Name (optional)" className={field} />
                <button onClick={() => setShowNewKeypad(true)} className={field + " text-left font-mono"}>
                  {newCard.amount > 0 ? `Balance on card: $${newCard.amount.toFixed(2)}` : "Tap to enter the balance on the card"}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button className="h-10 rounded-md border border-border bg-white text-sm font-semibold" onClick={() => { setAdding(false); setNewCard({ cardNumber: "", name: "", amount: 0 }); }}>Cancel</button>
                  <button className="h-10 rounded-md bg-primary text-primary-foreground text-sm font-semibold" onClick={() => {
                    try {
                      const c = addGiftCard({ ...newCard, existing: true });
                      setCards(activeCards());
                      setAdding(false);
                      setNewCard({ cardNumber: "", name: "", amount: 0 });
                      if (c) choose(c);
                    } catch (e) { setError(e.message); }
                  }}>Add &amp; use card</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between p-3 rounded-lg border border-primary/50 bg-primary/5">
              <span><span className="block text-sm font-medium">{cardLabel(card)}</span><span className="block text-xs font-mono text-muted-foreground">{card.cardNumber} · balance ${card.remainingBalance.toFixed(2)}</span></span>
              <button className="text-sm underline text-muted-foreground" onClick={() => { setCard(null); setError(""); }}>Change</button>
            </div>
            <p className="text-xs text-muted-foreground -mb-1">Amount to take off this card</p>
            <div className="flex items-center gap-2">
              <span className="flex-1 h-12 px-3 rounded-lg border border-border bg-white flex items-center font-mono text-xl font-bold">${amount.toFixed(2)}</span>
              <button onClick={() => setShowKeypad(true)} className="h-12 px-4 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm touch-manipulation">
                <Pencil className="w-4 h-4" /> Change amount
              </button>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2">
              <span className="text-sm font-semibold text-emerald-900">Amount Remaining on Gift Card</span>
              <span className="text-lg font-bold text-emerald-900">${round2(card.remainingBalance - (check ? check.gift : amount)).toFixed(2)}</span>
            </div>
            <div className="text-sm space-y-1 border-t border-border pt-2">
              {check.tax !== round2(order.tax || 0) && (
                <div className="flex justify-between text-muted-foreground"><span>Tax (on what the card did not cover)</span><span>${check.tax.toFixed(2)}</span></div>
              )}
              <div className="flex justify-between"><span>Check total</span><span>${check.total.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Gift card</span><span>-${check.gift.toFixed(2)}</span></div>
              {check.due + (order.gratuity_amount || 0) > 0.004 ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-lg border-2 border-accent/60 px-3 py-2">
              <p className="text-xs text-muted-foreground">Customer pays — cash</p>
              <p className="text-xl font-bold text-accent">${(check.due + (order.gratuity_amount || 0)).toFixed(2)}</p>
            </div>
            <div className="rounded-lg border-2 border-border px-3 py-2">
              <p className="text-xs text-muted-foreground">Customer pays — non-cash</p>
              <p className="text-xl font-bold">${((check.due + (order.gratuity_amount || 0)) + nonCashFeeFor({ total: check.due + (order.gratuity_amount || 0) })).toFixed(2)}</p>
            </div>
          </div>
              ) : (
                <p className="text-sm font-semibold text-accent">The gift card covers the whole check. Nothing more to pay.</p>
              )}
            </div>
          </>
        )}

        {error && <p className="text-destructive text-sm">{error}</p>}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="outline" className="h-12 text-base" onClick={onClose}>Cancel</Button>
          <Button className="h-12 text-base font-semibold" disabled={!card || !(amount > 0) || busy} onClick={apply}>Apply gift card</Button>
        </div>
      </div>

      {showKeypad && card && (
        <NumericKeypadModal title="Amount off the gift card" subtitle={`Up to $${Math.min(card.remainingBalance, maxGift).toFixed(2)}`} mode="price"
          onConfirm={(v) => { setAmount(round2(Math.min(parseFloat(v) || 0, card.remainingBalance, maxGift))); setShowKeypad(false); }}
          onClose={() => setShowKeypad(false)} />
      )}
      {showNewKeypad && (
        <NumericKeypadModal title="Balance on the card" mode="price"
          onConfirm={(v) => { setNewCard((n) => ({ ...n, amount: round2(parseFloat(v) || 0) })); setShowNewKeypad(false); }}
          onClose={() => setShowNewKeypad(false)} />
      )}
    </div>
  );
}
