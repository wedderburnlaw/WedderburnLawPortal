import { useState, useEffect } from 'react';
import { getAutofillProfile, saveAutofillProfile, subscribeToAutofill, AutofillProfile } from '../utils/autofill';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export function useAutofill() {
  const [profile, setProfile] = useState<AutofillProfile>(() => getAutofillProfile());

  useEffect(() => {
    // 1. Initial state from localStorage
    setProfile(getAutofillProfile());

    // 2. Subscribe to realtime updates across windows, tabs, and components
    const unsubscribeUpdates = subscribeToAutofill((updated) => {
      setProfile(updated);
    });

    // 3. Sync from Firebase Auth and Firestore if user is authenticated
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const authData: Partial<AutofillProfile> = {};
        if (user.email) authData.email = user.email;
        if (user.phoneNumber) authData.phone = user.phoneNumber;
        if (user.displayName) authData.name = user.displayName;

        try {
          const customerId = user.email ? user.email.toLowerCase() : user.uid;
          const snap = await getDoc(doc(db, 'pos_customers', customerId));
          if (snap.exists()) {
            const data = snap.data();
            if (data.name) authData.name = data.name;
            if (data.phone) authData.phone = data.phone;
            if (data.email) authData.email = data.email;
            if (data.company) authData.company = data.company;
            if (data.address) authData.address = data.address;
            if (data.city) authData.city = data.city;
            if (data.state) authData.state = data.state;
            if (data.zip) authData.zip = data.zip;
          }
        } catch (e) {
          // Firestore rule or network fallback
        }

        if (Object.keys(authData).length > 0) {
          saveAutofillProfile(authData);
        }
      }
    });

    return () => {
      unsubscribeUpdates();
      unsubscribeAuth();
    };
  }, []);

  return {
    profile,
    saveProfile: saveAutofillProfile
  };
}
