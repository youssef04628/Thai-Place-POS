import business from "@/config/business";
import { base44 } from "@/api/base44Client";
import { loadGiftCards, saveGiftCards } from "@/components/pos/GiftCardManager";

export const TAX_RATE = business.taxRate;

// true  = a gift card amount comes off the SUBTOTAL, and tax is figured on what's left
// false = a gift card amount comes off the TOTAL after tax (tax stays the same)
export const GIFT_CARD_REDUCES_SUBTOTAL = true;

export const round2 = (n) => Math.round(n * 100) / 100;

// ---- Cash / non-cash ----
// A paid check counts as NON-CASH (card) unless a server changes it to cash in Orders at the end of the night.
// Non-cash checks carry a fee of this share of the after-tax total (0.03 = 3%), printed as "Total (Non-cash)".
export const NON_CASH_FEE = 0.03;
// The fee is 3% of the CASH TOTAL: the check total after tax (gift card and discount already taken off the
// subtotal before tax), minus the gift card, plus any tip. Non-cash total = cash total + this fee.
export const nonCashFeeBase = (o) => round2(Math.max(0, (Number(o.total) || 0) - (Number(o.gift_card_amount) || 0) + (Number(o.gratuity_amount) || 0)));
export const nonCashFeeFor = (o) => round2(nonCashFeeBase(o) * NON_CASH_FEE);
// "cash", "noncash" or "none" (fully paid by gift card, comp, or not paid)
export function payKind(o) {
  if (!o || o.status !== "completed") return "none";
  if (o.payment_method === "cash") return "cash";
  if (o.payment_method === "gift_card" || o.payment_method === "comp") return "none";
  return "noncash"; // "card", "paid" and anything older all count as non-cash
}
// The 3% collected on a check (0 for cash / gift card / comp)
export function nonCashFeeOf(o) {
  if (payKind(o) !== "noncash") return 0;
  return typeof o.non_cash_fee === "number" ? o.non_cash_fee : nonCashFeeFor(o);
}
// Switch a paid check between cash and non-cash (Orders screen)
export async function setPaidMethod(order, kind, by = "") {
  const fresh = await base44.entities.Order.get(order.id);
  if (!fresh || fresh.status !== "completed") throw new Error("Only a paid check can be changed.");
  if (payKind(fresh) === "none") throw new Error("This check was paid with a gift card or comped.");
  return base44.entities.Order.update(fresh.id, kind === "cash"
    ? { payment_method: "cash", non_cash_fee: 0, method_changed_by: by, method_changed_at: new Date().toISOString() }
    : { payment_method: "card", non_cash_fee: nonCashFeeFor(fresh), method_changed_by: by, method_changed_at: new Date().toISOString() });
}

// Works out the check for one order: discount, gift card, tax, tip.
//   discount = { type: "percent" | "amount", value }   (comes off the subtotal)
//   giftAmount = amount taken off a gift card
//   tip = tip in dollars (never taxed, never counted as sales)
//   gratuity = { type: "percent" | "amount", value }   (figured on the subtotal after discount; never taxed)
export function computeCheck(order, { discount = null, giftAmount = 0, tip = 0, gratuity = null } = {}) {
  const subtotal = round2(order.subtotal || 0);
  const baseTax = round2(order.tax || 0);
  const baseTotal = round2(order.total || 0);

  let discountAmount = 0;
  if (discount && Number(discount.value) > 0) {
    discountAmount =
      discount.type === "percent"
        ? round2((subtotal * Number(discount.value)) / 100)
        : round2(Number(discount.value));
    discountAmount = Math.min(discountAmount, subtotal);
  }
  const net = round2(subtotal - discountAmount); // subtotal after the discount

  const taxNoGift = discountAmount > 0 ? round2(net * TAX_RATE) : baseTax;
  const maxGift = GIFT_CARD_REDUCES_SUBTOTAL ? net : round2(net + taxNoGift);
  const gift = round2(Math.min(Math.max(Number(giftAmount) || 0, 0), maxGift));

  let tax = baseTax;
  if (discountAmount > 0 || (gift > 0 && GIFT_CARD_REDUCES_SUBTOTAL)) {
    const taxable = GIFT_CARD_REDUCES_SUBTOTAL ? net - gift : net;
    tax = round2(taxable * TAX_RATE);
  }

  const total = round2(net + tax);       // value of the check (sales)
  const due = round2(total - gift);      // left after the gift card
  const tipAmount = round2(Math.max(Number(tip) || 0, 0));

  let gratuityAmount = 0;
  if (gratuity && Number(gratuity.value) > 0) {
    gratuityAmount = gratuity.type === "percent" ? round2((net * Number(gratuity.value)) / 100) : round2(Number(gratuity.value));
  }

  return {
    subtotal, discountAmount, net, gift, maxGift,
    tax, total, due,
    tip: tipAmount,
    gratuityAmount,
    charge: round2(due + tipAmount + gratuityAmount),     // what the customer hands over (cash/card)
    baseTax, baseTotal,
  };
}

