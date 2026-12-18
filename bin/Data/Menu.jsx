// Thai Place - Full Menu Data
export const MENU_CATEGORIES = [
  { id: "appetizers", name: "Appetizers", icon: "🥟" },
  { id: "soups/salads", name: "Soups & Salads", icon: "🍜" },
  { id: "noodles", name: "Curries & Noodles", icon: "🍛" },
  { id: "stir_fries", name: "Stir Fries", icon: "🥘" },
  { id: "fried_rice", name: "Fried Rice", icon: "🍚" },
  { id: "seafood", name: "Duck & Seafood", icon: "🦆" },
  { id: "sides", name: "Sides", icon: "🥢" },
  { id: "drinks", name: "Drinks", icon: "🥤" },
  { id: "desserts", name: "Desserts", icon: "🍨" },
];

export const PROTEIN_OPTIONS = [
  { label: "Tofu", price: 17.50 },
  { label: "Mock Chicken", price: 17.50 },
  { label: "Mock Duck", price: 17.50 },
  { label: "Chicken", price: 17.50 },
  { label: "Pork", price: 17.50 },
  { label: "Beef", price: 18.50 },
  { label: "Duck", price: 19.50 },
  { label: "Shrimp", price: 19.50 },
  { label: "Seafood", price: 21.50 },
];

export const EXTRA_PROTEIN_OPTIONS = [
  { label: "Extra Tofu", price: 2.00 },
  { label: "Extra Mock Chicken", price: 3.00 },
  { label: "Extra Mock Duck", price: 3.00 },
  { label: "Extra Mixed Vegetables", price: 3.00 },
  { label: "Extra Chicken", price: 3.00 },
  { label: "Extra Pork", price: 3.00 },
  { label: "Extra Beef", price: 4.00 },
  { label: "Extra Shrimp", price: 4.00 },
  { label: "Extra Duck", price: 4.00 },
];

export const SPICE_LEVELS = ["Mild", "Medium", "Spicy", "Thai Spicy"];

