import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEFAULT_MENU_ITEMS } from '../data/defaultMenu';
import type {
  MenuItem,
  OrderStatus,
  PosOrder,
  StoreInvite,
  StoreMember,
  StoreProfile,
} from '../types/pos';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  PRIMARY_STORE_ID,
  OperationType,
  db,
  emailToInviteId,
  handleFirestoreError,
} from './firebase';

export async function ensureUserStoreSession(user: User): Promise<{
  store: StoreProfile;
  role: 'admin' | 'cashier';
}> {
  const userEmail = (user.email || '').trim().toLowerCase();
  const displayName = (user.displayName || userEmail.split('@')[0] || 'Team Member').slice(0, 80);

  // 1. Check if user is the bootstrapped admin of Pepper Spot Bagong Silangan
  if (userEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
    const storeRef = doc(db, 'stores', PRIMARY_STORE_ID);
    let storeSnap;
    try {
      storeSnap = await getDoc(storeRef);
    } catch (err) {
      // If store does not exist yet, getDoc throws permission denied only if rule blocks non-existent get;
      // actually isStoreOwner returns true for bootstrapped admin even before store exists!
      handleFirestoreError(err, OperationType.GET, `stores/${PRIMARY_STORE_ID}`);
    }

    let ownerId = user.uid;
    if (!storeSnap.exists()) {
      try {
        await setDoc(storeRef, {
          id: PRIMARY_STORE_ID,
          name: 'Pepper Spot',
          branch: 'Bagong Silangan',
          ownerId: user.uid,
          ownerEmail: userEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `stores/${PRIMARY_STORE_ID}`);
      }
    } else {
      ownerId = storeSnap.data().ownerId || user.uid;
    }

    await ensureMemberDocs(PRIMARY_STORE_ID, ownerId, user.uid, displayName, userEmail, 'admin');
    await ensureCatalogInitialized(PRIMARY_STORE_ID, user.uid);

    const freshSnap = await getDoc(storeRef);
    const data = freshSnap.data();
    return {
      store: {
        id: PRIMARY_STORE_ID,
        name: data?.name || 'Pepper Spot',
        branch: data?.branch || 'Bagong Silangan',
        ownerId: data?.ownerId || user.uid,
        ownerEmail: data?.ownerEmail || userEmail,
      },
      role: 'admin',
    };
  }

  // 2. Check if user is already an active member of Pepper Spot Bagong Silangan
  const primaryMemberRef = doc(db, 'stores', PRIMARY_STORE_ID, 'members', user.uid);
  try {
    const memberSnap = await getDoc(primaryMemberRef);
    if (memberSnap.exists() && memberSnap.data().active === true) {
      const storeSnap = await getDoc(doc(db, 'stores', PRIMARY_STORE_ID));
      const storeData = storeSnap.data();
      return {
        store: {
          id: PRIMARY_STORE_ID,
          name: storeData?.name || 'Pepper Spot',
          branch: storeData?.branch || 'Bagong Silangan',
          ownerId: storeData?.ownerId || '',
          ownerEmail: storeData?.ownerEmail || BOOTSTRAPPED_ADMIN_EMAIL,
        },
        role: memberSnap.data().role === 'admin' ? 'admin' : 'cashier',
      };
    }
  } catch {
    // Not a member yet; continue to check invite
  }

  // 3. Check if user has a pending invite to Pepper Spot Bagong Silangan
  if (userEmail) {
    const inviteId = emailToInviteId(userEmail);
    const inviteRef = doc(db, 'stores', PRIMARY_STORE_ID, 'invites', inviteId);
    try {
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists() && inviteSnap.data().active === true) {
        const inviteData = inviteSnap.data();
        await ensureMemberDocs(
          PRIMARY_STORE_ID,
          inviteData.storeOwnerId,
          user.uid,
          displayName,
          userEmail,
          'cashier',
          inviteId
        );
        const storeSnap = await getDoc(doc(db, 'stores', PRIMARY_STORE_ID));
        const storeData = storeSnap.data();
        return {
          store: {
            id: PRIMARY_STORE_ID,
            name: storeData?.name || 'Pepper Spot',
            branch: storeData?.branch || 'Bagong Silangan',
            ownerId: storeData?.ownerId || inviteData.storeOwnerId,
            ownerEmail: storeData?.ownerEmail || BOOTSTRAPPED_ADMIN_EMAIL,
          },
          role: 'cashier',
        };
      }
    } catch {
      // No invite found or access denied for non-invited email
    }
  }

  // 4. Fallback personal workspace store for any other signed-in Google user
  const personalStoreId = `store_${user.uid}`;
  const personalStoreRef = doc(db, 'stores', personalStoreId);
  let personalSnap;
  try {
    personalSnap = await getDoc(personalStoreRef);
  } catch {
    personalSnap = null;
  }

  if (!personalSnap || !personalSnap.exists()) {
    try {
      await setDoc(personalStoreRef, {
        id: personalStoreId,
        name: 'Pepper Spot',
        branch: `${displayName}'s Register`,
        ownerId: user.uid,
        ownerEmail: userEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `stores/${personalStoreId}`);
    }
  }

  await ensureMemberDocs(personalStoreId, user.uid, user.uid, displayName, userEmail, 'admin');
  await ensureCatalogInitialized(personalStoreId, user.uid);

  const finalPersonalSnap = await getDoc(personalStoreRef);
  const pData = finalPersonalSnap.data();
  return {
    store: {
      id: personalStoreId,
      name: pData?.name || 'Pepper Spot',
      branch: pData?.branch || 'Bagong Silangan',
      ownerId: user.uid,
      ownerEmail: userEmail,
    },
    role: 'admin',
  };
}

async function ensureMemberDocs(
  storeId: string,
  storeOwnerId: string,
  uid: string,
  displayName: string,
  email: string,
  role: 'admin' | 'cashier',
  inviteId?: string
) {
  const memberRef = doc(db, 'stores', storeId, 'members', uid);
  let memberSnap;
  try {
    memberSnap = await getDoc(memberRef);
  } catch {
    memberSnap = null;
  }

  if (!memberSnap || !memberSnap.exists()) {
    const payload: Record<string, unknown> = {
      uid,
      storeId,
      storeOwnerId,
      displayName,
      role,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (inviteId) {
      payload.inviteId = inviteId;
    }
    try {
      await setDoc(memberRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `stores/${storeId}/members/${uid}`);
    }
  }

  const contactRef = doc(db, 'stores', storeId, 'members', uid, 'private', 'contact');
  try {
    await setDoc(contactRef, {
      uid,
      email,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stores/${storeId}/members/${uid}/private/contact`);
  }
}

async function ensureCatalogInitialized(storeId: string, uid: string) {
  const catalogRef = doc(db, 'stores', storeId, 'catalog', 'active');
  try {
    const snap = await getDoc(catalogRef);
    if (!snap.exists()) {
      await setDoc(catalogRef, {
        storeId,
        items: DEFAULT_MENU_ITEMS,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stores/${storeId}/catalog/active`);
  }
}

export function subscribeStoreCatalog(
  storeId: string,
  onData: (items: MenuItem[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/catalog/active`;
  return onSnapshot(
    doc(db, 'stores', storeId, 'catalog', 'active'),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data().items;
        if (Array.isArray(raw)) {
          onData(raw as MenuItem[]);
          return;
        }
      }
      onData(DEFAULT_MENU_ITEMS);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export async function saveStoreCatalog(
  storeId: string,
  items: MenuItem[],
  uid: string
): Promise<void> {
  const path = `stores/${storeId}/catalog/active`;
  const cleanItems = items.slice(0, 100).map((item, idx) => ({
    id: String(item.id).slice(0, 80),
    name: String(item.name).trim().slice(0, 100),
    category: item.category,
    price: Math.max(0, Number(item.price) || 0),
    description: String(item.description || '').trim().slice(0, 240),
    image: String(item.image || '/assets/menu/spaghetti.jpg'),
    available: Boolean(item.available),
    sortOrder: Number.isFinite(item.sortOrder) ? item.sortOrder : (idx + 1) * 10,
    ...(item.badge && item.badge.trim() ? { badge: item.badge.trim().slice(0, 40) } : {}),
    ...(item.hasDrinkChoice ? { hasDrinkChoice: true } : {}),
  }));

  try {
    await setDoc(doc(db, 'stores', storeId, 'catalog', 'active'), {
      storeId,
      items: cleanItems,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeOrderFeed(
  storeId: string,
  onData: (orders: PosOrder[]) => void
): Unsubscribe {
  const path = `stores/${storeId}/feeds/recent`;
  return onSnapshot(
    doc(db, 'stores', storeId, 'feeds', 'recent'),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data().recentOrders;
        if (Array.isArray(raw)) {
          onData(raw as PosOrder[]);
          return;
        }
      }
      onData([]);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export async function createPersistedOrder(
  order: PosOrder,
  existingFeed: PosOrder[],
  uid: string
): Promise<void> {
  const orderPath = `stores/${order.storeId}/orders/${order.id}`;
  const cleanItems = order.items.slice(0, 50).map((item) => ({
    itemId: item.itemId,
    name: item.name.slice(0, 100),
    price: Number(item.price),
    qty: Math.max(1, Math.round(item.qty)),
    image: item.image,
    ...(item.variant ? { variant: item.variant } : {}),
  }));

  try {
    await setDoc(doc(db, 'stores', order.storeId, 'orders', order.id), {
      id: order.id,
      storeId: order.storeId,
      storeOwnerId: order.storeOwnerId,
      receiptNumber: order.receiptNumber.slice(0, 40),
      orderType: order.orderType,
      customerName: order.customerName.slice(0, 100),
      deliveryNote: order.deliveryNote.slice(0, 200),
      items: cleanItems,
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.deliveryFee),
      discount: Number(order.discount),
      total: Number(order.total),
      cashReceived: Number(order.cashReceived),
      changeDue: Number(order.changeDue),
      paymentMethod: order.paymentMethod,
      status: order.status,
      cashierUid: uid,
      cashierName: order.cashierName.slice(0, 80),
      notes: order.notes.slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, orderPath);
  }

  const feedPath = `stores/${order.storeId}/feeds/recent`;
  const updatedFeed = [order, ...existingFeed.filter((o) => o.id !== order.id)].slice(0, 30);
  try {
    await setDoc(doc(db, 'stores', order.storeId, 'feeds', 'recent'), {
      storeId: order.storeId,
      recentOrders: updatedFeed,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, feedPath);
  }
}

export async function updatePersistedOrderStatus(
  storeId: string,
  orderId: string,
  newStatus: OrderStatus,
  existingFeed: PosOrder[],
  uid: string
): Promise<void> {
  const orderPath = `stores/${storeId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'orders', orderId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, orderPath);
  }

  const updatedFeed = existingFeed
    .map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    .slice(0, 30);
  const feedPath = `stores/${storeId}/feeds/recent`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'feeds', 'recent'), {
      storeId,
      recentOrders: updatedFeed,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, feedPath);
  }
}

export async function deletePersistedOrder(
  storeId: string,
  orderId: string,
  existingFeed: PosOrder[],
  uid: string
): Promise<void> {
  const orderPath = `stores/${storeId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'orders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, orderPath);
  }

  const updatedFeed = existingFeed.filter((o) => o.id !== orderId).slice(0, 30);
  const feedPath = `stores/${storeId}/feeds/recent`;
  try {
    await setDoc(doc(db, 'stores', storeId, 'feeds', 'recent'), {
      storeId,
      recentOrders: updatedFeed,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, feedPath);
  }
}

export async function fetchStoreTeam(
  storeId: string,
  storeOwnerId: string
): Promise<{ members: StoreMember[]; invites: StoreInvite[] }> {
  const membersPath = `stores/${storeId}/members`;
  const invitesPath = `stores/${storeId}/invites`;

  let members: StoreMember[] = [];
  try {
    const q = query(
      collection(db, 'stores', storeId, 'members'),
      where('storeOwnerId', '==', storeOwnerId)
    );
    const snap = await getDocs(q);
    members = snap.docs.map((d) => d.data() as StoreMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, membersPath);
  }

  let invites: StoreInvite[] = [];
  try {
    const q = query(
      collection(db, 'stores', storeId, 'invites'),
      where('storeOwnerId', '==', storeOwnerId)
    );
    const snap = await getDocs(q);
    invites = snap.docs.map((d) => d.data() as StoreInvite);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, invitesPath);
  }

  return { members, invites };
}

export async function inviteCashierByEmail(
  storeId: string,
  storeOwnerId: string,
  email: string,
  adminUid: string
): Promise<StoreInvite> {
  const cleanEmail = email.trim().toLowerCase();
  const inviteId = emailToInviteId(cleanEmail);
  const path = `stores/${storeId}/invites/${inviteId}`;

  const invite: StoreInvite = {
    id: inviteId,
    storeId,
    storeOwnerId,
    email: cleanEmail,
    role: 'cashier',
    active: true,
  };

  try {
    await setDoc(doc(db, 'stores', storeId, 'invites', inviteId), {
      ...invite,
      invitedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return invite;
}

export async function removeStoreInvite(storeId: string, inviteId: string): Promise<void> {
  const path = `stores/${storeId}/invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function removeStoreMember(storeId: string, memberUid: string): Promise<void> {
  const path = `stores/${storeId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'members', memberUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateStoreDetails(
  storeId: string,
  name: string,
  branch: string
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      name: name.trim().slice(0, 80),
      branch: branch.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
