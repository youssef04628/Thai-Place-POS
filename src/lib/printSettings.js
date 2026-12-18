// How many receipts print when an order is first placed. Set in Manager Dashboard > Settings.
const KEY = "thaiplace_print_copies";
const DEFAULT_COPIES = 2;

export function getPrintCopies() {
  try {
    const v = parseInt(localStorage.getItem(KEY), 10);
    if (!isNaN(v) && v >= 0 && v <= 9) return v;
  } catch {}
  return DEFAULT_COPIES;
}

export function setPrintCopies(n) {
  try { localStorage.setItem(KEY, String(n)); } catch {}
}
