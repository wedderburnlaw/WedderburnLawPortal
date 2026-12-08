import { collection, query, onSnapshot, doc, updateDoc, where, deleteDoc, limit, orderBy, getDocs, getDoc, serverTimestamp, increment } from 'firebase/firestore';
import { db, auth } from '../utils/firebase';
import { loyaltyService } from './loyaltyService';

export const orderService = {
  // Listen to delivery orders with limit
  listenToDeliveries: (limitCount: number, callback: (orders: any[]) => void) => {
    const q = query(
      collection(db, 'pos_orders'),
      where('fulfillmentMethod', '==', 'local_delivery'),
      limit(limitCount)
    );
    return onSnapshot(q, (snapshot) => {
      const fetchedOrders: any[] = [];
      snapshot.forEach((docSnap) => {
        fetchedOrders.push({ id: docSnap.id, ...docSnap.data() });
      });
      fetchedOrders.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));
      callback(fetchedOrders);
    }, (err) => console.warn('Deliveries listener notice:', err.message));
  },

  // Listen to general orders with limit
  listenToOrders: (limitCount: number, callback: (orders: any[]) => void) => {
    const q = query(
      collection(db, 'pos_orders'),
      orderBy('timestamp', 'desc'),
      limit(limitCount)
    );
    return onSnapshot(q, (snapshot) => {
      const fetchedOrders: any[] = [];
      snapshot.forEach((docSnap) => {
        fetchedOrders.push({ id: docSnap.id, ...docSnap.data() });
      });
      fetchedOrders.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));
      callback(fetchedOrders);
    }, (err) => console.warn('Orders listener notice:', err.message));
  },

  // Listen to a specific customer's orders
  listenToCustomerOrders: (customerId: string, limitCount: number, callback: (orders: any[]) => void) => {
    const q = query(
      collection(db, 'pos_orders'),
      where('customerId', '==', customerId)
    );
    return onSnapshot(q, (snapshot) => {
      const fetchedOrders: any[] = [];
      snapshot.forEach((docSnap) => {
        fetchedOrders.push({ id: docSnap.id, ...docSnap.data() });
      });
      fetchedOrders.sort((a, b) => {
        const tsA = a.timestamp?.toMillis ? a.timestamp.toMillis() : new Date(a.timestamp || 0).getTime();
        const tsB = b.timestamp?.toMillis ? b.timestamp.toMillis() : new Date(b.timestamp || 0).getTime();
        return tsB - tsA;
      });
      callback(fetchedOrders.slice(0, limitCount));
    }, (err) => console.warn('Customer orders listener notice:', err.message));
  },

  // Update order driver tracking status
  updateDriverStatus: async (orderId: string, payload: any) => {
    return updateDoc(doc(db, 'pos_orders', orderId), payload);
  },

  // Update order general status
  updateOrderStatus: async (orderId: string, status: string, additionalPayload: any = {}) => {
    // 1. If transitioning to paid or completed, award loyalty points to customer
    if (status === 'paid' || status === 'completed') {
      try {
        await loyaltyService.awardLoyaltyPointsForOrder(orderId);
      } catch (e) {
        console.warn("Could not award loyalty points on order status change:", e);
      }
    } else if (status === 'refunded' || status === 'cancelled') {
      // 2. If transitioning to refunded or cancelled, revoke awarded loyalty points
      try {
        await loyaltyService.revokeLoyaltyPointsForOrder(orderId);
      } catch (e) {
        console.warn("Could not revoke loyalty points on order status change:", e);
      }
    }
    return updateDoc(doc(db, 'pos_orders', orderId), { status, ...additionalPayload });
  },

  // Delete an order
  deleteOrder: async (orderId: string) => {
    try {
      await loyaltyService.revokeLoyaltyPointsForOrder(orderId);
    } catch (e) {
      console.warn("Could not revoke loyalty points on deleteOrder:", e);
    }
    return deleteDoc(doc(db, 'pos_orders', orderId));
  },

  // Capture Stripe Payment for Deliveries
  capturePayment: async (paymentIntentId: string, amountToCapture: number) => {
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch('/api/capture-payment', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify({ paymentIntentId, amountToCapture })
    });
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || "Failed to capture payment");
    }
    return data;
  },

  // Fetch pending orders older than X hours
  getStalePendingOrders: async (hoursThreshold: number = 24) => {
    const cutoffTime = Date.now() - hoursThreshold * 3600 * 1000;
    const q = query(
      collection(db, 'pos_orders'),
      where('status', '==', 'pending')
    );
    const snap = await getDocs(q);
    const stale: any[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const ts = data.timestamp?.toDate ? data.timestamp.toDate().getTime() : (typeof data.timestamp === 'string' ? new Date(data.timestamp).getTime() : (data.timestamp || 0));
      if (ts && ts < cutoffTime) {
        stale.push({ id: docSnap.id, ...data });
      }
    });
    // Sort oldest first
    stale.sort((a, b) => {
      const tsA = a.timestamp?.toMillis ? a.timestamp.toMillis() : new Date(a.timestamp || 0).getTime();
      const tsB = b.timestamp?.toMillis ? b.timestamp.toMillis() : new Date(b.timestamp || 0).getTime();
      return tsA - tsB;
    });
    return stale;
  },

  // Cleanup stale pending orders and restore inventory stock
  cleanupStalePendingOrders: async (hoursThreshold: number = 24, action: 'cancel' | 'delete' = 'cancel') => {
    const staleOrders = await orderService.getStalePendingOrders(hoursThreshold);
    let totalRestockedItems = 0;
    let totalRestoredValue = 0;

    for (const order of staleOrders) {
      totalRestoredValue += (order.total || 0);

      // If this order reserved inventory items, restore them back to pos_products
      if (Array.isArray(order.items) && order.items.length > 0) {
        for (const item of order.items) {
          const qty = Number(item.quantity || 1);
          if (item.id && !item.id.startsWith('addon-') && item.category !== 'Add-On' && qty > 0) {
            try {
              const productRef = doc(db, 'pos_products', item.id);
              const pSnap = await getDoc(productRef);
              if (pSnap.exists()) {
                await updateDoc(productRef, {
                  stock: increment(qty)
                });
                totalRestockedItems += qty;
              }
            } catch (pErr) {
              console.warn(`Could not restore stock for item ${item.id}:`, pErr);
            }
          }
        }
      }

      const orderRef = doc(db, 'pos_orders', order.id);
      if (action === 'delete') {
        await deleteDoc(orderRef);
      } else {
        await updateDoc(orderRef, {
          status: 'cancelled',
          cancelledReason: 'stale_pending_expired',
          cancelledAt: serverTimestamp()
        });
      }
    }

    return {
      count: staleOrders.length,
      totalRestoredValue,
      totalRestockedItems
    };
  }
};
