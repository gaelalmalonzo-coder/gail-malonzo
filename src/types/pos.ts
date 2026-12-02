export type PresetMenuCategory =
  | 'Combos & Meals'
  | 'Spag & Burgers'
  | 'Rice & Turk Rice'
  | 'Toast B1G1'
  | 'Milky & Drinks';

export type MenuCategory = PresetMenuCategory | (string & {});

export type OrderType = 'dine-in' | 'takeout' | 'delivery';
export type PaymentMethod = 'cash' | 'gcash' | 'maya' | 'bank' | 'cod';
export type OrderStatus = 'preparing' | 'completed' | 'cancelled';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  description: string;
  image: string;
  badge?: string;
  hasDrinkChoice?: boolean;
  available: boolean;
  sortOrder: number;
}

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  price: number;
  qty: number;
  image: string;
  variant?: string;
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  image: string;
  variant?: string;
}

export interface PosOrder {
  id: string;
  storeId: string;
  storeOwnerId: string;
  receiptNumber: string;
  orderType: OrderType;
  customerName: string;
  deliveryNote: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  cashReceived: number;
  changeDue: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  cashierUid: string;
  cashierName: string;
  notes: string;
  createdAtMs: number;
}

export interface StoreProfile {
  id: string;
  name: string;
  branch: string;
  ownerId: string;
  ownerEmail: string;
}

export interface StoreMember {
  uid: string;
  storeId: string;
  storeOwnerId: string;
  displayName: string;
  role: 'admin' | 'cashier';
  active: boolean;
}

export interface StoreInvite {
  id: string;
  storeId: string;
  storeOwnerId: string;
  email: string;
  role: 'cashier';
  active: boolean;
}

export type PresetIngredientCategory =
  | 'Proteins & Meats'
  | 'Breads & Wraps'
  | 'Rice & Pasta'
  | 'Sides & Sauces'
  | 'Toast Fillings'
  | 'Drinks & Cups';

export type IngredientCategory = PresetIngredientCategory | (string & {});

export interface Ingredient {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  notes?: string;
  sortOrder?: number;
  lastRestockedAtMs?: number;
  nextUpdateDate?: string;
  updatedAtMs: number;
}

export interface RecipeIngredient {
  ingredientId: string;
  qty: number;
}

export interface ProductRecipe {
  itemId: string;
  ingredients: RecipeIngredient[];
  updatedAtMs?: number;
}

export interface StockMovementDelta {
  ingredientId: string;
  ingredientName: string;
  delta: number;
  unit: string;
}

export type StockMovementType = 'sale' | 'restock' | 'cancel_restore' | 'adjustment';

export interface StockMovement {
  id: string;
  type: StockMovementType;
  reference: string;
  summary: string;
  deltas: StockMovementDelta[];
  actorName: string;
  createdAtMs: number;
}

export interface StoreBackupPayload {
  version: number;
  exportedAtMs: number;
  storeName: string;
  storeBranch: string;
  menuItems: MenuItem[];
  ingredients: Ingredient[];
  recipes: ProductRecipe[];
  stockMovements: StockMovement[];
}

export interface StoreBackupRecord {
  id: string;
  storeId: string;
  storeOwnerId: string;
  label: string;
  createdBy: string;
  createdByName: string;
  createdAtMs: number;
  menuCount: number;
  ingredientCount: number;
  recipeCount: number;
  payload: StoreBackupPayload;
}


