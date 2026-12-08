import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Mail,
  Phone,
  Check,
  AlertCircle,
  CreditCard,
  ShieldCheck,
  Building2,
  PhoneCall,
  Video,
  MapPin,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { StripeCheckout } from '../../components/StripeCheckout';
import { siteConfig } from '../../siteConfig';
import { AddressAutocompleteInput } from '../../components/common/AddressAutocompleteInput';
import { CrmCustomerOption } from '../../components/BookingModal';

export interface BookingServiceItem {
  id?: string;
  title: string;
  price?: number;
  duration?: string;
  desc?: string;
  description?: string;
}

interface BookingFormViewProps {
  name: string;
  onNameChange: (val: string) => void;
  email: string;
  onEmailChange: (val: string) => void;
  phone: string;
  onPhoneChange: (val: string) => void;
  smsOptIn: boolean;
  onSmsOptInChange: (val: boolean) => void;
  services: string[];
  onToggleService: (service: string) => void;
  serviceCategories: BookingServiceItem[];
  totalFee?: number;
  date: string;
  onDateChange: (val: string) => void;
  minDate: string;
  time: string;
  onTimeChange: (val: string) => void;
  notes: string;
  onNotesChange: (val: string) => void;
  slots: Array<{ time: string; label: string; isBusy?: boolean }>;
  isDateClosed: boolean;
  dateDayName: string;
  availableCount: number;
  isCheckingAvailability: boolean;
  businessHours: { open: string; close: string } | null;
  errorMessage: string;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  clientSecret?: string;
  onPaymentSuccess?: (intentId: string) => void;
  onPaymentCancel?: () => void;
  meetingType: 'in_person' | 'phone' | 'video';
  onMeetingTypeChange: (type: 'in_person' | 'phone' | 'video') => void;
  locationChoice: 'store' | 'custom';
  onLocationChoiceChange: (choice: 'store' | 'custom') => void;
  customLocation: string;
  onCustomLocationChange: (loc: string) => void;
  storeLocationName?: string;
  storeAddress?: string;
  isAdmin?: boolean;
  crmCustomers?: CrmCustomerOption[];
  onSelectCrmCustomer?: (c: CrmCustomerOption) => void;
  autoConfirmByAdmin?: boolean;
  onAutoConfirmByAdminChange?: (val: boolean) => void;
}

