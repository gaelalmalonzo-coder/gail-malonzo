import type {
  Ingredient,
  OrderLineItem,
  ProductRecipe,
  StockMovementDelta,
} from '../types/pos';

const INITIAL_TS = 1700000000000;

export const DEFAULT_INGREDIENTS: Ingredient[] = [
  // Proteins & Meats
  {
    id: 'ing-fried-chicken',
    name: 'Fried Chicken (1-Pc Cut)',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 40,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-crispy-patty',
    name: 'Crispy Burger Patty',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 60,
    lowStockThreshold: 12,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-chicken-fillet',
    name: 'Pepper Chicken Fillet',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 45,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-chicken-strips',
    name: 'Crispy Chicken Strips (Wrap/Rice)',
    category: 'Proteins & Meats',
    unit: 'servings',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-beef-steak',
    name: 'Pepper Beef Steak Pack',
    category: 'Proteins & Meats',
    unit: 'packs',
    currentStock: 35,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-pork-tongkatsu',
    name: 'Pork Tongkatsu Cutlet',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 30,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-sharksfin',
    name: 'Sharksfin Dumplings (4-Pc Set)',
    category: 'Proteins & Meats',
    unit: 'sets',
    currentStock: 30,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-jumbo-hotdog',
    name: 'Jumbo Hotdog',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 35,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-egg',
    name: 'Fresh Egg (Omelet)',
    category: 'Proteins & Meats',
    unit: 'pcs',
    currentStock: 60,
    lowStockThreshold: 12,
    updatedAtMs: INITIAL_TS,
  },

  // Breads & Wraps
  {
    id: 'ing-burger-bun',
    name: 'Toasted Burger Bun',
    category: 'Breads & Wraps',
    unit: 'pcs',
    currentStock: 80,
    lowStockThreshold: 15,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-tortilla-wrap',
    name: 'Tortilla Wrap Sheet',
    category: 'Breads & Wraps',
    unit: 'pcs',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-toast-bread',
    name: 'Thick Toast Bread (Per Slice Set)',
    category: 'Breads & Wraps',
    unit: 'pcs',
    currentStock: 80,
    lowStockThreshold: 16,
    updatedAtMs: INITIAL_TS,
  },

  // Rice & Pasta
  {
    id: 'ing-spag-pack',
    name: 'Spaghetti Pasta & Sauce Pack',
    category: 'Rice & Pasta',
    unit: 'packs',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-steamed-rice',
    name: 'Steamed White Rice Portion',
    category: 'Rice & Pasta',
    unit: 'cups',
    currentStock: 90,
    lowStockThreshold: 18,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-turk-rice',
    name: 'Java Turk Rice Portion',
    category: 'Rice & Pasta',
    unit: 'cups',
    currentStock: 70,
    lowStockThreshold: 15,
    updatedAtMs: INITIAL_TS,
  },

  // Sides & Sauces
  {
    id: 'ing-fries-portion',
    name: 'Pepper Fries (Solo Scoop)',
    category: 'Sides & Sauces',
    unit: 'scoops',
    currentStock: 100,
    lowStockThreshold: 20,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-pepper-gravy',
    name: 'Pepper Gravy Cup',
    category: 'Sides & Sauces',
    unit: 'cups',
    currentStock: 60,
    lowStockThreshold: 12,
    updatedAtMs: INITIAL_TS,
  },

  // Toast Fillings
  {
    id: 'ing-choco-filling',
    name: 'Choco Bom Filling Portion',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-cheese-sauce',
    name: 'Melted Cheese Filling',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 60,
    lowStockThreshold: 12,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-ham-slice',
    name: 'Savory Ham Slice',
    category: 'Toast Fillings',
    unit: 'slices',
    currentStock: 40,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-condensed-milk',
    name: 'Sweet Condensed Drizzle',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 40,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-chinese-pork-mix',
    name: 'Chinese Pork & Veggies Filling',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 35,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-jalapeno',
    name: 'Sliced Jalapeno Portion',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 35,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-garlic-butter',
    name: 'Herb Garlic Butter Spread',
    category: 'Toast Fillings',
    unit: 'portions',
    currentStock: 40,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },

  // Drinks & Cups
  {
    id: 'ing-drink-cup',
    name: 'Cold Beverage Cup & Lid',
    category: 'Drinks & Cups',
    unit: 'cups',
    currentStock: 120,
    lowStockThreshold: 25,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-iced-tea',
    name: 'Iced Tea Mix Portion',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 80,
    lowStockThreshold: 15,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-choco-base',
    name: 'Chocolate / Ice Cocoa Powder',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-taro-base',
    name: 'Taro Milky Powder',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-latte-base',
    name: 'Iced Latte Coffee Mix',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 40,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-milk-base',
    name: 'Korean Milky Fresh Milk Base',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 60,
    lowStockThreshold: 12,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-blueberry-jam',
    name: 'Blueberry Compote',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 30,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-mango-puree',
    name: 'Golden Mango Puree',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 30,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-strawberry-jam',
    name: 'Crushed Strawberry Puree',
    category: 'Drinks & Cups',
    unit: 'servings',
    currentStock: 35,
    lowStockThreshold: 8,
    updatedAtMs: INITIAL_TS,
  },
  {
    id: 'ing-pearls',
    name: 'Tapioca Pearls Scoop',
    category: 'Drinks & Cups',
    unit: 'scoops',
    currentStock: 50,
    lowStockThreshold: 10,
    updatedAtMs: INITIAL_TS,
  },
];

