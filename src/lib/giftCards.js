// giftCards.js - adding gift cards by card number (the name is optional), including cards that were sold before
// they were ever put in this system. Those are marked "existing" so the end-of-day report does NOT count them as
// gift cards sold today.
import { loadGiftCards, saveGiftCards, createGiftCard } from "@/components/pos/GiftCardManager";

const norm = (s) => String(s || "").trim().toLowerCase();

export function findCardByNumber(cardNumber) {
  const n = norm(cardNumber);
  return loadGiftCards().find((c) => norm(c.cardNumber) === n) || null;
}

// Adds a gift card. Returns the saved card, or throws an Error with a message to show.
//   existing = true  -> a card sold before (not a sale today)
export function addGiftCard({ cardNumber, name = "", amount, existing = false }) {
  const num = String(cardNumber || "").trim();
  const amt = Math.round((parseFloat(amount) || 0) * 100) / 100;
  if (!num) throw new Error("Enter the gift card number.");
  if (!(amt > 0)) throw new Error("Enter the amount on the card.");
  if (findCardByNumber(num)) throw new Error(`Gift card ${num} is already in the system.`);

  const made = createGiftCard({ name: String(name || "").trim(), cardNumber: num, amount: String(amt) });
  const id = made && made.id;
  const cards = loadGiftCards().map((c) =>
    (id ? c.id === id : norm(c.cardNumber) === norm(num))
      ? { ...c, name: c.name || "", existing: !!existing, ...(existing ? { addedDate: new Date().toISOString() } : {}) }
      : c
  );
  saveGiftCards(cards);
  return cards.find((c) => (id ? c.id === id : norm(c.cardNumber) === norm(num)));
}

// What to show for a card's owner (the name is optional)
export const cardLabel = (c) => (c && c.name ? c.name : "Gift card");