// Pays one order.
//   Cards are paid on Square and cash is handled at the register, so no method is chosen here:
//   the check is simply marked paid.
export async function applyPayment(order, { method, giftCard, giftAmount, discount, tip, gratuity, cashTendered, approvedBy, card = null }) {
  const fresh = await base44.entities.Order.get(order.id);
  if (!fresh || fresh.status !== "active") {
    throw new Error("This order was already paid, cancelled or changed.");
  }

  // A discount picked on the order screen (pending_discount) is used unless one is chosen at payment
  discount = discount ?? fresh.pending_discount ?? null;
  gratuity = gratuity ?? fresh.gratuity ?? null; // gratuity picked on the order screen, unless one is chosen at payment
  // gift card kept on the check with Done (table map), unless a card is chosen at payment
  if (giftCard === undefined && fresh.pending_gift_card) { // (one-tap Mark Paid; the payment window passes its own choice)
    const kept = loadGiftCards().find((x) => x.id === fresh.pending_gift_card.id && x.isActive);
    if (kept) { giftCard = kept; giftAmount = Math.min(fresh.pending_gift_card.amount || 0, kept.remainingBalance); }
  }
  const c = computeCheck(fresh, { discount, giftAmount: giftCard ? giftAmount : 0, tip, gratuity });

  if (giftCard && giftAmount > 0) {
    const card = loadGiftCards().find((x) => x.id === giftCard.id);
    if (!card || !card.isActive) throw new Error("Gift card not found or already closed.");
    if (c.gift > round2(card.remainingBalance)) throw new Error("Amount is more than the gift card balance.");
    if (round2(giftAmount) > c.maxGift + 0.004) throw new Error("Amount is more than can be applied to this order.");
  }

  const data = {
    pending_gift_card: null,
    status: "completed",
    // anything left after a gift card counts as non-cash (card) until a server changes it to cash in Orders
    payment_method: c.due > 0.004 ? "card" : c.gift > 0 ? "gift_card" : "comp",
    paid_at: new Date().toISOString(),
  };

  data.non_cash_fee = data.payment_method === "card" ? nonCashFeeFor({ total: c.total, gift_card_amount: c.gift, gratuity_amount: c.gratuityAmount }) : 0;

  if (c.discountAmount > 0) {
    data.discount_amount = c.discountAmount;
    data.discount_type = discount.type;
    data.discount_value = Number(discount.value);
    data.discount_reason = discount.reason || "";
    data.discount_approved_by = discount.approvedBy || approvedBy || "";
  }
  if (c.tax !== c.baseTax || c.total !== c.baseTotal) { // (a tiny discount can leave the tax the same but still lowers the total)
    data.original_tax = c.baseTax;
    data.original_total = c.baseTotal;
    data.tax = c.tax;
    data.total = c.total;
  }
  if (c.gift > 0) {
    data.gift_card_amount = c.gift;
    data.gift_card_id = giftCard.id;
    data.gift_card_number = giftCard.cardNumber;
    data.gift_card_name = giftCard.name;
  }
  if (card) {
    // paid on the Square Terminal
    data.card_provider = "square";
    data.square_checkout_id = card.checkoutId || "";
    data.square_payment_ids = card.paymentIds || [];
    data.card_amount = c.charge;
  }
  if (c.gratuityAmount > 0) {
    data.gratuity_amount = c.gratuityAmount;
    data.gratuity_type = gratuity.type;
    data.gratuity_value = Number(gratuity.value);
  }
  if (c.tip > 0) {
    data.tip_amount = c.tip;
    data.tip_method = method;
  }

  const updated = await base44.entities.Order.update(fresh.id, data);

  if (c.gift > 0) {
    const cards = loadGiftCards();
    saveGiftCards(
      cards.map((x) => (x.id === giftCard.id ? { ...x, remainingBalance: round2(x.remainingBalance - c.gift) } : x))
    );
  }
  return updated;
}

