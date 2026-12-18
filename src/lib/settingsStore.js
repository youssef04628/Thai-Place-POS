// settingsStore.js
// Keeps the manager's settings (menu, prices, extras, manager PIN...) in a file on the computer as well as in the app,
// and puts them back automatically if the app ever starts without them.
// Only works in the installed app (it needs the local server); in a normal browser it quietly does nothing.

const origSet = Storage.prototype.setItem;
const origRemove = Storage.prototype.removeItem;

let keys = [];
const GIFT_KEYS = ["thaiplace_gift_cards", "thaiplace_gift_cards_safe"];
const LIST_KEYS = [...GIFT_KEYS, "thaiplace_regulars"];
// a saved list, or null if it is missing or damaged
function readList(raw) {
  if (typeof raw !== "string") return null;
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : null; } catch { return null; }
}
let pending = { set: {}, remove: [] };
let timer = null;

function send(body) {
  try {
    return fetch("/__settings_save", { method: "POST", body: JSON.stringify(body) }).catch(() => {});
  } catch (e) { /* ignore */ }
}

function flush() {
  timer = null;
  const body = pending;
  pending = { set: {}, remove: [] };
  if (Object.keys(body.set).length || body.remove.length) send(body);
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 500);
}

function install() {
  Storage.prototype.setItem = function (k, v) {
    origSet.call(this, k, v);
    if (this === localStorage && keys.includes(k) && !(LIST_KEYS.includes(k) && !readList(String(v)))) {
      pending.set[k] = String(v);
      pending.remove = pending.remove.filter((x) => x !== k);
      schedule();
    }
  };
  Storage.prototype.removeItem = function (k) {
    origRemove.call(this, k);
    if (this === localStorage && keys.includes(k)) {
      delete pending.set[k];
      if (!pending.remove.includes(k)) pending.remove.push(k);
      schedule();
    }
  };
}

// Call once before the app draws its first screen.
export async function restoreSettings() {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 800); // never hold up start-up (the local server answers in a few ms)
    const res = await fetch("/__settings_load", { signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !Array.isArray(data.keys)) return;
    keys = data.keys;
    const values = data.values || {};

    // 1) anything missing here but saved in the file comes back
    for (const k of keys) {
      if (localStorage.getItem(k) === null && typeof values[k] === "string") origSet.call(localStorage, k, values[k]);
    }
    // 1b) lists (gift cards, regulars): a list here that can't be read is replaced by the file's copy.
    //     Gift cards are never deleted, so any card the file has that is missing here is put back too.
    for (const k of keys) {
      if (!LIST_KEYS.includes(k)) continue;
      const here = readList(localStorage.getItem(k));
      const there = readList(values[k]);
      if (!here && there) { origSet.call(localStorage, k, values[k]); continue; }
      if (here && there && GIFT_KEYS.includes(k)) {
        const ids = new Set(here.map((c) => c && c.id));
        const missing = there.filter((c) => c && !ids.has(c.id));
        if (missing.length) origSet.call(localStorage, k, JSON.stringify([...here, ...missing]));
      }
    }
    // 2) anything here that the file does not have yet is saved to the file (never a list that can't be read)
    const set = {};
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v === null || values[k] === v) continue;
      if (LIST_KEYS.includes(k) && !readList(v)) continue;
      set[k] = v;
    }
    if (Object.keys(set).length) send({ set });

    install();
  } catch (e) {
    // no local server (normal browser) or a read problem: carry on without it
  }
}

// Sends a screen error to the crash log file (Documents\ThaiPlaceCrashLog.txt).
export function reportError(msg) {
  try {
    fetch("/__log", { method: "POST", body: String(msg).slice(0, 4000) }).catch(() => {});
  } catch (e) { /* ignore */ }
}
