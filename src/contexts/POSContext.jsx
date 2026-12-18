// @ts-nocheck
import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { getBusinessDate } from "@/lib/businessDay";
import { base44 } from "@/api/base44Client";
import useKeyboard from "@/lib/useKeyboard";

const POSContext = createContext(null);

import business from "@/config/business";
const ORDER_DATE_KEY = "thaiplace_last_order_date";
const SHIFT_KEY = "thaiplace_shift";

// A signed-in staff member is signed out after this many seconds with no touches, clicks or key presses.
const AUTO_LOGOUT_SECONDS = business.autoLogoutSeconds;

// Auto-reset orders older than today
function checkAndResetOrders() {
  const today = getBusinessDate();
  const lastDate = localStorage.getItem(ORDER_DATE_KEY);
  if (lastDate && lastDate !== today) {
    // Archive old orders then clear
    const oldOrders = localStorage.getItem("thaiplace_orders");
    if (oldOrders) {
      const archiveKey = `thaiplace_orders_archive_${lastDate}`;
      // Keep last 7 days of archives, delete older
      const archiveKeys = Object.keys(localStorage).filter(k => k.startsWith("thaiplace_orders_archive_"));
      if (archiveKeys.length >= 7) {
        archiveKeys.sort().slice(0, archiveKeys.length - 6).forEach(k => localStorage.removeItem(k));
      }
      localStorage.setItem(archiveKey, oldOrders);
    }
    localStorage.removeItem("thaiplace_orders");
    localStorage.removeItem(SHIFT_KEY); // reset shift on new day
    console.log(`[POS] New day — orders reset from ${lastDate} to ${today}`);
  }
  localStorage.setItem(ORDER_DATE_KEY, today);
}

// Lock shown after inactivity. See-through, so you can see the screen you were on.
// ANY staff PIN unlocks it and brings you right back to the screen you were on (the person who typed it is signed in).
function LockScreen({ staff, onUnlock, onCancel }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const press = (d) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError("");
    if (next.length === 4) {
      setTimeout(async () => {
        let who = String(staff.pin) === next ? staff : null;
        if (!who) {
          try {
            const all = await base44.entities.Staff.filter({ active: true });
            who = all.find((s) => String(s.pin) === next) || null;
          } catch { who = null; }
        }
        if (who) {
          onUnlock(who);
        } else {
          setError("Incorrect PIN. Try again.");
          setPin("");
        }
      }, 100);
    }
  };

  // the real keyboard works here too
  useKeyboard((e) => {
    if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === "Backspace") { setPin((p) => p.slice(0, -1)); setError(""); e.preventDefault(); }
    else if (e.key === "Delete") { setPin(""); setError(""); e.preventDefault(); }
  });

  const hit = (fn) => (e) => { if (e.button !== undefined && e.button !== 0) return; e.preventDefault(); fn(); };
  const base = "h-[4.5rem] rounded-md border border-border flex items-center justify-center select-none touch-manipulation active:bg-primary/25 ";

  return (
    <div className="fixed inset-0 z-[90] bg-black/35 backdrop-blur-[1px] flex items-center justify-center p-6">
      <div className="bg-white/95 rounded-2xl shadow-2xl p-6 flex flex-col items-center">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-foreground">Continue where you left off</h1>
        <p className="text-muted-foreground mt-2">
          Enter your PIN
        </p>
      </div>
      <div className="flex justify-center gap-3 mb-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`w-4 h-4 rounded-full ${i < pin.length ? "bg-primary scale-110" : "bg-slate-300"}`} />
        ))}
      </div>
      <p className="h-5 text-sm text-destructive mb-2">{error}</p>
      <div className="grid grid-cols-3 gap-2 w-[340px]">
        {[7, 8, 9, 4, 5, 6, 1, 2, 3, 0, "clear", "clearall"].map((k) => {
          if (k === "clear") return <button key={k} onPointerDown={hit(() => { setPin((p) => p.slice(0, -1)); setError(""); })} className={base + "bg-secondary text-sm font-semibold uppercase tracking-wide text-slate-700"}>Clear</button>;
          if (k === "clearall") return <button key={k} onPointerDown={hit(() => { setPin(""); setError(""); })} className={base + "bg-secondary text-sm font-semibold uppercase tracking-wide text-slate-700"}>Clear All</button>;
          return <button key={k} onPointerDown={hit(() => press(String(k)))} className={base + "bg-card text-4xl font-medium"}>{k}</button>;
        })}
      </div>
      <button
        onClick={onCancel}
        className="mt-5 w-[340px] h-14 rounded-md bg-white border-2 border-slate-300 hover:border-slate-400 text-slate-800 text-lg font-bold uppercase tracking-wide shadow-sm touch-manipulation"
      >
        Sign out
      </button>
      </div>
    </div>
  );
}

