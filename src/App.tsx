import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ShoppingBag, X } from 'lucide-react';
import { MenuGrid } from './components/MenuGrid';
import { MenuManagerView } from './components/MenuManagerView';
import { OrderPanel } from './components/OrderPanel';
import { OrdersView } from './components/OrdersView';
import { ReceiptModal } from './components/ReceiptModal';
import { StockView } from './components/StockView';
import { TeamView } from './components/TeamView';
import { TopBar, type NavTab } from './components/TopBar';
import { DEFAULT_MENU_ITEMS } from './data/defaultMenu';
import {
  applyIngredientDeltas,
  computeOrderIngredientDeltas,
  computeSellablePortions,
  DEFAULT_INGREDIENTS,
  DEFAULT_RECIPES,
} from './data/defaultInventory';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createPersistedOrder,
  createStoreBackup,
  deletePersistedOrder,
  deleteStoreBackup,
  ensureUserStoreSession,
  fetchStoreBackups,
  fetchStoreTeam,
  inviteCashierByEmail,
  removeStoreInvite,
  removeStoreMember,
  sanitizeIngredients,
  sanitizeMenuItems,
  sanitizeRecipes,
  sanitizeStockMovements,
  saveStoreCatalog,
  saveStoreRecipes,
  saveStoreStock,
  subscribeOrderFeed,
  subscribeStoreCatalog,
  subscribeStoreRecipes,
  subscribeStoreStock,
  updatePersistedOrderStatus,
  updateStoreDetails,
} from './lib/storeSync';
import type {
  CartItem,
  Ingredient,
  MenuItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PosOrder,
  ProductRecipe,
  StockMovement,
  StoreBackupPayload,
  StoreBackupRecord,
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
  const [ingredients, setIngredients] = useState<Ingredient[]>(DEFAULT_INGREDIENTS);
  const [recipes, setRecipes] = useState<ProductRecipe[]>(DEFAULT_RECIPES);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [backups, setBackups] = useState<StoreBackupRecord[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [addProductSignal, setAddProductSignal] = useState(0);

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
        setIngredients(DEFAULT_INGREDIENTS);
        setRecipes(DEFAULT_RECIPES);
        setStockMovements([]);
        setBackups([]);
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
    const unsubStock = subscribeStoreStock(store.id, (nextIngs, nextMovs) => {
      setIngredients(nextIngs);
      setStockMovements(nextMovs);
    });
    const unsubRecipes = subscribeStoreRecipes(store.id, (nextRecipes) => {
      setRecipes(nextRecipes);
    });

    fetchStoreTeam(store.id, store.ownerId)
      .then((team) => {
        setMembers(team.members);
        setInvites(team.invites);
      })
      .catch(() => {
        // Non-owner cashiers may not list all invites; team view handles gracefully
      });

    if (role === 'admin') {
      setBackupsLoading(true);
      fetchStoreBackups(store.id, store.ownerId)
        .then((list) => {
          setBackups(list);
        })
        .catch(() => {
          // Handled silently if user is not admin
        })
        .finally(() => {
          setBackupsLoading(false);
        });
    } else {
      setBackups([]);
    }

    return () => {
      unsubCatalog();
      unsubOrders();
      unsubStock();
      unsubRecipes();
    };
  }, [authReady, user, store, role]);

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
      const nowMs = Date.now();
      const saleDeltas = computeOrderIngredientDeltas(
        newOrder.items,
        recipes,
        ingredients,
        'deduct'
      );
      let nextIngredients = ingredients;
      let nextMovements = stockMovements;

      if (saleDeltas.length > 0) {
        nextIngredients = applyIngredientDeltas(ingredients, saleDeltas, nowMs);
        const totalUnitsSold = newOrder.items.reduce((sum, i) => sum + i.qty, 0);
        const movement: StockMovement = {
          id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'sale',
          reference: newOrder.receiptNumber,
          summary: `${totalUnitsSold} ${totalUnitsSold === 1 ? 'item' : 'items'} sold · Deducted ${saleDeltas.length} ${saleDeltas.length === 1 ? 'ingredient' : 'ingredients'}`,
          deltas: saleDeltas,
          actorName: cashierName,
          createdAtMs: nowMs,
        };
        nextMovements = [movement, ...stockMovements].slice(0, 40);
      }

      if (user && store) {
        await createPersistedOrder(newOrder, orders, user.uid);
        if (saleDeltas.length > 0) {
          await saveStoreStock(store.id, nextIngredients, nextMovements, user.uid);
        }
        setReceiptSavedOnline(true);
      } else {
        setOrders((prev) => [newOrder, ...prev]);
        setReceiptSavedOnline(false);
      }

      if (saleDeltas.length > 0) {
        setIngredients(nextIngredients);
        setStockMovements(nextMovements);
      }

      setActiveReceipt(newOrder);
      setMobileCartOpen(false);
      handleClearCart();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    const shouldRestoreStock =
      targetOrder && targetOrder.status === 'preparing' && status === 'cancelled';

    let nextIngredients = ingredients;
    let nextMovements = stockMovements;
    if (shouldRestoreStock && targetOrder) {
      const restoreDeltas = computeOrderIngredientDeltas(
        targetOrder.items,
        recipes,
        ingredients,
        'restore'
      );
      if (restoreDeltas.length > 0) {
        const nowMs = Date.now();
        nextIngredients = applyIngredientDeltas(ingredients, restoreDeltas, nowMs);
        const actor =
          user?.displayName || user?.email?.split('@')[0] || 'Store Cashier';
        const movement: StockMovement = {
          id: `mov_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'cancel_restore',
          reference: targetOrder.receiptNumber,
          summary: `Cancelled order ${targetOrder.receiptNumber} · Restored ${restoreDeltas.length} ingredients`,
          deltas: restoreDeltas,
          actorName: actor,
          createdAtMs: nowMs,
        };
        nextMovements = [movement, ...stockMovements].slice(0, 40);
      }
    }

    if (user && store) {
      await updatePersistedOrderStatus(store.id, orderId, status, orders, user.uid);
      if (shouldRestoreStock && nextIngredients !== ingredients) {
        await saveStoreStock(store.id, nextIngredients, nextMovements, user.uid);
      }
    } else {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    }

    if (shouldRestoreStock && nextIngredients !== ingredients) {
      setIngredients(nextIngredients);
      setStockMovements(nextMovements);
    }
  };

  const handleSaveCatalog = async (nextItems: MenuItem[]) => {
    if (!user || role !== 'admin') return;
    setMenuItems(nextItems);
    if (store) {
      await saveStoreCatalog(store.id, nextItems, user.uid);
    }
  };

  const handleSaveStock = async (
    nextIngredients: Ingredient[],
    nextMovements: StockMovement[]
  ) => {
    if (!user || role !== 'admin') return;
    setIngredients(nextIngredients);
    setStockMovements(nextMovements);
    if (store) {
      await saveStoreStock(store.id, nextIngredients, nextMovements, user.uid);
    }
  };

  const handleSaveRecipes = async (nextRecipes: ProductRecipe[]) => {
    if (!user || role !== 'admin') return;
    setRecipes(nextRecipes);
    if (store) {
      await saveStoreRecipes(store.id, nextRecipes, user.uid);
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

  const handleCreateCloudBackup = async (label: string) => {
    if (!user || !store || role !== 'admin') return;
    const actorName = user.displayName || user.email?.split('@')[0] || 'Store Admin';
    const payload: StoreBackupPayload = {
      version: 1,
      exportedAtMs: Date.now(),
      storeName: store.name,
      storeBranch: store.branch,
      menuItems,
      ingredients,
      recipes,
      stockMovements,
    };
    const record = await createStoreBackup(
      store.id,
      store.ownerId,
      label,
      payload,
      user.uid,
      actorName
    );
    setBackups((prev) => [record, ...prev.filter((b) => b.id !== record.id)]);
  };

  const handleDeleteCloudBackup = async (backupId: string) => {
    if (!user || !store || role !== 'admin') return;
    await deleteStoreBackup(store.id, backupId);
    setBackups((prev) => prev.filter((b) => b.id !== backupId));
  };

  const handleRestoreBackup = async (payload: StoreBackupPayload) => {
    if (user && role !== 'admin') return;

    const cleanMenu = sanitizeMenuItems(payload.menuItems || []);
    const cleanIngredients = sanitizeIngredients(payload.ingredients || []);
    const cleanRecipes = sanitizeRecipes(payload.recipes || []);
    const cleanMovements = sanitizeStockMovements(payload.stockMovements || []);
    const cleanStoreName =
      String(payload.storeName || 'Pepper Spot').trim().slice(0, 80) || 'Pepper Spot';
    const cleanStoreBranch =
      String(payload.storeBranch || 'Bagong Silangan').trim().slice(0, 80) || 'Bagong Silangan';

    if (user && store) {
      await Promise.all([
        updateStoreDetails(store.id, cleanStoreName, cleanStoreBranch),
        saveStoreCatalog(store.id, cleanMenu, user.uid),
        saveStoreStock(store.id, cleanIngredients, cleanMovements, user.uid),
        saveStoreRecipes(store.id, cleanRecipes, user.uid),
      ]);
      setStore((prev) =>
        prev ? { ...prev, name: cleanStoreName, branch: cleanStoreBranch } : prev
      );
    }

    setMenuItems(cleanMenu);
    setIngredients(cleanIngredients);
    setRecipes(cleanRecipes);
    setStockMovements(cleanMovements);
  };

  const sellablePortionsByItem = useMemo(() => {
    const recipeMap = new Map(recipes.map((r) => [r.itemId, r]));
    const result: Record<string, number | null> = {};
    for (const item of menuItems) {
      const { maxPortions } = computeSellablePortions(recipeMap.get(item.id), ingredients);
      result[item.id] = maxPortions;
    }
    return result;
  }, [menuItems, recipes, ingredients]);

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
                sellablePortionsByItem={sellablePortionsByItem}
                isAdmin={Boolean(user && role === 'admin')}
                onQuickAddProduct={() => {
                  setAddProductSignal((prev) => prev + 1);
                  setActiveTab('menu');
                }}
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

        {activeTab === 'stock' && (
          <StockView
            ingredients={ingredients}
            recipes={recipes}
            movements={stockMovements}
            menuItems={menuItems}
            orders={orders}
            isAdmin={Boolean(user && role === 'admin')}
            isSignedIn={Boolean(user)}
            actorName={
              user?.displayName || user?.email?.split('@')[0] || 'Store Admin'
            }
            onSignIn={handleSignIn}
            onSaveStock={handleSaveStock}
            onSaveRecipes={handleSaveRecipes}
          />
        )}

        {activeTab === 'menu' && (
          <MenuManagerView
            items={menuItems}
            ingredients={ingredients}
            recipes={recipes}
            isAdmin={Boolean(user && role === 'admin')}
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
            onSaveCatalog={handleSaveCatalog}
            onSaveRecipes={handleSaveRecipes}
            openAddSignal={addProductSignal}
            onOpenBackup={() => setActiveTab('team')}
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
            menuItems={menuItems}
            ingredients={ingredients}
            recipes={recipes}
            stockMovements={stockMovements}
            backups={backups}
            backupsLoading={backupsLoading}
            onInviteEmail={handleInviteEmail}
            onRemoveInvite={handleRemoveInvite}
            onRemoveMember={handleRemoveMember}
            onUpdateStore={handleUpdateStore}
            onCreateCloudBackup={handleCreateCloudBackup}
            onDeleteCloudBackup={handleDeleteCloudBackup}
            onRestoreBackup={handleRestoreBackup}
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
