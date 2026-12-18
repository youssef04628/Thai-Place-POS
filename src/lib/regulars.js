// Regular customers' usual orders, listed by day of the week (servers choose the days).
// Saved in the app and in the protected settings file (installed app), like the menu.
import { getBusinessDayDate } from "@/lib/businessDay";

const KEY = "thaiplace_regulars";
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// today's day of the week (0 = Sunday), by business day: after midnight still counts as the night before
export const todayIndex = () => getBusinessDayDate().getDay();

let damaged = false;
export function loadRegulars() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) { damaged = false; return []; }
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) throw new Error("bad");
    damaged = false;
    return v;
  } catch {
    damaged = true; // never save over a list that can't be read
    return [];
  }
}

function save(list) {
  if (damaged) throw new Error("The regulars list could not be read, so nothing was saved. Restart the app.");
  localStorage.setItem(KEY, JSON.stringify(list));
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Keeps only what an order line needs (no cart ids, no screen-only fields)
function cleanItem(i) {
  const quantity = Math.max(1, parseInt(i.quantity, 10) || 1);
  const unit = round2(i.unit_price);
  return {
    menu_number: i.menu_number || "",
    name: i.name || "Item",
    protein: i.protein || "",
    option: i.option || "",
    spice_level: i.spice_level || "",
    extras: Array.isArray(i.extras) ? [...i.extras] : [],
    special_notes: i.special_notes || "",
    quantity,
    unit_price: unit,
    total_price: round2(unit * quantity),
  };
}

export function addRegular({ name, days, items, by = "" }) {
  const n = String(name || "").trim();
  if (!n) throw new Error("Enter the customer's name.");
  const d = [...new Set((days || []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort();
  if (!d.length) throw new Error("Pick at least one day.");
  if (!items || !items.length) throw new Error("There is nothing in the order to save.");
  const list = loadRegulars();
  const reg = {
    id: "reg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    name: n.slice(0, 40),
    days: d,
    items: items.map(cleanItem),
    createdBy: by,
    createdAt: new Date().toISOString(),
  };
  save([...list, reg]);
  return reg;
}

export function setRegularDays(id, days) {
  const d = [...new Set(days)].filter((x) => x >= 0 && x <= 6).sort();
  const list = loadRegulars();
  if (!d.length) { save(list.filter((r) => r.id !== id)); return; } // no days left = removed
  save(list.map((r) => (r.id === id ? { ...r, days: d } : r)));
}

export function deleteRegular(id) {
  save(loadRegulars().filter((r) => r.id !== id));
}

export const regularsForDay = (day) => loadRegulars().filter((r) => (r.days || []).includes(day)).sort((a, b) => a.name.localeCompare(b.name));
export const regularTotal = (r) => round2((r.items || []).reduce((s, i) => s + (i.total_price || 0), 0));
// copies of the saved lines, ready to go in the cart
export const regularItemsForCart = (r) => (r.items || []).map(cleanItem);