export const MENU_ITEMS = [
  // === APPETIZERS ===
  { id: "1", num: "1", name: "Vegetable Spring Rolls (4)", price: 8.50, category: "appetizers", hasProtein: false },
  { id: "2", num: "2", name: "Thai Spring Rolls (4)", price: 9.50, category: "appetizers", hasProtein: false },
  { id: "3", num: "3", name: "Tulip (4)", price: 9.50, category: "appetizers", hasProtein: false },
  { id: "4", num: "4", name: "Tofu Todd (8)", price: 7.50, category: "appetizers", hasProtein: false },
  { id: "5", num: "5", name: "Butterfly (6)", price: 8.50, category: "appetizers", hasProtein: false },
  { id: "6", num: "6", name: "Chicken Satay (4)", price: 9.50, category: "appetizers", hasProtein: false },
  { id: "7", num: "7", name: "Fried Thai Dumplings (6)", price: 9.50, category: "appetizers", hasProtein: false,
    options: [{ label: "Chicken", price: 0 }, { label: "Pork", price: 0 }] },
  { id: "8", num: "8", name: "Chicken Wings (6)", price: 13.50, category: "appetizers", hasProtein: false,
    options: [{ label: "Sweet Tamarind Sauce", price: 0 }, { label: "Spicy Chili Sauce", price: 0 }] },
  { id: "9", num: "9", name: "Deep Fried Squid", price: 10.50, category: "appetizers", hasProtein: false },
  { id: "10", num: "10", name: "BBQ Squid", price: 10.50, category: "appetizers", hasProtein: false },
  { id: "11", num: "11", name: "Taro (6)", price: 10.50, category: "appetizers", hasProtein: false },
  { id: "12", num: "12", name: "Meing Cum (6)", price: 12.50, category: "appetizers", hasProtein: false },
  { id: "13", num: "13", name: "Shrimp in a Blanket (6)", price: 9.50, category: "appetizers", hasProtein: false },
  { id: "14", num: "14", name: "Golden Triangle (8)", price: 15.50, category: "appetizers", hasProtein: false },
  { id: "15", num: "15", name: "A Taste of Thailand", price: 16.50, category: "appetizers", hasProtein: false },
  { id: "15a", num: "15a", name: "Vegetable Dumplings (5)", price: 8.50, category: "appetizers", hasProtein: false },

  // === SOUPS ===
  { id: "16", num: "16", name: "Tom Yum", category: "soups/salads", hasProtein: false,
    options: [
      { label: "Vegetarian", price: 8.50 },
      { label: "Chicken", price: 8.50 },
      { label: "Shrimp", price: 9.50 },
      { label: "Fish (Tilapia)", price: 9.50 },
      { label: "Seafood", price: 10.50 },
    ]},
  { id: "17", num: "17", name: "Tom Kha", category: "soups/salads", hasProtein: false,
    options: [
      { label: "Vegetarian", price: 8.50 },
      { label: "Chicken", price: 8.50 },
      { label: "Shrimp", price: 9.50 },
    ]},
  { id: "18", num: "18", name: "Kang Jued", category: "soups/salads", hasProtein: false,
    options: [
      { label: "Vegetarian (Tofu)", price: 8.50 },
      { label: "Chicken", price: 8.50 },
      { label: "Pork", price: 8.50 },
    ]},

  // === SALADS ===
  { id: "19", num: "19", name: "Cucumber Salad", price: 8.50, category: "soups/salads", hasProtein: false },
  { id: "20", num: "20", name: "Tofu Salad", price: 10.50, category: "soups/salads", hasProtein: false },
  { id: "21", num: "21", name: "Som Tum", category: "soups/salads", hasProtein: false,
    options: [
      { label: "Cabbage", price: 8.50 },
      { label: "Papaya", price: 9.50 },
    ]},
  { id: "22", num: "22", name: "Salad Kack", price: 9.50, category: "soups/salads", hasProtein: false },
  { id: "23", num: "23", name: "Larb", price: 15.50, category: "soups/salads", hasProtein: false,
    options: [{ label: "Chicken", price: 0 }, { label: "Pork", price: 0 }] },
  { id: "24", num: "24", name: "Beef Salad (Yum Nua Yang)", price: 17.50, category: "soups/salads", hasProtein: false },
  { id: "25", num: "25", name: "Squid Salad (Yum Pla Muk)", price: 17.50, category: "soups/salads", hasProtein: false },
  { id: "26", num: "26", name: "Yum Woon Sen", price: 18.50, category: "soups/salads", hasProtein: false },
  { id: "27", num: "27", name: "Plah Goong", price: 18.50, category: "soups/salads", hasProtein: false },
  { id: "28", num: "28", name: "Yum Thai Seafood", price: 18.50, category: "soups/salads", hasProtein: false },

  // === SPECIALTIES ===
  { id: "29", num: "29", name: "Kanom Bueng (Thai Crepe)", price: 18.50, category: "soups/salads", hasProtein: false },
  { id: "30", num: "30", name: "Mee Grob", price: 18.50, category: "soups/salads", hasProtein: false },

  // === CURRIES & NOODLES ===
  { id: "31", num: "31", name: "Massamun", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "32", num: "32", name: "Chu Chee", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "33", num: "33", name: "Panang", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "34", num: "34", name: "Gang Garee", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "35", num: "35", name: "Green Curry", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "36", num: "36", name: "Gang Pa", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "37", num: "37", name: "Pho", price: 18.50, category: "noodles", hasProtein: false },
  { id: "38", num: "38", name: "Tom Yum Sen Yai", price: 18.50, category: "noodles", hasProtein: false },
  { id: "39", num: "39", name: "Pad Wood Sen", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "40", num: "40", name: "Pad Thai", category: "noodles", hasProtein: true, hasSpice: false },
  { id: "41", num: "41", name: "Drunken Noodles", category: "noodles", hasProtein: true, hasSpice: true },
  { id: "42", num: "42", name: "Pad Se Ew", category: "noodles", hasProtein: true, hasSpice: false },

  // === STIR FRIES ===
  { id: "43", num: "43", name: "Mixed Vegetables", price: 17.50, category: "stir_fries", hasProtein: false },
  { id: "44", num: "44", name: "Rama Sunset", price: 18.50, category: "stir_fries", hasProtein: false },
  { id: "45", num: "45", name: "Cashew Nut", category: "stir_fries", hasProtein: true, hasSpice: false },
  { id: "46", num: "46", name: "Sweet & Sour", category: "stir_fries", hasProtein: true, hasSpice: false },
  { id: "47", num: "47", name: "Garlic & Pepper", category: "stir_fries", hasProtein: true, hasSpice: true },
  { id: "48", num: "48", name: "Ginger", category: "stir_fries", hasProtein: true, hasSpice: false },
  { id: "49", num: "49", name: "Basil (Pad Kra Prao)", category: "stir_fries", hasProtein: true, hasSpice: true },
  { id: "50", num: "50", name: "Prik King", category: "stir_fries", hasProtein: true, hasSpice: true },

  // === FRIED RICE ===
  { id: "52", num: "52", name: "Thai Fried Rice", category: "fried_rice", hasProtein: true, hasSpice: false },
  { id: "53", num: "53", name: "Basil Fried Rice", category: "fried_rice", hasProtein: true, hasSpice: true },
  { id: "54", num: "54", name: "Pineapple Fried Rice", category: "fried_rice", hasProtein: true, hasSpice: false },
  { id: "55", num: "55", name: "Crab Fried Rice", price: 19.50, category: "fried_rice", hasProtein: false },

  // === DUCK & SEAFOOD ===
  { id: "56", num: "56", name: "Praya Duck", price: 28.50, category: "seafood", hasProtein: false },
  { id: "57", num: "57", name: "Crispy Duck Basil", price: 28.50, category: "seafood", hasProtein: false, hasSpice: true },
  { id: "58", num: "58", name: "Tamarind Duck", price: 28.50, category: "seafood", hasProtein: false },
  { id: "59", num: "59", name: "Gang Pa Duck", price: 28.50, category: "seafood", hasProtein: false, hasSpice: true },
  { id: "60", num: "60", name: "Soft Shell Crab", price: 28.50, category: "seafood", hasProtein: false,
    options: [{ label: "Tamarind Sauce", price: 0 }, { label: "Chu Chee Sauce", price: 0 }] },
  { id: "61", num: "61", name: "Crispy Fish (Tilapia)", price: 23.50, category: "seafood", hasProtein: false,
    options: [{ label: "Chu Chee Sauce", price: 0 }, { label: "Garlic & Pepper Sauce", price: 0 }, { label: "Sweet & Sour Sauce", price: 0 }] },
  { id: "62", num: "62", name: "Pla Rad Prik", price: 23.50, category: "seafood", hasProtein: false, hasSpice: true },
  { id: "63", num: "63", name: "Salmon Panang", price: 25.50, category: "seafood", hasProtein: false, hasSpice: true },
  { id: "64", num: "64", name: "Sizzling Seafood", price: 27.50, category: "seafood", hasProtein: false, hasSpice: true },

  // === SIDES ===
  { id: "s1", num: "65", name: "White Rice", price: 3.00, category: "sides", hasProtein: false },
  { id: "s2", num: "66", name: "Brown Rice", price: 4.00, category: "sides", hasProtein: false },
  { id: "s3", num: "67", name: "Sticky Rice", price: 4.00, category: "sides", hasProtein: false },
  { id: "s4", num: "68", name: "Steamed Noodles", price: 3.00, category: "sides", hasProtein: false },
  { id: "s5", num: "69", name: "Peanut Sauce", price: 2.00, category: "sides", hasProtein: false },
  { id: "s6", num: "70", name: "Cucumber Sauce", price: 2.00, category: "sides", hasProtein: false },

  // === DRINKS ===
  { id: "d1", num: "71", name: "Thai Iced Tea", price: 5.00, category: "drinks", hasProtein: false },
  { id: "d2", num: "72", name: "Thai Iced Coffee", price: 5.00, category: "drinks", hasProtein: false },
  { id: "d3", num: "73", name: "Coconut Juice", price: 4.50, category: "drinks", hasProtein: false },
  { id: "d4", num: "74", name: "Lemonade", price: 3.50, category: "drinks", hasProtein: false },
  { id: "d5", num: "75", name: "Hot Tea", price: 3.00, category: "drinks", hasProtein: false },
  { id: "d6", num: "76", name: "Soda", price: 2.50, category: "drinks", hasProtein: false },

  // === DESSERTS ===
  { id: "de1", num: "77", name: "Mango Sticky Rice", price: 12.50, category: "desserts", hasProtein: false },
  { id: "de2", num: "78", name: "Fried Banana", price: 8.50, category: "desserts", hasProtein: false },
  { id: "de3", num: "79", name: "Coconut Ice Cream", price: 7.50, category: "desserts", hasProtein: false },
  { id: "de4", num: "80", name: "Vietnamese Coffee Ice Cream", price: 7.50, category: "desserts", hasProtein: false },
];