// One tap: marks the check paid right away (no payment screen). Discounts and gift cards still go through PaymentModal.
export const markPaid = (order) => applyPayment(order, {});

// A check that was already marked paid, then paid (all or part) with a gift card.
// Works out the check exactly as if the gift card had been used when it was paid (same tax rule),
// takes the amount off the card and records it on the order. Nothing else about the check changes.
export function giftAfterPaidCheck(order, giftAmount = 0) {
  const base = {
    subtotal: order.subtotal,
    tax: order.original_tax ?? order.tax,
    total: order.original_total ?? order.total,
  };
  const discount = (order.discount_amount || 0) > 0 ? { type: "amount", value: order.discount_amount } : null;
  return computeCheck(base, { discount, giftAmount });
}

export async function applyGiftCardAfterPaid(order, { giftCard, giftAmount, by = "" }) {
  const fresh = await base44.entities.Order.get(order.id);
  if (!fresh || fresh.status !== "completed") throw new Error("Only a paid check can be changed to a gift card.");
  if (fresh.voided) throw new Error("This check was voided.");
  if ((fresh.gift_card_amount || 0) > 0) throw new Error("This check already has a gift card on it.");
  if ((fresh.refunded_total || 0) > 0) throw new Error("This check has a refund on it, so the gift card cannot be added.");

  const c = giftAfterPaidCheck(fresh, giftAmount);
  if (!(c.gift > 0)) throw new Error("Enter the amount to take off the gift card.");
  const card = loadGiftCards().find((x) => x.id === giftCard.id);
  if (!card || !card.isActive) throw new Error("Gift card not found or already closed.");
  if (c.gift > round2(card.remainingBalance) + 0.004) throw new Error("Amount is more than the gift card balance.");

  const data = {
    gift_card_amount: c.gift,
    gift_card_id: card.id,
    gift_card_number: card.cardNumber,
    gift_card_name: card.name || "",
    gift_card_added_later: true,
    gift_card_added_at: new Date().toISOString(),
    gift_card_added_by: by,
    payment_method: c.due > 0.004 ? (fresh.payment_method === "gift_card" ? "card" : fresh.payment_method || "card") : "gift_card",
  };
  data.non_cash_fee = data.payment_method === "cash" || data.payment_method === "gift_card" ? 0 : nonCashFeeFor({ total: c.total, gift_card_amount: c.gift, gratuity_amount: fresh.gratuity_amount || 0 });
  if (c.tax !== c.baseTax || c.total !== c.baseTotal) { // (a tiny discount can leave the tax the same but still lowers the total)
    data.original_tax = c.baseTax;
    data.original_total = c.baseTotal;
    data.tax = c.tax;
    data.total = c.total;
  }
  const updated = await base44.entities.Order.update(fresh.id, data);
  const remaining = round2(card.remainingBalance - c.gift);
  saveGiftCards(loadGiftCards().map((x) => (x.id === card.id ? { ...x, remainingBalance: remaining, isActive: remaining > 0 ? x.isActive : false } : x)));
  return updated;
}

// ---- Gratuity shown everywhere a check total is shown ----
// Gratuity on a check: the saved amount once paid, or the one picked on the order screen while it's open.
export function gratuityOf(o) {
  if (!o) return 0;
  if (o.status === "completed") return round2(o.gratuity_amount || 0);
  if (o.gratuity) return computeCheck(o, { discount: o.pending_discount || null, gratuity: o.gratuity }).gratuityAmount;
  return 0;
}
// The check total the customer pays, gratuity (tip) included.
export function totalWithGratuity(o) {
  if (!o) return 0;
  if (o.status !== "completed" && (o.pending_discount || o.gratuity)) {
    const c = computeCheck(o, { discount: o.pending_discount || null, gratuity: o.gratuity || null });
    return round2(c.total + c.gratuityAmount);
  }
  return round2((o.total || 0) + gratuityOf(o));
}
