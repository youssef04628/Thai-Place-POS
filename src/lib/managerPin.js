// Manager PIN helpers + settings for what needs manager approval.
const MANAGER_PIN_KEY = "thaiplace_manager_pin";
const DEFAULT_PIN = "9943";

export function getManagerPin() {
  return localStorage.getItem(MANAGER_PIN_KEY) || DEFAULT_PIN;
}

export function isManager(staff) {
  return staff?.role === "manager";
}

// Managers never have to type the PIN. For everyone else:
export const DISCOUNT_NEEDS_MANAGER_PIN = false;
export const REFUND_NEEDS_MANAGER_PIN = false;
