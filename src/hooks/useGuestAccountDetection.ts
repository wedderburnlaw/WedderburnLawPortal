import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../utils/firebase';

export interface GuestAccountStatus {
  currentUser: User | null;
  isAuthenticated: boolean;
  isGuestInteraction: boolean;
  hasRegisteredAccount: boolean | null; // null while loading
  isAccountOwner: boolean;
  isLoading: boolean;
  checkedEmail: string;
}

export function useGuestAccountDetection(targetEmail?: string): GuestAccountStatus {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [hasRegisteredAccount, setHasRegisteredAccount] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Normalize target email
  const cleanEmail = (targetEmail || '').trim().toLowerCase();

  // 1. Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  // 2. Check Firestore pos_customers for registered account status
  useEffect(() => {
    let isCancelled = false;

    async function checkAccount() {
      if (!cleanEmail) {
        if (!isCancelled) {
          setHasRegisteredAccount(false);
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      try {
        // Direct document lookup by lowercase email
        const customerRef = doc(db, 'pos_customers', cleanEmail);
        const customerSnap = await getDoc(customerRef);

        if (customerSnap.exists()) {
          const data = customerSnap.data();
          const hasUid = Boolean(data?.authUid && String(data.authUid).trim().length > 0);
          if (!isCancelled) {
            setHasRegisteredAccount(hasUid);
            setIsLoading(false);
          }
          return;
        }

        // Fallback: query pos_customers where email == cleanEmail
        const q = query(
          collection(db, 'pos_customers'),
          where('email', '==', cleanEmail)
        );
        const qSnap = await getDocs(q);

        if (!qSnap.empty) {
          const firstData = qSnap.docs[0].data();
          const hasUid = Boolean(firstData?.authUid && String(firstData.authUid).trim().length > 0);
          if (!isCancelled) {
            setHasRegisteredAccount(hasUid);
            setIsLoading(false);
          }
          return;
        }

        // No record or no authUid -> guest lead without account
        if (!isCancelled) {
          setHasRegisteredAccount(false);
          setIsLoading(false);
        }
      } catch (err) {
        console.warn('Guest account detection check error (continuing gracefully):', err);
        if (!isCancelled) {
          setHasRegisteredAccount(false);
          setIsLoading(false);
        }
      }
    }

    checkAccount();

    return () => {
      isCancelled = true;
    };
  }, [cleanEmail]);

  const isAuthenticated = Boolean(currentUser);
  const userEmail = (currentUser?.email || '').trim().toLowerCase();
  const isAccountOwner = Boolean(
    currentUser &&
    cleanEmail &&
    userEmail === cleanEmail
  );
  const isGuestInteraction = !isAuthenticated;

  return {
    currentUser,
    isAuthenticated,
    isGuestInteraction,
    hasRegisteredAccount,
    isAccountOwner,
    isLoading,
    checkedEmail: cleanEmail,
  };
}
