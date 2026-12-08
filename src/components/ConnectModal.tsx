import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, CheckCircle2, Check, X, Calendar, ArrowRight, Mail, Building2, MapPin, ChevronDown, ChevronUp } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { siteConfig } from '../siteConfig';
import { openBookingModal } from './BookingModal';
import { useAutofill } from '../hooks/useAutofill';
import { AddressAutocompleteInput } from './common/AddressAutocompleteInput';

export function formatConnectedDate(val: any): string {
  if (!val) return 'Recently';
  try {
    if (typeof val.toDate === 'function') {
      return val.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (val instanceof Date) {
      return val.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (typeof val._seconds === 'number') {
      return new Date(val._seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  } catch (e) {}
  return 'Recently';
}

export const INTERESTED_SERVICE_CATEGORIES = (siteConfig.serviceCategories && siteConfig.serviceCategories.length > 0)
  ? siteConfig.serviceCategories.map((c) => ({
      title: c.title,
      desc: c.description,
    }))
  : [
      {
        title: 'Digital & Web Solutions',
        desc: 'Custom web apps, D2C portals, POS & NFC smart cards',
      },
      {
        title: 'Strategy & Technology Consulting',
        desc: 'System architecture, digital infrastructure & workflow strategy',
      },
      {
        title: 'Creative & Brand Design',
        desc: 'Brand identity systems, UI/UX interface design & creative assets',
      },
      {
        title: 'Managed Cloud Services & Support',
        desc: 'Cloud deployments, automated maintenance & dedicated technical support',
      },
    ];

export function openConnectModal(services: string[] = [], initialNotes: string = '') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('open-connect-modal', {
        detail: { services, notes: initialNotes },
      })
    );
  }
}

interface ConnectModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (result: any) => void;
  initialInterestedServices?: string[];
  initialNotes?: string;
  enableGlobalListener?: boolean;
}

