import { doc, getDoc, setDoc, updateDoc, serverTimestamp, increment, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../utils/firebase';

export interface LoyaltySettings {
  enabled: boolean;
  pointsPerDollar: number;
  cashEarnsPoints: boolean;
  onlineEarnsPoints: boolean;
  minimumSpend: number;
  redemptionRate: number; // e.g. 100 points = $1.00
  updatedAt?: any;
}

export const DEFAULT_LOYALTY_SETTINGS: LoyaltySettings = {
  enabled: true,
  pointsPerDollar: 1,
  cashEarnsPoints: true,
  onlineEarnsPoints: true,
  minimumSpend: 0,
  redemptionRate: 100
};

let cachedSettings: LoyaltySettings | null = null;
let lastFetchTime = 0;
const CACHE_TTL_MS = 60000; // 1 minute

export const loyaltyService = {
  // Get current loyalty program settings
  getSettings: async (): Promise<LoyaltySettings> => {
    const now = Date.now();
    if (cachedSettings && (now - lastFetchTime < CACHE_TTL_MS)) {
      return cachedSettings;
    }

    try {
      const snap = await getDoc(doc(db, 'settings', 'loyalty'));
      if (snap.exists()) {
        cachedSettings = { ...DEFAULT_LOYALTY_SETTINGS, ...snap.data() } as LoyaltySettings;
      } else {
        cachedSettings = DEFAULT_LOYALTY_SETTINGS;
      }
      lastFetchTime = now;
      return cachedSettings;
    } catch (err) {
      console.warn('Failed to load loyalty settings from Firestore, using defaults:', err);
      return cachedSettings || DEFAULT_LOYALTY_SETTINGS;
    }
  },

  // Save loyalty program settings
  saveSettings: async (settings: Partial<LoyaltySettings>): Promise<void> => {
    const payload = {
      ...DEFAULT_LOYALTY_SETTINGS,
      ...settings,
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(db, 'settings', 'loyalty'), payload, { merge: true });
    cachedSettings = payload as LoyaltySettings;
    lastFetchTime = Date.now();
  },

  // Calculate points earned for an order
  calculateOrderPoints: (order: any, settings?: LoyaltySettings): number => {
    const config = settings || cachedSettings || DEFAULT_LOYALTY_SETTINGS;
    if (!config.enabled) return 0;

    const paymentMethod = String(order.paymentMethod || '').toLowerCase();
    const isCash = paymentMethod === 'cash' || paymentMethod === 'in_person';

    if (isCash && !config.cashEarnsPoints) return 0;
    if (!isCash && !config.onlineEarnsPoints && paymentMethod !== '') return 0;

    const total = Number(order.total || 0);
    if (config.minimumSpend > 0 && total < config.minimumSpend) return 0;

    const items = order.items;
    const rate = config.pointsPerDollar > 0 ? config.pointsPerDollar : 1;

    if (Array.isArray(items) && items.length > 0) {
      let earned = 0;
      for (const item of items) {
        // Excluded from loyalty
        if (item.loyaltyEligible === false || item.pointsEligible === false) {
          continue;
        }
        // Custom bonus points per unit
        if (typeof item.loyaltyPoints === 'number' && item.loyaltyPoints > 0) {
          earned += Math.floor(item.loyaltyPoints * (item.quantity || 1));
        } else {
          // Standard rate on item total
          const itemPrice = Number(item.price || item.unitPrice || 0);
          const itemQty = Number(item.quantity || 1);
          earned += Math.floor(itemPrice * itemQty * rate);
        }
      }
      return Math.max(0, earned);
    }

    // Fallback: full order total
    return Math.max(0, Math.floor(total * rate));
  },

  // Award points to customer and record on the order
  awardLoyaltyPointsForOrder: async (orderId: string, preloadedOrder?: any): Promise<{ awarded: boolean; points: number; customerId?: string }> => {
    try {
      let order = preloadedOrder;
      const orderRef = doc(db, 'pos_orders', orderId);

      if (!order) {
        const orderSnap = await getDoc(orderRef);
        if (!orderSnap.exists()) return { awarded: false, points: 0 };
        order = orderSnap.data();
      }

      // Guard: Do not award twice
      if (order.loyaltyPointsAwarded) {
        return { awarded: false, points: order.loyaltyPointsEarned || 0, customerId: order.customerId };
      }

      const settings = await loyaltyService.getSettings();
      const pointsToAward = loyaltyService.calculateOrderPoints(order, settings);

      // Locate customer
      let targetCustId = order.customerId;
      const customerEmail = (order.customerEmail || '').trim().toLowerCase();
      const customerPhone = (order.customerPhone || '').trim();

      if ((!targetCustId || targetCustId === 'guest') && customerEmail) {
        // Check if customer exists by email ID or email query
        const directEmailRef = doc(db, 'pos_customers', customerEmail);
        const directEmailSnap = await getDoc(directEmailRef);
        if (directEmailSnap.exists()) {
          targetCustId = directEmailSnap.id;
        } else {
          const q = query(collection(db, 'pos_customers'), where('email', '==', customerEmail));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            targetCustId = qSnap.docs[0].id;
          }
        }
      }

      // If customer found or email available, credit them
      if (targetCustId && targetCustId !== 'guest') {
        const custRef = doc(db, 'pos_customers', targetCustId);
        const nameParts = (order.customerName || (customerEmail ? customerEmail.split('@')[0] : 'Customer')).trim().split(' ');
        const custPayload: any = {
          loyaltyPoints: increment(pointsToAward),
          totalSpent: increment(Number(order.total || 0)),
          lastPurchaseDate: serverTimestamp(),
          lifecycleStatus: 'active'
        };
        if (customerEmail) custPayload.email = customerEmail;
        if (order.customerName || customerEmail) {
          custPayload.name = order.customerName || customerEmail.split('@')[0];
          custPayload.firstName = nameParts[0] || 'Customer';
          if (nameParts.length > 1) {
            custPayload.lastName = nameParts.slice(1).join(' ');
          }
        }
        if (customerPhone) custPayload.phone = customerPhone;

        await setDoc(custRef, custPayload, { merge: true });
      } else if (customerEmail) {
        // Auto-create customer profile under their lowercase email
        targetCustId = customerEmail;
        const custRef = doc(db, 'pos_customers', customerEmail);
        const nameParts = (order.customerName || 'Customer').split(' ');
        await setDoc(custRef, {
          email: customerEmail,
          firstName: nameParts[0] || 'Customer',
          lastName: nameParts.slice(1).join(' ') || '',
          phone: customerPhone,
          totalSpent: Number(order.total || 0),
          loyaltyPoints: pointsToAward,
          tags: ['In-Store Customer'],
          createdAt: serverTimestamp(),
          lastPurchaseDate: serverTimestamp()
        }, { merge: true });
      }

      // Update order to record that loyalty points were awarded
      await updateDoc(orderRef, {
        loyaltyPointsAwarded: true,
        loyaltyPointsEarned: pointsToAward,
        ...(targetCustId && targetCustId !== 'guest' ? { customerId: targetCustId } : {})
      });

      return { awarded: true, points: pointsToAward, customerId: targetCustId };
    } catch (err) {
      console.error('Failed to award loyalty points for order:', orderId, err);
      return { awarded: false, points: 0 };
    }
  },

  // Revoke points if an order is refunded or cancelled
  revokeLoyaltyPointsForOrder: async (orderId: string, preloadedOrder?: any): Promise<boolean> => {
    try {
      let order = preloadedOrder;
      const orderRef = doc(db, 'pos_orders', orderId);

      if (!order) {
        const orderSnap = await getDoc(orderRef);
        if (!orderSnap.exists()) return false;
        order = orderSnap.data();
      }

      // Only revoke if points were previously credited
      if (!order.loyaltyPointsAwarded) {
        return false;
      }

      const pointsToDeduct = order.loyaltyPointsEarned ?? Math.floor(Number(order.total || 0));
      const amountToDeduct = Number(order.total || 0);
      const targetCustId = order.customerId;

      if (targetCustId && targetCustId !== 'guest') {
        const custRef = doc(db, 'pos_customers', targetCustId);
        const custSnap = await getDoc(custRef);
        if (custSnap.exists()) {
          const currentPts = custSnap.data().loyaltyPoints || 0;
          const currentSpent = custSnap.data().totalSpent || 0;
          await updateDoc(custRef, {
            loyaltyPoints: Math.max(0, currentPts - pointsToDeduct),
            totalSpent: Math.max(0, currentSpent - amountToDeduct)
          });
        }
      }

      await updateDoc(orderRef, {
        loyaltyPointsAwarded: false,
        loyaltyPointsRevoked: true
      });

      return true;
    } catch (err) {
      console.error('Failed to revoke loyalty points for order:', orderId, err);
      return false;
    }
  },

  // Direct manual adjustment of customer loyalty points
  adjustCustomerPoints: async (customerId: string, newPoints: number, customerEmail?: string): Promise<void> => {
    const custRef = doc(db, 'pos_customers', customerId);
    await setDoc(custRef, {
      loyaltyPoints: Math.max(0, Math.floor(newPoints)),
      updatedAt: serverTimestamp()
    }, { merge: true });

    // Sync email-keyed document if different ID
    if (customerEmail) {
      const emailLower = customerEmail.trim().toLowerCase();
      if (emailLower && emailLower !== customerId) {
        const emailRef = doc(db, 'pos_customers', emailLower);
        const snap = await getDoc(emailRef);
        if (snap.exists()) {
          await setDoc(emailRef, {
            loyaltyPoints: Math.max(0, Math.floor(newPoints)),
            updatedAt: serverTimestamp()
          }, { merge: true });
        }
      }
    }
  },

  // Award loyalty points for an invoice payment (manual or automatic)
  awardLoyaltyPointsForInvoice: async (
    invoiceId: string,
    invoiceData: any,
    amountTendered: number
  ): Promise<{ awarded: boolean; points: number; customerId?: string }> => {
    try {
      if (!amountTendered || amountTendered <= 0) return { awarded: false, points: 0 };
      const settings = await loyaltyService.getSettings();
      const isLoyaltyEnabled = Boolean(settings?.enabled);

      const rate = isLoyaltyEnabled && settings.pointsPerDollar > 0 ? settings.pointsPerDollar : (isLoyaltyEnabled ? 1 : 0);
      const pointsToAward = isLoyaltyEnabled && rate > 0 ? Math.max(0, Math.floor(amountTendered * rate)) : 0;

      // Locate customer by ID or email
      let targetCustId = invoiceData.customerId;
      const customerEmail = (invoiceData.customerEmail || invoiceData.clientEmail || invoiceData.email || '').trim().toLowerCase();
      const customerName = invoiceData.customerName || invoiceData.clientName || 'Invoice Client';
      const customerPhone = invoiceData.customerPhone || invoiceData.clientPhone || invoiceData.phone || '';

      if ((!targetCustId || targetCustId === 'guest') && customerEmail) {
        const directEmailRef = doc(db, 'pos_customers', customerEmail);
        const directEmailSnap = await getDoc(directEmailRef);
        if (directEmailSnap.exists()) {
          targetCustId = directEmailSnap.id;
        } else {
          const q = query(collection(db, 'pos_customers'), where('email', '==', customerEmail));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            targetCustId = qSnap.docs[0].id;
          }
        }
      }

      // Update or auto-create customer in CRM
      if (targetCustId && targetCustId !== 'guest') {
        const custRef = doc(db, 'pos_customers', targetCustId);
        const nameParts = (customerName || (customerEmail ? customerEmail.split('@')[0] : 'Client')).trim().split(' ');
        const updatePayload: any = {
          totalSpent: increment(amountTendered),
          lastPurchaseDate: serverTimestamp(),
          lifecycleStatus: 'active'
        };
        if (pointsToAward > 0) {
          updatePayload.loyaltyPoints = increment(pointsToAward);
        }
        if (customerEmail) updatePayload.email = customerEmail;
        if (customerName || customerEmail) {
          updatePayload.name = customerName || customerEmail.split('@')[0];
          updatePayload.firstName = nameParts[0] || 'Client';
          if (nameParts.length > 1) {
            updatePayload.lastName = nameParts.slice(1).join(' ');
          }
        }
        if (customerPhone) updatePayload.phone = customerPhone;
        await setDoc(custRef, updatePayload, { merge: true });
      } else if (customerEmail) {
        targetCustId = customerEmail;
        const custRef = doc(db, 'pos_customers', customerEmail);
        const nameParts = customerName.split(' ');
        await setDoc(custRef, {
          email: customerEmail,
          firstName: nameParts[0] || 'Client',
          lastName: nameParts.slice(1).join(' ') || '',
          totalSpent: amountTendered,
          loyaltyPoints: pointsToAward,
          lifecycleStatus: 'active',
          tags: ['Invoice Client'],
          createdAt: serverTimestamp(),
          lastPurchaseDate: serverTimestamp()
        }, { merge: true });
      }

      // Update invoice record
      if (invoiceId) {
        const invoiceRef = doc(db, 'invoices', invoiceId);
        await updateDoc(invoiceRef, {
          loyaltyPointsAwarded: true,
          loyaltyPointsEarned: increment(pointsToAward),
          ...(targetCustId && targetCustId !== 'guest' ? { customerId: targetCustId } : {})
        }).catch(() => {});
      }

      return { awarded: true, points: pointsToAward, customerId: targetCustId };
    } catch (err) {
      console.error('Failed to award loyalty points for invoice:', invoiceId, err);
      return { awarded: false, points: 0 };
    }
  },

  // Redeem customer loyalty points to pay for an order or discount
  redeemLoyaltyPoints: async (
    customerId: string,
    pointsToRedeem: number,
    referenceId?: string
  ): Promise<{ success: boolean; error?: string; remainingPoints?: number }> => {
    try {
      if (!customerId || pointsToRedeem <= 0) {
        return { success: false, error: 'Invalid customer or points amount.' };
      }

      const custRef = doc(db, 'pos_customers', customerId);
      const custSnap = await getDoc(custRef);
      if (!custSnap.exists()) {
        return { success: false, error: 'Customer record not found.' };
      }

      const currentPoints = custSnap.data().loyaltyPoints || 0;
      if (currentPoints < pointsToRedeem) {
        return { 
          success: false, 
          error: `Insufficient loyalty points. Customer has ${currentPoints} points but ${pointsToRedeem} are required.` 
        };
      }

      const remaining = Math.max(0, currentPoints - pointsToRedeem);
      await updateDoc(custRef, {
        loyaltyPoints: remaining,
        updatedAt: serverTimestamp()
      });

      return { success: true, remainingPoints: remaining };
    } catch (err: any) {
      console.error('Failed to redeem loyalty points:', err);
      return { success: false, error: err.message || 'Points redemption failed.' };
    }
  }
};
