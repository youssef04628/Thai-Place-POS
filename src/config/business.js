// ============================================================
//  BUSINESS SETTINGS  (src/config/business.js)
//  This one file holds everything that is specific to ONE business.
//  The POS Maker writes this file for each new customer.
// ============================================================
const business = {
  type: "restaurant",            // "restaurant" for now (salon comes later)

  name: "Thai Place Restaurant", // printed on receipts and reports
  shortName: "Thai Place",       // big title on the staff login page
  tagline: "A Taste of Thailand",// red ribbon on the login page ("" = no ribbon)

  addressLines: ["700 Nutt Road, #730", "Phoenixville, PA 19460"],
  website: "iLoveThaiPlace.com", // "" = leave off the receipt
  phone: "(610) 917-9943",       // "" = leave off the receipt

  taxRate: 0.06,                 // 6%
  terminalNumber: 1,             // printed as Terminal# on receipts
  lunchEndsHour: 15,             // checks before this hour (24h) say LUNCH, after say DINNER
  autoLogoutSeconds: 75,         // staff are signed out after this long with no touches
  defaultManagerPin: "9943",     // used until the manager changes it

  hasLogo: true,                 // false = show the name instead of public/logo.png (set by the POS Maker)
  logoUrl: "/logo.png",          // the logo file in the public folder (set by the POS Maker)
  loginLogo: false,              // true = show public/logo.png on the staff login page (set by the POS Maker)
  colorByCategory: false,        // true = menu tiles colored by category (set by the POS Maker)

  // FEATURE SWITCHES - turn parts of the POS on or off for this business.
  // (The POS Maker sets these. squareTerminal needs the installed .exe app.)
  features: {
    giftCards: true,        // sell and accept gift cards
    discounts: true,        // Discount buttons
    gratuity: true,         // Gratuity buttons
    splitChecks: true,      // Split Check on the table map
    refunds: true,          // Refund button on the Orders page
    squareTerminal: false,  // "Pay by Card" that sends the amount to a Square Terminal
  },

  // Floor plan: sections shown on the Dine In screen, in order.
  tableSections: [
    { title: "Front — Booths", icon: "🪟", tables: ["1", "2", "3", "4", "5", "6", "7"] },
    { title: "Middle",         icon: "🍽️", tables: ["8", "9", "10", "11", "12"] },
    { title: "Back",           icon: "🔙", tables: ["12a", "14"] },
  ],
};

const escHtml = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The centered header used at the top of receipts and reports.
export function receiptHeaderHtml() {
  const lines = [...business.addressLines, business.website, business.phone]
    .filter(Boolean)
    .map(escHtml)
    .join("<br>");
  return `<div class="c brand">${escHtml(business.name.toUpperCase())}</div>
    <div class="c small">${lines}</div>`;
}

const FEATURE_DEFAULTS = { giftCards: true, discounts: true, gratuity: true, splitChecks: true, refunds: true, squareTerminal: false };

// hasFeature("gratuity") -> true/false
export function hasFeature(name) {
  const f = business.features || {};
  return name in f ? !!f[name] : !!FEATURE_DEFAULTS[name];
}

export default business;
