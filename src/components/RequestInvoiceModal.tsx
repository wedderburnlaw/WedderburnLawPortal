import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, CheckCircle2, Check, ArrowRight, Sparkles, Building2, User, Mail, Phone, Clock, FileText, ShieldCheck, UserPlus } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { siteConfig } from '../siteConfig';

export interface BcosModuleOption {
  id: string;
  name: string;
  category: 'Foundations & Architecture' | 'Operational Business Modules';
  price?: number;
  requiresCloud?: boolean;
  requiresCrm?: boolean;
  highlight?: string;
  description?: string;
}

export const AVAILABLE_BCOS_MODULES: BcosModuleOption[] = [
  // ─── Group 1: Foundations & Architecture (2) ─────────────────
  {
    id: 'bcos-cloud-infra',
    name: 'Sovereign Cloud Data Infrastructure & Server Configuration',
    category: 'Foundations & Architecture',
    price: 75,
    highlight: 'Required Baseline for Operational Data Modules',
    description: 'Dedicated Google Firebase Firestore, Auth, and Storage infrastructure owned 100% by you, with DNS routing and SSL.',
  },

  // ─── Group 2: Operational Business Modules (8) ──────────────
  {
    id: 'bcos-crm',
    name: 'CRM & Customer Portal Module',
    category: 'Operational Business Modules',
    price: 250,
    requiresCloud: true,
    description: 'Central customer profile directory, self-service customer portal (/portal), smart NFC business cards, and spend history.',
  },
  {
    id: 'bcos-pos',
    name: 'POS, Financial & Unified Payments Module',
    category: 'Operational Business Modules',
    price: 200,
    requiresCloud: true,
    description: 'Touch-optimized register, hardware-free Tap to Pay on Phone (iOS/Android), Stripe/Square routing, and regional tax rules.',
  },
  {
    id: 'bcos-inventory',
    name: 'Inventory & Fulfillment Module',
    category: 'Operational Business Modules',
    price: 200,
    requiresCloud: true,
    description: 'Real-time stock tracking with barcode scanning, automated out-of-stock protections, and warehouse fulfillment queue.',
  },
  {
    id: 'bcos-booking',
    name: 'Booking & Event Management Module',
    category: 'Operational Business Modules',
    price: 150,
    requiresCloud: true,
    requiresCrm: true,
    highlight: 'Requires CRM',
    description: '2-way Google Calendar appointment booking, ticketed event registrations with QR passes, and mobile door ticket scanner.',
  },
  {
    id: 'bcos-dispatch',
    name: 'Driver Dispatch & Delivery Module',
    category: 'Operational Business Modules',
    price: 200,
    requiresCloud: true,
    requiresCrm: true,
    highlight: 'Requires CRM',
    description: 'Mobile driver app (/driver) with turn-by-turn routing, photo proof-of-delivery, live customer tracking map, and Shippo postage.',
  },
  {
    id: 'bcos-timeclock',
    name: 'Employee Timeclock & Payroll Module',
    category: 'Operational Business Modules',
    price: 125,
    requiresCloud: true,
    description: 'Mobile employee punch clock with personal PINs, break tracking, shift management, and automated payroll wage calculations.',
  },
  {
    id: 'bcos-subscriptions',
    name: 'Subscriptions & Recurring Revenue Module',
    category: 'Operational Business Modules',
    price: 150,
    requiresCloud: true,
    requiresCrm: true,
    highlight: 'Requires CRM',
    description: 'Tiered recurring memberships, paywalled media streaming, omnichannel digital gift cards, and digital invoicing suite.',
  },
  {
    id: 'bcos-marketing',
    name: 'Marketing Automation (Email/SMS/Chat) Module',
    category: 'Operational Business Modules',
    price: 125,
    requiresCloud: true,
    requiresCrm: true,
    highlight: 'Requires CRM',
    description: '2-way live website chat with SMS staff routing, automated email blasts via private SMTP, and TCPA-compliant SMS marketing.',
  },
];

