export type MenuCategory =
  | 'Combos & Meals'
  | 'Spag & Burgers'
  | 'Rice & Turk Rice'
  | 'Toast B1G1'
  | 'Milky & Drinks';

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
