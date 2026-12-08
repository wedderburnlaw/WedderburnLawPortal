import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Clock, DollarSign } from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useLocationContext } from '../../contexts/LocationContext';
import { TimeclockRecentActivityView } from '../../views/dashboard/timeclock/TimeclockRecentActivityView';

export function TimeclockModule() {
  const { adminEmail, adminName } = useAdminAuth();
  const { activeLocationId } = useLocationContext();
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [recentEntries, setRecentEntries] = useState<any[]>([]);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [isSettingUpStripe, setIsSettingUpStripe] = useState(false);

  useEffect(() => {
    if (!adminEmail) return;

    // Listen to my status
    const unsubAdmin = onSnapshot(doc(db, 'admins', adminEmail), (docSnap) => {
      if (docSnap.exists()) {
        // We still use isDriving for compatibility, or just isClockedIn
        // Let's use isDriving so driver app still works
        setIsClockedIn(docSnap.data().isDriving || false);
        setStripeAccountId(docSnap.data().stripeAccountId || null);
      }
    });

    // Listen to recent time entries
    const q = query(
      collection(db, 'time_entries'),
      where('adminEmail', '==', adminEmail),
      where('locationId', '==', activeLocationId),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    
    const unsubEntries = onSnapshot(q, (snapshot) => {
      const entries: any[] = [];
      snapshot.forEach(docSnap => {
        entries.push({ id: docSnap.id, ...docSnap.data() });
      });
      setRecentEntries(entries);
    });

    return () => {
      unsubAdmin();
      unsubEntries();
    };
  }, [adminEmail, activeLocationId]);

  const handleToggleClock = async () => {
    try {
      const newStatus = !isClockedIn;
      
      // Update driving status
      await setDoc(doc(db, 'admins', adminEmail!), { isDriving: newStatus }, { merge: true });
      
      // Record time entry
      await addDoc(collection(db, 'time_entries'), {
        adminEmail,
        adminName,
        type: newStatus ? 'clock_in' : 'clock_out',
        timestamp: serverTimestamp(),
        date: new Date().toISOString().split('T')[0],
        locationId: activeLocationId
      });

    } catch (err) {
      console.error(err);
      alert("Error toggling clock status.");
    }
  };

  const handleSetupDirectDeposit = async () => {
    setIsSettingUpStripe(true);
    try {
      // Create Stripe Account
      const res = await fetch('/api/connect/create-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail })
      });
      const data = await res.json();
      
      if (!data.accountId) throw new Error(data.error || 'Failed to create account');
      
      // Save account ID to Firebase
      await setDoc(doc(db, 'admins', adminEmail!), { stripeAccountId: data.accountId }, { merge: true });
      
      // Get Onboarding Link
      const linkRes = await fetch('/api/connect/create-account-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: data.accountId,
          refreshUrl: window.location.href,
          returnUrl: window.location.href
        })
      });
      const linkData = await linkRes.json();
      
      if (linkData.url) {
        window.location.href = linkData.url;
      }
    } catch (err: any) {
      console.error(err);
      alert('Error setting up direct deposit: ' + err.message);
    } finally {
      setIsSettingUpStripe(false);
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-4xl mx-auto space-y-12">
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Clock className="w-6 h-6 text-emerald-500" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-surface-100">Time Clock</h2>
              <p className="text-surface-400">Clock in and out of your shift.</p>
            </div>
          </div>

          <div className="bg-surface-900 rounded-2xl border border-surface-800 p-6 md:p-12 flex flex-col items-center justify-center shadow-xl">
            {!stripeAccountId ? (
              <div className="text-center max-w-md">
                <div className="w-20 h-20 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-indigo-500/20">
                  <DollarSign className="w-10 h-10 text-indigo-500" />
                </div>
                <h2 className="text-2xl font-bold text-surface-100 mb-4">Set Up Direct Deposit</h2>
                <p className="text-surface-400 mb-8">
                  Before you can clock in, you must set up your direct deposit to ensure you get paid securely via Stripe.
                </p>
                <button
                  onClick={handleSetupDirectDeposit}
                  disabled={isSettingUpStripe}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-lg py-4 px-8 rounded-xl shadow-lg shadow-indigo-500/20 transition-all transform hover:scale-105 w-full disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSettingUpStripe ? 'Redirecting to Stripe...' : 'Set Up Direct Deposit'}
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-surface-300 font-medium mb-8 text-lg">Your Shift Status</h2>
                <button
                  onClick={handleToggleClock}
                  className={`relative flex items-center justify-center w-56 h-56 rounded-full border-4 shadow-2xl transition-all duration-300 transform hover:scale-105 active:scale-95 ${
                    isClockedIn 
                      ? 'bg-emerald-500/20 border-emerald-500 shadow-[0_0_40px_rgba(16,185,129,0.4)]' 
                      : 'bg-surface-800 border-surface-700'
                  }`}
                >
                  <div className="flex flex-col items-center text-center">
                    <Clock className={`w-14 h-14 mb-4 ${isClockedIn ? 'text-emerald-400' : 'text-surface-500'}`} />
                    <span className={`text-3xl font-black tracking-wider ${isClockedIn ? 'text-emerald-500' : 'text-surface-400'}`}>
                      {isClockedIn ? 'CLOCKED IN' : 'CLOCK IN'}
                    </span>
                  </div>
                </button>
                <p className="mt-8 text-sm text-surface-500 max-w-sm text-center">
                  Clocking in starts your timesheet for payroll calculations.
                </p>
              </>
            )}
          </div>
        </section>

        <TimeclockRecentActivityView entries={recentEntries} />
      </div>
    </div>
  );
}