export function openRequestInvoiceModal(initialModules: string[] = []) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('open-request-invoice-modal', {
        detail: { initialModules },
      })
    );
  }
}

interface RequestInvoiceModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (result: any) => void;
  initialModules?: string[];
  enableGlobalListener?: boolean;
}

export function RequestInvoiceModal({
  isOpen,
  onClose,
  onSuccess,
  initialModules = [],
  enableGlobalListener = false,
}: RequestInvoiceModalProps) {
  const navigate = useNavigate();
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isGlobalOpen, setIsGlobalOpen] = useState(false);

  const isModalOpen = isOpen !== undefined ? isOpen : isGlobalOpen;

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    companyName: '',
    email: '',
    phone: '',
    preferredContactMethod: 'email',
    timeline: 'Within 30 days',
    notes: '',
  });

  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [capabilitiesTab, setCapabilitiesTab] = useState<'describe' | 'modules'>('describe');
  const [technicalNeeds, setTechnicalNeeds] = useState('');
  const [existingServices, setExistingServices] = useState<string[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    submitted: boolean;
    name: string;
    company: string;
    moduleCount: number;
    hasDescribedNeeds: boolean;
  } | null>(null);

  const handleClose = () => {
    if (onClose) onClose();
    setIsGlobalOpen(false);
    setSubmittedResult(null);
  };

  const toggleExistingService = (service: string) => {
    setExistingServices(prev =>
      prev.includes(service) ? prev.filter(s => s !== service) : [...prev, service]
    );
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const customerId = user.email ? user.email.toLowerCase() : user.uid;
        try {
          const docSnap = await getDoc(doc(db, 'pos_customers', customerId));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setForm(prev => ({
              ...prev,
              firstName: prev.firstName || data.firstName || '',
              lastName: prev.lastName || data.lastName || '',
              companyName: prev.companyName || data.companyName || '',
              email: prev.email || data.email || user.email || '',
              phone: prev.phone || data.phone || '',
            }));
          }
        } catch (err) {
          // ignore
        }
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!enableGlobalListener) return;

    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ initialModules?: string[] }>;
      const modules = customEvent.detail?.initialModules || [];
      if (modules.length > 0) {
        // match by id or name
        const matchedIds = AVAILABLE_BCOS_MODULES.filter(m =>
          modules.some(im => im.toLowerCase() === m.id.toLowerCase() || m.name.toLowerCase().includes(im.toLowerCase()))
        ).map(m => m.id);

        if (matchedIds.length > 0) {
          setSelectedModuleIds(matchedIds);
          setCapabilitiesTab('modules');
        }
      }
      setIsGlobalOpen(true);
    };

    window.addEventListener('open-request-invoice-modal', handleOpen);
    return () => window.removeEventListener('open-request-invoice-modal', handleOpen);
  }, [enableGlobalListener]);

  const toggleModule = (id: string) => {
    setSelectedModuleIds(prev => {
      if (prev.includes(id)) {
        // If unchecking sovereign cloud infra, check if any dependent modules are selected
        if (id === 'bcos-cloud-infra') {
          const dependentModules = prev
            .filter(mId => mId !== id)
            .map(mId => AVAILABLE_BCOS_MODULES.find(m => m.id === mId))
            .filter(m => m?.requiresCloud);

          if (dependentModules.length > 0) {
            alert('Sovereign Cloud Data Infrastructure & Server Configuration is required by your selected operational modules (' + dependentModules.map(m => m?.name).slice(0, 2).join(', ') + '...) to store business data securely.');
            return prev;
          }
        }

        // If unchecking CRM, check if memberships or marketing is selected
        if (id === 'bcos-crm') {
          const dependentOnCrm = prev
            .filter(mId => mId !== id)
            .map(mId => AVAILABLE_BCOS_MODULES.find(m => m.id === mId))
            .filter(m => m?.requiresCrm);

          if (dependentOnCrm.length > 0) {
            alert('CRM & Customer Portal Module is required by ' + dependentOnCrm.map(m => m?.name).join(', ') + '.');
            return prev;
          }
        }

        return prev.filter(mId => mId !== id);
      } else {
        const next = [...prev, id];
        const currentMod = AVAILABLE_BCOS_MODULES.find(m => m.id === id);

        // Auto-select sovereign cloud infra if module requires it
        if (currentMod?.requiresCloud && !next.includes('bcos-cloud-infra')) {
          next.push('bcos-cloud-infra');
        }

        // Auto-select CRM if module requires CRM
        if (currentMod?.requiresCrm && !next.includes('bcos-crm')) {
          next.push('bcos-crm');
        }

        return next;
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.firstName.trim()) {
      setErrorMsg('First name is required.');
      return;
    }

    if (!form.email.trim() && !form.phone.trim()) {
      setErrorMsg('Please enter either an email address or mobile phone number.');
      return;
    }

    setIsSubmitting(true);

    const selectedNames = AVAILABLE_BCOS_MODULES
      .filter(m => selectedModuleIds.includes(m.id))
      .map(m => m.name);

    try {
      const response = await fetch('/api/request-implementation-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          companyName: form.companyName,
          email: form.email,
          phone: form.phone,
          preferredContactMethod: form.preferredContactMethod,
          technicalNeeds: technicalNeeds.trim(),
          selectedModules: selectedNames,
          existingServices,
          timeline: form.timeline,
          notes: form.notes,
        }),
      });

      let data: any = {};
      try {
        data = await response.json();
      } catch (e) {
        // ignore
      }

      const result = {
        submitted: true,
        name: form.firstName.trim(),
        company: form.companyName.trim(),
        moduleCount: selectedNames.length,
        hasDescribedNeeds: Boolean(technicalNeeds.trim()),
        invoiceId: data?.invoiceId,
        invoiceNumber: data?.invoiceNumber,
        totalAmount: data?.totalAmount,
        depositAmount: data?.depositAmount,
      };

      setSubmittedResult(result);
      if (onSuccess) onSuccess(result);
    } catch (err: any) {
      console.warn('API error, falling back to direct Firestore write:', err);
      try {
        const customerId = form.email
          ? form.email.trim().toLowerCase()
          : form.phone
          ? `phone_${form.phone.replace(/[^0-9]/g, '')}`
          : `lead_${Date.now()}`;

        const combinedNotes = [
          technicalNeeds.trim() ? `[Described Needs]: ${technicalNeeds.trim()}` : '',
          form.notes.trim() ? `[Notes]: ${form.notes.trim()}` : '',
        ].filter(Boolean).join('\n');

        await setDoc(doc(db, 'pos_customers', customerId), {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          companyName: form.companyName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          preferredContactMethod: form.preferredContactMethod,
          technicalNeeds: technicalNeeds.trim(),
          selectedBcosModules: selectedNames,
          existingServices,
          hasGoogleAccount: existingServices.includes('Google Account'),
          hasStripeAccount: existingServices.includes('Stripe'),
          targetTimeline: form.timeline,
          notes: combinedNotes,
          leadType: 'implementation_invoice',
          source: 'platform_invoice_request_fallback',
          isLead: true,
          lifecycleStatus: 'lead',
          updatedAt: new Date(),
          tags: Array.from(new Set([
            'Implementation Invoice Request',
            'BCOS Lead',
            ...existingServices.map(s => `Has ${s}`),
            ...selectedNames.slice(0, 10)
          ]))
        }, { merge: true });

        const fallbackResult = {
          submitted: true,
          name: form.firstName.trim(),
          company: form.companyName.trim(),
          moduleCount: selectedNames.length,
          hasDescribedNeeds: Boolean(technicalNeeds.trim()),
        };

        setSubmittedResult(fallbackResult);
        if (onSuccess) onSuccess(fallbackResult);
      } catch (clientErr: any) {
        setErrorMsg(clientErr.message || 'Failed to submit request. Please call or text us directly.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div
        ref={modalScrollRef}
        className="bg-surface-950 text-surface-100 rounded-3xl p-5 sm:p-8 max-w-2xl w-full shadow-2xl border border-surface-800 relative max-h-[92vh] overflow-y-auto"
      >
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-surface-400 hover:text-white p-2 rounded-full hover:bg-surface-800 transition-colors cursor-pointer border-none bg-transparent z-10"
          title="Close"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {submittedResult?.submitted ? (
          <div className="text-center py-6 sm:py-8 space-y-4">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <span className="inline-block px-3 py-1 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
                Scope Received • Review In Progress
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Thank You, {submittedResult.name}!
              </h2>
              <p className="text-sm text-surface-300 mt-2 max-w-md mx-auto leading-relaxed">
                Your implementation scope for <strong>{submittedResult.company || 'your business'}</strong>
                {submittedResult.moduleCount > 0 && submittedResult.hasDescribedNeeds
                  ? ` (${submittedResult.moduleCount} modules selected + custom technical requirements)`
                  : submittedResult.moduleCount > 0
                  ? ` (${submittedResult.moduleCount} modules selected)`
                  : submittedResult.hasDescribedNeeds
                  ? ' (custom technical requirements)'
                  : ''}
                {' '}has been received. {siteConfig.name} will review your workflow, customize your quote, and issue your official proposal and invoice.
              </p>
            </div>

            {submittedResult.invoiceNumber && (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 text-left max-w-md mx-auto shadow-xl space-y-2.5">
                <div className="flex items-center justify-between border-b border-surface-800 pb-2.5">
                  <div>
                    <span className="text-[10px] text-surface-400 uppercase tracking-wider font-semibold block">Draft Reference</span>
                    <span className="font-mono text-sm font-bold text-surface-200">#{submittedResult.invoiceNumber}</span>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-[10px] font-bold uppercase">
                      Under Review
                    </span>
                  </div>
                </div>

                <p className="text-xs text-surface-400 leading-relaxed">
                  We have logged your requested capabilities. You will receive an official proposal once our team reviews your specific business requirements.
                </p>
              </div>
            )}

            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 text-left max-w-md mx-auto space-y-2 text-xs text-surface-300">
              <div className="flex items-center gap-2 text-primary-400 font-bold text-sm">
                <ShieldCheck className="w-4 h-4" /> Zero Obligation & Guaranteed Ownership
              </div>
              <p>
                All Business Core OS deployments include your private Google Cloud Data Vault at zero cost and zero monthly software subscriptions.
              </p>
              <div className="pt-2 border-t border-surface-800 text-[11px] text-surface-400">
                Governed by our{' '}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:underline font-semibold">Terms of Service</a>
                {' '}and{' '}
                <a href="/terms#privacy" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:underline font-semibold">Privacy Policy</a>.
              </div>
            </div>

            {!currentUser && (
              <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 space-y-2 text-left max-w-md mx-auto shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-primary-500/10 text-primary-400 border border-primary-500/20 flex items-center justify-center shrink-0">
                    <UserPlus className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-xs font-bold text-white">
                    Planning to deploy your system?
                  </h3>
                </div>
                <p className="text-xs text-surface-300 leading-relaxed font-light">
                  Set up a free client account to view your implementation invoice, track deployment milestones, and manage your modules in one place.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    const emailParam = encodeURIComponent(form.email || '');
                    const nameParam = encodeURIComponent(form.firstName || '');
                    navigate(`/portal/login?email=${emailParam}&name=${nameParam}&returnTo=/portal`);
                  }}
                  className="w-full py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-sm cursor-pointer border-none flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Set up my free account
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="mt-4 px-6 py-3 bg-surface-800 hover:bg-surface-700 text-white font-bold rounded-xl transition-all cursor-pointer text-sm"
            >
              Done & Return
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header */}
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary-500/15 text-primary-300 border border-primary-500/30 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-primary-400" />
                Tailored Deployment • Official Invoice
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Request Implementation Invoice
              </h2>
              <p className="text-xs sm:text-sm text-surface-400 mt-1 leading-relaxed">
                Tell us about your business and select the exact capabilities you need. We will review your requirements and provide an itemized implementation invoice.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                {errorMsg}
              </div>
            )}

            {/* Step 1: Contact Information */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-surface-400 font-bold flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-primary-400" /> 1. Contact & Business Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    First Name <span className="text-primary-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    placeholder="e.g. John"
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-surface-600 focus:outline-none focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    placeholder="e.g. Doe"
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-surface-600 focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Business / Organization Name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-surface-500 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      placeholder="e.g. Urban Cafe LLC"
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-surface-600 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Preferred Contact Method
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-surface-900 p-1 rounded-xl border border-surface-800">
                    {(['email', 'phone', 'text'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setForm({ ...form, preferredContactMethod: method })}
                        className={`py-1.5 text-[11px] font-bold rounded-lg capitalize transition-all cursor-pointer ${
                          form.preferredContactMethod === method
                            ? 'bg-primary-500 text-black shadow-xs'
                            : 'text-surface-400 hover:text-white'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-surface-500 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="john@example.com"
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-surface-600 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Mobile Phone (Direct / Text)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-surface-500 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-surface-600 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Technical Needs & Capabilities */}
            <div className="space-y-3 pt-4 border-t border-surface-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-surface-400 font-bold flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-primary-400" /> 2. Desired Capabilities
                </h3>

                {/* 2 Switch Buttons: Describe Needs vs Select Modules */}
                <div className="grid grid-cols-2 gap-1 bg-surface-900 p-1 rounded-xl border border-surface-800">
                  <button
                    type="button"
                    onClick={() => setCapabilitiesTab('describe')}
                    className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 border-none ${
                      capabilitiesTab === 'describe'
                        ? 'bg-primary-500 text-black shadow-xs'
                        : 'bg-transparent text-surface-400 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    Describe Technical Needs
                    {technicalNeeds.trim() && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCapabilitiesTab('modules')}
                    className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 border-none ${
                      capabilitiesTab === 'modules'
                        ? 'bg-primary-500 text-black shadow-xs'
                        : 'bg-transparent text-surface-400 hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    Select Modules
                    {selectedModuleIds.length > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        capabilitiesTab === 'modules' ? 'bg-black/20 text-black' : 'bg-primary-500/20 text-primary-300'
                      }`}>
                        {selectedModuleIds.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* View 1: Describe Technical Needs */}
              {capabilitiesTab === 'describe' ? (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={technicalNeeds}
                    onChange={(e) => setTechnicalNeeds(e.target.value)}
                    placeholder="Describe exactly what features you need on your website or platform (e.g. online booking, payment processing, intake forms, customer portal, blog CMS)..."
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl p-3 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-primary-500 resize-none leading-relaxed"
                  />
                  <div className="flex items-center justify-between text-[11px] text-surface-500">
                    <span>Tell us what you want built or automated in your own words.</span>
                    {selectedModuleIds.length > 0 && (
                      <span className="text-primary-400 font-medium">
                        + {selectedModuleIds.length} module(s) also selected
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                /* View 2: Select Modules Pills Grid */
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-xl bg-surface-950 border border-surface-800 text-[11px] text-surface-300 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <span className="font-semibold text-surface-200">Included Entry Baseline: </span>
                        <span>Discovery, Needs Analysis, Digital Asset Intake & Brand Integration</span>
                      </div>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold shrink-0">Included</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                    {AVAILABLE_BCOS_MODULES.map((mod) => {
                      const isChecked = selectedModuleIds.includes(mod.id);

                      return (
                        <div
                          key={mod.id}
                          onClick={() => toggleModule(mod.id)}
                          className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all select-none cursor-pointer ${
                            isChecked
                              ? 'bg-primary-500/15 border-primary-500/40 text-white shadow-xs'
                              : 'bg-surface-900/40 border-surface-800/80 text-surface-400 hover:border-surface-700'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-md mt-0.5 flex items-center justify-center border shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-primary-500 border-primary-400 text-black'
                              : 'border-surface-700 bg-surface-800 text-transparent'
                          }`}>
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1">
                              <span className="text-xs font-semibold text-surface-200 leading-snug">
                                {mod.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              {mod.id === 'bcos-cloud-infra' && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/20">
                                  Foundational Data Baseline
                                </span>
                              )}
                              {mod.requiresCloud && mod.id !== 'bcos-cloud-infra' && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono text-sky-400 bg-sky-500/10 border border-sky-500/20">
                                  Requires Cloud
                                </span>
                              )}
                              {mod.requiresCrm && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono text-purple-400 bg-purple-500/10 border border-purple-500/20">
                                  Requires CRM
                                </span>
                              )}
                            </div>
                            <span className="block text-[10px] text-surface-500 font-mono mt-0.5">
                              {mod.category}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {selectedModuleIds.length > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedModuleIds([])}
                        className="text-[11px] text-surface-400 hover:text-white underline cursor-pointer bg-transparent border-none"
                      >
                        Clear module selections
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Timeline & Existing Accounts Checklist */}
            <div className="space-y-3 pt-4 border-t border-surface-800/80">
              <h3 className="text-xs font-mono uppercase tracking-wider text-surface-400 font-bold flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-primary-400" /> 3. Timeline & Existing Accounts
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Target Deployment Timeline
                  </label>
                  <select
                    value={form.timeline}
                    onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                    className="w-full bg-surface-900 border border-surface-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary-500"
                  >
                    <option value="Immediately (1-2 weeks)">Immediately (1-2 weeks)</option>
                    <option value="Within 30 days">Within 30 days</option>
                    <option value="Within 2-3 months">Within 2-3 months</option>
                    <option value="Exploratory / Planning stage">Exploratory / Planning stage</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-surface-300 mb-1">
                    Accounts You Already Have (Optional)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExistingService('Google Account')}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer select-none ${
                        existingServices.includes('Google Account')
                          ? 'bg-primary-500/15 border-primary-500/40 text-white'
                          : 'bg-surface-900 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                        existingServices.includes('Google Account')
                          ? 'bg-primary-500 border-primary-400 text-black'
                          : 'border-surface-700 bg-surface-800 text-transparent'
                      }`}>
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                      <span className="text-xs font-semibold">Google Account</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExistingService('Stripe')}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer select-none ${
                        existingServices.includes('Stripe')
                          ? 'bg-primary-500/15 border-primary-500/40 text-white'
                          : 'bg-surface-900 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                        existingServices.includes('Stripe')
                          ? 'bg-primary-500 border-primary-400 text-black'
                          : 'border-surface-700 bg-surface-800 text-transparent'
                      }`}>
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                      <span className="text-xs font-semibold">Stripe</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Terms & Privacy Notice */}
            <div className="pt-2 text-[11px] text-surface-400 text-center sm:text-left">
              By submitting your scope, you agree to our{' '}
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:underline font-semibold">
                Terms of Service &amp; SOW
              </a>
              {' '}and{' '}
              <a href="/terms#privacy" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:underline font-semibold">
                Privacy Policy
              </a>.
            </div>

            {/* Submit Action */}
            <div className="pt-3 border-t border-surface-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-[11px] text-surface-500 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>100% Owned by You • Zero SaaS Monthly Fees</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50 border-none"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Implementation Scope</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
