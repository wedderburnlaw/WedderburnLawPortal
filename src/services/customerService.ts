import { doc, getDoc, setDoc, serverTimestamp, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const customerService = {
  // Syncs a new authenticated user with any existing guest profiles or unlinked orders
  syncCustomerProfile: async (user: any, username?: string): Promise<{ isNewUser: boolean }> => {
    const customerId = user.email ? user.email.toLowerCase() : user.uid;
    const customerRef = doc(db, 'pos_customers', customerId);
    const customerSnap = await getDoc(customerRef);
    let isNewUser = false;

    if (!customerSnap.exists()) {
      isNewUser = true;
      // If not exists, check if email or phone matches an existing guest checkout
      let existingGuestId = null;
      let existingData = {};

      if (user.email) {
        const q = query(collection(db, 'pos_customers'), where('email', '==', user.email));
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          existingGuestId = qSnap.docs[0].id;
          existingData = qSnap.docs[0].data();
        }
      } else if (user.phoneNumber) {
        const q = query(collection(db, 'pos_customers'), where('phone', '==', user.phoneNumber));
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          existingGuestId = qSnap.docs[0].id;
          existingData = qSnap.docs[0].data();
        }
      }

      if (existingGuestId) {
        // We found a guest profile. Let's merge it into the new auth ID
        const batch = writeBatch(db);
        
        const mergeData: any = {
          ...existingData,
          authUid: user.uid,
          lastLogin: serverTimestamp()
        };
        if (username) mergeData.username = username.toLowerCase();

        batch.set(customerRef, mergeData, { merge: true });
        
        // Migrate orders linked to existingGuestId
        const ordersQ = query(collection(db, 'pos_orders'), where('customerId', '==', existingGuestId));
        const ordersSnap = await getDocs(ordersQ);
        ordersSnap.forEach((orderDoc) => {
          batch.update(orderDoc.ref, { customerId });
        });

        // Also catch any unlinked orders just matching the email
        if (user.email) {
          const emailLower = user.email.toLowerCase();
          const unlinkedQ = query(collection(db, 'pos_orders'), where('customerEmail', '==', user.email));
          const unlinkedSnap = await getDocs(unlinkedQ);
          unlinkedSnap.forEach((orderDoc) => {
            if (orderDoc.data().customerId !== customerId) {
              batch.update(orderDoc.ref, { customerId });
            }
          });

          // Link past invoices
          const invQ = query(collection(db, 'invoices'), where('clientEmail', '==', emailLower));
          const invSnap = await getDocs(invQ);
          invSnap.forEach((invDoc) => {
            if (invDoc.data().customerId !== customerId) {
              batch.update(invDoc.ref, { customerId });
            }
          });
        }
        
        // Delete old guest profile
        batch.delete(doc(db, 'pos_customers', existingGuestId));
        await batch.commit();
      } else {
        // Create brand new customer
        const batch = writeBatch(db);
        
        const newData: any = {
          firstName: user.displayName?.split(' ')[0] || 'Customer',
          lastName: user.displayName?.split(' ')[1] || '',
          email: user.email || '',
          phone: user.phoneNumber || '',
          totalSpent: 0,
          loyaltyPoints: 0,
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
          authUid: user.uid
        };
        if (username) newData.username = username.toLowerCase();

        batch.set(customerRef, newData);

        // Still catch any unlinked orders & invoices just matching the email
        if (user.email) {
          const emailLower = user.email.toLowerCase();
          const unlinkedQ = query(collection(db, 'pos_orders'), where('customerEmail', '==', user.email));
          const unlinkedSnap = await getDocs(unlinkedQ);
          unlinkedSnap.forEach((orderDoc) => {
            batch.update(orderDoc.ref, { customerId });
          });

          const invQ = query(collection(db, 'invoices'), where('clientEmail', '==', emailLower));
          const invSnap = await getDocs(invQ);
          invSnap.forEach((invDoc) => {
            batch.update(invDoc.ref, { customerId });
          });
        }
        await batch.commit();
      }
    } else {
      const updateData: any = { lastLogin: serverTimestamp(), authUid: user.uid };
      if (username) updateData.username = username.toLowerCase();
      await setDoc(customerRef, updateData, { merge: true });
      
      // Even if they exist, check for unlinked orders & invoices matching their email
      if (user.email) {
        const batch = writeBatch(db);
        const emailLower = user.email.toLowerCase();
        const unlinkedQ = query(collection(db, 'pos_orders'), where('customerEmail', '==', user.email));
        const unlinkedSnap = await getDocs(unlinkedQ);
        let count = 0;
        unlinkedSnap.forEach((orderDoc) => {
          if (orderDoc.data().customerId !== customerId) {
            batch.update(orderDoc.ref, { customerId });
            count++;
          }
        });

        const invQ = query(collection(db, 'invoices'), where('clientEmail', '==', emailLower));
        const invSnap = await getDocs(invQ);
        invSnap.forEach((invDoc) => {
          if (invDoc.data().customerId !== customerId) {
            batch.update(invDoc.ref, { customerId });
            count++;
          }
        });

        if (count > 0) {
          await batch.commit();
        }
      }
    }
    
    return { isNewUser };
  },

  // Updates the newsletter opt-in preference for a user
  updateNewsletterOptIn: async (user: any, optIn: boolean): Promise<void> => {
    if (!user) return;
    const customerId = user.email ? user.email.toLowerCase() : user.uid;
    const customerRef = doc(db, 'pos_customers', customerId);
    await setDoc(customerRef, { newsletterOptIn: optIn }, { merge: true });
  },

  // Check if a username is available
  checkUsernameAvailability: async (username: string): Promise<boolean> => {
    if (!username || username.trim() === '') return false;
    const q = query(collection(db, 'pos_customers'), where('username', '==', username.toLowerCase()));
    const snap = await getDocs(q);
    return snap.empty;
  },

  // Lookup email by username for login
  getEmailByUsername: async (username: string): Promise<string | null> => {
    const q = query(collection(db, 'pos_customers'), where('username', '==', username.toLowerCase()));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].data().email;
    }
    return null;
  }
};