export function ConnectModal({
  isOpen,
  onClose,
  onSuccess,
  initialInterestedServices = [],
  initialNotes = '',
  enableGlobalListener = false,
}: ConnectModalProps) {
  const navigate = useNavigate();
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const prevIsOpenRef = useRef(false);
  const openedByEventRef = useRef(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [crmProfile, setCrmProfile] = useState<any | null>(null);
  const [isGlobalOpen, setIsGlobalOpen] = useState(false);

  const isModalOpen = isOpen !== undefined ? isOpen : isGlobalOpen;

  const [showAddressFields, setShowAddressFields] = useState(false);
  const { profile: autofillProfile, saveProfile: saveAutofillProfile } = useAutofill();

  const [exchangeForm, setExchangeForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    company: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    notes: initialNotes,
    interestedServices: initialInterestedServices,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [exchangeError, setExchangeError] = useState('');
  const [exchangeResult, setExchangeResult] = useState<{
    submitted: boolean;
    name: string;
    smsSent: boolean;
    emailSent: boolean;
  } | null>(null);

  const handleClose = () => {
    if (onClose) onClose();
    setIsGlobalOpen(false);
    setExchangeResult(null);
    openedByEventRef.current = false;
  };

  useEffect(() => {
    if (exchangeResult?.submitted && modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
  }, [exchangeResult]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const customerId = user.email ? user.email.toLowerCase() : user.uid;
        try {
          const docSnap = await getDoc(doc(db, 'pos_customers', customerId));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setCrmProfile(data);
            if (data.company || data.address || data.city) {
              setShowAddressFields(true);
            }
          }
        } catch (err) {
          console.error('Failed to load profile in ConnectModal:', err);
        }
      } else {
        setCrmProfile(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ services?: string[]; notes?: string }>;
      const rawServices = customEvent.detail?.services || [];
      const notes = customEvent.detail?.notes || '';

      // Normalize services to canonical category titles
      const services = rawServices.map((s) => {
        const lower = s.toLowerCase();
        if (lower.includes('ai') || lower.includes('image') || lower.includes('creative') || lower.includes('art')) {
          return 'AI-Powered Creative Services';
        }
        if (lower.includes('audio') || lower.includes('music') || lower.includes('engineering') || lower.includes('studio') || lower.includes('sound')) {
          return 'Audio Engineering';
        }
        if (lower.includes('web') || lower.includes('software') || lower.includes('app') || lower.includes('platform')) {
          return 'Website & Software Services';
        }
        if (lower.includes('tech') || lower.includes('consult')) {
          return 'Technology & Consulting';
        }
        return s;
      });

      setExchangeError('');
      setExchangeResult(null);
      setExchangeForm({
        firstName: currentUser?.displayName?.split(' ')[0] || crmProfile?.firstName || autofillProfile.firstName || autofillProfile.name?.split(' ')[0] || '',
        lastName: currentUser?.displayName?.split(' ').slice(1).join(' ') || crmProfile?.lastName || autofillProfile.lastName || autofillProfile.name?.split(' ').slice(1).join(' ') || '',
        phone: crmProfile?.phone || currentUser?.phoneNumber || autofillProfile.phone || '',
        email: currentUser?.email || crmProfile?.email || autofillProfile.email || '',
        company: crmProfile?.company || autofillProfile.company || '',
        address: crmProfile?.address || autofillProfile.address || '',
        city: crmProfile?.city || autofillProfile.city || '',
        state: crmProfile?.state || autofillProfile.state || '',
        zip: crmProfile?.zip || autofillProfile.zip || '',
        interestedServices: services.length > 0 ? services : [],
        notes: notes || '',
      });
      if (crmProfile?.company || crmProfile?.address || autofillProfile.company || autofillProfile.address) {
        setShowAddressFields(true);
      }

      openedByEventRef.current = true;
      if (enableGlobalListener || isOpen === undefined) {
        setIsGlobalOpen(true);
      }
    };

    window.addEventListener('open-connect-modal', handleOpen);
    return () => window.removeEventListener('open-connect-modal', handleOpen);
  }, [enableGlobalListener, isOpen, currentUser, crmProfile, autofillProfile]);

  useEffect(() => {
    // Only reset form state when modal transitions from closed (false) to open (true)
    if (!prevIsOpenRef.current && isModalOpen) {
      if (openedByEventRef.current) {
        // Opened via openConnectModal event with specific services/notes; preserve them!
        openedByEventRef.current = false;
      } else {
        setExchangeError('');
        setExchangeResult(null);
        setExchangeForm({
          firstName: currentUser?.displayName?.split(' ')[0] || crmProfile?.firstName || autofillProfile.firstName || autofillProfile.name?.split(' ')[0] || '',
          lastName: currentUser?.displayName?.split(' ').slice(1).join(' ') || crmProfile?.lastName || autofillProfile.lastName || autofillProfile.name?.split(' ').slice(1).join(' ') || '',
          phone: crmProfile?.phone || currentUser?.phoneNumber || autofillProfile.phone || '',
          email: currentUser?.email || crmProfile?.email || autofillProfile.email || '',
          company: crmProfile?.company || autofillProfile.company || '',
          address: crmProfile?.address || autofillProfile.address || '',
          city: crmProfile?.city || autofillProfile.city || '',
          state: crmProfile?.state || autofillProfile.state || '',
          zip: crmProfile?.zip || autofillProfile.zip || '',
          notes: initialNotes || '',
          interestedServices: Array.isArray(initialInterestedServices) && initialInterestedServices.length > 0 ? initialInterestedServices : [],
        });
        if (crmProfile?.company || crmProfile?.address || autofillProfile.company || autofillProfile.address) {
          setShowAddressFields(true);
        }
      }
    }
    prevIsOpenRef.current = isModalOpen;
  }, [isModalOpen, initialNotes, initialInterestedServices, currentUser, crmProfile, autofillProfile]);

  if (!isModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExchangeError('');

    if (!exchangeForm.firstName.trim()) {
      setExchangeError('First name is required.');
      return;
    }

    if (!exchangeForm.email.trim() && !exchangeForm.phone.trim()) {
      setExchangeError('Please enter at least a mobile phone number or an email address.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/exchange-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: exchangeForm.firstName,
          lastName: exchangeForm.lastName,
          phone: exchangeForm.phone,
          email: exchangeForm.email,
          company: exchangeForm.company,
          address: exchangeForm.address,
          city: exchangeForm.city,
          state: exchangeForm.state,
          zip: exchangeForm.zip,
          notes: exchangeForm.notes,
          interestedServices: exchangeForm.interestedServices,
        }),
      });

      let data: any = {};
      try {
        data = await response.json();
      } catch (jsonErr) {
        console.warn('Response JSON parse warning:', jsonErr);
      }

      if (!response.ok) {
        throw new Error(data?.error || 'Failed to exchange contact info.');
      }

      const result = {
        submitted: true,
        name: exchangeForm.firstName.trim(),
        smsSent: Boolean(data?.smsSent),
        emailSent: Boolean(data?.emailSent),
      };

      try {
        const clientInfo = {
          email: exchangeForm.email?.trim().toLowerCase() || '',
          name: exchangeForm.firstName.trim(),
          phone: exchangeForm.phone?.trim() || '',
          connectedAt: crmProfile?.connectedAt || new Date().toISOString()
        };
        localStorage.setItem('connected_client', JSON.stringify(clientInfo));
        saveAutofillProfile({
          firstName: exchangeForm.firstName.trim(),
          lastName: exchangeForm.lastName.trim(),
          name: `${exchangeForm.firstName.trim()} ${exchangeForm.lastName.trim()}`.trim(),
          phone: exchangeForm.phone?.trim(),
          email: exchangeForm.email?.trim().toLowerCase(),
          company: exchangeForm.company?.trim(),
          address: exchangeForm.address?.trim(),
          city: exchangeForm.city?.trim(),
          state: exchangeForm.state?.trim(),
          zip: exchangeForm.zip?.trim()
        });
      } catch (storageErr) {
        console.warn('Could not save connected_client:', storageErr);
      }

      setExchangeResult(result);
      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err: any) {
      console.error('Exchange contact error:', err);
      // Graceful client Firestore fallback for local development or offline states
      try {
        const customerId = exchangeForm.email
          ? exchangeForm.email.trim().toLowerCase()
          : exchangeForm.phone
            ? `phone_${exchangeForm.phone.replace(/[^0-9]/g, '')}`
            : `lead_${Date.now()}`;
        
        await setDoc(doc(db, 'pos_customers', customerId), {
          firstName: exchangeForm.firstName.trim(),
          lastName: exchangeForm.lastName.trim(),
          phone: exchangeForm.phone.trim(),
          email: exchangeForm.email.trim().toLowerCase(),
          company: exchangeForm.company.trim(),
          address: exchangeForm.address.trim(),
          city: exchangeForm.city.trim(),
          state: exchangeForm.state.trim(),
          zip: exchangeForm.zip.trim(),
          notes: exchangeForm.notes.trim(),
          interestedServices: exchangeForm.interestedServices,
          source: 'connect_modal',
          connectedAt: crmProfile?.connectedAt || new Date(),
          updatedAt: new Date(),
          isLead: true,
        }, { merge: true });

        const fallbackResult = {
          submitted: true,
          name: exchangeForm.firstName.trim(),
          smsSent: false,
          emailSent: false,
        };

        try {
          const clientInfo = {
            email: exchangeForm.email?.trim().toLowerCase() || '',
            name: exchangeForm.firstName.trim(),
            phone: exchangeForm.phone?.trim() || '',
            connectedAt: new Date().toISOString()
          };
          localStorage.setItem('connected_client', JSON.stringify(clientInfo));
          window.dispatchEvent(new CustomEvent('potential-client-connected', { detail: clientInfo }));
        } catch (storageErr) {
          console.warn('Could not save connected_client:', storageErr);
        }

        setExchangeResult(fallbackResult);
        if (onSuccess) {
          onSuccess(fallbackResult);
        }
        return;
      } catch (clientErr) {
        console.error('Client Firestore fallback also failed:', clientErr);
      }
      setExchangeError(err.message || 'Failed to exchange contact info.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        ref={modalScrollRef}
        className="bg-white text-slate-900 rounded-3xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-primary-100 relative max-h-[92vh] overflow-y-auto"
      >
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent z-10"
          title="Close"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {exchangeResult?.submitted ? (
          <div className="text-center py-2 sm:py-3 space-y-3 sm:space-y-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>

            <div>
              <span className="inline-block px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold uppercase tracking-wider mb-1.5">
                Connection Confirmed
              </span>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 leading-tight">
                Thank You{exchangeResult.name ? `, ${exchangeResult.name}` : ''}!
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                Your contact details were successfully received. {siteConfig.name} will follow up with you directly.
              </p>
            </div>

            {exchangeForm.email?.trim() && (
              <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-2.5 text-center">
                <p className="text-xs font-semibold text-blue-700 flex items-center justify-center gap-1.5">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  Check your email for the contact card file!
                </p>
              </div>
            )}

            {!currentUser && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2 text-left shadow-xs">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-md bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                    <UserPlus className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-800">
                    Planning to work together?
                  </h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-light">
                  Set up a free account so you can easily track future bills, view project files, and keep in touch in one simple place.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    const emailParam = encodeURIComponent(exchangeForm.email || '');
                    const nameParam = encodeURIComponent(exchangeForm.firstName || '');
                    navigate(`/portal/login?email=${emailParam}&name=${nameParam}&returnTo=/portal`);
                  }}
                  className="w-full py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-sm cursor-pointer border-none flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Set up my free account
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  openBookingModal();
                }}
                className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border-none flex items-center justify-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary-400" />
                Book Meeting
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border-none"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3" autoComplete="on">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 sm:w-6 sm:h-6 text-primary-500" />
                Connect with {siteConfig.name}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Exchange contacts directly. {siteConfig.name} will follow up with you.
              </p>
            </div>

            {exchangeError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-medium">
                {exchangeError}
              </div>
            )}

            {crmProfile && (crmProfile.connectedAt || crmProfile.createdAt) && (
              <div className="flex items-center gap-2 p-2.5 bg-primary-50 rounded-xl border border-primary-200/80 text-xs text-primary-950 font-medium">
                <Calendar className="w-4 h-4 text-primary-600 shrink-0" />
                <span>
                  Welcome back! Connected since <strong>{formatConnectedDate(crmProfile.connectedAt || crmProfile.createdAt)}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label 
                  htmlFor="connect-first-name"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  First Name *
                </label>
                <input
                  id="connect-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  placeholder="Alex"
                  value={exchangeForm.firstName || ''}
                  onChange={(e) => setExchangeForm({ ...exchangeForm, firstName: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                  required
                />
              </div>
              <div>
                <label 
                  htmlFor="connect-last-name"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Last Name
                </label>
                <input
                  id="connect-last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  placeholder="Smith"
                  value={exchangeForm.lastName || ''}
                  onChange={(e) => setExchangeForm({ ...exchangeForm, lastName: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label 
                  htmlFor="connect-phone"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Mobile Phone <span className="text-slate-400 font-normal">(Instant SMS)</span>
                </label>
                <input
                  id="connect-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+1 (555) 000-0000"
                  value={exchangeForm.phone || ''}
                  onChange={(e) => setExchangeForm({ ...exchangeForm, phone: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                />
              </div>

              <div>
                <label 
                  htmlFor="connect-email"
                  className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Email Address <span className="text-slate-400 font-normal">(Email vCard)</span>
                </label>
                <input
                  id="connect-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={exchangeForm.email || ''}
                  onChange={(e) => setExchangeForm({ ...exchangeForm, email: e.target.value })}
                  className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                />
              </div>
            </div>

            {/* Optional Company & Mailing Address Disclosure */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowAddressFields(!showAddressFields)}
                className="w-full flex items-center justify-between py-1.5 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-primary-600" />
                  <span>Company & Mailing Address (Optional)</span>
                </div>
                {showAddressFields ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
              </button>

              {showAddressFields && (
                <div className="mt-2 space-y-2 p-3 bg-slate-50/90 border border-slate-200 rounded-2xl animate-in fade-in duration-150">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Company / Organization</label>
                    <input
                      type="text"
                      placeholder="Brand or Business Name"
                      value={exchangeForm.company || ''}
                      onChange={(e) => setExchangeForm({ ...exchangeForm, company: e.target.value })}
                      className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Street Address</label>
                    <AddressAutocompleteInput
                      placeholder="123 Main St, Suite 400"
                      value={exchangeForm.address || ''}
                      onChange={(e) => setExchangeForm({ ...exchangeForm, address: e.target.value })}
                      onAddressSelect={(parsed) => {
                        setExchangeForm((prev: any) => ({
                          ...prev,
                          address: parsed.street || parsed.fullAddress,
                          city: parsed.city || prev.city || '',
                          state: parsed.state || prev.state || '',
                          zip: parsed.zip || prev.zip || '',
                        }));
                      }}
                      className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
                      iconClassName="text-slate-400"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">City</label>
                      <input
                        type="text"
                        placeholder="City"
                        value={exchangeForm.city || ''}
                        onChange={(e) => setExchangeForm({ ...exchangeForm, city: e.target.value })}
                        className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">State</label>
                      <input
                        type="text"
                        placeholder="NJ"
                        value={exchangeForm.state || ''}
                        onChange={(e) => setExchangeForm({ ...exchangeForm, state: e.target.value })}
                        className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">ZIP</label>
                      <input
                        type="text"
                        placeholder="07102"
                        value={exchangeForm.zip || ''}
                        onChange={(e) => setExchangeForm({ ...exchangeForm, zip: e.target.value })}
                        className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Interested In <span className="text-slate-400 font-normal">(Select categories)</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {INTERESTED_SERVICE_CATEGORIES.map((cat) => {
                  const currentServices = Array.isArray(exchangeForm.interestedServices) ? exchangeForm.interestedServices : [];
                  const isSelected = currentServices.some(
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
                        if (isSelected) {
                          setExchangeForm({
                            ...exchangeForm,
                            interestedServices: currentServices.filter(
                              (s) =>
                                !(
                                  s.toLowerCase() === cat.title.toLowerCase() ||
                                  cat.title.toLowerCase().includes(s.toLowerCase()) ||
                                  s.toLowerCase().includes(cat.title.toLowerCase())
                                )
                            ),
                          });
                        } else {
                          setExchangeForm({
                            ...exchangeForm,
                            interestedServices: [...currentServices, cat.title],
                          });
                        }
                      }}
                      className={`flex items-start gap-2 p-2 sm:p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer min-h-[44px] ${
                        isSelected
                          ? 'bg-primary-50/90 border-primary-500 shadow-xs'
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
                      <span className="text-[11px] sm:text-xs font-semibold text-slate-900 leading-snug whitespace-normal break-words">
                        {cat.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label 
                  htmlFor="connect-notes"
                  className="block text-[11px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider"
                >
                  Notes & Project Details <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  Expanded for mobile
                </span>
              </div>
              <textarea
                id="connect-notes"
                name="notes"
                autoComplete="off"
                placeholder={`What can ${siteConfig.name} assist you with? Tell us about your project, timeline, creative vision, or any specific questions...`}
                rows={4}
                value={exchangeForm.notes || ''}
                onChange={(e) => setExchangeForm({ ...exchangeForm, notes: e.target.value })}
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
                  Submitting...
                </>
              ) : (
                <>Confirm & Connect</>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
