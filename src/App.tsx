import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ShoppingBag, X } from 'lucide-react';
import { MenuGrid } from './components/MenuGrid';
import { MenuManagerView } from './components/MenuManagerView';
import { OrderPanel } from './components/OrderPanel';
import { OrdersView } from './components/OrdersView';
import { ReceiptModal } from './components/ReceiptModal';
import { TeamView } from './components/TeamView';
import { TopBar, type NavTab } from './components/TopBar';
import { DEFAULT_MENU_ITEMS } from './data/defaultMenu';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createPersistedOrder,
  deletePersistedOrder,
  ensureUserStoreSession,
  fetchStoreTeam,
  inviteCashierByEmail,
  removeStoreInvite,
  removeStoreMember,
  saveStoreCatalog,
  subscribeOrderFeed,
  subscribeStoreCatalog,
  updatePersistedOrderStatus,
  updateStoreDetails,
} from './lib/storeSync';
import type {
  CartItem,
  MenuItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PosOrder,
  StoreInvite,
  StoreMember,
  StoreProfile,
} from './types/pos';

function generateReceiptNumber(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `PS-${y}${m}${d}-${rand}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('register');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [store, setStore] = useState<StoreProfile | null>(null);
  const [role, setRole] = useState<'admin' | 'cashier'>('admin');
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [invites, setInvites] = useState<StoreInvite[]>([]);

  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_MENU_ITEMS);
  const [orders, setOrders] = useState<PosOrder[]>([]);

  // Active Order Register State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('takeout');
  const [customerName, setCustomerName] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('0');
  const [discountInput, setDiscountInput] = useState('0');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Receipt Modal
  const [activeReceipt, setActiveReceipt] = useState<PosOrder | null>(null);
  const [receiptSavedOnline, setReceiptSavedOnline] = useState(false);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setStore(null);
        setMembers([]);
        setInvites([]);
        setMenuItems(DEFAULT_MENU_ITEMS);
        return;
      }

      try {
        const session = await ensureUserStoreSession(nextUser);
        setStore(session.store);
        setRole(session.role);
        setAuthNotice(null);
      } catch (err) {
        setAuthNotice(
          err instanceof Error
            ? err.message
            : 'Unable to connect to store workspace. Please try signing in again.'
        );
      }
    });
    return () => unsub();
  }, []);

  // Attach Firestore real-time listeners only when auth is ready and store is initialized
  useEffect(() => {
    if (!authReady || !user || !store) return;

    const unsubCatalog = subscribeStoreCatalog(store.id, (items) => {
      setMenuItems(items);
    });
    const unsubOrders = subscribeOrderFeed(store.id, (recent) => {
      setOrders(recent);
    });

    fetchStoreTeam(store.id, store.ownerId)
      .then((team) => {
        setMembers(team.members);
        setInvites(team.invites);
      })
      .catch(() => {
        // Non-owner cashiers may not list all invites; team view handles gracefully
      });

    return () => {
      unsubCatalog();
      unsubOrders();
    };
  }, [authReady, user, store]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthNotice(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      setOrders([]);
      setCart([]);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAddItem = (item: MenuItem, variant?: string) => {
    const cartKey = variant ? `${item.id}__${variant}` : item.id;
    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) => (c.cartKey === cartKey ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          cartKey,
          itemId: item.id,
          name: item.name,
          price: item.price,
          qty: 1,
          image: item.image,
          variant,
        },
      ];
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((c) => c.cartKey !== cartKey));
  };

  const handleClearCart = () => {
    setCart([]);
    setCustomerName('');
    setDeliveryNote('');
    setDeliveryFeeInput('0');
    setDiscountInput('0');
    setNotes('');
    setCashReceivedInput('');
  };

  const handleSubmitOrder = async () => {
    if (cart.length === 0) return;

    const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    const deliveryFee = Math.max(0, Number.parseFloat(deliveryFeeInput) || 0);
    const discount = Math.max(0, Number.parseFloat(discountInput) || 0);
    const total = Math.max(0, subtotal + deliveryFee - discount);
    const cashInputNum = Number.parseFloat(cashReceivedInput);
    const cashReceived =
      paymentMethod === 'cash'
        ? Number.isFinite(cashInputNum) && cashInputNum >= total
          ? cashInputNum
          : total
        : total;
    const changeDue = paymentMethod === 'cash' ? Math.max(0, cashReceived - total) : 0;

    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cashierName =
      user?.displayName || user?.email?.split('@')[0] || 'Store Cashier';

    const newOrder: PosOrder = {
      id: orderId,
      storeId: store?.id || 'local-session',
      storeOwnerId: store?.ownerId || 'local',
      receiptNumber: generateReceiptNumber(),
      orderType,
      customerName: customerName.trim(),
      deliveryNote: deliveryNote.trim(),
      items: cart.map((c) => ({
        itemId: c.itemId,
        name: c.name,
        price: c.price,
        qty: c.qty,
        image: c.image,
        ...(c.variant ? { variant: c.variant } : {}),
      })),
      subtotal,
      deliveryFee,
      discount,
      total,
      cashReceived,
      changeDue,
      paymentMethod,
      status: 'preparing',
      cashierUid: user?.uid || 'local-cashier',
      cashierName,
      notes: notes.trim(),
      createdAtMs: Date.now(),
    };

    setIsSubmitting(true);
    try {
      if (user && store) {
        await createPersistedOrder(newOrder, orders, user.uid);
        setReceiptSavedOnline(true);
      } else {
        setOrders((prev) => [newOrder, ...prev]);
        setReceiptSavedOnline(false);
      }
      setActiveReceipt(newOrder);
      setMobileCartOpen(false);
      handleClearCart();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (user && store) {
      await updatePersistedOrderStatus(store.id, orderId, status, orders, user.uid);
    } else {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    }
  };

  const handleSaveCatalog = async (nextItems: MenuItem[]) => {
    if (!user || role !== 'admin') return;
    setMenuItems(nextItems);
    if (store) {
      await saveStoreCatalog(store.id, nextItems, user.uid);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!user || role !== 'admin') return;
    if (store) {
      await deletePersistedOrder(store.id, orderId, orders, user.uid);
    }
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!user || role !== 'admin' || !store) return;
    await removeStoreMember(store.id, memberUid);
    setMembers((prev) => prev.filter((m) => m.uid !== memberUid));
  };

  const handleInviteEmail = async (email: string) => {
    if (!user || !store) return;
    const inv = await inviteCashierByEmail(store.id, store.ownerId, email, user.uid);
    setInvites((prev) => [inv, ...prev.filter((i) => i.id !== inv.id)]);
  };

  const handleRemoveInvite = async (inviteId: string) => {
    if (!store) return;
    await removeStoreInvite(store.id, inviteId);
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
  };

  const handleUpdateStore = async (name: string, branch: string) => {
    if (!store) return;
    await updateStoreDetails(store.id, name, branch);
    setStore((prev) => (prev ? { ...prev, name, branch } : prev));
  };

  const cartItemCount = cart.reduce((sum, c) => sum + c.qty, 0);
  const cartTotal = Math.max(
    0,
    cart.reduce((sum, c) => sum + c.price * c.qty, 0) +
      (Number.parseFloat(deliveryFeeInput) || 0) -
      (Number.parseFloat(discountInput) || 0)
  );
  const storeBranch = store?.branch || 'Bagong Silangan';

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        userDisplayName={
          user ? user.displayName || user.email?.split('@')[0] || 'Team' : null
        }
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authLoading={authLoading}
      />

      {authNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3 text-xs text-amber-900">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8">
        {activeTab === 'register' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <MenuGrid
                items={menuItems}
                onAddItem={handleAddItem}
                storeBranch={storeBranch}
              />
            </div>

            <div className="hidden lg:block lg:col-span-4">
              <OrderPanel
                cart={cart}
                orderType={orderType}
                onOrderTypeChange={setOrderType}
                customerName={customerName}
                onCustomerNameChange={setCustomerName}
                deliveryNote={deliveryNote}
                onDeliveryNoteChange={setDeliveryNote}
                deliveryFeeInput={deliveryFeeInput}
                onDeliveryFeeInputChange={setDeliveryFeeInput}
                discountInput={discountInput}
                onDiscountInputChange={setDiscountInput}
                notes={notes}
                onNotesChange={setNotes}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                cashReceivedInput={cashReceivedInput}
                onCashReceivedInputChange={setCashReceivedInput}
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveItem}
                onClearCart={handleClearCart}
                onSubmitOrder={handleSubmitOrder}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={orders}
            isAdmin={Boolean(user && role === 'admin')}
            onViewReceipt={(order) => {
              setReceiptSavedOnline(Boolean(user && store));
              setActiveReceipt(order);
            }}
            onUpdateStatus={handleUpdateOrderStatus}
            onDeleteOrder={handleDeleteOrder}
            isSignedIn={Boolean(user)}
          />
        )}

        {activeTab === 'menu' && (
          <MenuManagerView
            items={menuItems}
            isAdmin={Boolean(user && role === 'admin')}
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
            onSaveCatalog={handleSaveCatalog}
          />
        )}

        {activeTab === 'team' && (
          <TeamView
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
            store={store}
            role={role}
            currentUid={user?.uid || null}
            members={members}
            invites={invites}
            onInviteEmail={handleInviteEmail}
            onRemoveInvite={handleRemoveInvite}
            onRemoveMember={handleRemoveMember}
            onUpdateStore={handleUpdateStore}
          />
        )}
      </main>

      {/* Mobile Floating Order Drawer Trigger (under 15% height cap) */}
      {activeTab === 'register' && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full py-2.5 px-4 bg-[#C81E1E] text-white rounded-lg flex items-center justify-between text-sm font-bold cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>
                View Order ({cartItemCount} {cartItemCount === 1 ? 'item' : 'items'})
              </span>
            </span>
            <span className="font-mono tabular-nums">
              ₱{cartTotal.toLocaleString('en-PH')}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Order Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/50 flex flex-col justify-end">
          <div className="bg-white rounded-t-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="text-sm font-bold text-slate-900">Order & Receipt</span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close order drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3">
              <OrderPanel
                cart={cart}
                orderType={orderType}
                onOrderTypeChange={setOrderType}
                customerName={customerName}
                onCustomerNameChange={setCustomerName}
                deliveryNote={deliveryNote}
                onDeliveryNoteChange={setDeliveryNote}
                deliveryFeeInput={deliveryFeeInput}
                onDeliveryFeeInputChange={setDeliveryFeeInput}
                discountInput={discountInput}
                onDiscountInputChange={setDiscountInput}
                notes={notes}
                onNotesChange={setNotes}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                cashReceivedInput={cashReceivedInput}
                onCashReceivedInputChange={setCashReceivedInput}
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveItem}
                onClearCart={handleClearCart}
                onSubmitOrder={handleSubmitOrder}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
        </div>
      )}

      {/* Picture Receipt Modal */}
      <ReceiptModal
        order={activeReceipt}
        storeBranch={storeBranch}
        isSavedOnline={receiptSavedOnline}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}
