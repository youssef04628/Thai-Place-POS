// Check numbers work like a Micros register: one running count that keeps going from day to day
// (it does NOT start over at 1 each morning), and wraps back to the start after 9999.
// The manager can set the next number in Manager Dashboard > Settings.
const KEY = "thaiplace_next_check";
export const FIRST_CHECK = 1001;
export const MAX_CHECK = 9999;

export function peekNextCheck() {
  try {
    const n = parseInt(localStorage.getItem(KEY) || "", 10);
    if (n >= 1 && n <= MAX_CHECK) return n;
  } catch {}
  return FIRST_CHECK;
}

export function setNextCheck(n) {
  const v = Math.min(Math.max(parseInt(n, 10) || FIRST_CHECK, 1), MAX_CHECK);
  try { localStorage.setItem(KEY, String(v)); } catch {}
  return v;
}

// Hands out the next check number and moves the count on. "taken" = numbers already used today,
// so the same number is never given twice.
export function takeCheckNumber(taken = []) {
  const used = new Set(taken.map(Number));
  let n = peekNextCheck();
  for (let i = 0; i < MAX_CHECK && used.has(n); i++) n = n >= MAX_CHECK ? 1 : n + 1;
  setNextCheck(n >= MAX_CHECK ? 1 : n + 1);
  return n;
}
