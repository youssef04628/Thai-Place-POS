// @ts-nocheck
import React, { useState, useRef } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { Button } from "@/components/ui/button";
import { X, Gift, Search, Percent, Printer, Pencil } from "lucide-react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import PercentPadModal from "@/components/pos/PercentPadModal";
import GratuityModal from "@/components/pos/GratuityModal";
const hasFeature = () => true; // Thai Place has every feature on
import { loadGiftCards } from "@/components/pos/GiftCardManager";
import { addGiftCard, cardLabel } from "@/lib/giftCards";
import { usePOS } from "@/contexts/POSContext";
import { applyPayment, computeCheck, GIFT_CARD_REDUCES_SUBTOTAL, round2, nonCashFeeFor } from "@/lib/payment";
import { base44 } from "@/api/base44Client";
import { buildCheckHtml } from "@/lib/checkPrint";
import { printHtml } from "@/lib/printHtml";

const PERCENTS = [10, 15, 20, 25, 50]; // 100% is not offered; use Custom for any other percent

const chip = (active) =>
  `flex-1 flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-semibold border transition-all ${
    active ? "bg-primary text-primary-foreground border-primary" : "bg-secondary border-transparent hover:border-primary/40"
  }`;
const choice = (active) =>
  `px-3 py-2 rounded-lg text-xs font-medium transition-all ${
    active ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
  }`;

