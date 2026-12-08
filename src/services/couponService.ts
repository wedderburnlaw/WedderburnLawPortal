import { collection, query, where, getDocs, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';

export interface Coupon {
  id?: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  active: boolean;
  usageLimit?: number;
  timesUsed?: number;
  minPurchaseAmount?: number;
}

/**
 * Check if a specific cart item / product is eligible for a given promo code.
 * Follows dynamic merchant configuration:
 * - 'all' (default): any valid coupon applies
 * - 'specific': only coupon codes in allowedDiscountCodes apply
 * - 'none': excluded from all coupons
 */
export const isItemEligibleForCoupon = (item: any, couponCode: string): boolean => {
  if (!item) return false;
  const code = (couponCode || '').toUpperCase().trim();
  const eligibility = item.discountEligibility || 'all';

  if (eligibility === 'none') {
    return false;
  }

  if (eligibility === 'specific') {
    if (!Array.isArray(item.allowedDiscountCodes) || item.allowedDiscountCodes.length === 0) {
      return false;
    }
    return item.allowedDiscountCodes.some(
      (c: string) => (c || '').toUpperCase().trim() === code
    );
  }

  return true; // 'all'
};

export const couponService = {
  isItemEligibleForCoupon,

  // Check if a promo code is valid, optionally validating against items in cart
  validateCoupon: async (
    code: string, 
    cartTotal: number, 
    items?: any[]
  ): Promise<{ valid: boolean; coupon?: Coupon; error?: string; eligibleItemsTotal?: number }> => {
    if (!code) return { valid: false, error: 'No code provided.' };

    const upperCode = code.toUpperCase().trim();
    const q = query(collection(db, 'discounts'), where('code', '==', upperCode), where('status', '==', 'active'));
    const snap = await getDocs(q);

    if (snap.empty) {
      return { valid: false, error: 'Invalid or expired promo code.' };
    }

    const docData = snap.docs[0].data();
    
    // Check expiration date if specified
    if (docData.expiresAt) {
      const expDate = new Date(docData.expiresAt);
      if (!isNaN(expDate.getTime()) && expDate.getTime() < Date.now()) {
        return { valid: false, error: 'This promo code has expired.' };
      }
    }

    // Map the DiscountsModule schema to Coupon
    const coupon: Coupon = {
      id: snap.docs[0].id,
      code: docData.code,
      discountType: docData.type === 'percent' ? 'percentage' : 'fixed',
      discountValue: docData.value,
      active: docData.status === 'active',
      usageLimit: docData.maxUses || undefined,
      timesUsed: docData.usedCount || 0,
      minPurchaseAmount: docData.minSpend || undefined
    };

    if (coupon.usageLimit && (coupon.timesUsed || 0) >= coupon.usageLimit) {
      return { valid: false, error: 'This promo code has reached its usage limit.' };
    }

    // Check item-level eligibility if items are provided
    let eligibleItemsTotal = cartTotal;
    if (Array.isArray(items) && items.length > 0) {
      const eligibleItems = items.filter(it => isItemEligibleForCoupon(it, upperCode));
      if (eligibleItems.length === 0) {
        return { 
          valid: false, 
          error: 'None of the items in your cart are eligible for this promo code.' 
        };
      }
      eligibleItemsTotal = eligibleItems.reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 1)), 0);
    }

    if (coupon.minPurchaseAmount && eligibleItemsTotal < coupon.minPurchaseAmount) {
      return { valid: false, error: `Minimum purchase amount for eligible items is $${coupon.minPurchaseAmount.toFixed(2)}` };
    }

    return { valid: true, coupon, eligibleItemsTotal };
  },

  // Apply a coupon and calculate the new total dynamically against eligible items
  calculateDiscount: (cartTotal: number, coupon: Coupon, items?: any[]): number => {
    let baseForDiscount = cartTotal;
    let nonDiscountedTotal = 0;

    if (Array.isArray(items) && items.length > 0) {
      let eligibleSubtotal = 0;
      let ineligibleSubtotal = 0;
      items.forEach(it => {
        const itemTotal = Number(it.price || 0) * Number(it.quantity || 1);
        if (isItemEligibleForCoupon(it, coupon.code)) {
          eligibleSubtotal += itemTotal;
        } else {
          ineligibleSubtotal += itemTotal;
        }
      });
      baseForDiscount = eligibleSubtotal;
      nonDiscountedTotal = ineligibleSubtotal;
    }

    if (coupon.discountType === 'percentage') {
      const discount = baseForDiscount * (coupon.discountValue / 100);
      return Math.max(0, (baseForDiscount - discount) + nonDiscountedTotal);
    } else {
      const discount = Math.min(coupon.discountValue, baseForDiscount);
      return Math.max(0, (baseForDiscount - discount) + nonDiscountedTotal);
    }
  },

  // Record a usage of the coupon
  recordUsage: async (couponId: string) => {
    try {
      const q = query(collection(db, 'discounts'), where('__name__', '==', couponId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const currentUsage = snap.docs[0].data().usedCount || 0;
        await updateDoc(doc(db, 'discounts', couponId), {
          usedCount: currentUsage + 1
        });
      }
    } catch (err) {
      console.error("Failed to record coupon usage", err);
    }
  }
};
