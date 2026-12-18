// Gift Card storage helpers
const GIFT_CARDS_KEY = "thaiplace_gift_cards";

export function loadGiftCards() {
  try { return JSON.parse(localStorage.getItem(GIFT_CARDS_KEY) || "[]"); } catch { return []; }
}
export function saveGiftCards(cards) { localStorage.setItem(GIFT_CARDS_KEY, JSON.stringify(cards)); }

export function createGiftCard({ name, cardNumber, amount }) {
  const cards = loadGiftCards();
  const newCard = {
    id: "gc_" + Date.now(),
    name,
    cardNumber,
    originalAmount: parseFloat(amount),
    remainingBalance: parseFloat(amount),
    createdDate: new Date().toISOString(),
    isActive: true,
  };
  cards.push(newCard);
  saveGiftCards(cards);
  return newCard;
}

export function updateGiftCardBalance(id, newBalance) {
  const cards = loadGiftCards();
  const updated = cards.map(c =>
    c.id === id ? { ...c, remainingBalance: parseFloat(newBalance), isActive: parseFloat(newBalance) > 0 } : c
  );
  saveGiftCards(updated);
  return updated;
}

export function closeGiftCard(id) {
  const cards = loadGiftCards();
  const updated = cards.map(c => c.id === id ? { ...c, remainingBalance: 0, isActive: false } : c);
  saveGiftCards(updated);
  return updated;
}
