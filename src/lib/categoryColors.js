// Colors for the old-register look: big colored group buttons and colored item tiles.
// All flat colors (no gradients).
export const COLORS = {
  blue: "#2B4FD8",
  green: "#3B8A3F",
  red: "#B83A3F",
  olive: "#8B8A2B",
  darkOlive: "#4A5043",
  purple: "#6B3FA0",
  navy: "#2D3B8E",
  slate: "#5B6586",
  steel: "#8FA3C7",
  deepPurple: "#3A2D6B",
  bevBlue: "#2B6FE0",
  dessertPurple: "#5B3AA8",
  sideGreen: "#4CAF2E",
};

// The big buttons across the top, and the stacked ones on the right
export function groupColor(id) {
  switch (id) {
    case "appetizers": return COLORS.blue;
    case "soups/salads": return COLORS.green;
    case "noodles": return COLORS.red;
    case "stir_fries": return COLORS.olive;
    case "seafood": return COLORS.deepPurple;
    case "drinks": return COLORS.bevBlue;
    case "desserts": return COLORS.dessertPurple;
    case "sides": return COLORS.sideGreen;
    default: return COLORS.slate;
  }
}

// Each dish tile, colored by menu number like the old register
export function tileColor(item) {
  const n = parseInt(String(item.num), 10);
  if (isNaN(n)) return COLORS.slate;
  if (String(item.num) === "15a") return COLORS.steel;
  if (n <= 15) return COLORS.blue;
  if (n <= 18) return COLORS.red;       // soups
  if (n <= 28) return COLORS.green;     // salads
  if (n <= 30) return COLORS.purple;    // specialties
  if (n <= 36) return COLORS.red;       // curries
  if (n <= 38) return COLORS.slate;     // pho, tom yum sen yai
  if (n <= 42) return COLORS.olive;     // noodles
  if (n <= 45) return COLORS.darkOlive; // combos
  if (n <= 55) return COLORS.olive;     // stir fries
  if (n <= 59) return COLORS.darkOlive; // fried rice
  if (n <= 63) return COLORS.purple;    // duck
  if (n <= 73) return COLORS.navy;      // seafood
  return groupColor(item.category);     // sides, drinks, desserts
}
