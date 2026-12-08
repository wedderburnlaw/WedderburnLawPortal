import React, { useState, useEffect } from 'react';
import {
  X,
  Sliders,
  Clock,
  Calendar,
  DollarSign,
  Plus,
  Trash2,
  Save,
  Check,
  AlertCircle,
  Video,
  MapPin,
  Phone,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { defaultAvailability, AvailabilitySettings, DaySchedule } from '../hooks/useAvailability';
import { BookingServiceItem } from '../views/booking/BookingFormView';
import { siteConfig } from '../siteConfig';

interface BookingSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
  adminEmail?: string;
}

export function BookingSettingsModal({
  isOpen,
  onClose,
  onSaved,
  adminEmail,
}: BookingSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'services' | 'hours' | 'rules'>('services');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // 1. Services Configuration
  const [services, setServices] = useState<BookingServiceItem[]>([]);
  const [chargeForBookings, setChargeForBookings] = useState(false);

  // 2. Availability Schedule
  const [availability, setAvailability] = useState<AvailabilitySettings>(defaultAvailability);

  // 3. Booking Engine Rules
  const [rules, setRules] = useState({
    slotInterval: 30, // in minutes
    minNoticeHours: 12, // minimum hours advance notice
    maxAdvanceDays: 30, // maximum days in advance
    meetingFormat: 'video', // 'video' | 'in_person' | 'phone' | 'flexible'
    requirePhone: false,
    notesPrompt: 'Share any specifics, requirements, or questions about your appointment...',
    autoConfirm: true,
  });

  // Load existing settings from Firestore or fall back to defaults
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadSettings = async () => {
      setIsLoading(true);
      setErrorMessage('');
      setSaveSuccess(false);

      try {
        // Load booking config
        const bookingSnap = await getDoc(doc(db, 'settings', 'booking'));
        if (bookingSnap.exists()) {
          const data = bookingSnap.data();
          if (Array.isArray(data.services) && data.services.length > 0) {
            if (isMounted) setServices(data.services);
          } else {
            if (isMounted) setServices(getDefaultServices());
          }
          if (isMounted) {
            setChargeForBookings(Boolean(data.chargeForBookings));
            setRules((prev) => ({
              ...prev,
              slotInterval: data.slotInterval ?? prev.slotInterval,
              minNoticeHours: data.minNoticeHours ?? prev.minNoticeHours,
              maxAdvanceDays: data.maxAdvanceDays ?? prev.maxAdvanceDays,
              meetingFormat: data.meetingFormat ?? prev.meetingFormat,
              requirePhone: data.requirePhone ?? prev.requirePhone,
              notesPrompt: data.notesPrompt ?? prev.notesPrompt,
              autoConfirm: data.autoConfirm ?? prev.autoConfirm,
            }));
          }
        } else {
          if (isMounted) {
            setServices(getDefaultServices());
            setChargeForBookings(false);
          }
        }

        // Load hours & availability
        const availSnap = await getDoc(doc(db, 'settings', 'availability'));
        if (availSnap.exists()) {
          const availData = availSnap.data() as Partial<AvailabilitySettings>;
          if (isMounted) {
            setAvailability((prev) => ({ ...prev, ...availData }));
          }
        }
      } catch (err: any) {
        console.error('Failed to load booking settings:', err);
        if (isMounted) setErrorMessage('Could not load current settings from database.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadSettings();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const getDefaultServices = (): BookingServiceItem[] => {
    return ((siteConfig as any).bookingServices || []).map((s: any) => ({
      id: s.id || Math.random().toString(36).substring(7),
      title: s.title,
      duration: s.duration || '30 min',
      price: s.price || 0,
      description: s.description || s.desc || '',
    }));
  };

  const handleAddService = () => {
    const newService: BookingServiceItem = {
      id: `svc_${Date.now()}`,
      title: 'New Consultation Service',
      duration: '30 min',
      price: 0,
      description: 'Introductory discussion and requirements review.',
    };
    setServices([...services, newService]);
  };

  const handleUpdateService = (index: number, updates: Partial<BookingServiceItem>) => {
    const updated = [...services];
    updated[index] = { ...updated[index], ...updates };
    setServices(updated);
  };

  const handleRemoveService = (index: number) => {
    if (services.length <= 1) {
      alert('You must have at least one booking service configured.');
      return;
    }
    setServices(services.filter((_, i) => i !== index));
  };

  const handleDayChange = (dayKey: keyof AvailabilitySettings, updates: Partial<DaySchedule>) => {
    setAvailability((prev) => {
      const currentDay = prev[dayKey] as DaySchedule;
      return {
        ...prev,
        [dayKey]: { ...currentDay, ...updates },
      };
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage('');
    setSaveSuccess(false);

    try {
      // 1. Save Booking Engine Settings
      const bookingData = {
        services,
        chargeForBookings,
        slotInterval: rules.slotInterval,
        minNoticeHours: rules.minNoticeHours,
        maxAdvanceDays: rules.maxAdvanceDays,
        meetingFormat: rules.meetingFormat,
        requirePhone: rules.requirePhone,
        notesPrompt: rules.notesPrompt,
        autoConfirm: rules.autoConfirm,
        updatedAt: serverTimestamp(),
        updatedBy: adminEmail || 'admin',
      };

      await setDoc(doc(db, 'settings', 'booking'), bookingData, { merge: true });

      // 2. Save Availability Hours & Booking Duration
      const availabilityData = {
        ...availability,
        bookingDuration: rules.slotInterval,
        updatedAt: serverTimestamp(),
        updatedBy: adminEmail || 'admin',
      };

      await setDoc(doc(db, 'settings', 'availability'), availabilityData, { merge: true });

      setSaveSuccess(true);
      if (onSaved) onSaved();
      setTimeout(() => {
        setSaveSuccess(false);
      }, 3000);
    } catch (err: any) {
      console.error('Error saving booking settings:', err);
      setErrorMessage(err.message || 'Failed to save settings. Please check permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (confirm('Reset booking configuration to site defaults?')) {
      setServices(getDefaultServices());
      setAvailability(defaultAvailability);
      setChargeForBookings(false);
    }
  };

  if (!isOpen) return null;

  const daysList: Array<{ key: keyof AvailabilitySettings; label: string }> = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-7 max-w-2xl w-full shadow-2xl border border-slate-200 relative max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-slate-900 leading-tight">
                Booking Engine Settings
              </h2>
              <p className="text-xs text-slate-500">
                Configure your appointment services, schedules, and client booking flow.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-100 px-1 pt-3 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className={`flex items-center gap-2 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer border-none ${
              activeTab === 'services'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent'
            }`}
          >
            <DollarSign className="w-4 h-4" /> Services & Pricing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hours')}
            className={`flex items-center gap-2 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer border-none ${
              activeTab === 'hours'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent'
            }`}
          >
            <Clock className="w-4 h-4" /> Working Hours & Days
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`flex items-center gap-2 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer border-none ${
              activeTab === 'rules'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-transparent'
            }`}
          >
            <Calendar className="w-4 h-4" /> Rules & Format
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {isLoading ? (
            <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin"></div>
              <p className="text-xs">Loading live configuration...</p>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {saveSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Booking settings updated and live sitewide!</span>
                </div>
              )}

              {/* TAB 1: Services */}
              {activeTab === 'services' && (
                <div className="space-y-4">
                  {/* Free vs Paid Toggle Card */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">Charge for Bookings</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            chargeForBookings
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}
                        >
                          {chargeForBookings ? 'Paid Mode' : 'Free Bookings ($0)'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {chargeForBookings
                          ? 'Clients are charged their selected service fee upfront via Stripe.'
                          : 'All bookings are 100% free consultations / appointments. No credit card required.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setChargeForBookings(!chargeForBookings)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer border-none ${
                        chargeForBookings ? 'bg-amber-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          chargeForBookings ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Active Booking Services ({services.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddService}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer border-none"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Service
                    </button>
                  </div>

                  <div className="space-y-3">
                    {services.map((svc, idx) => (
                      <div
                        key={svc.id || idx}
                        className="p-3.5 bg-white border-2 border-slate-200 rounded-2xl space-y-2.5 relative group hover:border-slate-300 transition-colors shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={svc.title}
                            onChange={(e) => handleUpdateService(idx, { title: e.target.value })}
                            placeholder="Service Title (e.g. Discovery Consultation)"
                            className="flex-1 font-bold text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white focus:border-primary-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveService(idx)}
                            className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer border-none bg-transparent"
                            title="Delete service"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Duration
                            </label>
                            <input
                              type="text"
                              value={svc.duration || '30 min'}
                              onChange={(e) => handleUpdateService(idx, { duration: e.target.value })}
                              placeholder="30 min / 1 Hour"
                              className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white focus:border-primary-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Price (USD)
                            </label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-bold">$</span>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={!chargeForBookings}
                                value={chargeForBookings ? (svc.price ?? 0) : 0}
                                onChange={(e) =>
                                  handleUpdateService(idx, { price: Math.max(0, parseFloat(e.target.value) || 0) })
                                }
                                placeholder="0"
                                className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg pl-6 pr-2.5 py-1.5 focus:bg-white focus:border-primary-500 focus:outline-none disabled:opacity-50"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Client Description
                          </label>
                          <textarea
                            rows={2}
                            value={svc.description || svc.desc || ''}
                            onChange={(e) =>
                              handleUpdateService(idx, {
                                description: e.target.value,
                                desc: e.target.value,
                              })
                            }
                            placeholder="Briefly describe what is included in this session..."
                            className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white focus:border-primary-500 focus:outline-none resize-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: Working Hours */}
              {activeTab === 'hours' && (
                <div className="space-y-3">
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-900">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-blue-600" />
                      Live Business Availability
                    </p>
                    <p className="text-[11px] text-blue-700 mt-0.5">
                      Toggle days open or closed and set your daily operating windows. Days marked closed will not show open booking slots.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {daysList.map(({ key, label }) => {
                      const day = (availability[key] as DaySchedule) || {
                        isOpen: false,
                        open: '09:00',
                        close: '17:00',
                      };
                      return (
                        <div
                          key={key}
                          className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                            day.isOpen
                              ? 'bg-white border-slate-200'
                              : 'bg-slate-50/70 border-slate-200 opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              id={`day-${key}`}
                              checked={day.isOpen}
                              onChange={(e) => handleDayChange(key, { isOpen: e.target.checked })}
                              className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500"
                            />
                            <label
                              htmlFor={`day-${key}`}
                              className="text-xs font-bold text-slate-900 cursor-pointer min-w-[85px]"
                            >
                              {label}
                            </label>
                          </div>

                          {day.isOpen ? (
                            <div className="flex items-center gap-2 text-xs">
                              <input
                                type="time"
                                value={day.open || '09:00'}
                                onChange={(e) => handleDayChange(key, { open: e.target.value })}
                                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono"
                              />
                              <span className="text-slate-400">to</span>
                              <input
                                type="time"
                                value={day.close || '17:00'}
                                onChange={(e) => handleDayChange(key, { close: e.target.value })}
                                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono"
                              />
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                              Closed
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: Rules & Policy */}
              {activeTab === 'rules' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Time Slot Intervals
                      </label>
                      <select
                        value={rules.slotInterval}
                        onChange={(e) =>
                          setRules({ ...rules, slotInterval: parseInt(e.target.value) || 30 })
                        }
                        className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:bg-white focus:border-primary-500 focus:outline-none"
                      >
                        <option value={15}>Every 15 minutes</option>
                        <option value={30}>Every 30 minutes (Standard)</option>
                        <option value={45}>Every 45 minutes</option>
                        <option value={60}>Every 60 minutes (1 Hour)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Minimum Advance Notice
                      </label>
                      <select
                        value={rules.minNoticeHours}
                        onChange={(e) =>
                          setRules({ ...rules, minNoticeHours: parseInt(e.target.value) || 12 })
                        }
                        className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:bg-white focus:border-primary-500 focus:outline-none"
                      >
                        <option value={0}>Same day (No minimum notice)</option>
                        <option value={2}>At least 2 hours notice</option>
                        <option value={12}>At least 12 hours notice</option>
                        <option value={24}>At least 24 hours notice</option>
                        <option value={48}>At least 48 hours notice</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Max Advance Booking Window
                      </label>
                      <select
                        value={rules.maxAdvanceDays}
                        onChange={(e) =>
                          setRules({ ...rules, maxAdvanceDays: parseInt(e.target.value) || 30 })
                        }
                        className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:bg-white focus:border-primary-500 focus:outline-none"
                      >
                        <option value={7}>Up to 7 days ahead</option>
                        <option value={14}>Up to 14 days ahead</option>
                        <option value={30}>Up to 30 days ahead (1 month)</option>
                        <option value={60}>Up to 60 days ahead (2 months)</option>
                        <option value={90}>Up to 90 days ahead (3 months)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Meeting Format / Location
                      </label>
                      <select
                        value={rules.meetingFormat}
                        onChange={(e) => setRules({ ...rules, meetingFormat: e.target.value })}
                        className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:bg-white focus:border-primary-500 focus:outline-none"
                      >
                        <option value="video">Virtual / Built-in Video Call Room (/call/:id)</option>
                        <option value="in_person">In-Person at Studio / Office</option>
                        <option value="phone">Direct Phone Call</option>
                        <option value="flexible">Flexible / Client Choice in Notes</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900">Require Phone Number</span>
                      <p className="text-[11px] text-slate-500">
                        Force clients to enter a valid phone number before booking.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={rules.requirePhone}
                      onChange={(e) => setRules({ ...rules, requirePhone: e.target.checked })}
                      className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Custom Notes Prompt / Intake Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={rules.notesPrompt}
                      onChange={(e) => setRules({ ...rules, notesPrompt: e.target.value })}
                      placeholder="Prompt to instruct client on what details to provide..."
                      className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-2.5 focus:bg-white focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 px-2 py-1.5 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer border-none bg-transparent"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-900 hover:bg-slate-800 text-white transition-all shadow-md shadow-slate-900/10 cursor-pointer border-none disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> Save Configuration
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
