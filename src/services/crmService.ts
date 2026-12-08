import { collection, query, onSnapshot, doc, updateDoc, setDoc, deleteDoc, addDoc, limit, orderBy, getDoc, where, getDocs, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const crmService = {
  // Listen to CRM customers with limit, automatic in-memory deduplication and Firestore self-healing
  listenToCustomers: (limitCount: number, callback: (customers: any[]) => void) => {
    const q = query(
      collection(db, 'pos_customers'),
      limit(limitCount)
    );
    return onSnapshot(q, (snapshot) => {
      const unifiedMap = new Map<string, any>();
      const duplicateDocIdsToDelete: string[] = [];

      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        const id = docSnap.id;
        const emailLower = (data.email || '').trim().toLowerCase();
        const cleanPhone = (data.phone || '').replace(/\D/g, '');
        const key = emailLower || (cleanPhone.length >= 7 ? `phone_${cleanPhone}` : `id_${id}`);

        if (!unifiedMap.has(key)) {
          unifiedMap.set(key, { id, ...data, email: emailLower || data.email });
        } else {
          // Merge duplicate records in-memory immediately so UI never shows duplicate rows
          const existing = unifiedMap.get(key);
          const isCurrentCanonical = (id === emailLower) || (!existing.authUid && Boolean(data.authUid));
          const primary = isCurrentCanonical ? { id, ...data } : existing;
          const secondary = isCurrentCanonical ? existing : { id, ...data };

          const bestFirstName = (primary.firstName && primary.firstName !== 'Guest' && primary.firstName !== 'Visitor')
            ? primary.firstName
            : (secondary.firstName && secondary.firstName !== 'Guest' && secondary.firstName !== 'Visitor'
                ? secondary.firstName
                : (primary.name?.split(' ')[0] || secondary.name?.split(' ')[0] || primary.firstName || ''));

          const bestLastName = (primary.lastName && primary.lastName !== 'Customer')
            ? primary.lastName
            : (secondary.lastName && secondary.lastName !== 'Customer'
                ? secondary.lastName
                : (primary.name?.split(' ').slice(1).join(' ') || secondary.name?.split(' ').slice(1).join(' ') || primary.lastName || ''));

          const mergedTags = Array.from(new Set([...(primary.tags || []), ...(secondary.tags || [])]));
          if (secondary.source?.toLowerCase().includes('chat') || primary.source?.toLowerCase().includes('chat')) {
            if (!mergedTags.includes('Live Chat')) mergedTags.push('Live Chat');
          }

          let combinedNotes = primary.notes || '';
          if (secondary.notes && !combinedNotes.includes(secondary.notes.trim())) {
            combinedNotes = combinedNotes ? `${combinedNotes}\n${secondary.notes.trim()}` : secondary.notes.trim();
          }

          const merged = {
            ...secondary,
            ...primary,
            id: emailLower || primary.id,
            firstName: bestFirstName,
            lastName: bestLastName,
            phone: primary.phone || secondary.phone || '',
            email: emailLower || primary.email || secondary.email,
            totalSpent: Math.max(primary.totalSpent || 0, secondary.totalSpent || 0),
            loyaltyPoints: Math.max(primary.loyaltyPoints || 0, secondary.loyaltyPoints || 0),
            tags: mergedTags,
            notes: combinedNotes,
            authUid: primary.authUid || secondary.authUid || null,
            isGuest: (primary.authUid || secondary.authUid) ? false : (primary.isGuest ?? secondary.isGuest ?? true),
            lifecycleStatus: (primary.lifecycleStatus === 'active' || secondary.lifecycleStatus === 'active')
              ? 'active'
              : (primary.lifecycleStatus || secondary.lifecycleStatus || 'lead')
          };

          unifiedMap.set(key, merged);

          // If secondary is an orphaned lead doc (not a registered auth account), queue it for auto-heal purge
          if (secondary.id !== merged.id && !secondary.authUid) {
            duplicateDocIdsToDelete.push(secondary.id);
          }
        }
      });

      // Background auto-heal: purge detected duplicate documents from Firestore
      if (duplicateDocIdsToDelete.length > 0) {
        setTimeout(async () => {
          for (const dupId of duplicateDocIdsToDelete) {
            try {
              await deleteDoc(doc(db, 'pos_customers', dupId));
            } catch (err) {
              console.warn('CRM background auto-heal duplicate delete warning:', err);
            }
          }
        }, 1200);
      }

      const fetchedCustomers = Array.from(unifiedMap.values());
      // Robust helper to extract unix timestamp from Timestamp, Date, string, or number
      const getTimestamp = (val: any) => {
        if (!val) return 0;
        if (typeof val.toDate === 'function') return val.toDate().getTime();
        if (val instanceof Date) return val.getTime();
        if (typeof val._seconds === 'number') return val._seconds * 1000;
        if (typeof val === 'number') return val;
        const parsed = new Date(val).getTime();
        return isNaN(parsed) ? 0 : parsed;
      };

      // Sort by latest activity (updatedAt, lastInvoiceDate, lastPurchaseDate, createdAt, lastLogin)
      fetchedCustomers.sort((a, b) => {
        const timeA = Math.max(
          getTimestamp(a.updatedAt),
          getTimestamp(a.lastInvoiceDate),
          getTimestamp(a.lastPurchaseDate),
          getTimestamp(a.createdAt),
          getTimestamp(a.lastLogin)
        );
        const timeB = Math.max(
          getTimestamp(b.updatedAt),
          getTimestamp(b.lastInvoiceDate),
          getTimestamp(b.lastPurchaseDate),
          getTimestamp(b.createdAt),
          getTimestamp(b.lastLogin)
        );
        return timeB - timeA;
      });
      callback(fetchedCustomers);
    }, (err) => console.error("Error listening to customers:", err));
  },

  // Update customer
  updateCustomer: async (customerId: string, payload: any) => {
    const custRef = doc(db, 'pos_customers', customerId);
    await setDoc(custRef, payload, { merge: true });

    // If an email is present and customerId is not that email, also sync email-keyed doc if it exists
    if (payload.email) {
      const emailLower = payload.email.trim().toLowerCase();
      if (emailLower && emailLower !== customerId) {
        try {
          const emailRef = doc(db, 'pos_customers', emailLower);
          const snap = await getDoc(emailRef);
          if (snap.exists()) {
            await setDoc(emailRef, payload, { merge: true });
          }
        } catch (e) {
          console.warn("Could not sync email-keyed doc in CRM:", e);
        }
      }
    }
  },

  // Delete customer
  deleteCustomer: async (customerId: string) => {
    return deleteDoc(doc(db, 'pos_customers', customerId));
  },

  // Create customer
  createCustomer: async (payload: any) => {
    if (payload.email) {
      const emailLower = payload.email.toLowerCase();
      // Add email in lowercase to payload just in case
      payload.email = emailLower;
      return setDoc(doc(db, 'pos_customers', emailLower), payload, { merge: true });
    } else {
      return addDoc(collection(db, 'pos_customers'), payload);
    }
  },

  // Record customer payment & increment totalSpent in CRM
  recordPaymentForCustomer: async (
    amount: number,
    customerInfo: { id?: string; email?: string; name?: string; phone?: string },
    sourceDetails?: { invoiceId?: string; method?: string }
  ) => {
    if (!amount || amount <= 0) return;
    const emailLower = (customerInfo.email || '').trim().toLowerCase();
    let targetId = customerInfo.id;

    if (!targetId && emailLower) {
      targetId = emailLower;
    }

    if (targetId) {
      const custRef = doc(db, 'pos_customers', targetId);
      const custSnap = await getDoc(custRef).catch(() => null);

      if (custSnap && custSnap.exists()) {
        await setDoc(custRef, {
          totalSpent: increment(amount),
          lastPurchaseDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lifecycleStatus: 'active'
        }, { merge: true });
        return;
      }
    }

    // Lookup by email if ID was not matched
    if (emailLower) {
      const q = query(collection(db, 'pos_customers'), where('email', '==', emailLower));
      const qSnap = await getDocs(q).catch(() => null);
      if (qSnap && !qSnap.empty) {
        const foundDoc = qSnap.docs[0];
        await setDoc(foundDoc.ref, {
          totalSpent: increment(amount),
          lastPurchaseDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lifecycleStatus: 'active'
        }, { merge: true });
        return;
      }

      // Auto-create customer profile in CRM
      const nameParts = (customerInfo.name || 'Client').split(' ');
      const newRef = doc(db, 'pos_customers', emailLower);
      await setDoc(newRef, {
        email: emailLower,
        firstName: nameParts[0] || 'Client',
        lastName: nameParts.slice(1).join(' ') || '',
        phone: customerInfo.phone || '',
        totalSpent: amount,
        loyaltyPoints: 0,
        lifecycleStatus: 'active',
        tags: ['Paying Client'],
        createdAt: serverTimestamp(),
        lastPurchaseDate: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
    }
  }
};