export function BookingFormView({
  name,
  onNameChange,
  email,
  onEmailChange,
  phone,
  onPhoneChange,
  smsOptIn,
  onSmsOptInChange,
  services,
  onToggleService,
  serviceCategories,
  totalFee = 0,
  date,
  onDateChange,
  minDate,
  time,
  onTimeChange,
  notes,
  onNotesChange,
  slots,
  isDateClosed,
  dateDayName,
  availableCount,
  isCheckingAvailability,
  businessHours,
  errorMessage,
  isSubmitting,
  onSubmit,
  clientSecret,
  onPaymentSuccess,
  onPaymentCancel,
  meetingType,
  onMeetingTypeChange,
  locationChoice,
  onLocationChoiceChange,
  customLocation,
  onCustomLocationChange,
  storeLocationName,
  storeAddress,
  isAdmin = false,
  crmCustomers = [],
  onSelectCrmCustomer,
  autoConfirmByAdmin = true,
  onAutoConfirmByAdminChange,
}: BookingFormViewProps) {
  const [crmSearchQuery, setCrmSearchQuery] = useState('');
  const [isCrmDropdownOpen, setIsCrmDropdownOpen] = useState(false);
  const [crmFilter, setCrmFilter] = useState<'all' | 'guest' | 'portal' | 'invoice' | 'booking'>('all');
  const [selectedCrmCustomer, setSelectedCrmCustomer] = useState<CrmCustomerOption | null>(null);
  const crmDropdownRef = useRef<HTMLDivElement>(null);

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
    if (!crmCustomers) return [];
    return crmCustomers.filter((c) => {
      if (crmFilter !== 'all' && c.type !== crmFilter) return false;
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

  const handleSelectCustomerInternal = (c: CrmCustomerOption) => {
    setSelectedCrmCustomer(c);
    if (onSelectCrmCustomer) {
      onSelectCrmCustomer(c);
    } else {
      onNameChange(c.name);
      onEmailChange(c.email);
      if (c.phone) onPhoneChange(c.phone);
      if (c.address && c.address.trim()) {
        onLocationChoiceChange('custom');
        onCustomLocationChange(c.address.trim());
      }
    }
    setIsCrmDropdownOpen(false);
    setCrmSearchQuery('');
  };

  const handleClearCustomerInternal = () => {
    setSelectedCrmCustomer(null);
    onNameChange('');
    onEmailChange('');
    onPhoneChange('');
    setCrmSearchQuery('');
  };

  // If in payment checkout mode
  if (clientSecret && onPaymentSuccess && onPaymentCancel) {
    return (
      <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border-2 border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary-500" /> Complete Secure Payment
            </h3>
            <p className="text-xs text-slate-500 font-light mt-0.5">
              Lock in your appointment for <strong>{date}</strong> at <strong>{time}</strong>
            </p>
          </div>
          <span className="text-base font-mono font-bold text-slate-900 bg-slate-100 px-3 py-1 rounded-xl">
            ${totalFee.toFixed(2)}
          </span>
        </div>

        <StripeCheckout
          clientSecret={clientSecret}
          amount={totalFee}
          onSuccess={onPaymentSuccess}
          onCancel={onPaymentCancel}
        />
      </div>
    );
  }

  return (
    <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border-2 border-slate-200">
      {errorMessage && (
        <div className="mb-4 p-3 bg-red-50 border-2 border-red-300 rounded-xl flex items-start gap-2.5 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4" autoComplete="on">
        {isAdmin && (
          <div className="space-y-3 mb-2">
            {/* Admin phone/manual booking banner with auto-confirm switch */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">
                    Admin Phone / Client Scheduling Mode
                  </span>
                  <p className="text-[11px] text-emerald-700 mt-0.5 leading-snug">
                    {autoConfirmByAdmin
                      ? '⚡ Auto-confirms appointment immediately and emails client an official calendar invite (.ics).'
                      : 'Submits as pending request for standard manual review.'}
                  </p>
                </div>
              </div>
              {onAutoConfirmByAdminChange && (
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5" title="Toggle Auto-Confirmation">
                  <input
                    type="checkbox"
                    checked={autoConfirmByAdmin}
                    onChange={(e) => onAutoConfirmByAdminChange(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              )}
            </div>

            {/* CRM Customer Combobox */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 relative" ref={crmDropdownRef}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-sky-400" />
                  CRM Customer Autofill
                </label>
                {(name || email) && (
                  <button
                    type="button"
                    onClick={handleClearCustomerInternal}
                    className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 bg-transparent border-none cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear / Manual Input
                  </button>
                )}
              </div>

              {selectedCrmCustomer && (
                <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="truncate">
                    <span className="text-sky-300 font-semibold">{selectedCrmCustomer.name}</span>
                    <span className="text-slate-400 text-xs"> ({selectedCrmCustomer.email})</span>
                    {selectedCrmCustomer.phone && <span className="text-slate-400 text-xs"> • {selectedCrmCustomer.phone}</span>}
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 uppercase font-bold shrink-0">
                    {selectedCrmCustomer.typeLabel}
                  </span>
                </div>
              )}

              <div className="relative">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={crmSearchQuery}
                    onChange={(e) => {
                      setCrmSearchQuery(e.target.value);
                      setIsCrmDropdownOpen(true);
                    }}
                    onFocus={() => setIsCrmDropdownOpen(true)}
                    placeholder="Search CRM customers by name, company, email, or phone..."
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>

                {/* Dropdown Menu */}
                {isCrmDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50 max-h-72 overflow-hidden flex flex-col">
                    {/* Filter Pills */}
                    <div className="p-2 border-b border-slate-800 bg-slate-950 flex items-center gap-1.5 overflow-x-auto text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCrmFilter('all')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                          crmFilter === 'all' ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        All ({crmCustomers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrmFilter('guest')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                          crmFilter === 'guest' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        👤 Guests
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrmFilter('portal')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                          crmFilter === 'portal' ? 'bg-green-500 text-slate-950 font-bold' : 'bg-green-500/10 text-green-300 hover:bg-green-500/20'
                        }`}
                      >
                        🛡️ Portal
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrmFilter('invoice')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                          crmFilter === 'invoice' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        🧾 Invoices
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrmFilter('booking')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-colors border-none cursor-pointer ${
                          crmFilter === 'booking' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        📅 Bookings
                      </button>
                    </div>

                    {/* List */}
                    <div className="overflow-y-auto divide-y divide-slate-800 max-h-60">
                      {filteredCrmCustomers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No matching customers found. You can enter details manually below.
                        </div>
                      ) : (
                        filteredCrmCustomers.slice(0, 30).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectCustomerInternal(c)}
                            className="w-full text-left p-2.5 hover:bg-slate-800 transition-colors flex items-center justify-between gap-2.5 group border-none bg-transparent cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-slate-100 truncate group-hover:text-sky-300">
                                  {c.name}
                                </span>
                                {c.company && (
                                  <span className="text-[11px] text-slate-400 truncate">
                                    • {c.company}
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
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
                              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 truncate">
                                <span>{c.email}</span>
                                {c.phone && <span>• {c.phone}</span>}
                                {c.address && <span>• 📍 {c.address}</span>}
                              </div>
                            </div>
                            {c.totalSpent && c.totalSpent > 0 ? (
                              <span className="text-xs font-bold text-emerald-400 shrink-0">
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
            className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
          >
            Full Name *
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="booking-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Alex Smith"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="booking-email"
              className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Email Address *
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                id="booking-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-phone"
              className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Phone Number {meetingType === 'phone' ? <span className="text-sky-600 font-bold">* (Required for Phone Call)</span> : <span className="text-slate-400 font-normal">(Optional)</span>}
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                id="booking-phone"
                name="tel"
                type="tel"
                autoComplete="tel"
                placeholder="+1 (555) 000-0000"
                value={phone}
                onChange={(e) => onPhoneChange(e.target.value)}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                required={meetingType === 'phone'}
              />
            </div>
          </div>
        </div>

        {phone.trim() && (
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={smsOptIn}
              onChange={(e) => onSmsOptInChange(e.target.checked)}
              className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span>Opt-in to SMS appointment reminders & updates</span>
          </label>
        )}

        <div>
          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Service * <span className="text-slate-400 font-normal">(Select appointment service)</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {serviceCategories.map((cat) => {
              const isSelected = services.includes(cat.title);
              const priceDisplay = cat.price !== undefined ? (cat.price === 0 ? 'Free' : `$${cat.price.toFixed(2)}`) : null;
              return (
                <button
                  key={cat.title}
                  type="button"
                  onClick={() => onToggleService(cat.title)}
                  className={`flex items-start justify-between gap-2.5 p-3 rounded-xl border-2 text-left transition-all cursor-pointer min-h-[50px] ${
                    isSelected
                      ? 'bg-primary-50/90 border-primary-500 shadow-xs'
                      : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <div
                      className={`w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-primary-500 border-primary-500 text-surface-950 shadow-xs'
                          : 'border-slate-400 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-900 leading-snug block whitespace-normal break-words">
                        {cat.title}
                      </span>
                      {(cat.desc || cat.description) && (
                        <p className="text-[11px] text-slate-500 font-normal mt-0.5 leading-normal whitespace-normal break-words">
                          {cat.desc || cat.description}
                        </p>
                      )}
                      {cat.duration && (
                        <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                          {cat.duration}
                        </span>
                      )}
                    </div>
                  </div>
                  {priceDisplay && (
                    <span
                      className={`text-xs font-mono font-bold shrink-0 px-2 py-0.5 rounded-md ${
                        cat.price === 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-900 border border-slate-200'
                      }`}
                    >
                      {priceDisplay}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preferred Meeting Format & Location Choice */}
        <div className="space-y-2 pt-1">
          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            Preferred Meeting Format *
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onMeetingTypeChange('in_person')}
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
              onClick={() => onMeetingTypeChange('phone')}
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
              onClick={() => onMeetingTypeChange('video')}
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
                    onLocationChoiceChange('store');
                    onCustomLocationChange('');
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
                        {storeLocationName || `${siteConfig.name} HQ / Studio`}
                      </span>
                      <span className="text-[11px] text-slate-600 block mt-0.5 leading-tight">
                        {storeAddress || siteConfig.address?.full || '60 Franklin Street, East Orange, NJ 07017'}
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
                  onClick={() => onLocationChoiceChange('custom')}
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
                    onChange={(e) => onCustomLocationChange(e.target.value)}
                    onAddressSelect={(parsed) => onCustomLocationChange(parsed.fullAddress)}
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
                Our team will call your phone number ({phone.trim() ? <strong>{phone.trim()}</strong> : <em className="text-slate-500">enter your phone number above</em>}) directly at your scheduled time.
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="booking-date"
              className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Preferred Date *
            </label>
            <div className="relative">
              <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                id="booking-date"
                type="date"
                min={minDate}
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-time"
              className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
            >
              Time Slot * {date && <span className="text-slate-400 font-normal">({availableCount} available)</span>}
            </label>
            <div className="relative">
              <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <select
                id="booking-time"
                value={time}
                onChange={(e) => onTimeChange(e.target.value)}
                disabled={!date || isDateClosed || slots.length === 0}
                className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs disabled:bg-slate-100 disabled:text-slate-400"
                required
              >
                {!date ? (
                  <option value="">Select date first</option>
                ) : isDateClosed ? (
                  <option value="">Closed on {dateDayName}s</option>
                ) : slots.length === 0 ? (
                  <option value="">No slots available</option>
                ) : (
                  <>
                    <option value="">Choose a time...</option>
                    {slots.map((slot) => (
                      <option key={slot.time} value={slot.time} disabled={slot.isBusy}>
                        {slot.label} {slot.isBusy ? '(Booked)' : ''}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="booking-notes"
            className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1"
          >
            Appointment Notes / Goals <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <textarea
            id="booking-notes"
            rows={2}
            placeholder="Share any background details or specific agenda items..."
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            className="w-full bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-primary-500 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all shadow-xs"
          />
        </div>

        {/* Pricing Summary Row if paid */}
        {totalFee > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary-600" />
              <span className="text-xs font-semibold text-slate-700">Total Booking Investment:</span>
            </div>
            <span className="text-base font-bold font-mono text-slate-900">${totalFee.toFixed(2)}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 px-4 bg-primary-500 hover:bg-primary-400 active:scale-[0.99] text-surface-950 font-bold rounded-xl text-xs sm:text-sm uppercase tracking-wider transition-all shadow-md shadow-primary-500/20 disabled:opacity-50 cursor-pointer border-none flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-surface-950/30 border-t-surface-950 rounded-full animate-spin" />
              <span>Initializing...</span>
            </>
          ) : totalFee > 0 ? (
            <>
              <CreditCard className="w-4 h-4" />
              <span>Proceed to Payment (${totalFee.toFixed(2)})</span>
            </>
          ) : (
            <>
              <CalendarIcon className="w-4 h-4" />
              <span>Request Appointment (Free)</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
