import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../utils/firebase';
import { useSearchParams } from 'react-router-dom';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { INTERESTED_SERVICE_CATEGORIES } from '../components/ConnectModal';
import { useAvailability } from '../hooks/useAvailability';
import { BookingHeaderView } from '../views/booking/BookingHeaderView';
import { BookingFormView, BookingServiceItem } from '../views/booking/BookingFormView';
import { BookingSuccessView } from '../views/booking/BookingSuccessView';
import { BookingSettingsModal } from '../components/BookingSettingsModal';
import { useAutofill } from '../hooks/useAutofill';
import { GuestAccountCallToAction } from '../components/GuestAccountCallToAction';
import { CrmCustomerOption } from '../components/BookingModal';

export function BookingPage() {
  const [searchParams] = useSearchParams();
  const initialServiceFromUrl = searchParams.get('service') || '';

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [crmCustomers, setCrmCustomers] = useState<CrmCustomerOption[]>([]);
  const [autoConfirmByAdmin, setAutoConfirmByAdmin] = useState(true);
  const [liveBookingSettings, setLiveBookingSettings] = useState<any>(null);
  const [submittedBooking, setSubmittedBooking] = useState<{
    name: string;
    email: string;
    date: string;
    time: string;
    service: string;
    price?: number;
    paymentStatus?: string;
    meetingType?: 'in_person' | 'phone' | 'video';
    meetingLocation?: string;
  } | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [services, setServices] = useState<string[]>(
    initialServiceFromUrl ? [initialServiceFromUrl] : []
  );
  const [meetingType, setMeetingType] = useState<'in_person' | 'phone' | 'video'>('in_person');
  const [locationChoice, setLocationChoice] = useState<'store' | 'custom'>('store');
  const [customLocation, setCustomLocation] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const { profile: autofillProfile, saveProfile: saveAutofillProfile } = useAutofill();
  const brand = useDynamicBranding();

  const todayStr = new Date().toISOString().split('T')[0];

  // Prefill from template-wide autofill profile
  useEffect(() => {
    if (!name && autofillProfile.name) setName(autofillProfile.name);
    if (!email && autofillProfile.email) setEmail(autofillProfile.email);
    if (!phone && autofillProfile.phone) setPhone(autofillProfile.phone);
  }, [autofillProfile, name, email, phone]);

  // 1. Subscribe to real-time Firestore booking configuration
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'booking'),
      (docSnap) => {
        if (docSnap.exists()) {
          setLiveBookingSettings(docSnap.data());
        }
      },
      (err) => {
        console.warn('Could not subscribe to settings/booking:', err);
      }
    );
    return unsub;
  }, []);

  // Compute available services (live Firestore override -> siteConfig -> default categories)
  const baseServices: BookingServiceItem[] =
    liveBookingSettings?.services && Array.isArray(liveBookingSettings.services) && liveBookingSettings.services.length > 0
      ? liveBookingSettings.services
      : ((siteConfig as any).bookingServices && (siteConfig as any).bookingServices.length > 0)
        ? (siteConfig as any).bookingServices
        : INTERESTED_SERVICE_CATEGORIES.map((c) => ({
            title: c.title,
            duration: '30 min',
            price: 0,
            description: c.desc,
          }));

  // Enforce zero charge if chargeForBookings is false (default)
  const isChargingEnabled = Boolean(liveBookingSettings?.chargeForBookings);
  const availableServices: BookingServiceItem[] = baseServices.map((svc) => ({
    ...svc,
    price: isChargingEnabled ? (svc.price || 0) : 0,
  }));

  // Calculate total fee based on selected services
  const totalFee = services.reduce((sum, title) => {
    const item = availableServices.find((s) => s.title === title);
    return sum + (item?.price || 0);
  }, 0);

  const {
    slots: computedSlots,
    isClosed: isDateClosed,
    dayName: dateDayName,
    availableCount,
    isCheckingAvailability,
    businessHours,
  } = useAvailability(date);

  // Auto-select first available time slot
  useEffect(() => {
    if (!date) return;
    if (isDateClosed || computedSlots.length === 0) {
      setTime('');
      return;
    }
    const currentSlot = computedSlots.find((s) => s.time === time);
    if (!currentSlot || currentSlot.isBusy) {
      const firstAvail = computedSlots.find((s) => !s.isBusy);
      if (firstAvail) {
        setTime(firstAvail.time);
      } else {
        setTime('');
      }
    }
  }, [date, computedSlots, isDateClosed]);

  // Autofill from Firebase Auth or CRM profile & detect Admin privileges
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const userEmail = (user.email || '').toLowerCase().trim();
        const isOwnerEmail = userEmail === (siteConfig.email || '').toLowerCase().trim() || userEmail === (siteConfig.adminEmail || '').toLowerCase().trim();

        let detectedAdmin = isOwnerEmail;
        if (!detectedAdmin && userEmail) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', userEmail));
            if (adminDoc.exists()) {
              detectedAdmin = true;
            }
          } catch (e) {
            console.warn('Admin check warning:', e);
          }
        }
        setIsAdmin(detectedAdmin);

        // Only prefill personal credentials if regular visitor, not admin managing bookings
        if (!detectedAdmin) {
          if (user.displayName && !name) setName(user.displayName);
          if (user.email && !email) setEmail(user.email);
          if (user.phoneNumber && !phone) setPhone(user.phoneNumber);

          const customerId = userEmail || user.uid;
          try {
            const docSnap = await getDoc(doc(db, 'pos_customers', customerId));
            if (docSnap.exists()) {
              const data = docSnap.data();
              if (data.firstName && !name) {
                setName(`${data.firstName} ${data.lastName || ''}`.trim());
              }
              if (data.phone && !phone) setPhone(data.phone);
            }
          } catch (err) {
            console.warn('Could not read CRM profile for autofill:', err);
          }
        }
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  // Fetch CRM customers for admin autofill
  useEffect(() => {
    if (!isAdmin) {
      setCrmCustomers([]);
      return;
    }

    const unsubCrm = onSnapshot(collection(db, 'pos_customers'), (crmSnap) => {
      const crmList: CrmCustomerOption[] = [];
      crmSnap.forEach((d) => {
        const data = d.data();
        const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.name || 'Guest Customer';
        const cEmail = (data.email || d.id || '').toLowerCase().trim();
        if (cEmail && cEmail.includes('@')) {
          const isPortal = !!data.authUid;
          const addressParts = [data.address, data.city, data.state, data.zip].filter(Boolean);
          const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : (data.address || '');

          crmList.push({
            id: d.id,
            name: fullName,
            email: cEmail,
            phone: data.phone || '',
            company: data.company || '',
            address: fullAddress,
            type: isPortal ? 'portal' : 'guest',
            typeLabel: isPortal ? 'Portal Account' : 'Guest (No Account)',
            lifecycle: data.lifecycleStatus || (data.isLead ? 'lead' : (data.totalSpent || 0) > 0 ? 'active' : 'lead'),
            totalSpent: data.totalSpent || 0,
            lastActivity: data.lastPurchaseDate?.toDate ? data.lastPurchaseDate.toDate().toLocaleDateString() : data.lastBookingDate || undefined,
          });
        }
      });

      const unsubInvoices = onSnapshot(collection(db, 'invoices'), (invSnap) => {
        const invMap = new Map<string, CrmCustomerOption>();
        invSnap.forEach((invDoc) => {
          const invData = invDoc.data();
          const invEmail = (invData.clientEmail || '').toLowerCase().trim();
          if (invEmail && !crmList.some((c) => c.email === invEmail) && !invMap.has(invEmail)) {
            invMap.set(invEmail, {
              id: `inv-${invDoc.id}`,
              name: invData.clientName || 'Invoiced Client',
              email: invEmail,
              phone: invData.clientPhone || '',
              company: invData.clientCompany || '',
              address: invData.clientAddress || '',
              type: 'invoice',
              typeLabel: 'Past Invoiced',
              lifecycle: invData.type === 'estimate' ? 'lead' : 'active',
              totalSpent: invData.totalAmount || 0,
              lastActivity: invData.dueDate || 'Past Invoice',
            });
          }
        });

        const unsubBookings = onSnapshot(collection(db, 'bookings'), (bkSnap) => {
          const bkMap = new Map<string, CrmCustomerOption>();
          bkSnap.forEach((bkDoc) => {
            const bkData = bkDoc.data();
            const bkEmail = (bkData.email || '').toLowerCase().trim();
            if (
              bkEmail &&
              !crmList.some((c) => c.email === bkEmail) &&
              !invMap.has(bkEmail) &&
              !bkMap.has(bkEmail)
            ) {
              bkMap.set(bkEmail, {
                id: `bk-${bkDoc.id}`,
                name: bkData.name || 'Past Client',
                email: bkEmail,
                phone: bkData.phone || '',
                address: bkData.meetingLocation || '',
                type: 'booking',
                typeLabel: 'Past Booking',
                lifecycle: 'active',
                totalSpent: bkData.paidAmount || bkData.price || 0,
                lastActivity: bkData.date || 'Past Booking',
              });
            }
          });

          const combined = [...crmList, ...Array.from(invMap.values()), ...Array.from(bkMap.values())];
          combined.sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0));
          setCrmCustomers(combined);
        });

        return () => unsubBookings();
      });

      return () => unsubInvoices();
    });

    return () => unsubCrm();
  }, [isAdmin]);

  const toggleService = (title: string) => {
    // If user changes services while payment element is open, cancel payment state
    if (clientSecret) {
      setClientSecret('');
    }
    if (services.includes(title)) {
      setServices(services.filter((s) => s !== title));
    } else {
      setServices([...services, title]);
    }
  };

  const validateForm = () => {
    if (!name.trim()) {
      setErrorMessage('Please enter your full name.');
      return false;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return false;
    }
    if (meetingType === 'phone' && !phone.trim()) {
      setErrorMessage('Please enter your phone number so our team can call you.');
      return false;
    }
    if (meetingType === 'in_person') {
      if (locationChoice === 'custom' && !customLocation.trim()) {
        setErrorMessage('Please enter your meeting address or venue location.');
        return false;
      }
    }
    if (services.length === 0) {
      setErrorMessage('Please select at least one service category you are interested in.');
      return false;
    }
    if (!date) {
      setErrorMessage('Please select your preferred appointment date.');
      return false;
    }
    if (isDateClosed) {
      setErrorMessage(`We are closed on ${dateDayName}s. Please select an available business day.`);
      return false;
    }
    if (!time) {
      setErrorMessage('Please select an available appointment time.');
      return false;
    }
    return true;
  };

  const executeBookingSubmission = async (paymentDetails: {
    price: number;
    paidAmount: number;
    paymentStatus: string;
    paymentIntentId?: string;
  }) => {
    setIsSubmitting(true);
    setErrorMessage('');

    const defaultStoreAddress = liveBookingSettings?.address || brand.address?.full || '60 Franklin Street, East Orange, NJ 07017';
    const storeLabel = liveBookingSettings?.locationName || `${brand.name} HQ / Studio`;
    const finalMeetingLocation = meetingType === 'in_person'
      ? (locationChoice === 'custom' ? customLocation.trim() : `${storeLabel}: ${defaultStoreAddress}`)
      : meetingType === 'phone'
        ? (phone.trim() ? `Direct Phone Call (${phone.trim()})` : 'Phone Consultation')
        : 'Live Video Call Room';

    const isAutoConfirmed = isAdmin && autoConfirmByAdmin;
    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      services,
      meetingType,
      locationChoice: meetingType === 'in_person' ? locationChoice : undefined,
      meetingLocation: finalMeetingLocation,
      date,
      time,
      notes: notes.trim(),
      smsOptIn,
      price: paymentDetails.price,
      paidAmount: paymentDetails.paidAmount,
      paymentStatus: paymentDetails.paymentStatus,
      paymentIntentId: paymentDetails.paymentIntentId || '',
      autoConfirm: isAutoConfirmed,
      adminBooking: isAdmin,
      adminEmail: currentUser?.email || '',
    };

    try {
      let apiSuccess = false;
      try {
        const response = await fetch('/api/booking-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          apiSuccess = true;
        } else {
          const errorData = await response.json().catch(() => ({}));
          console.warn('API booking-request returned error, will use client fallback:', errorData);
        }
      } catch (apiErr) {
        console.warn('API booking-request network error, using client fallback:', apiErr);
      }

      // Fallback direct write to Firestore if backend API was unreachable
      if (!apiSuccess) {
        try {
          const isConfirmed = paymentDetails.paymentStatus === 'paid' || isAutoConfirmed;
          await addDoc(collection(db, 'bookings'), {
            ...payload,
            service: payload.services.join(', '),
            status: isConfirmed ? 'confirmed' : 'pending',
            confirmedAt: isConfirmed ? new Date().toISOString() : null,
            bookedByAdmin: isAdmin,
            adminEmail: currentUser?.email || null,
            timestamp: serverTimestamp(),
            createdAt: serverTimestamp(),
            locationId: 'main_store',
            source: isAdmin ? 'admin_manual_booking' : 'booking_page',
            token: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
          });
        } catch (clientDbErr) {
          console.warn('Client Firestore write warning:', clientDbErr);
        }
      }

      // Ensure customer CRM record exists and update spend
      try {
        const customerId = email.trim().toLowerCase();
        await setDoc(
          doc(db, 'pos_customers', customerId),
          {
            firstName: name.trim().split(' ')[0] || name.trim(),
            lastName: name.trim().split(' ').slice(1).join(' ') || '',
            email: customerId,
            phone: phone.trim(),
            lastBookingDate: date,
            leadType: 'booking_request',
            source: 'booking_page',
            updatedAt: new Date(),
            isLead: true,
          },
          { merge: true }
        );
      } catch (crmErr) {
        console.warn('CRM pos_customers merge warning:', crmErr);
      }

      saveAutofillProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim()
      });

      setSubmittedBooking({
        name: name.trim(),
        email: email.trim(),
        date,
        time,
        service: services.join(', '),
        price: paymentDetails.price,
        paymentStatus: paymentDetails.paymentStatus,
        meetingType,
        meetingLocation: finalMeetingLocation,
      });
    } catch (err: any) {
      console.error('Booking submission error:', err);
      setErrorMessage(err.message || 'Failed to submit booking request. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!validateForm()) return;

    const defaultStoreAddress = liveBookingSettings?.address || brand.address?.full || '60 Franklin Street, East Orange, NJ 07017';
    const storeLabel = liveBookingSettings?.locationName || `${brand.name} HQ / Studio`;
    const finalMeetingLocation = meetingType === 'in_person'
      ? (locationChoice === 'custom' && customLocation.trim() ? customLocation.trim() : `${storeLabel}: ${defaultStoreAddress}`)
      : meetingType === 'phone'
        ? (phone.trim() ? `Direct Phone Call (${phone.trim()})` : 'Phone Consultation')
        : 'Live Video Call Room';

    // If booking requires payment, initialize Stripe Intent first
    if (totalFee > 0) {
      setIsSubmitting(true);
      try {
        const response = await fetch('/api/stripe-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: totalFee,
            metadata: {
              type: 'booking',
              customerName: name.trim(),
              customerEmail: email.trim(),
              services: services.join(', '),
              meetingType,
              meetingLocation: finalMeetingLocation,
              date,
              time,
            },
          }),
        });

        const data = await response.json();
        if (!response.ok || !data.clientSecret) {
          throw new Error(data.error || 'Failed to initialize payment gateway.');
        }

        setClientSecret(data.clientSecret);
      } catch (err: any) {
        console.error('Stripe initialization error:', err);
        setErrorMessage(err.message || 'Failed to initialize payment gateway. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Free consultation ($0) — execute directly
    await executeBookingSubmission({
      price: 0,
      paidAmount: 0,
      paymentStatus: 'free',
    });
  };

  if (submittedBooking) {
    return (
      <BookingSuccessView
        booking={submittedBooking}
        currentUser={currentUser}
      />
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 pb-20">
      <BookingHeaderView
        isAdmin={isAdmin}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {isAdmin && (
        <div className="max-w-xl mx-auto px-4 mb-4">
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span className="text-xs font-bold text-amber-300">Admin Mode</span>
              <span className="text-[11px] text-amber-400/80">
                ({isChargingEnabled ? 'Paid Bookings' : 'Free Bookings ($0)'} · {availableServices.length} Services)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="text-xs font-bold bg-amber-500 hover:bg-amber-400 text-surface-950 px-3 py-1.5 rounded-xl transition-all cursor-pointer border-none shadow-xs"
            >
              Configure Bookings
            </button>
          </div>
        </div>
      )}

      <main className="max-w-xl mx-auto px-4">
        <GuestAccountCallToAction
          email={email}
          name={name}
          variant="banner"
          className="mb-4"
        />
        <BookingFormView
          name={name}
          onNameChange={setName}
          email={email}
          onEmailChange={setEmail}
          phone={phone}
          onPhoneChange={setPhone}
          smsOptIn={smsOptIn}
          onSmsOptInChange={setSmsOptIn}
          services={services}
          onToggleService={toggleService}
          serviceCategories={availableServices}
          totalFee={totalFee}
          date={date}
          onDateChange={setDate}
          minDate={todayStr}
          time={time}
          onTimeChange={setTime}
          notes={notes}
          onNotesChange={setNotes}
          slots={computedSlots}
          isDateClosed={isDateClosed}
          dateDayName={dateDayName}
          availableCount={availableCount}
          isCheckingAvailability={isCheckingAvailability}
          businessHours={businessHours}
          errorMessage={errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
          clientSecret={clientSecret}
          onPaymentSuccess={(intentId) =>
            executeBookingSubmission({
              price: totalFee,
              paidAmount: totalFee,
              paymentStatus: 'paid',
              paymentIntentId: intentId,
            })
          }
          onPaymentCancel={() => setClientSecret('')}
          meetingType={meetingType}
          onMeetingTypeChange={setMeetingType}
          locationChoice={locationChoice}
          onLocationChoiceChange={setLocationChoice}
          customLocation={customLocation}
          onCustomLocationChange={setCustomLocation}
          storeLocationName={liveBookingSettings?.locationName || `${brand.name} HQ`}
          storeAddress={liveBookingSettings?.address || brand.address?.full || 'Main Location'}
          isAdmin={isAdmin}
          crmCustomers={crmCustomers}
          autoConfirmByAdmin={autoConfirmByAdmin}
          onAutoConfirmByAdminChange={setAutoConfirmByAdmin}
        />
      </main>

      <BookingSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        adminEmail={currentUser?.email || brand.email || siteConfig.email}
      />
    </div>
  );
}