export const DEFAULT_RECIPES: ProductRecipe[] = [
  // Spag & Burgers
  { itemId: 'spaghetti', ingredients: [{ ingredientId: 'ing-spag-pack', qty: 1 }] },
  {
    itemId: 'crispy-burger',
    ingredients: [
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-crispy-patty', qty: 1 },
    ],
  },
  {
    itemId: 'pepper-fillet-sandwich',
    ingredients: [
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-chicken-fillet', qty: 1 },
    ],
  },
  {
    itemId: 'chicken-wrap-85',
    ingredients: [
      { ingredientId: 'ing-tortilla-wrap', qty: 1 },
      { ingredientId: 'ing-chicken-strips', qty: 1 },
    ],
  },
  {
    itemId: 'chicken-wrap-90',
    ingredients: [
      { ingredientId: 'ing-tortilla-wrap', qty: 1 },
      { ingredientId: 'ing-chicken-strips', qty: 2 },
    ],
  },
  { itemId: 'pepper-fries-small', ingredients: [{ ingredientId: 'ing-fries-portion', qty: 1 }] },
  { itemId: 'pepper-fries-large', ingredients: [{ ingredientId: 'ing-fries-portion', qty: 2 }] },

  // Rice & Turk Rice
  {
    itemId: 'pepper-chicken',
    ingredients: [
      { ingredientId: 'ing-fried-chicken', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
      { ingredientId: 'ing-pepper-gravy', qty: 1 },
    ],
  },
  {
    itemId: 'pepper-steak',
    ingredients: [
      { ingredientId: 'ing-beef-steak', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
    ],
  },
  {
    itemId: 'chicken-spag-meal',
    ingredients: [
      { ingredientId: 'ing-fried-chicken', qty: 1 },
      { ingredientId: 'ing-spag-pack', qty: 1 },
    ],
  },
  {
    itemId: 'omelet-rice-tongkatsu',
    ingredients: [
      { ingredientId: 'ing-pork-tongkatsu', qty: 1 },
      { ingredientId: 'ing-egg', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
    ],
  },
  {
    itemId: 'pepper-chicken-turk-rice',
    ingredients: [
      { ingredientId: 'ing-chicken-strips', qty: 1 },
      { ingredientId: 'ing-turk-rice', qty: 1 },
    ],
  },
  {
    itemId: 'sharksfin-turk-rice',
    ingredients: [
      { ingredientId: 'ing-sharksfin', qty: 1 },
      { ingredientId: 'ing-turk-rice', qty: 1 },
    ],
  },
  {
    itemId: 'omelet-tongkatsu-turk-rice',
    ingredients: [
      { ingredientId: 'ing-pork-tongkatsu', qty: 1 },
      { ingredientId: 'ing-egg', qty: 1 },
      { ingredientId: 'ing-turk-rice', qty: 1 },
    ],
  },
  {
    itemId: 'ome-hotdog-turk-rice',
    ingredients: [
      { ingredientId: 'ing-jumbo-hotdog', qty: 1 },
      { ingredientId: 'ing-egg', qty: 1 },
      { ingredientId: 'ing-turk-rice', qty: 1 },
    ],
  },

  // Combos & Meals
  {
    itemId: 'cb-combo-69',
    ingredients: [
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-crispy-patty', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'cb-combo-99',
    ingredients: [
      { ingredientId: 'ing-burger-bun', qty: 2 },
      { ingredientId: 'ing-crispy-patty', qty: 2 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'sandwich-meal',
    ingredients: [
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-chicken-fillet', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'spag-meal',
    ingredients: [
      { ingredientId: 'ing-spag-pack', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'spag-burger-combo',
    ingredients: [
      { ingredientId: 'ing-spag-pack', qty: 1 },
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-crispy-patty', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'spag-combo',
    ingredients: [
      { ingredientId: 'ing-spag-pack', qty: 1 },
      { ingredientId: 'ing-burger-bun', qty: 1 },
      { ingredientId: 'ing-chicken-fillet', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'pepper-spag-bom',
    ingredients: [
      { ingredientId: 'ing-spag-pack', qty: 1 },
      { ingredientId: 'ing-toast-bread', qty: 1 },
      { ingredientId: 'ing-choco-filling', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'wrap-meal',
    ingredients: [
      { ingredientId: 'ing-tortilla-wrap', qty: 1 },
      { ingredientId: 'ing-chicken-strips', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'wrap-combo-a',
    ingredients: [
      { ingredientId: 'ing-tortilla-wrap', qty: 2 },
      { ingredientId: 'ing-chicken-strips', qty: 2 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'double-wrap-combo',
    ingredients: [
      { ingredientId: 'ing-tortilla-wrap', qty: 2 },
      { ingredientId: 'ing-chicken-strips', qty: 2 },
      { ingredientId: 'ing-fries-portion', qty: 2 },
      { ingredientId: 'ing-drink-cup', qty: 2 },
      { ingredientId: 'ing-iced-tea', qty: 2 },
    ],
  },
  {
    itemId: 'pepper-chicken-combo',
    ingredients: [
      { ingredientId: 'ing-fried-chicken', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
      { ingredientId: 'ing-pepper-gravy', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'pepper-chicken-bom-combo',
    ingredients: [
      { ingredientId: 'ing-fried-chicken', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
      { ingredientId: 'ing-pepper-gravy', qty: 1 },
      { ingredientId: 'ing-toast-bread', qty: 1 },
      { ingredientId: 'ing-choco-filling', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'chicken-meal-149',
    ingredients: [
      { ingredientId: 'ing-fried-chicken', qty: 1 },
      { ingredientId: 'ing-spag-pack', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'ps-steak-99',
    ingredients: [
      { ingredientId: 'ing-beef-steak', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'ps-steak-125',
    ingredients: [
      { ingredientId: 'ing-beef-steak', qty: 1 },
      { ingredientId: 'ing-steamed-rice', qty: 1 },
      { ingredientId: 'ing-toast-bread', qty: 1 },
      { ingredientId: 'ing-choco-filling', qty: 1 },
      { ingredientId: 'ing-fries-portion', qty: 1 },
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-iced-tea', qty: 1 },
    ],
  },
  {
    itemId: 'ps-steak-190',
    ingredients: [
      { ingredientId: 'ing-beef-steak', qty: 2 },
      { ingredientId: 'ing-steamed-rice', qty: 2 },
      { ingredientId: 'ing-fries-portion', qty: 2 },
      { ingredientId: 'ing-drink-cup', qty: 2 },
      { ingredientId: 'ing-iced-tea', qty: 2 },
    ],
  },

  // Toast B1G1 (2 toasts per B1G1 order)
  {
    itemId: 'toast-choco-bom',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-choco-filling', qty: 2 },
    ],
  },
  {
    itemId: 'toast-cheesy',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-cheese-sauce', qty: 2 },
    ],
  },
  {
    itemId: 'toast-ham-cheese',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-ham-slice', qty: 2 },
      { ingredientId: 'ing-cheese-sauce', qty: 2 },
    ],
  },
  {
    itemId: 'toast-cheesy-condence',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-cheese-sauce', qty: 2 },
      { ingredientId: 'ing-condensed-milk', qty: 2 },
    ],
  },
  {
    itemId: 'toast-chinese-pork',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-chinese-pork-mix', qty: 2 },
    ],
  },
  {
    itemId: 'toast-cheesy-jalapeno',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-cheese-sauce', qty: 2 },
      { ingredientId: 'ing-jalapeno', qty: 2 },
    ],
  },
  {
    itemId: 'toast-garlic-butter',
    ingredients: [
      { ingredientId: 'ing-toast-bread', qty: 2 },
      { ingredientId: 'ing-garlic-butter', qty: 2 },
    ],
  },

  // Milky & Drinks
  {
    itemId: 'drink-blueberry',
    ingredients: [
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-milk-base', qty: 1 },
      { ingredientId: 'ing-blueberry-jam', qty: 1 },
      { ingredientId: 'ing-pearls', qty: 1 },
    ],
  },
  {
    itemId: 'drink-mango',
    ingredients: [
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-milk-base', qty: 1 },
      { ingredientId: 'ing-mango-puree', qty: 1 },
    ],
  },
  {
    itemId: 'drink-strawberry',
    ingredients: [
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-milk-base', qty: 1 },
      { ingredientId: 'ing-strawberry-jam', qty: 1 },
    ],
  },
  {
    itemId: 'drink-ice-cocoa',
    ingredients: [
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-choco-base', qty: 1 },
      { ingredientId: 'ing-milk-base', qty: 1 },
    ],
  },
  {
    itemId: 'drink-taro-milky',
    ingredients: [
      { ingredientId: 'ing-drink-cup', qty: 1 },
      { ingredientId: 'ing-taro-base', qty: 1 },
      { ingredientId: 'ing-milk-base', qty: 1 },
      { ingredientId: 'ing-pearls', qty: 1 },
    ],
  },
];

const VARIANT_DRINK_MAP: Record<string, string> = {
  'Iced Tea': 'ing-iced-tea',
  Chocolate: 'ing-choco-base',
  Taro: 'ing-taro-base',
  Latte: 'ing-latte-base',
};

export function computeOrderIngredientDeltas(
  orderItems: OrderLineItem[],
  recipes: ProductRecipe[],
  ingredients: Ingredient[],
  direction: 'deduct' | 'restore' = 'deduct'
): StockMovementDelta[] {
  const recipeMap = new Map<string, ProductRecipe>();
  for (const r of recipes) {
    recipeMap.set(r.itemId, r);
  }
  const ingMap = new Map<string, Ingredient>();
  for (const ing of ingredients) {
    ingMap.set(ing.id, ing);
  }

  const totals = new Map<string, number>();
  const sign = direction === 'deduct' ? -1 : 1;

  for (const line of orderItems) {
    const recipe = recipeMap.get(line.itemId);
    if (!recipe || recipe.ingredients.length === 0) continue;

    for (const ri of recipe.ingredients) {
      let targetIngId = ri.ingredientId;
      // Swap default Iced Tea base when combo cashier selected Chocolate / Taro / Latte
      if (targetIngId === 'ing-iced-tea' && line.variant && VARIANT_DRINK_MAP[line.variant]) {
        const variantId = VARIANT_DRINK_MAP[line.variant];
        if (ingMap.has(variantId)) {
          targetIngId = variantId;
        }
      }
      if (!ingMap.has(targetIngId)) continue;
      const amount = Math.max(0, ri.qty) * Math.max(1, line.qty);
      if (amount <= 0) continue;
      totals.set(targetIngId, (totals.get(targetIngId) || 0) + sign * amount);
    }
  }

  const deltas: StockMovementDelta[] = [];
  for (const [ingredientId, delta] of totals.entries()) {
    const ing = ingMap.get(ingredientId);
    if (!ing || delta === 0) continue;
    deltas.push({
      ingredientId,
      ingredientName: ing.name,
      delta: Number(delta.toFixed(2)),
      unit: ing.unit,
    });
  }
  return deltas;
}

export function applyIngredientDeltas(
  ingredients: Ingredient[],
  deltas: StockMovementDelta[],
  nowMs = Date.now()
): Ingredient[] {
  const deltaMap = new Map<string, number>();
  for (const d of deltas) {
    deltaMap.set(d.ingredientId, (deltaMap.get(d.ingredientId) || 0) + d.delta);
  }

  return ingredients.map((ing) => {
    const change = deltaMap.get(ing.id);
    if (change === undefined || change === 0) return ing;
    const nextStock = Math.max(0, Number((ing.currentStock + change).toFixed(2)));
    return {
      ...ing,
      currentStock: nextStock,
      updatedAtMs: nowMs,
    };
  });
}

export function computeSellablePortions(
  recipe: ProductRecipe | undefined,
  ingredients: Ingredient[]
): { maxPortions: number | null; limitingIngredient: Ingredient | null } {
  if (!recipe || recipe.ingredients.length === 0) {
    return { maxPortions: null, limitingIngredient: null };
  }

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  let minPortions = Infinity;
  let limiting: Ingredient | null = null;

  for (const ri of recipe.ingredients) {
    if (ri.qty <= 0) continue;
    const ing = ingMap.get(ri.ingredientId);
    if (!ing) continue;
    const possible = Math.floor(ing.currentStock / ri.qty);
    if (possible < minPortions) {
      minPortions = possible;
      limiting = ing;
    }
  }

  if (!Number.isFinite(minPortions)) {
    return { maxPortions: null, limitingIngredient: null };
  }

  return { maxPortions: Math.max(0, minPortions), limitingIngredient: limiting };
}
