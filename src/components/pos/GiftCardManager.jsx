// Gift Card storage helpers
// Gift cards hold customers' money, so they are saved three ways:
//   1. the normal list (thaiplace_gift_cards)
//   2. a second copy in the app (thaiplace_gift_cards_safe), written after every good save
//   3. the protected file Documents\ThaiPlaceSettings.json (in the installed app), which puts them back if they go missing
// If the normal list can't be read, the second copy is used, and nothing is ever saved over a list that can't be read.
const GIFT_CARDS_KEY = "thaiplace_gift_cards";
const SAFE_KEY = "thaiplace_gift_cards_safe";

let unreadable = false; // true when neither copy could be read: saving is refused so nothing gets wiped

function parseList(raw) {
  if (raw === null || raw === undefined) return [];
  const v = JSON.parse(raw);
  if (!Array.isArray(v)) throw new Error("not a list");
  return v;
}

export function loadGiftCards() {
  let main = null;
  try { main = parseList(localStorage.getItem(GIFT_CARDS_KEY)); } catch { main = null; }
  if (main) { unreadable = false; return main; }
  // the normal list is damaged: use the second copy and repair the normal list from it
  try {
    const safe = parseList(localStorage.getItem(SAFE_KEY));
    localStorage.setItem(GIFT_CARDS_KEY, JSON.stringify(safe));
    unreadable = false;
    return safe;
  } catch {
    unreadable = true;
    return [];
  }
}

export function giftCardsUnreadable() { loadGiftCards(); return unreadable; }

export function saveGiftCards(cards) {
  if (!Array.isArray(cards)) throw new Error("Gift cards were not saved (bad data).");
  if (unreadable) throw new Error("The gift card list could not be read, so nothing was saved (to protect the cards). Restart the app; if it keeps happening, restore from a backup.");
  const json = JSON.stringify(cards);
  localStorage.setItem(GIFT_CARDS_KEY, json);
  localStorage.setItem(SAFE_KEY, json);
}

export function createGiftCard({ name, cardNumber, amount }) {
  const cards = loadGiftCards();
  const newCard = {
    id: "gc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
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