// Takes payment for ONE check (order): discount, gift card, cash change.
export default function PaymentModal({ title, order, onClose, onDone, beforePay }) {
  const { currentStaff } = usePOS();
  // The Paid button fires on finger-lift, so the tap's own click can land on this window's backdrop and close it. Ignore backdrop clicks right after opening.
  const openedAt = useRef(Date.now());

  const [panel, setPanel] = useState(null); // null | "discount" | "gift"
  const [gratuity, setGratuity] = useState(order.gratuity || null);
  const [showGratuity, setShowGratuity] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // discount
  const [discount, setDiscount] = useState(order.pending_discount || null);
  const [dType, setDType] = useState("percent");
  const [dValue, setDValue] = useState(0);
  const [showPercentPad, setShowPercentPad] = useState(false);
  const [showDiscountKeypad, setShowDiscountKeypad] = useState(false);

  // gift card
  const [cards, setCards] = useState(() => loadGiftCards().filter((c) => c.isActive && c.remainingBalance > 0));
  // a gift card that was sold before it was in this system
  const [addingCard, setAddingCard] = useState(false);
  const [newCard, setNewCard] = useState({ cardNumber: "", name: "", amount: 0 });
  const [showNewCardKeypad, setShowNewCardKeypad] = useState(false);
  const [search, setSearch] = useState("");
  // a gift card kept on the check with Done earlier comes back already picked
  const [card, setCard] = useState(() => {
    const pg = order.pending_gift_card;
    return pg ? loadGiftCards().find((c) => c.id === pg.id && c.isActive && c.remainingBalance > 0) || null : null;
  });
  const [giftAmount, setGiftAmount] = useState(() => (order.pending_gift_card && order.pending_gift_card.amount) || 0);
  const [showGiftKeypad, setShowGiftKeypad] = useState(false);

  const check = computeCheck(order, { discount, giftAmount: card ? giftAmount : 0, gratuity });
  const maxGiftForCard = card ? round2(Math.min(card.remainingBalance, computeCheck(order, { discount }).maxGift)) : 0;

  const togglePanel = (name) => { setPanel((p) => (p === name ? null : name)); setError(""); };

  // "Done" (on a check that is already saved, e.g. from the table map): keeps the discount, gratuity and gift card picked here
  // on the check without paying it, so they don't have to be picked again when the customer pays.
  // Closing with the X instead changes nothing.
  // Done only shows once something was changed here: a discount, a gratuity or a gift card
  const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
  const pendingGift = card && giftAmount > 0 ? { id: card.id, amount: round2(giftAmount) } : null;
  const changed = !same(discount, order.pending_discount) || !same(gratuity, order.gratuity) || !same(pendingGift, order.pending_gift_card);
  const canSaveForLater = !!order.id && !order.draft && order.status === "active" && changed;
  const saveForLater = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await base44.entities.Order.update(order.id, { pending_discount: discount || null, gratuity: gratuity || null, pending_gift_card: pendingGift });
      onClose();
    } catch (e) {
      setError("Could not save. Try again.");
      setBusy(false);
    }
  };
  // Print the check as it stands now, with the discount and gratuity picked here
  const printNow = () => {
    try { printHtml(buildCheckHtml({ ...order, status: "active", pending_discount: discount || null, gratuity: gratuity || null })); } catch (e) { /* ignore */ }
  };

  // --- discount ---
  const applyDiscount = () => {
    if (!(dValue > 0)) { setError("Choose a discount amount."); return; }
    if (dType === "percent" && dValue >= 100) { setError("Discounts must be under 100%."); return; }
    setError("");
    const d = { type: dType, value: dValue, reason: "", approvedBy: currentStaff?.name || "" };
    setDiscount(d);
    setPanel(null);
  };

  // --- gift card ---
  const filtered = cards.filter((c) => {
    const q = search.toLowerCase();
    return !q || String(c.name || "").toLowerCase().includes(q) || String(c.cardNumber || "").toLowerCase().includes(q);
  });
  const chooseCard = (c) => {
    setCard(c);
    setGiftAmount(round2(Math.min(c.remainingBalance, computeCheck(order, { discount }).maxGift)));
    setError("");
  };
  const handleGiftAmount = (val) => {
    const v = round2(parseFloat(val));
    setShowGiftKeypad(false);
    if (!(v > 0)) { setError("Enter an amount greater than $0."); return; }
    if (v > maxGiftForCard) { setError(`The most you can take is $${maxGiftForCard.toFixed(2)}.`); return; }
    setError("");
    setGiftAmount(v);
  };

  // --- pay ---
  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      // For a new order that is not saved yet, it is saved right now (beforePay), then paid
      const target = beforePay ? await beforePay() : order;
      await applyPayment(target, {
        giftCard: card,
        giftAmount: check.gift,
        discount,
        gratuity,
      });
      onDone();
    } catch (e) {
      setError(e.message || "Could not save the payment.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); if (Date.now() - openedAt.current > 700) onClose(); }}>
      <ScrollPane className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[94vh]" innerClassName="p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-heading font-bold">Payment — {title}</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        {/* option chips */}
        <div className="flex gap-1.5 mb-3">
          {hasFeature("discounts") && (
            <button className={chip(panel === "discount" || !!discount)} onClick={() => togglePanel("discount")}>
              <Percent className="w-3.5 h-3.5" /> Discount
            </button>
          )}
          {hasFeature("giftCards") && (
            <button className={chip(panel === "gift" || !!card)} onClick={() => togglePanel("gift")}>
              <Gift className="w-3.5 h-3.5" /> Gift Card
            </button>
          )}
          {hasFeature("gratuity") && (
            <button className={chip(!!gratuity)} onClick={() => setShowGratuity(true)}>
              Gratuity
            </button>
          )}
        </div>

        {/* DISCOUNT */}
        {panel === "discount" && (
          <div className="border border-border rounded-xl p-3 mb-3 space-y-3">
            {discount ? (
              <div className="flex items-center justify-between text-sm">
                <span>
                  {discount.type === "percent" ? `${discount.value}%` : `$${Number(discount.value).toFixed(2)}`} off
                </span>
                <button className="text-xs underline text-destructive" onClick={() => setDiscount(null)}>Remove</button>
              </div>
            ) : (
              <>
                <div className="flex gap-1.5">
                  <button className={choice(dType === "percent")} onClick={() => { setDType("percent"); setDValue(0); }}>Percent</button>
                  <button className={choice(dType === "amount")} onClick={() => { setDType("amount"); setDValue(0); }}>Dollar amount</button>
                </div>
                {dType === "percent" ? (
                  <div className="flex flex-wrap gap-1.5">
                    {PERCENTS.map((p) => (
                      <button key={p} className={choice(dValue === p)} onClick={() => setDValue(p)}>{p}%</button>
                    ))}
                    <button className={choice(dValue > 0 && !PERCENTS.includes(dValue))} onClick={() => setShowPercentPad(true)}>
                      {dValue > 0 && !PERCENTS.includes(dValue) ? `${dValue}%` : "Custom %"}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowDiscountKeypad(true)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-secondary border border-border hover:border-primary/40 font-mono text-lg"
                  >
                    {dValue > 0 ? `$${dValue.toFixed(2)}` : "Tap to enter amount"}
                  </button>
                )}
                <Button className="w-full" onClick={applyDiscount}>Apply discount</Button>
              </>
            )}
          </div>
        )}

        {/* GIFT CARD */}
        {panel === "gift" && (
          <div className="border border-border rounded-xl p-3 mb-3">
            {!card ? (
              <>
                <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2 mb-2">
                  <Search className="w-4 h-4 text-muted-foreground shrink-0" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name or card number..."
                    className="bg-transparent text-sm outline-none flex-1"
                  />
                </div>
                <ScrollPane className="max-h-40" innerClassName="space-y-1.5">
                  {filtered.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2">No active gift cards with a balance.</p>
                  ) : (
                    filtered.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => chooseCard(c)}
                        className="w-full text-left bg-background border border-border hover:border-primary/50 rounded-lg px-3 py-2 flex items-center justify-between"
                      >
                        <span>
                          <span className="block text-sm font-medium">{cardLabel(c)}</span>
                          <span className="block text-xs text-muted-foreground font-mono">{c.cardNumber}</span>
                        </span>
                        <span className="font-bold text-accent">${c.remainingBalance.toFixed(2)}</span>
                      </button>
                    ))
                  )}
                </ScrollPane>
                {!addingCard ? (
                  <button className="mt-2 w-full h-11 rounded-lg border-2 border-dashed border-border text-sm font-semibold hover:border-primary/50"
                    onClick={() => { setAddingCard(true); setError(""); }}>
                    + Card not in the system yet (sold before)
                  </button>
                ) : (
                  <div className="mt-2 border border-border rounded-lg p-2.5 space-y-2 bg-secondary/40">
                    <p className="text-xs text-muted-foreground">Add a gift card that was sold before. It is saved, but not counted as a gift card sale today.</p>
                    <input value={newCard.cardNumber} onChange={(e) => setNewCard({ ...newCard, cardNumber: e.target.value })}
                      placeholder="Gift card number (required)" className="w-full h-10 px-3 rounded-md border border-border bg-white text-sm font-mono" />
                    <input value={newCard.name} onChange={(e) => setNewCard({ ...newCard, name: e.target.value })}
                      placeholder="Name (optional)" className="w-full h-10 px-3 rounded-md border border-border bg-white text-sm" />
                    <button onClick={() => setShowNewCardKeypad(true)}
                      className="w-full h-10 px-3 rounded-md border border-border bg-white text-left font-mono">
                      {newCard.amount > 0 ? `Balance on card: $${newCard.amount.toFixed(2)}` : "Tap to enter the balance on the card"}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button className="h-10 rounded-md border border-border bg-white text-sm font-semibold" onClick={() => { setAddingCard(false); setNewCard({ cardNumber: "", name: "", amount: 0 }); }}>Cancel</button>
                      <button className="h-10 rounded-md bg-primary text-primary-foreground text-sm font-semibold"
                        onClick={() => {
                          try {
                            const c = addGiftCard({ ...newCard, existing: true });
                            setCards(loadGiftCards().filter((x) => x.isActive && x.remainingBalance > 0));
                            setAddingCard(false);
                            setNewCard({ cardNumber: "", name: "", amount: 0 });
                            setError("");
                            if (c) chooseCard(c);
                          } catch (e) { setError(e.message); }
                        }}>
                        Add &amp; use card
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div>
                <div className="flex items-center justify-between bg-background border border-border rounded-lg px-3 py-2">
                  <span>
                    <span className="block text-sm font-medium">{cardLabel(card)}</span>
                    <span className="block text-xs text-muted-foreground font-mono">
                      {card.cardNumber} · balance ${card.remainingBalance.toFixed(2)}
                    </span>
                  </span>
                  <button className="text-xs text-muted-foreground underline" onClick={() => { setCard(null); setGiftAmount(0); }}>
                    Change
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-3 mb-1">
                  Amount to take off this card{GIFT_CARD_REDUCES_SUBTOTAL ? " (comes off the subtotal)" : ""}
                </p>
                <div className="flex items-center gap-2">
                  <span className="flex-1 h-12 px-3 rounded-lg border border-border bg-white flex items-center font-mono text-xl font-bold">
                    ${check.gift.toFixed(2)}
                  </span>
                  <button
                    onClick={() => setShowGiftKeypad(true)}
                    className="h-12 px-4 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm touch-manipulation"
                  >
                    <Pencil className="w-4 h-4" /> Change amount
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Most this card can cover here: ${maxGiftForCard.toFixed(2)}</p>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2">
                  <span className="text-sm font-semibold text-emerald-900">Amount Remaining on Gift Card</span>
                  <span className="text-lg font-bold text-emerald-900">${round2(card.remainingBalance - check.gift).toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUMMARY */}
        <div className="border border-border rounded-xl p-3 mb-3 space-y-1 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>${check.subtotal.toFixed(2)}</span></div>
          {check.discountAmount > 0 && (
            <div className="flex justify-between text-accent"><span>Discount</span><span>-${check.discountAmount.toFixed(2)}</span></div>
          )}
          <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>${check.tax.toFixed(2)}</span></div>
          <div className="flex justify-between font-semibold"><span>Total</span><span>${check.total.toFixed(2)}</span></div>
          {check.gratuityAmount > 0 && (
            <div className="flex justify-between text-muted-foreground"><span>Gratuity</span><span>${check.gratuityAmount.toFixed(2)}</span></div>
          )}
          {check.gift > 0 && (
            <div className="flex justify-between text-accent"><span>Gift card</span><span>-${check.gift.toFixed(2)}</span></div>
          )}
          {/* What the customer still pays after any gift card: cash, or non-cash (cash + 3%) */}
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="rounded-lg border-2 border-accent/60 px-3 py-2">
              <p className="text-xs text-muted-foreground">Customer pays — cash</p>
              <p className="text-xl font-bold text-accent">${(check.charge).toFixed(2)}</p>
            </div>
            <div className="rounded-lg border-2 border-border px-3 py-2">
              <p className="text-xs text-muted-foreground">Customer pays — non-cash</p>
              <p className="text-xl font-bold">${((check.charge) + nonCashFeeFor({ total: check.charge })).toFixed(2)}</p>
            </div>
          </div>
        </div>

        {error && <p className="text-destructive text-sm mb-3">{error}</p>}

        {/* PRINT the check (with discount / gratuity) without paying */}
        <div className={`grid gap-2 mb-2 ${canSaveForLater ? "grid-cols-2" : "grid-cols-1"}`}>
          <Button variant="outline" className="h-12 text-base font-semibold gap-1.5" onClick={printNow}>
            <Printer className="w-4 h-4" /> Print check
          </Button>
          {canSaveForLater && (
            <Button className="h-12 text-base font-bold bg-green-600 hover:bg-green-700 text-white" disabled={busy} onClick={saveForLater}>
              Done
            </Button>
          )}
        </div>

        {/* PAY */}
        <Button className="w-full h-14 text-lg font-semibold" disabled={busy} onClick={() => pay()}>
          Mark Paid
        </Button>
      </ScrollPane>

      {showPercentPad && (
        <PercentPadModal initial={!PERCENTS.includes(dValue) && dValue > 0 ? dValue : ""} onConfirm={(v) => { setDValue(v); setShowPercentPad(false); }} onClose={() => setShowPercentPad(false)} />
      )}

      {showGratuity && (
        <GratuityModal
          current={gratuity}
          base={computeCheck(order, { discount }).net}
          onApply={(g) => { setGratuity(g); setShowGratuity(false); }}
          onRemove={() => { setGratuity(null); setShowGratuity(false); }}
          onClose={() => setShowGratuity(false)}
        />
      )}

      {showDiscountKeypad && (
        <NumericKeypadModal
          title="Discount amount"
          mode="price"
          maxDigits={6}
          onConfirm={(val) => { setDValue(round2(parseFloat(val) || 0)); setShowDiscountKeypad(false); }}
          onClose={() => setShowDiscountKeypad(false)}
        />
      )}
      {showNewCardKeypad && (
        <NumericKeypadModal
          title="Balance on the card"
          mode="price"
          maxDigits={6}
          onConfirm={(v) => { setNewCard((n) => ({ ...n, amount: Math.round((parseFloat(v) || 0) * 100) / 100 })); setShowNewCardKeypad(false); }}
          onClose={() => setShowNewCardKeypad(false)}
        />
      )}
      {showGiftKeypad && card && (
        <NumericKeypadModal
          title="Gift card amount"
          subtitle={`${cardLabel(card)} ${card.cardNumber} — balance $${card.remainingBalance.toFixed(2)}, max $${maxGiftForCard.toFixed(2)}`}
          mode="price"
          maxDigits={6}
          onConfirm={handleGiftAmount}
          onClose={() => setShowGiftKeypad(false)}
        />
      )}
    </div>
  );
}
