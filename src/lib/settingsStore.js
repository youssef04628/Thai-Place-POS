// settingsStore.js
// Keeps the manager's settings (menu, prices, extras, manager PIN...) in a file on the computer as well as in the app,
// and puts them back automatically if the app ever starts without them.
// Only works in the installed app (it needs the local server); in a normal browser it quietly does nothing.

const origSet = Storage.prototype.setItem;
const origRemove = Storage.prototype.removeItem;

let keys = [];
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
    if (this === localStorage && keys.includes(k)) {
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
    // 2) anything here that the file does not have yet is saved to the file
    const set = {};
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v !== null && values[k] !== v) set[k] = v;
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