export function POSProvider({ children }) {
  const [currentStaff, setCurrentStaff] = useState(null);
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState("dine_in");
  const [tableNumber, setTableNumber] = useState(null);
  const [guestCount, setGuestCount] = useState(null);
  const [shift, setShiftState] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SHIFT_KEY) || "null"); } catch { return null; }
  });

  useEffect(() => {
    checkAndResetOrders();
    // A new business day clears the old shift, so re-read it
    try { setShiftState(JSON.parse(localStorage.getItem(SHIFT_KEY) || "null")); } catch { setShiftState(null); }
  }, []);

  // ---- New day while the app stays open all night ----
  // Every 30 seconds: if the business day has changed (it starts at 9 AM), start the new day the same way
  // opening the app would (old orders archived, shift cleared) and go back to the staff login page.
  // It waits if someone is in the middle of entering an order: it only happens on the login page,
  // or once nobody has touched the screen for a minute.
  const cartRef = useRef(cart);
  cartRef.current = cart;
  useEffect(() => {
    let lastTouch = Date.now();
    const touch = () => { lastTouch = Date.now(); };
    const events = ["pointerdown", "keydown", "touchstart"];
    events.forEach((e) => window.addEventListener(e, touch, true));
    const check = () => {
      const stored = localStorage.getItem(ORDER_DATE_KEY);
      if (!stored || stored === getBusinessDate()) return;
      const onLogin = window.location.pathname === "/";
      const idle = Date.now() - lastTouch > 60000;
      if (!idle && (!onLogin || cartRef.current.length > 0)) return; // someone is using it right now: try again shortly
      try { checkAndResetOrders(); } catch (e) { /* ignore */ }
      window.location.replace("/"); // fresh start: today's empty lists, no one signed in
    };
    const iv = setInterval(check, 30000);
    return () => { clearInterval(iv); events.forEach((e) => window.removeEventListener(e, touch, true)); };
  }, []);

  // After a stretch of inactivity the screen locks: the same staff member can enter their PIN to
  // carry on where they were, or cancel to sign out and go back to the staff login page.
  // secondsLeft drives the countdown shown on screen.
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [locked, setLocked] = useState(false);
  const lockedPath = useRef(null); // where you were when the screen locked

  // Unlocking puts you back exactly where you were
  const unlock = (who) => {
    if (who && currentStaff && who.id !== currentStaff.id) setCurrentStaff(who); // a different person typed their PIN: they take over
    setLocked(false);
    const p = lockedPath.current;
    const now = window.location.pathname + window.location.search + window.location.hash;
    if (p && p !== now) {
      window.history.pushState({}, "", p);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  };

  const fullSignOut = () => {
    setLocked(false);
    setCurrentStaff(null);
    setCart([]);
    setTableNumber(null);
    setGuestCount(null);
    setSecondsLeft(null);
    // Pages that don't redirect on their own are sent to the login page here
    setTimeout(() => {
      if (window.location.pathname !== "/" && !window.location.hash) window.location.assign("/");
    }, 300);
  };

  useEffect(() => {
    if (!currentStaff) { setSecondsLeft(null); setLocked(false); return undefined; }
    if (locked) return undefined; // the lock screen is showing; no countdown
    const onManager = () =>
      window.location.pathname.startsWith("/manager") || window.location.hash.includes("/manager");
    let deadline = Date.now() + AUTO_LOGOUT_SECONDS * 1000;
    const reset = () => { deadline = Date.now() + AUTO_LOGOUT_SECONDS * 1000; };
    const tick = () => {
      // The manager dashboard never times out and shows no countdown
      if (onManager()) { reset(); setSecondsLeft(null); return; }
      // The staff login page ("/") never counts down or locks
      if (window.location.pathname === "/" && !window.location.hash.includes("/")) { reset(); setSecondsLeft(null); return; }
      const left = Math.ceil((deadline - Date.now()) / 1000);
      if (left <= 0) {
        lockedPath.current = window.location.pathname + window.location.search + window.location.hash;
        setSecondsLeft(null); setLocked(true); return;
      }
      setSecondsLeft(left <= 15 ? left : null); // only the last 15 seconds are shown, so the screen is not redrawn every second
    };
    const events = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel", "scroll"];
    events.forEach((e) => window.addEventListener(e, reset, true));
    tick();
    const interval = setInterval(tick, 500);
    return () => {
      clearInterval(interval);
      events.forEach((e) => window.removeEventListener(e, reset, true));
    };
  }, [currentStaff, locked]);

  const startShift = (registerAmount) => {
    const s = {
      startTime: new Date().toISOString(),
      registerAmount: parseFloat(registerAmount),
      endTime: null,
      endRegisterAmount: null,
    };
    localStorage.setItem(SHIFT_KEY, JSON.stringify(s));
    setShiftState(s);
  };

  const endShift = (endRegisterAmount) => {
    const s = { ...shift, endTime: new Date().toISOString(), endRegisterAmount: parseFloat(endRegisterAmount) };
    localStorage.setItem(SHIFT_KEY, JSON.stringify(s));
    setShiftState(s);
    return s;
  };

  const clearShift = () => {
    localStorage.removeItem(SHIFT_KEY);
    setShiftState(null);
  };

  const addToCart = (item) => {
    setCart((prev) => [...prev, { ...item, cartId: Date.now() + Math.random() }]);
  };
  const removeFromCart = (cartId) => setCart((prev) => prev.filter((i) => i.cartId !== cartId));
  const updateQuantity = (cartId, newQty) => {
    if (newQty <= 0) { removeFromCart(cartId); return; }
    setCart((prev) => prev.map((i) =>
      i.cartId === cartId ? { ...i, quantity: newQty, total_price: i.unit_price * newQty } : i
    ));
  };
  // Change fields on one cart line, e.g. { special_notes: "no peanuts" } or { spice_level: "Hot" }
  const updateCartItem = (cartId, patch) =>
    setCart((prev) => prev.map((i) => (i.cartId === cartId ? { ...i, ...patch } : i)));
  const clearCart = () => setCart([]);

  const cartTotal = cart.reduce((sum, i) => sum + i.total_price, 0);
  const cartTax = cartTotal * business.taxRate;
  const cartGrandTotal = cartTotal + cartTax;

  return (
    <POSContext.Provider value={{
      currentStaff, setCurrentStaff,
      cart, addToCart, removeFromCart, updateQuantity, updateCartItem, clearCart,
      orderType, setOrderType,
      tableNumber, setTableNumber,
      guestCount, setGuestCount,
      cartTotal, cartTax, cartGrandTotal,
      shift, startShift, endShift, clearShift,
      secondsLeft,
    }}>
      {children}
      {currentStaff && locked && (
        <LockScreen staff={currentStaff} onUnlock={unlock} onCancel={fullSignOut} />
      )}
    </POSContext.Provider>
  );
}

export const usePOS = () => useContext(POSContext);
