export const PLANS = {
  monthly: { id: "monthly", label: "Monthly", price: 6000, days: 30 },
  quarterly: { id: "quarterly", label: "Quarterly", price: 16000, days: 90 },
  annual: { id: "annual", label: "Annual", price: 55000, days: 365 },
};

export const METHODS = [
  { id: "cash", label: "Cash" },
  { id: "card", label: "Card" },
  { id: "jazzcash", label: "JazzCash" },
  { id: "easypaisa", label: "Easypaisa" },
];

export const METHOD_LABELS = { 
  cash: "Cash",
  card: "Card",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  demo: "Demo payment (mock)",
};

export const PRODUCTS = [
  { id: "pt-12", name: "PT Pack · 12 sessions", category: "pt", description: "Three sessions a week for a month. Best value per session.", price: 25000, unit: "12 sessions", emoji: "🔥", trackStock: false, stock: null, sortOrder: 1 },
  { id: "pt-8", name: "PT Pack · 8 sessions", category: "pt", description: "Two sessions a week for a month, with a progress check.", price: 18000, unit: "8 sessions", emoji: "💪", trackStock: false, stock: null, sortOrder: 2 },
  { id: "pt-1", name: "PT Session", category: "pt", description: "One-on-one hour with a certified trainer.", price: 2500, unit: "per session", emoji: "🏋️", trackStock: false, stock: null, sortOrder: 3 },
  { id: "diet-fat", name: "Fat-Loss Diet + Weekly Check-ins", category: "diet", description: "Plan updated every week after a weigh-in on WhatsApp.", price: 10000, unit: "12 weeks", emoji: "📋", trackStock: false, stock: null, sortOrder: 4 },
  { id: "diet-muscle", name: "Muscle Gain Diet Plan", category: "diet", description: "High-protein plan with macros and simple home recipes.", price: 6500, unit: "8 weeks", emoji: "🍗", trackStock: false, stock: null, sortOrder: 5 },
  { id: "diet-starter", name: "Starter Diet Plan", category: "diet", description: "Desi-friendly meal plan built around your goal, with a grocery list.", price: 4000, unit: "4 weeks", emoji: "🥗", trackStock: false, stock: null, sortOrder: 6 },
  { id: "mass", name: "Mass Gainer 6 lb", category: "protein", description: "For hard gainers. Vanilla.", price: 18000, unit: "6 lb bag", emoji: "📦", trackStock: true, stock: 0, sortOrder: 7 },
  { id: "bar", name: "Protein Bar", category: "protein", description: "20 g protein, peanut or chocolate.", price: 450, unit: "1 bar", emoji: "🍫", trackStock: true, stock: 36, sortOrder: 8 },
  { id: "shake", name: "Protein Shake", category: "protein", description: "Made fresh at the counter after your workout.", price: 650, unit: "1 shake", emoji: "🥤", trackStock: true, stock: 30, sortOrder: 9 },
  { id: "whey-2", name: "Whey Protein 2 lb", category: "protein", description: "Chocolate, about 27 servings.", price: 14500, unit: "2 lb tub", emoji: "🥛", trackStock: true, stock: 8, sortOrder: 10 },
  { id: "whey-5", name: "Whey Protein 5 lb", category: "protein", description: "Chocolate or vanilla, about 68 servings.", price: 32000, unit: "5 lb tub", emoji: "🧴", trackStock: true, stock: 3, sortOrder: 11 },
];
