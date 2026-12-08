import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, User, Mail, Phone, Check, X, CheckCircle2, UserPlus, ShieldCheck, CreditCard, Building2, PhoneCall, Video, MapPin, Search, UserCheck } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { INTERESTED_SERVICE_CATEGORIES } from './ConnectModal';
import { useAvailability } from '../hooks/useAvailability';
import { StripeCheckout } from './StripeCheckout';
import { useAutofill } from '../hooks/useAutofill';
import { GuestAccountCallToAction } from './GuestAccountCallToAction';
import { AddressAutocompleteInput } from './common/AddressAutocompleteInput';

export function openBookingModal(initialService?: string, initialNotes: string = '') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('open-booking-modal', {
        detail: { service: initialService, notes: initialNotes },
      })
    );
  }
}

export interface CrmCustomerOption {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  address?: string;
  type: 'guest' | 'portal' | 'invoice' | 'booking';
  typeLabel: string;
  lifecycle?: string;
  totalSpent?: number;
  lastActivity?: string;
}

interface BookingModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (result: any) => void;
  initialService?: string;
  initialNotes?: string;
  enableGlobalListener?: boolean;
}

export function BookingModal({
  isOpen,
  onClose,
  onSuccess,
  initialService,
  initialNotes = '',
  enableGlobalListener = false,
}: BookingModalProps) {
  const navigate = useNavigate();
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const prevIsOpenRef = useRef(false);
  const openedByEventRef = useRef(false);

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [crmProfile, setCrmProfile] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [crmCustomers, setCrmCustomers] = useState<CrmCustomerOption[]>([]);
  const [crmSearchQuery, setCrmSearchQuery] = useState('');
  const [isCrmDropdownOpen, setIsCrmDropdownOpen] = useState(false);
  const [selectedCrmCustomer, setSelectedCrmCustomer] = useState<CrmCustomerOption | null>(null);
  const [autoConfirmByAdmin, setAutoConfirmByAdmin] = useState(true);
  const [crmFilter, setCrmFilter] = useState<'all' | 'guest' | 'portal' | 'invoice' | 'booking'>('all');
  const crmDropdownRef = useRef<HTMLDivElement>(null);

  const [isGlobalOpen, setIsGlobalOpen] = useState(false);
  const [clientSecret, setClientSecret] = useState('');
  const [liveBookingSettings, setLiveBookingSettings] = useState<any>(null);
  const brand = useDynamicBranding();

  const isModalOpen = isOpen !== undefined ? isOpen : isGlobalOpen;
  const { profile: autofillProfile, saveProfile: saveAutofillProfile } = useAutofill();

  // Format today's date YYYY-MM-DD for min date
  const todayStr = new Date().toISOString().split('T')[0];

  const [bookingForm, setBookingForm] = useState({
    name: '',
    email: '',
    phone: '',
    services: initialService ? [initialService] : [],
    date: '',
    time: '',
    notes: initialNotes,
  });

  const [meetingType, setMeetingType] = useState<'in_person' | 'phone' | 'video'>('in_person');
  const [locationChoice, setLocationChoice] = useState<'store' | 'custom'>('store');
  const [customLocation, setCustomLocation] = useState('');

  // Subscribe to real-time Firestore booking configuration
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'booking'),
      (docSnap) => {
        if (docSnap.exists()) {
          setLiveBookingSettings(docSnap.data());
        }
      },
      (err) => {
        console.warn('Could not subscribe to settings/booking in modal:', err);
      }
    );
    return unsub;
  }, []);

  // Dynamic booking services from live Firestore -> siteConfig -> default
  const baseServices =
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

  const isChargingEnabled = Boolean(liveBookingSettings?.chargeForBookings);
  const availableServices = baseServices.map((svc: any) => ({
    ...svc,
    price: isChargingEnabled ? (svc.price || 0) : 0,
  }));

  const totalFee = bookingForm.services.reduce((sum: number, title: string) => {
    const item = availableServices.find((s: any) =>
      s.title.toLowerCase() === title.toLowerCase() ||
      s.title.toLowerCase().includes(title.toLowerCase()) ||
      title.toLowerCase().includes(s.title.toLowerCase())
    );
    return sum + (item?.price || 0);
  }, 0);

  const {
    slots: computedSlots,
    isClosed: isDateClosed,
    dayName: dateDayName,
    availableCount,
    isCheckingAvailability,
    businessHours,
  } = useAvailability(bookingForm.date);

  // Auto-select first open slot when date changes or availability updates
  useEffect(() => {
    if (!bookingForm.date) return;
    if (isDateClosed || computedSlots.length === 0) {
      setBookingForm((prev) => ({ ...prev, time: '' }));
      return;
    }
    const currentSlot = computedSlots.find((s) => s.time === bookingForm.time);
    if (!currentSlot || currentSlot.isBusy) {
      const firstAvail = computedSlots.find((s) => !s.isBusy);
      if (firstAvail) {
        setBookingForm((prev) => ({ ...prev, time: firstAvail.time }));
      } else {
        setBookingForm((prev) => ({ ...prev, time: '' }));
      }
    }
  }, [bookingForm.date, computedSlots, isDateClosed]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingResult, setBookingResult] = useState<{
    submitted: boolean;
    name: string;
    email: string;
    date: string;
    time: string;
    service: string;
  } | null>(null);

  const handleClose = () => {
    if (onClose) onClose();
    setIsGlobalOpen(false);
    setBookingResult(null);
    setClientSecret('');
    openedByEventRef.current = false;
  };

  useEffect(() => {
    if (bookingResult?.submitted && modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
  }, [bookingResult]);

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

        const customerId = userEmail || user.uid;
        try {
          const docSnap = await getDoc(doc(db, 'pos_customers', customerId));
          if (docSnap.exists()) {
            setCrmProfile(docSnap.data());
          }
        } catch (err) {
          console.error('Failed to load profile in BookingModal:', err);
        }
      } else {
        setIsAdmin(false);
        setCrmProfile(null);
      }
    });
    return unsub;
  }, []);

  // Fetch customers from CRM (pos_customers), past invoices (invoices), and bookings (bookings) when admin is active
  useEffect(() => {
    if (!isModalOpen || !isAdmin) {
      setCrmCustomers([]);
      return;
    }

    const unsubCrm = onSnapshot(collection(db, 'pos_customers'), (crmSnap) => {
      const crmList: CrmCustomerOption[] = [];
      crmSnap.forEach((d) => {
        const data = d.data();
        const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.name || 'Guest Customer';
        const email = (data.email || d.id || '').toLowerCase().trim();
        if (email && email.includes('@')) {
          const isPortal = !!data.authUid;
          const addressParts = [data.address, data.city, data.state, data.zip].filter(Boolean);
          const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : (data.address || '');

          crmList.push({
            id: d.id,
            name: fullName,
            email,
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

      // Also listen to invoices for clients not in pos_customers
      const unsubInvoices = onSnapshot(collection(db, 'invoices'), (invSnap) => {
        const invMap = new Map<string, CrmCustomerOption>();
        invSnap.forEach((invDoc) => {
          const invData = invDoc.data();
          const email = (invData.clientEmail || '').toLowerCase().trim();
          if (email && !crmList.some((c) => c.email === email) && !invMap.has(email)) {
            invMap.set(email, {
              id: `inv-${invDoc.id}`,
              name: invData.clientName || 'Invoiced Client',
              email,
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

        // Also listen to bookings to capture past booking clients
        const unsubBookings = onSnapshot(collection(db, 'bookings'), (bkSnap) => {
          const bkMap = new Map<string, CrmCustomerOption>();
          bkSnap.forEach((bkDoc) => {
            const bkData = bkDoc.data();
            const email = (bkData.email || '').toLowerCase().trim();
            if (
              email &&
              !crmList.some((c) => c.email === email) &&
              !invMap.has(email) &&
              !bkMap.has(email)
            ) {
              bkMap.set(email, {
                id: `bk-${bkDoc.id}`,
                name: bkData.name || 'Past Client',
                email,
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
  }, [isModalOpen, isAdmin]);

  // Click outside listener for CRM dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (crmDropdownRef.current && !crmDropdownRef.current.contains(e.target as Node)) {
        setIsCrmDropdownOpen(false);
      }
    };
    if (isCrmDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isCrmDropdownOpen]);

  const filteredCrmCustomers = useMemo(() => {
    return crmCustomers.filter((c) => {
      if (crmFilter !== 'all' && c.type !== crmFilter) {
        return false;
      }
      if (!crmSearchQuery.trim()) return true;
      const q = crmSearchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q))
      );
    });
  }, [crmCustomers, crmFilter, crmSearchQuery]);

  const handleSelectCrmCustomer = (c: CrmCustomerOption) => {
    setSelectedCrmCustomer(c);
    setBookingForm((prev) => ({
      ...prev,
      name: c.name,
      email: c.email,
      phone: c.phone || prev.phone,
    }));
    if (c.address && c.address.trim()) {
      setLocationChoice('custom');
      setCustomLocation(c.address.trim());
    }
    setIsCrmDropdownOpen(false);
    setCrmSearchQuery('');
  };

  const handleClearCrmCustomer = () => {
    setSelectedCrmCustomer(null);
    setBookingForm((prev) => ({
      ...prev,
      name: '',
      email: '',
      phone: '',
    }));
    setCrmSearchQuery('');
  };

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ service?: string; notes?: string }>;
      const service = customEvent.detail?.service;
      const notes = customEvent.detail?.notes || '';

      // Normalize incoming service against availableServices if matched
      let resolvedService = service;
      if (service) {
        const found = availableServices.find((s: any) =>
          s.title.toLowerCase() === service.toLowerCase() ||
          s.title.toLowerCase().includes(service.toLowerCase()) ||
          service.toLowerCase().includes(s.title.toLowerCase())
        );
        if (found) resolvedService = found.title;
      }

      setBookingError('');
      setBookingResult(null);
      setClientSecret('');
      setSelectedCrmCustomer(null);
      setCrmSearchQuery('');

      setBookingForm((prev) => ({
        ...prev,
        name: isAdmin ? '' : (currentUser?.displayName || (crmProfile?.firstName ? `${crmProfile.firstName} ${crmProfile.lastName || ''}`.trim() : '') || autofillProfile.name || prev.name || ''),
        email: isAdmin ? '' : (currentUser?.email || crmProfile?.email || autofillProfile.email || prev.email || ''),
        phone: isAdmin ? '' : (crmProfile?.phone || currentUser?.phoneNumber || autofillProfile.phone || prev.phone || ''),
        services: resolvedService ? [resolvedService] : prev.services.length > 0 ? prev.services : [],
        notes: notes || prev.notes,
      }));

      openedByEventRef.current = true;
      if (enableGlobalListener || isOpen === undefined) {
        setIsGlobalOpen(true);
      }
    };

    window.addEventListener('open-booking-modal', handleOpen);
    return () => window.removeEventListener('open-booking-modal', handleOpen);
  }, [enableGlobalListener, isOpen, currentUser, crmProfile, autofillProfile, isAdmin]);

  useEffect(() => {
    if (!prevIsOpenRef.current && isModalOpen) {
      if (openedByEventRef.current) {
        openedByEventRef.current = false;
      } else {
        setBookingError('');
        setBookingResult(null);
        setClientSecret('');
        setSelectedCrmCustomer(null);
        setCrmSearchQuery('');
        setBookingForm({
          name: isAdmin ? '' : (currentUser?.displayName || (crmProfile?.firstName ? `${crmProfile.firstName} ${crmProfile.lastName || ''}`.trim() : '') || autofillProfile.name || ''),
          email: isAdmin ? '' : (currentUser?.email || crmProfile?.email || autofillProfile.email || ''),
          phone: isAdmin ? '' : (crmProfile?.phone || currentUser?.phoneNumber || autofillProfile.phone || ''),
          services: initialService ? [initialService] : [],
          date: '',
          time: '11:00',
          notes: initialNotes || '',
        });
      }
    }
    prevIsOpenRef.current = isModalOpen;
  }, [isModalOpen, initialService, initialNotes, currentUser, crmProfile, autofillProfile, isAdmin]);

  if (!isModalOpen) return null;

  const executeSubmission = async (paymentDetails: {
    price: number;
    paidAmount: number;
    paymentStatus: string;
    paymentIntentId?: string;
  }) => {
    setIsSubmitting(true);
    setBookingError('');

    const defaultStoreAddress = liveBookingSettings?.address || brand.address?.full || '60 Franklin Street, East Orange, NJ 07017';
    const storeLabel = liveBookingSettings?.locationName || `${brand.name} HQ / Studio`;
    const finalMeetingLocation = meetingType === 'in_person'
      ? (locationChoice === 'custom' ? customLocation.trim() : `${storeLabel}: ${defaultStoreAddress}`)
      : meetingType === 'phone'
      ? (bookingForm.phone.trim() ? `Direct Phone Call (${bookingForm.phone.trim()})` : 'Phone Consultation')
      : 'Live Video Call Room';

    try {
      // 1. Submit to API endpoint for email delivery
      let apiSucceeded = false;
      try {
        const response = await fetch('/api/booking-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: bookingForm.name,
            email: bookingForm.email,
            phone: bookingForm.phone,
            services: bookingForm.services,
            meetingType,
            locationChoice: meetingType === 'in_person' ? locationChoice : undefined,
            meetingLocation: finalMeetingLocation,
            date: bookingForm.date,
            time: bookingForm.time,
            notes: bookingForm.notes,
            price: paymentDetails.price,
            paidAmount: paymentDetails.paidAmount,
            paymentStatus: paymentDetails.paymentStatus,
            paymentIntentId: paymentDetails.paymentIntentId || '',
            autoConfirm: isAdmin && autoConfirmByAdmin,
            adminBooking: isAdmin,
            adminEmail: currentUser?.email || '',
          }),
        });
        if (response.ok) {
          apiSucceeded = true;
        }
      } catch (apiErr) {
        console.warn('API booking-request call error, using client fallback:', apiErr);
      }

      // 2. Client Firestore write fallback if API call was not processed
      if (!apiSucceeded) {
        try {
          const isConfirmed = paymentDetails.paymentStatus === 'paid' || (isAdmin && autoConfirmByAdmin);
          await addDoc(collection(db, 'bookings'), {
            name: bookingForm.name.trim(),
            email: bookingForm.email.trim().toLowerCase(),
            phone: bookingForm.phone.trim(),
            services: bookingForm.services,
            service: bookingForm.services.join(', '),
            meetingType,
            locationChoice: meetingType === 'in_person' ? locationChoice : null,
            meetingLocation: finalMeetingLocation,
            date: bookingForm.date,
            time: bookingForm.time,
            notes: bookingForm.notes.trim(),
            status: isConfirmed ? 'confirmed' : 'pending',
            confirmedAt: isConfirmed ? new Date().toISOString() : null,
            bookedByAdmin: isAdmin,
            adminEmail: currentUser?.email || null,
            price: paymentDetails.price,
            paidAmount: paymentDetails.paidAmount,
            paymentStatus: paymentDetails.paymentStatus,
            paymentIntentId: paymentDetails.paymentIntentId || '',
            createdAt: serverTimestamp(),
            timestamp: serverTimestamp(),
            locationId: 'main_store',
            source: isAdmin ? 'admin_manual_booking' : 'booking_modal',
            token: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2),
          });
        } catch (clientDbErr) {
          console.warn('Client Firestore write warning:', clientDbErr);
        }
      }

      // Record lead in CRM
      try {
        const customerId = bookingForm.email.trim().toLowerCase();
        await setDoc(
          doc(db, 'pos_customers', customerId),
          {
            firstName: bookingForm.name.trim().split(' ')[0] || bookingForm.name.trim(),
            lastName: bookingForm.name.trim().split(' ').slice(1).join(' ') || '',
            email: customerId,
            phone: bookingForm.phone.trim(),
            lastBookingDate: bookingForm.date,
            leadType: 'booking_request',
            source: 'booking_modal',
            updatedAt: new Date(),
            isLead: true,
          },
          { merge: true }
        );
      } catch (clientDbErr) {
        console.warn('Client CRM write warning:', clientDbErr);
      }

      saveAutofillProfile({
        name: bookingForm.name.trim(),
        email: bookingForm.email.trim().toLowerCase(),
        phone: bookingForm.phone.trim()
      });

      const result = {
        submitted: true,
        name: bookingForm.name.trim(),
        email: bookingForm.email.trim(),
        date: bookingForm.date,
        time: bookingForm.time,
        service: bookingForm.services.join(', '),
        meetingType,
        meetingLocation: finalMeetingLocation,
        price: paymentDetails.price,
        paymentStatus: paymentDetails.paymentStatus,
      };

      setBookingResult(result);
      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err: any) {
      console.error('Booking submission error:', err);
      setBookingError(err.message || 'Failed to submit appointment request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError('');

    if (!bookingForm.name.trim()) {
      setBookingError('Please enter your name.');
      return;
    }
    if (!bookingForm.email.trim()) {
      setBookingError('Please enter your email address so we can confirm your appointment.');
      return;
    }
    if (meetingType === 'phone' && !bookingForm.phone.trim()) {
      setBookingError('Please provide your phone number so we can call you for your phone consultation.');
      return;
    }
    if (meetingType === 'in_person') {
      if (locationChoice === 'custom' && !customLocation.trim()) {
        setBookingError('Please enter your meeting address or venue location.');
        return;
      }
    }
    if (bookingForm.services.length === 0) {
      setBookingError('Please select at least one service you would like to discuss.');
      return;
    }
    if (!bookingForm.date) {
      setBookingError('Please select your preferred date.');
      return;
    }
    if (isDateClosed) {
      setBookingError(`We are closed on ${dateDayName}s. Please select an available business day.`);
      return;
    }
    if (!bookingForm.time) {
      setBookingError('Please select an available appointment time.');
      return;
    }

    const defaultStoreAddress = liveBookingSettings?.address || brand.address?.full || '60 Franklin Street, East Orange, NJ 07017';
    const storeLabel = liveBookingSettings?.locationName || `${brand.name} HQ / Studio`;
    const finalMeetingLocation = meetingType === 'in_person'
      ? (locationChoice === 'custom' ? customLocation.trim() : `${storeLabel}: ${defaultStoreAddress}`)
      : meetingType === 'phone'
      ? (bookingForm.phone.trim() ? `Direct Phone Call (${bookingForm.phone.trim()})` : 'Phone Consultation')
      : 'Live Video Call Room';

    // If paid booking, initiate Stripe Intent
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
              customerName: bookingForm.name.trim(),
              customerEmail: bookingForm.email.trim(),
              services: bookingForm.services.join(', '),
              meetingType,
              meetingLocation: finalMeetingLocation,
              date: bookingForm.date,
              time: bookingForm.time,
            },
          }),
        });

        const data = await response.json();
        if (!response.ok || !data.clientSecret) {
          throw new Error(data.error || 'Failed to start payment gateway.');
        }

        setClientSecret(data.clientSecret);
      } catch (err: any) {
        console.error('Stripe initialization error:', err);
        setBookingError(err.message || 'Payment gateway setup failed. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Free consultation ($0)
    await executeSubmission({
      price: 0,
      paidAmount: 0,
      paymentStatus: 'free',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div
        ref={modalScrollRef}
        className="bg-white text-slate-900 rounded-3xl p-5 sm:p-7 max-w-xl sm:max-w-2xl w-full shadow-2xl border border-primary-100 relative max-h-[92vh] overflow-y-auto custom-scrollbar"
      >
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent z-10"
          title="Close"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {bookingResult?.submitted ? (
          <div className="text-center py-2 sm:py-3 space-y-3 sm:space-y-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>

            <div>
              <span className="inline-block px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold uppercase tracking-wider mb-1.5">
                Request Sent
              </span>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-tight">
                Thank You{bookingResult.name ? `, ${bookingResult.name}` : ''}!
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                Your appointment request for <strong>{bookingResult.date}</strong> at <strong>{bookingResult.time}</strong> has been received.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-700 text-left space-y-1.5">
              <p className="flex items-center gap-1.5">
                <strong>Format:</strong>
                <span className="px-2 py-0.5 rounded-full font-bold text-[11px] bg-slate-200 text-slate-800">
                  {bookingResult.meetingType === 'in_person' ? '🏢 In-Person' : bookingResult.meetingType === 'phone' ? '📞 Phone Call' : '🎥 Video Call'}
                </span>
              </p>
              {bookingResult.meetingLocation && (
                <p className="text-slate-600">
                  <strong>Location / Details:</strong> {bookingResult.meetingLocation}
                </p>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-2.5 text-center">
              <p className="text-xs font-semibold text-blue-700 flex items-center justify-center gap-1.5">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                Confirmation details sent to {bookingResult.email}!
              </p>
            </div>

            <GuestAccountCallToAction
              email={bookingResult.email || bookingForm.email}
              name={bookingResult.name || bookingForm.name}
              variant="card"
              onAction={handleClose}
            />

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border-none"
            >
              Done
            </button>
          </div>
        ) : clientSecret ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-primary-500" /> Complete Secure Payment
                </h3>
                <p className="text-[11px] text-slate-500 font-light mt-0.5">
                  Booking Fee for {bookingForm.services.join(', ')}
                </p>
              </div>
              <span className="text-base font-bold text-slate-900 bg-primary-50 text-primary-700 px-2 py-0.5 rounded-lg border border-primary-200">
                ${totalFee.toFixed(2)}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Date & Time:</span>
                <span className="font-semibold">{bookingForm.date} at {bookingForm.time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Format:</span>
                <span className="font-semibold">{meetingType === 'in_person' ? 'In-Person' : meetingType === 'phone' ? 'Phone Call' : 'Video Call'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Name:</span>
                <span className="font-semibold">{bookingForm.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-semibold">{bookingForm.email}</span>
              </div>
            </div>

            <StripeCheckout
              clientSecret={clientSecret}
              amount={totalFee}
              onSuccess={(intentId) =>
                executeSubmission({
                  price: totalFee,
                  paidAmount: totalFee,
                  paymentStatus: 'paid',
                  paymentIntentId: intentId,
                })
              }
              onCancel={() => setClientSecret('')}
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-primary-500" />
                Schedule an Appointment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick your preferred service, meeting format, and time. {brand.name} will follow up with confirmation.
              </p>
            </div>

            {bookingError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium leading-relaxed">
                {bookingError}
              </div>
            )}

            {isAdmin && (
              <div className="space-y-2 mb-3">
                {/* Admin phone/manual booking banner with auto-confirm switch */}
                <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 flex items-start justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block">
                        Admin Phone / Client Scheduling Mode
                      </span>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 leading-snug">
                        {autoConfirmByAdmin
                          ? '⚡ Instantly auto-confirms appointment and emails client an official calendar invite (.ics).'
                          : 'Submits as pending request for standard manual review.'}
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5" title="Toggle Auto-Confirmation">
                    <input
                      type="checkbox"
                      checked={autoConfirmByAdmin}
                      onChange={(e) => setAutoConfirmByAdmin(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {/* CRM Customer Combobox */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2 relative" ref={crmDropdownRef}>
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-sky-400" />
                      CRM Customer Autofill
                    </label>
                    {(bookingForm.name || bookingForm.email) && (
                      <button
                        type="button"
                        onClick={handleClearCrmCustomer}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 bg-transparent border-none cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Clear / Manual Input
                      </button>
                    )}
                  </div>

                  {selectedCrmCustomer && (
                    <div className="bg-sky-500/10 border border-sky-500/20 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                      <div className="truncate">
                        <span className="text-sky-300 font-semibold">{selectedCrmCustomer.name}</span>
                        <span className="text-slate-400 text-[11px]"> ({selectedCrmCustomer.email})</span>
                        {selectedCrmCustomer.phone && <span className="text-slate-400 text-[11px]"> • {selectedCrmCustomer.phone}</span>}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 uppercase font-bold shrink-0">
                        {selectedCrmCustomer.typeLabel}
                      </span>
                    </div>
                  )}

                  <div className="relative">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={crmSearchQuery}
                        onChange={(e) => {
                          setCrmSearchQuery(e.target.value);
                          setIsCrmDropdownOpen(true);
                        }}
                        onFocus={() => setIsCrmDropdownOpen(true)}
                        placeholder="Search CRM customers by name, company, email, or phone..."
                        className="w-full bg-slate-950 border border-slate-750 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    {/* Dropdown Menu */}
                    {isCrmDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 max-h-64 overflow-hidden flex flex-col">
                        {/* Filter Pills */}
                        <div className="p-1.5 border-b border-slate-800 bg-slate-950 flex items-center gap-1 overflow-x-auto text-[10px]">
                          <button
                            type="button"
                            onClick={() => setCrmFilter('all')}
                            className={`px-2 py-0.5 rounded-md font-medium transition-colors border-none cursor-pointer ${
                              crmFilter === 'all' ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            All ({crmCustomers.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setCrmFilter('guest')}
                            className={`px-2 py-0.5 rounded-md font-medium transition-colors border-none cursor-pointer ${
                              crmFilter === 'guest' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                            }`}
                          >
                            👤 Guests
                          </button>
                          <button
                            type="button"
                            onClick={() => setCrmFilter('portal')}
                            className={`px-2 py-0.5 rounded-md font-medium transition-colors border-none cursor-pointer ${
                              crmFilter === 'portal' ? 'bg-green-500 text-slate-950 font-bold' : 'bg-green-500/10 text-green-300 hover:bg-green-500/20'
                            }`}
                          >
                            🛡️ Portal
                          </button>
                          <button
                            type="button"
                            onClick={() => setCrmFilter('invoice')}
                            className={`px-2 py-0.5 rounded-md font-medium transition-colors border-none cursor-pointer ${
                              crmFilter === 'invoice' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            🧾 Invoices
                          </button>
                          <button
                            type="button"
                            onClick={() => setCrmFilter('booking')}
                            className={`px-2 py-0.5 rounded-md font-medium transition-colors border-none cursor-pointer ${
                              crmFilter === 'booking' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            📅 Bookings
                          </button>
                        </div>

                        {/* List */}
                        <div className="overflow-y-auto divide-y divide-slate-800 max-h-52">
                          {filteredCrmCustomers.length === 0 ? (
                            <div className="p-3 text-center text-xs text-slate-500">
                              No matching customers found. You can enter details manually below.
                            </div>
                          ) : (
                            filteredCrmCustomers.slice(0, 30).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handleSelectCrmCustomer(c)}
                                className="w-full text-left p-2.5 hover:bg-slate-800 transition-colors flex items-center justify-between gap-2 group border-none bg-transparent cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-xs text-slate-100 truncate group-hover:text-sky-300">
                                      {c.name}
                                    </span>
                                    {c.company && (
                                      <span className="text-[10px] text-slate-400 truncate">
                                        • {c.company}
                                      </span>
                                    )}
                                    <span
                                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-medium border ${
                                        c.type === 'portal'
                                          ? 'bg-green-500/10 text-green-400 border-green-500/20'
                                          : c.type === 'guest'
                                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                          : c.type === 'invoice'
                                          ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                          : 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                                      }`}
                                    >
                                      {c.typeLabel}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 truncate">
                                    <span>{c.email}</span>
                                    {c.phone && <span>• {c.phone}</span>}
                                    {c.address && <span>• 📍 {c.address}</span>}
                                  </div>
                                </div>
                                {c.totalSpent && c.totalSpent > 0 ? (
                                  <span className="text-[10px] font-bold text-emerald-400 shrink-0">
                                    ${c.totalSpent.toFixed(0)}
                                  </span>
                                ) : null}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="booking-name"
                className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Full Name *
              </label>
              <input
                id="booking-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Alex Smith"
                value={bookingForm.name}
                onChange={(e) => setBookingForm({ ...bookingForm, name: e.target.value })}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="booking-email"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="booking-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={bookingForm.email}
                  onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="booking-phone"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Phone Number {meetingType === 'phone' ? <span className="text-sky-600 font-bold">* (Required for Phone Call)</span> : <span className="text-slate-400 font-normal">(Optional)</span>}
                </label>
                <input
                  id="booking-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+1 (555) 000-0000"
                  value={bookingForm.phone}
                  onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                  required={meetingType === 'phone'}
                />
              </div>
            </div>

            {/* Service Selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Select Service(s) *
                </label>
                {totalFee > 0 && (
                  <span className="text-[11px] font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-200">
                    Total: ${totalFee.toFixed(2)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {availableServices.map((cat: any) => {
                  const isSelected = bookingForm.services.some(
                    (s) =>
                      s.toLowerCase() === cat.title.toLowerCase() ||
                      cat.title.toLowerCase().includes(s.toLowerCase()) ||
                      s.toLowerCase().includes(cat.title.toLowerCase())
                  );
                  return (
                    <button
                      key={cat.title}
                      type="button"
                      onClick={() => {
                        if (clientSecret) setClientSecret('');
                        if (isSelected) {
                          setBookingForm({
                            ...bookingForm,
                            services: bookingForm.services.filter(
                              (s) =>
                                !(
                                  s.toLowerCase() === cat.title.toLowerCase() ||
                                  cat.title.toLowerCase().includes(s.toLowerCase()) ||
                                  s.toLowerCase().includes(cat.title.toLowerCase())
                                )
                            ),
                          });
                        } else {
                          setBookingForm({
                            ...bookingForm,
                            services: [...bookingForm.services, cat.title],
                          });
                        }
                      }}
                      className={`flex items-start gap-2.5 p-3 rounded-2xl border-2 text-left transition-all cursor-pointer min-h-[50px] ${
                        isSelected
                          ? 'bg-primary-50/90 border-primary-500 shadow-xs ring-1 ring-primary-500/30'
                          : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/70'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'bg-primary-500 border-primary-500 text-surface-950 shadow-xs'
                            : 'border-slate-400 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 leading-snug whitespace-normal break-words">
                            {cat.title}
                          </span>
                          {cat.price !== undefined && (
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${cat.price > 0 ? 'bg-primary-100 text-primary-800' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                              {cat.price > 0 ? `$${cat.price}` : 'Free'}
                            </span>
                          )}
                        </div>
                        {(cat.desc || cat.description) && (
                          <p className="text-[11px] text-slate-500 font-normal mt-1 leading-normal whitespace-normal break-words">
                            {cat.desc || cat.description}
                          </p>
                        )}
                        {cat.duration && (
                          <span className="text-[10px] text-slate-400 font-mono block mt-1">
                            ⏱ {cat.duration}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preferred Meeting Format & Location Choice */}
            <div className="space-y-2 pt-1">
              <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Preferred Meeting Format *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setMeetingType('in_person')}
                  className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                    meetingType === 'in_person'
                      ? 'bg-emerald-50/90 border-emerald-500 text-emerald-900 shadow-xs ring-1 ring-emerald-500/30'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className={`w-5 h-5 mb-1.5 ${meetingType === 'in_person' ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <div>
                    <span className="text-xs font-bold block text-slate-900">In-Person</span>
                    <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">Physical meeting</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMeetingType('phone')}
                  className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                    meetingType === 'phone'
                      ? 'bg-sky-50/90 border-sky-500 text-sky-900 shadow-xs ring-1 ring-sky-500/30'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <PhoneCall className={`w-5 h-5 mb-1.5 ${meetingType === 'phone' ? 'text-sky-600' : 'text-slate-400'}`} />
                  <div>
                    <span className="text-xs font-bold block text-slate-900">Phone Call</span>
                    <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">Direct phone call</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMeetingType('video')}
                  className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                    meetingType === 'video'
                      ? 'bg-amber-50/90 border-amber-500 text-amber-900 shadow-xs ring-1 ring-amber-500/30'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Video className={`w-5 h-5 mb-1.5 ${meetingType === 'video' ? 'text-amber-600' : 'text-slate-400'}`} />
                  <div>
                    <span className="text-xs font-bold block text-slate-900">Video Call</span>
                    <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">1-click room</span>
                  </div>
                </button>
              </div>

              {/* Format Details */}
              {meetingType === 'in_person' && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3 text-xs animate-in fade-in duration-150">
                  <label className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Select In-Person Meeting Place *</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Option 1: Office / Studio */}
                    <button
                      type="button"
                      onClick={() => {
                        setLocationChoice('store');
                        setCustomLocation('');
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        locationChoice === 'store'
                          ? 'bg-emerald-50/90 border-emerald-500 shadow-xs ring-1 ring-emerald-500/30'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                          locationChoice === 'store' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'
                        }`}>
                          {locationChoice === 'store' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block text-xs">
                            {liveBookingSettings?.locationName || `${brand.name} HQ / Studio`}
                          </span>
                          <span className="text-[11px] text-slate-600 block mt-0.5 leading-tight">
                            {liveBookingSettings?.address || brand.address?.full || '60 Franklin Street, East Orange, NJ 07017'}
                          </span>
                          <span className="inline-block mt-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase tracking-wide">
                            Our Studio
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Option 2: Client's Custom Location */}
                    <button
                      type="button"
                      onClick={() => setLocationChoice('custom')}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        locationChoice === 'custom'
                          ? 'bg-emerald-50/90 border-emerald-500 shadow-xs ring-1 ring-emerald-500/30'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                          locationChoice === 'custom' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'
                        }`}>
                          {locationChoice === 'custom' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block text-xs">
                            At My Location / Custom Venue
                          </span>
                          <span className="text-[11px] text-slate-500 block mt-0.5 leading-tight">
                            Your business, office, coffee shop, or private venue
                          </span>
                          <span className="inline-block mt-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 uppercase tracking-wide">
                            Client Address
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* If Client Selected Custom Location, show AddressAutocompleteInput */}
                  {locationChoice === 'custom' && (
                    <div className="pt-1.5 space-y-1.5 animate-in fade-in duration-150">
                      <label className="text-[11px] font-bold text-slate-700 block">
                        Your Address or Venue Details *
                      </label>
                      <AddressAutocompleteInput
                        placeholder="Enter your street address, office, or venue..."
                        value={customLocation}
                        onChange={(e) => setCustomLocation(e.target.value)}
                        onAddressSelect={(parsed) => setCustomLocation(parsed.fullAddress)}
                        className="w-full bg-white border border-slate-300 focus:border-emerald-500 rounded-xl py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        iconClassName="text-slate-400"
                        required
                      />
                      <p className="text-[10px] text-slate-500">
                        We will travel to your specified address at your scheduled appointment time.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {meetingType === 'phone' && (
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 text-xs text-sky-800 flex items-center gap-2.5 animate-in fade-in duration-150">
                  <PhoneCall className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    Our team will call your phone number ({bookingForm.phone ? <strong>{bookingForm.phone}</strong> : <em className="text-slate-500">enter your phone number above</em>}) directly at your scheduled time.
                  </span>
                </div>
              )}

              {meetingType === 'video' && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-800 flex items-center gap-2.5 animate-in fade-in duration-150">
                  <Video className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    A secure 1-click WebRTC video room link will be provided. Works directly inside Safari, Chrome, Edge, and mobile browsers with no software downloads needed.
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="booking-date"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Preferred Date *
                </label>
                <input
                  id="booking-date"
                  name="date"
                  type="date"
                  min={todayStr}
                  value={bookingForm.date}
                  onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="booking-time"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between"
                >
                  <span>Preferred Time *</span>
                  {isCheckingAvailability && (
                    <span className="text-[9px] text-primary-600 font-normal animate-pulse">Syncing...</span>
                  )}
                </label>
                <select
                  id="booking-time"
                  name="time"
                  value={bookingForm.time}
                  onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })}
                  disabled={!bookingForm.date || isDateClosed || isCheckingAvailability || computedSlots.length === 0}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs disabled:opacity-60 disabled:bg-slate-100"
                  required
                >
                  {!bookingForm.date ? (
                    <option value="" disabled>Select date first</option>
                  ) : isCheckingAvailability ? (
                    <option value="" disabled>Checking availability...</option>
                  ) : isDateClosed ? (
                    <option value="" disabled>Closed on {dateDayName}s</option>
                  ) : computedSlots.length === 0 ? (
                    <option value="" disabled>No slots available</option>
                  ) : (
                    <>
                      <option value="" disabled>Choose an open time</option>
                      {computedSlots.map((slot) => (
                        <option key={slot.time} value={slot.time} disabled={slot.isBusy}>
                          {slot.label} {slot.isBusy ? '(Unavailable)' : ''}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Availability live status indicator */}
            {bookingForm.date && (
              <div className="text-[11px] px-0.5">
                {isDateClosed ? (
                  <p className="text-amber-800 font-medium bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs">
                    We are closed on <strong>{dateDayName}s</strong>. Please pick an open business day.
                  </p>
                ) : availableCount > 0 ? (
                  <p className="text-emerald-700 font-medium flex items-center gap-1.5 text-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                    <span>
                      <strong>{availableCount}</strong> open time {availableCount === 1 ? 'slot' : 'slots'} on {dateDayName}{' '}
                      {businessHours ? `(${businessHours.open} - ${businessHours.close})` : ''}
                    </span>
                  </p>
                ) : !isCheckingAvailability ? (
                  <p className="text-amber-800 font-medium bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs">
                    All appointments are booked for {dateDayName}, {bookingForm.date}. Please choose another day.
                  </p>
                ) : null}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="booking-notes"
                  className="block text-[11px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider"
                >
                  Project Notes or Questions <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  Expanded for mobile
                </span>
              </div>
              <textarea
                id="booking-notes"
                name="notes"
                placeholder="Share any specifics, requirements, or questions about your appointment..."
                rows={4}
                value={bookingForm.notes}
                onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-2xl px-3.5 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all min-h-[105px] leading-relaxed shadow-xs"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-primary-500/10 cursor-pointer border-none flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-surface-950/30 border-t-surface-950 rounded-full animate-spin"></div>
                  {totalFee > 0 ? 'Preparing Checkout...' : 'Submitting Request...'}
                </>
              ) : totalFee > 0 ? (
                <>Proceed to Payment (${totalFee.toFixed(2)})</>
              ) : (
                <>Request Appointment</>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
