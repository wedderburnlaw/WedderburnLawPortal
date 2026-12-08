import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import {
  Calendar, Clock, Briefcase, User, Mail, Phone, CheckCircle,
  XCircle, RefreshCw, ArrowLeft, AlertTriangle, Loader2, Video,
  Building2, PhoneCall, MapPin, Edit3, FileText, ExternalLink
} from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { GuestAccountCallToAction } from '../components/GuestAccountCallToAction';
import { AddressAutocompleteInput } from '../components/common/AddressAutocompleteInput';

interface Booking {
  id: string;
  name: string;
  email: string;
  phone?: string;
  service: string;
  date: string;
  time: string;
  notes?: string;
  status: 'pending' | 'confirmed' | 'reschedule_requested' | 'cancelled';
  token?: string;
  calendarUid?: string;
  meetingRoomId?: string;
  meetingUrl?: string;
  meetingType?: 'in_person' | 'phone' | 'video';
  meetingLocation?: string;
  instructions?: string;
  rescheduleNote?: string;
  proposedDate?: string;
  proposedTime?: string;
  proposedMeetingType?: 'in_person' | 'phone' | 'video';
  proposedMeetingLocation?: string;
  rescheduleProposedBy?: string;
  timestamp: any;
}

type PageState = 'loading' | 'unauthorized' | 'not_found' | 'loaded' | 'submitting' | 'cancelled' | 'rescheduled';

export function ManageBooking() {
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get('id');
  const token = searchParams.get('token');

  const [booking, setBooking] = useState<Booking | null>(null);
  const [pageState, setPageState] = useState<PageState>('loading');
  const [showReschedule, setShowReschedule] = useState(false);
  const [showLocationEdit, setShowLocationEdit] = useState(false);
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [meetingType, setMeetingType] = useState<'in_person' | 'phone' | 'video'>('in_person');
  const [locationChoice, setLocationChoice] = useState<'store' | 'custom'>('store');
  const [customLocation, setCustomLocation] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');
  const brand = useDynamicBranding();

  useEffect(() => {
    const fetchBooking = async () => {
      if (!bookingId) {
        setPageState('unauthorized');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'bookings', bookingId));
        if (!snap.exists()) {
          setPageState('not_found');
          return;
        }
        const rawData = snap.data() || {};
        const normalizedService = (
          rawData.service ||
          (Array.isArray(rawData.services) && rawData.services.length > 0 ? rawData.services.filter(Boolean).join(', ') : '') ||
          (typeof rawData.services === 'string' ? rawData.services : '') ||
          rawData.serviceName ||
          rawData.title ||
          'Consultation'
        ).toString().replace(/undefined/gi, '').trim() || 'Consultation';

        const normalizedName = (
          rawData.name ||
          rawData.clientName ||
          rawData.customerName ||
          [rawData.firstName, rawData.lastName].filter(Boolean).join(' ') ||
          'Valued Client'
        ).toString().replace(/undefined/gi, '').trim() || 'Valued Client';

        const data = {
          id: snap.id,
          ...rawData,
          name: normalizedName,
          service: normalizedService,
          services: Array.isArray(rawData.services) && rawData.services.length > 0 ? rawData.services : [normalizedService],
        } as unknown as Booking;

        if (data.token && data.token !== token) {
          setPageState('unauthorized');
          return;
        }
        setBooking(data);
        setNewDate(data.proposedDate || data.date);
        setNewTime(data.proposedTime || data.time);
        setNewPhone(data.phone || '');
        const currentType = data.proposedMeetingType || data.meetingType || 'in_person';
        setMeetingType(currentType);

        const defaultPhysicalAddress = (brand.address?.full || siteConfig.address?.full || 'Main Location').trim();
        let currentLoc = (data.proposedMeetingLocation || data.meetingLocation || '').toString().replace(/undefined/gi, '').trim();
        if (!currentLoc || currentLoc === 'Main Location' || currentLoc === 'Business Location' || currentLoc === 'Business Headquarters') {
          currentLoc = defaultPhysicalAddress;
        }
        setCustomLocation(currentLoc);
        setRescheduleNote(data.rescheduleNote || data.notes || '');
        setPageState('loaded');
      } catch (err) {
        console.error(err);
        setPageState('unauthorized');
      }
    };
    fetchBooking();
  }, [bookingId, token, brand.address?.full]);

  const handleCancel = async () => {
    if (!booking || !window.confirm('Are you sure you want to cancel this appointment?')) return;
    setPageState('submitting');
    try {
      await fetch('/api/booking-cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking })
      });
      await updateDoc(doc(db, 'bookings', booking.id), { status: 'cancelled' });
      setPageState('cancelled');
    } catch (err) {
      console.error(err);
      alert('Failed to cancel. Please try again or contact us directly.');
      setPageState('loaded');
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !newDate || !newTime) return;

    if (meetingType === 'phone' && !newPhone.trim()) {
      alert('Please enter your phone number so we can reach you.');
      return;
    }

    if (meetingType === 'in_person' && !customLocation.trim() && !brand.address?.full) {
      alert('Please enter a meeting address or location.');
      return;
    }

    setPageState('submitting');
    try {
      const defaultStoreAddress = brand.address?.full || 'Main Location';
      const finalLocation = meetingType === 'in_person'
        ? (customLocation.trim() || defaultStoreAddress)
        : meetingType === 'phone'
        ? `Phone: ${newPhone.trim()}`
        : 'Live Video Room';

      const updatedBooking = {
        ...booking,
        date: newDate,
        time: newTime,
        phone: newPhone.trim(),
        meetingType,
        meetingLocation: finalLocation,
      };

      // 1. Direct client write to Firestore fallback
      try {
        await updateDoc(doc(db, 'bookings', booking.id), {
          status: 'reschedule_requested',
          proposedDate: newDate,
          proposedTime: newTime,
          proposedMeetingType: meetingType,
          proposedMeetingLocation: finalLocation,
          phone: newPhone.trim(),
          rescheduleNote: rescheduleNote.trim(),
          rescheduleProposedBy: 'customer',
          updatedAt: new Date(),
        });
      } catch (dbErr) {
        console.warn('Client direct update warning:', dbErr);
      }

      // 2. Dispatch notifications to Owner (Chat, SMS, Email) and Client (Email receipt)
      await fetch('/api/booking-reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking: updatedBooking,
          proposer: 'customer',
          meetingType,
          meetingLocation: finalLocation,
          phone: newPhone.trim(),
          date: newDate,
          time: newTime,
          message: rescheduleNote.trim(),
          terms: rescheduleNote.trim(),
        }),
      });

      setPageState('rescheduled');
    } catch (err) {
      console.error(err);
      alert('Failed to submit appointment update. Please try again.');
      setPageState('loaded');
    }
  };

  const handleQuickSaveLocation = async () => {
    if (!booking) return;

    if (meetingType === 'phone' && !newPhone.trim() && !booking.phone) {
      alert('Please provide a phone number for the call consultation.');
      return;
    }

    if (meetingType === 'in_person' && !customLocation.trim() && !brand.address?.full) {
      alert('Please enter a meeting address or location.');
      return;
    }

    setIsSavingLocation(true);
    try {
      const defaultStoreAddress = (brand.address?.full || siteConfig.address?.full || '60 Franklin Street, East Orange, NJ 07017').trim();
      let finalLocation = customLocation.trim();
      if (meetingType === 'in_person') {
        if (!finalLocation || finalLocation === 'Main Location' || finalLocation === 'Business Location' || finalLocation === 'Business Headquarters') {
          finalLocation = defaultStoreAddress;
        }
      } else if (meetingType === 'phone') {
        finalLocation = newPhone.trim() ? `Phone: ${newPhone.trim()}` : (booking.phone ? `Phone: ${booking.phone}` : 'Phone Consultation');
      } else {
        finalLocation = booking.meetingUrl || `${window.location.origin}/call/${booking.id}`;
      }

      const finalPhone = newPhone.trim() || booking.phone || '';
      const finalName = booking.name || 'Valued Client';
      const finalService = booking.service || (Array.isArray(booking.services) ? booking.services.join(', ') : '') || 'Consultation';

      const updatedBooking: Booking = {
        ...booking,
        name: finalName,
        service: finalService,
        services: Array.isArray(booking.services) && booking.services.length > 0 ? booking.services : [finalService],
        meetingType,
        meetingLocation: finalLocation,
        phone: finalPhone,
      };

      // 1. Direct Firestore update
      await updateDoc(doc(db, 'bookings', booking.id), {
        name: finalName,
        service: finalService,
        meetingType,
        meetingLocation: finalLocation,
        phone: finalPhone,
        updatedAt: new Date(),
      });

      // 2. Dispatch updated calendar invite
      try {
        await fetch('/api/booking-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking: updatedBooking,
            meetingType,
            meetingLocation: finalLocation,
            instructions: booking.instructions || '',
          }),
        });
      } catch (emailErr) {
        console.warn('Location update email notice:', emailErr);
      }

      setBooking(updatedBooking);
      setShowLocationEdit(false);
      alert(`Location updated to: ${finalLocation}. An updated calendar invite has been dispatched!`);
    } catch (err) {
      console.error(err);
      alert('Failed to update location. Please try again.');
    } finally {
      setIsSavingLocation(false);
    }
  };

  const handleAcceptBooking = async () => {
    if (!booking) return;

    if (meetingType === 'phone' && !newPhone.trim() && !booking.phone) {
      alert('Please provide a phone number for the call consultation.');
      return;
    }

    if (meetingType === 'in_person' && !customLocation.trim() && !brand.address?.full) {
      alert('Please enter a meeting address or location.');
      return;
    }

    setPageState('submitting');
    try {
      const defaultStoreAddress = (brand.address?.full || siteConfig.address?.full || '60 Franklin Street, East Orange, NJ 07017').trim();
      let finalLocation = customLocation.trim();
      if (meetingType === 'in_person') {
        if (!finalLocation || finalLocation === 'Main Location' || finalLocation === 'Business Location' || finalLocation === 'Business Headquarters') {
          finalLocation = defaultStoreAddress;
        }
      } else if (meetingType === 'phone') {
        finalLocation = newPhone.trim() ? `Phone: ${newPhone.trim()}` : (booking.phone ? `Phone: ${booking.phone}` : 'Phone Consultation');
      } else {
        finalLocation = booking.meetingUrl || `${window.location.origin}/call/${booking.id}`;
      }

      const finalDate = booking.proposedDate || booking.date;
      const finalTime = booking.proposedTime || booking.time;
      const finalPhone = newPhone.trim() || booking.phone || '';
      const finalInstructions = rescheduleNote.trim() || booking.instructions || '';
      const finalToken = booking.token || token || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2));

      const finalName = booking.name || 'Valued Client';
      const finalService = booking.service || (Array.isArray(booking.services) ? booking.services.join(', ') : '') || 'Consultation';

      const updatedBooking: Booking = {
        ...booking,
        name: finalName,
        service: finalService,
        services: Array.isArray(booking.services) && booking.services.length > 0 ? booking.services : [finalService],
        status: 'confirmed',
        date: finalDate,
        time: finalTime,
        phone: finalPhone,
        meetingType,
        meetingLocation: finalLocation,
        instructions: finalInstructions,
        proposedDate: undefined,
        proposedTime: undefined,
        proposedMeetingType: undefined,
        proposedMeetingLocation: undefined,
        rescheduleNote: undefined,
        rescheduleProposedBy: undefined,
        token: finalToken
      };

      // 1. Direct write to Firestore
      try {
        await updateDoc(doc(db, 'bookings', booking.id), {
          status: 'confirmed',
          confirmedAt: new Date().toISOString(),
          name: finalName,
          service: finalService,
          services: [finalService],
          date: finalDate,
          time: finalTime,
          phone: finalPhone,
          meetingType,
          meetingLocation: finalLocation,
          instructions: finalInstructions,
          token: finalToken,
          proposedDate: null,
          proposedTime: null,
          proposedMeetingType: null,
          proposedMeetingLocation: null,
          rescheduleNote: null,
          rescheduleProposedBy: null,
          updatedAt: new Date(),
        });
      } catch (dbErr) {
        console.warn('Client direct update warning:', dbErr);
      }

      // 2. Dispatch official confirmation email & .ics calendar invite
      try {
        await fetch('/api/booking-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking: updatedBooking,
            meetingType,
            meetingLocation: finalLocation,
            instructions: finalInstructions,
          }),
        });
      } catch (emailErr) {
        console.warn('Email dispatch warning:', emailErr);
      }

      setBooking(updatedBooking);
      setShowReschedule(false);
      setPageState('loaded');
      alert(`🎉 Appointment Confirmed! The meeting format has been configured as ${meetingType === 'in_person' ? 'In-Person' : meetingType === 'phone' ? 'Phone Call' : 'Video Call'} at ${finalLocation}. An updated calendar invite (.ics) has been dispatched.`);
    } catch (err) {
      console.error(err);
      alert('Failed to accept booking. Please try again.');
      setPageState('loaded');
    }
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    confirmed: 'bg-green-500/10 text-green-400 border-green-500/20',
    reschedule_requested: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 pb-20">
      <header className="bg-surface-900 border-b border-surface-800 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Home</span>
          </Link>
          <h1 className="text-xl font-bold font-serif tracking-widest text-primary-400">MY BOOKING</h1>
          <div className="w-20" />
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-12 space-y-6">

        {/* Loading */}
        {pageState === 'loading' && (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <Loader2 className="w-12 h-12 text-primary-500 animate-spin" />
            <p className="text-surface-400">Loading your booking...</p>
          </div>
        )}

        {/* Errors */}
        {(pageState === 'unauthorized' || pageState === 'not_found') && (
          <div className="text-center py-24 space-y-4">
            <AlertTriangle className="w-16 h-16 text-red-400 mx-auto" />
            <h2 className="text-2xl font-bold text-surface-100">
              {pageState === 'not_found' ? 'Booking Not Found' : 'Unauthorized'}
            </h2>
            <p className="text-surface-400">
              {pageState === 'not_found'
                ? 'This booking does not exist.'
                : 'This link is invalid or has expired. Please check your confirmation email.'}
            </p>
            <Link to="/booking" className="inline-block mt-4 bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold px-6 py-3 rounded-xl transition-colors">
              Make a New Booking
            </Link>
          </div>
        )}

        {/* Success States */}
        {pageState === 'cancelled' && (
          <div className="text-center py-24 space-y-4">
            <XCircle className="w-16 h-16 text-red-400 mx-auto" />
            <h2 className="text-2xl font-bold text-surface-100">Appointment Cancelled</h2>
            <p className="text-surface-400">Your appointment has been cancelled. You should receive a confirmation email shortly.</p>
            <Link to="/" className="inline-block mt-4 bg-surface-800 hover:bg-surface-700 text-surface-100 font-bold px-6 py-3 rounded-xl transition-colors">
              Return Home
            </Link>
          </div>
        )}
        {pageState === 'rescheduled' && (
          <div className="text-center py-24 space-y-4">
            <RefreshCw className="w-16 h-16 text-blue-400 mx-auto" />
            <h2 className="text-2xl font-bold text-surface-100">Reschedule Requested</h2>
            <p className="text-surface-400">Your request has been sent. You'll receive a confirmation email once it's approved.</p>
            <Link to="/" className="inline-block mt-4 bg-surface-800 hover:bg-surface-700 text-surface-100 font-bold px-6 py-3 rounded-xl transition-colors">
              Return Home
            </Link>
          </div>
        )}

        {/* Booking Details */}
        {(pageState === 'loaded' || pageState === 'submitting') && booking && (
          <>
            <div className="text-center mb-2">
              <h2 className="text-3xl font-bold text-surface-50 mb-2">Your Appointment</h2>
              <p className="text-surface-400">Review or manage your booking details below.</p>
            </div>

            {/* Status Badge */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold uppercase tracking-wider border ${statusColor[booking.status] || statusColor.pending}`}>
                {booking.status === 'confirmed' && <CheckCircle className="w-4 h-4" />}
                {booking.status === 'cancelled' && <XCircle className="w-4 h-4" />}
                {booking.status === 'reschedule_requested' && <RefreshCw className="w-4 h-4" />}
                {booking.status.replace(/_/g, ' ')}
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-surface-800 text-surface-200 border border-surface-700">
                {booking.meetingType === 'in_person' ? '🏢 In-Person' : booking.meetingType === 'phone' ? '📞 Phone Call' : '🎥 Video Call'}
              </span>
            </div>

            {/* Sovereign Guest / Account Call To Action */}
            <GuestAccountCallToAction
              email={booking.email}
              name={booking.name}
              variant="card"
            />

            {/* Accept Booking & Configure Meeting Place (Pending or Reschedule Review) */}
            {(booking.status === 'pending' || booking.status === 'reschedule_requested') && (
              <div className="bg-surface-900 border-2 border-primary-500/50 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl animate-in fade-in duration-200">
                <div className="flex items-start justify-between gap-3 border-b border-surface-800 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-primary-500/15 text-primary-300 border border-primary-500/30 mb-2">
                      <CheckCircle className="w-3.5 h-3.5" /> Action Required
                    </div>
                    <h3 className="text-xl font-bold text-surface-100">
                      Accept Booking & Configure Meeting Place
                    </h3>
                    <p className="text-xs text-surface-400 mt-1">
                      {booking.status === 'pending'
                        ? 'Confirm your preferred meeting place, address, or call format below to finalize this appointment.'
                        : 'Review the proposed changes and configure the meeting place to lock in your appointment.'}
                    </p>
                  </div>
                </div>

                {/* Meeting Format Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">
                    Meeting Format *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setMeetingType('in_person')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'in_person'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 shadow-xs ring-1 ring-emerald-500/30'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Building2 className={`w-5 h-5 mb-1.5 ${meetingType === 'in_person' ? 'text-emerald-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">In-Person</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">Physical meeting</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMeetingType('phone')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'phone'
                          ? 'bg-sky-500/15 border-sky-500 text-sky-300 shadow-xs ring-1 ring-sky-500/30'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <PhoneCall className={`w-5 h-5 mb-1.5 ${meetingType === 'phone' ? 'text-sky-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">Phone Call</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">Direct phone call</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMeetingType('video')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'video'
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300 shadow-xs ring-1 ring-amber-500/30'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Video className={`w-5 h-5 mb-1.5 ${meetingType === 'video' ? 'text-amber-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">Video Call</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">WebRTC room</span>
                      </div>
                    </button>
                  </div>

                  {/* In-Person Meeting Place Direct Input */}
                  {meetingType === 'in_person' && (
                    <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-2.5 text-xs animate-in fade-in duration-150 mt-2">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-surface-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Meeting Location / Physical Address *</span>
                        </label>
                        {brand.address?.full && (
                          <button
                            type="button"
                            onClick={() => setCustomLocation(brand.address.full)}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer bg-transparent border-none p-0 flex items-center gap-1"
                          >
                            <span>Fill HQ Address</span>
                          </button>
                        )}
                      </div>
                      <AddressAutocompleteInput
                        value={customLocation}
                        onChange={(e) => setCustomLocation(e.target.value)}
                        onAddressSelect={(parsed) => setCustomLocation(parsed.fullAddress)}
                        placeholder={brand.address?.full || 'Enter office address, client location, or meeting venue...'}
                        className="w-full bg-surface-900 border border-surface-800 focus:border-emerald-500 rounded-xl py-2.5 text-xs text-surface-100 focus:outline-none"
                        required
                      />
                      {brand.address?.full && (
                        <p className="text-[11px] text-surface-400">
                          HQ: <span className="text-surface-300">{brand.address.full}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Phone Input */}
                  {meetingType === 'phone' && (
                    <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-2 text-xs animate-in fade-in duration-150 mt-2">
                      <div className="flex items-center gap-2">
                        <PhoneCall className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="font-bold text-surface-200 uppercase tracking-wider text-[11px]">Phone Number for Consultation</span>
                      </div>
                      <input
                        type="tel"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="e.g. +1 (555) 123-4567"
                        className="w-full bg-surface-900 border border-surface-800 focus:border-sky-500 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none"
                      />
                    </div>
                  )}

                  {/* Video Call Info */}
                  {meetingType === 'video' && (
                    <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-2 text-xs animate-in fade-in duration-150 mt-2">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-bold text-surface-200 uppercase tracking-wider text-[11px]">Online Video Room</span>
                      </div>
                      <p className="text-[11px] text-surface-400 leading-relaxed">
                        A private video link ({`${typeof window !== 'undefined' ? window.location.origin : ''}/call/${booking.id}`}) will be attached to your confirmed calendar invite.
                      </p>
                    </div>
                  )}
                </div>

                {/* Optional Notes / Instructions */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">
                    Special Instructions / Notes (Optional)
                  </label>
                  <textarea
                    value={rescheduleNote}
                    onChange={(e) => setRescheduleNote(e.target.value)}
                    placeholder="e.g. Parking instructions, agenda items, or questions..."
                    rows={2}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:border-primary-500 focus:outline-none resize-none"
                  />
                </div>

                {/* Primary Action Button */}
                <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAcceptBooking}
                    disabled={pageState === 'submitting'}
                    className="w-full sm:flex-1 py-3 px-6 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-sm rounded-xl transition-all shadow-lg shadow-primary-500/20 flex items-center justify-center gap-2 cursor-pointer border-none disabled:opacity-50"
                  >
                    {pageState === 'submitting' ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <CheckCircle className="w-5 h-5" />
                    )}
                    <span>Accept & Lock In Appointment</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowReschedule(!showReschedule)}
                    className="w-full sm:w-auto py-3 px-4 bg-surface-800 hover:bg-surface-700 text-surface-200 font-semibold text-xs rounded-xl transition-colors border border-surface-700 cursor-pointer"
                  >
                    {showReschedule ? 'Hide Time Selector' : 'Change Date / Time'}
                  </button>
                </div>
              </div>
            )}

            {/* Pending Update Notice */}
            {booking.status === 'reschedule_requested' && (
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 text-sm text-blue-300 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-blue-200">
                  <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                  <span>Update Request Pending Review</span>
                </div>
                <p className="text-xs text-blue-300/90 leading-relaxed">
                  Your proposed changes ({booking.proposedDate ? `${booking.proposedDate} at ${booking.proposedTime} · ` : ''}{booking.proposedMeetingType ? `${booking.proposedMeetingType === 'in_person' ? 'In-Person' : booking.proposedMeetingType === 'phone' ? 'Phone Call' : 'Video'}` : ''}) are currently being reviewed by our team. You can accept the configuration above or wait for team confirmation!
                </p>
                {booking.rescheduleNote && (
                  <p className="text-xs text-blue-200/80 italic pt-1">
                    "{booking.rescheduleNote}"
                  </p>
                )}
              </div>
            )}

            {/* Details Card */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Client Name</p>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    <User className="w-4 h-4 text-surface-500" /> {booking.name}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Email Address</p>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    <Mail className="w-4 h-4 text-surface-500" /> {booking.email}
                  </div>
                </div>
                {booking.phone && (
                  <div className="space-y-1">
                    <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Phone Number</p>
                    <div className="flex items-center gap-2 text-surface-100 font-medium">
                      <Phone className="w-4 h-4 text-surface-500" /> {booking.phone}
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Service</p>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    <Briefcase className="w-4 h-4 text-primary-500" /> {booking.service}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Date</p>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    <Calendar className="w-4 h-4 text-primary-500" /> {booking.date}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Time Slot</p>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    <Clock className="w-4 h-4 text-primary-500" /> {booking.time}
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Meeting Format & Location</p>
                    <button
                      type="button"
                      onClick={() => setShowLocationEdit(!showLocationEdit)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer flex items-center gap-1 bg-transparent border-none p-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {showLocationEdit ? 'Hide Location Editor' : 'Edit Meeting Location'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-surface-100 font-medium">
                    {booking.meetingType === 'in_person' ? (
                      <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : booking.meetingType === 'phone' ? (
                      <PhoneCall className="w-4 h-4 text-sky-400 shrink-0" />
                    ) : (
                      <Video className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span>
                      {booking.meetingLocation || (booking.meetingType === 'in_person' ? (brand.address?.full || 'Main Location') : booking.meetingType === 'phone' ? `Direct Phone Call (${booking.phone || 'Provided Number'})` : 'Online Video Room')}
                    </span>
                  </div>

                  {/* Inline Location & Format Quick Editor */}
                  {showLocationEdit && (
                    <div className="mt-3 p-4 bg-surface-950 border border-surface-800 rounded-2xl space-y-3 animate-in fade-in duration-150">
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold text-surface-300 uppercase tracking-wider block">Change Format</label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setMeetingType('in_person');
                              if (!customLocation) setCustomLocation(brand.address?.full || '');
                            }}
                            className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                              meetingType === 'in_person'
                                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                                : 'bg-surface-900 border-surface-800 text-surface-400 hover:border-surface-700'
                            }`}
                          >
                            <Building2 className="w-4 h-4 mb-1 text-emerald-400" />
                            In-Person
                          </button>
                          <button
                            type="button"
                            onClick={() => setMeetingType('phone')}
                            className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                              meetingType === 'phone'
                                ? 'bg-sky-500/15 border-sky-500 text-sky-300'
                                : 'bg-surface-900 border-surface-800 text-surface-400 hover:border-surface-700'
                            }`}
                          >
                            <PhoneCall className="w-4 h-4 mb-1 text-sky-400" />
                            Phone Call
                          </button>
                          <button
                            type="button"
                            onClick={() => setMeetingType('video')}
                            className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                              meetingType === 'video'
                                ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                                : 'bg-surface-900 border-surface-800 text-surface-400 hover:border-surface-700'
                            }`}
                          >
                            <Video className="w-4 h-4 mb-1 text-amber-400" />
                            Video Call
                          </button>
                        </div>
                      </div>

                      {meetingType === 'in_person' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-surface-300 uppercase tracking-wider block">Meeting Location / Physical Address *</label>
                            {brand.address?.full && (
                              <button
                                type="button"
                                onClick={() => setCustomLocation(brand.address.full)}
                                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer bg-transparent border-none p-0"
                              >
                                Fill HQ Address
                              </button>
                            )}
                          </div>
                          <AddressAutocompleteInput
                            value={customLocation}
                            onChange={(e) => setCustomLocation(e.target.value)}
                            onAddressSelect={(parsed) => setCustomLocation(parsed.fullAddress)}
                            placeholder={brand.address?.full || 'Enter address, office, or venue...'}
                            className="w-full bg-surface-900 border border-surface-700 focus:border-emerald-500 rounded-xl py-2 text-xs text-surface-100 focus:outline-none"
                          />
                        </div>
                      )}

                      {meetingType === 'phone' && (
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-surface-300 uppercase tracking-wider block">Phone Number to Call</label>
                          <div className="relative">
                            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
                            <input
                              type="tel"
                              value={newPhone}
                              onChange={(e) => setNewPhone(e.target.value)}
                              placeholder="e.g. +1 555-019-2834"
                              className="w-full bg-surface-900 border border-surface-700 focus:border-sky-500 rounded-xl pl-10 pr-4 py-2 text-xs text-surface-100 focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-800">
                        <button
                          type="button"
                          onClick={() => setShowLocationEdit(false)}
                          className="px-3.5 py-1.5 rounded-xl text-xs bg-surface-800 text-surface-300 hover:bg-surface-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleQuickSaveLocation}
                          disabled={isSavingLocation}
                          className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-surface-950 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-500/10"
                        >
                          {isSavingLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                          Save Location & Update Calendar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {booking.notes && (
                <div className="pt-4 border-t border-surface-800 space-y-1">
                  <p className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Appointment Notes / Terms</p>
                  <p className="text-surface-300 italic text-sm">"{booking.notes}"</p>
                </div>
              )}

              {booking.instructions && (
                <div className="pt-3 border-t border-surface-800 space-y-1">
                  <p className="text-xs text-amber-400 uppercase tracking-wider font-semibold">Instructions from {brand.name}</p>
                  <p className="text-surface-200 text-xs">{booking.instructions}</p>
                </div>
              )}
            </div>

            {/* Actions - only when not cancelled */}
            {booking.status !== 'cancelled' && (
              <div className="space-y-3">
                {/* Format-Specific Action Button */}
                {booking.meetingType === 'video' && (
                  <a
                    href={`/call/${booking.id}?name=${encodeURIComponent(booking.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-surface-950 font-bold px-6 py-3.5 rounded-xl transition-all shadow-lg shadow-amber-500/20 text-base"
                  >
                    <Video className="w-5 h-5" /> Join Live Video Meeting
                  </a>
                )}

                {booking.meetingType === 'in_person' && booking.meetingLocation && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.meetingLocation)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3.5 rounded-xl transition-all shadow-lg shadow-emerald-600/20 text-base"
                  >
                    <MapPin className="w-5 h-5" /> View Meeting Location on Google Maps
                  </a>
                )}

                {booking.meetingType === 'phone' && (
                  <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center gap-2 text-sky-300 font-medium text-sm">
                    <PhoneCall className="w-4 h-4" />
                    <span>Our team will call your phone ({booking.phone || 'provided number'}) directly.</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowReschedule(!showReschedule)}
                  disabled={pageState === 'submitting'}
                  className="w-full flex items-center justify-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-100 font-bold px-6 py-3.5 rounded-xl transition-colors border border-surface-700 disabled:opacity-50"
                >
                  <Edit3 className="w-5 h-5 text-primary-400" />
                  {showReschedule ? 'Hide Change Form' : 'Update Location, Format, Terms or Time'}
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={pageState === 'submitting'}
                  className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold px-6 py-3.5 rounded-xl transition-colors border border-red-500/20 disabled:opacity-50"
                >
                  {pageState === 'submitting' ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <XCircle className="w-5 h-5" />
                  )}
                  Cancel Appointment
                </button>
              </div>
            )}

            {/* Comprehensive Update / Reschedule Form */}
            {showReschedule && (
              <form onSubmit={handleReschedule} className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-7 space-y-5 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 border-b border-surface-800 pb-3">
                  <Edit3 className="w-5 h-5 text-primary-400" />
                  <div>
                    <h3 className="font-bold text-surface-100 text-lg">Update Appointment Details & Terms</h3>
                    <p className="text-xs text-surface-400">Propose new terms, adjust meeting location/format, or select a new date and time.</p>
                  </div>
                </div>

                {/* Preferred Meeting Format Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">
                    Meeting Format *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setMeetingType('in_person')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'in_person'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 shadow-xs'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Building2 className={`w-5 h-5 mb-1.5 ${meetingType === 'in_person' ? 'text-emerald-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">In-Person</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">Physical meeting</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMeetingType('phone')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'phone'
                          ? 'bg-sky-500/15 border-sky-500 text-sky-300 shadow-xs'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <PhoneCall className={`w-5 h-5 mb-1.5 ${meetingType === 'phone' ? 'text-sky-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">Phone Call</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">Direct phone call</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMeetingType('video')}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        meetingType === 'video'
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300 shadow-xs'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Video className={`w-5 h-5 mb-1.5 ${meetingType === 'video' ? 'text-amber-400' : 'text-surface-500'}`} />
                      <div>
                        <span className="text-xs font-bold block text-surface-100">Video Call</span>
                        <span className="text-[10px] text-surface-400 block leading-tight mt-0.5">1-click room</span>
                      </div>
                    </button>
                  </div>

                  {/* Direct Meeting Location Input */}
                  {meetingType === 'in_person' && (
                    <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-surface-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Meeting Location / Physical Address *</span>
                        </label>
                        {brand.address?.full && (
                          <button
                            type="button"
                            onClick={() => setCustomLocation(brand.address.full)}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer bg-transparent border-none p-0 flex items-center gap-1"
                          >
                            <span>Fill HQ Address</span>
                          </button>
                        )}
                      </div>
                      <AddressAutocompleteInput
                        value={customLocation}
                        onChange={(e) => setCustomLocation(e.target.value)}
                        onAddressSelect={(parsed) => setCustomLocation(parsed.fullAddress)}
                        placeholder={brand.address?.full || 'Enter office address, client address, or meeting venue...'}
                        className="w-full bg-surface-900 border border-surface-700 focus:border-emerald-500 rounded-xl py-2.5 text-xs text-surface-100 focus:outline-none"
                        required
                      />
                      {brand.address?.full && (
                        <p className="text-[11px] text-surface-400">
                          HQ: <span className="text-surface-300">{brand.address.full}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Phone number input if phone selected */}
                  {meetingType === 'phone' && (
                    <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-2 text-xs">
                      <label className="block text-xs font-bold text-surface-200 uppercase tracking-wider">
                        Your Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+1 (555) 000-0000"
                        value={newPhone}
                        onChange={e => setNewPhone(e.target.value)}
                        className="w-full bg-surface-900 border border-surface-700 focus:border-sky-500 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none"
                      />
                      <p className="text-[11px] text-surface-400">Our team will call this number directly at your appointment time.</p>
                    </div>
                  )}
                </div>

                {/* Date & Time Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">Preferred Date</label>
                    <input
                      required
                      type="date"
                      value={newDate}
                      onChange={e => setNewDate(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:outline-none focus:border-primary-500 transition-colors [&::-webkit-calendar-picker-indicator]:invert-[0.8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">Preferred Time</label>
                    <input
                      required
                      type="time"
                      value={newTime}
                      onChange={e => setNewTime(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:outline-none focus:border-primary-500 transition-colors [&::-webkit-calendar-picker-indicator]:invert-[0.8]"
                    />
                  </div>
                </div>

                {/* Terms / Notes */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-surface-300 uppercase tracking-wider">
                    Updated Terms, Agenda or Special Requests
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Describe any new project requirements, updated agenda, or reasons for these changes..."
                    value={rescheduleNote}
                    onChange={e => setRescheduleNote(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:outline-none focus:border-primary-500 transition-colors resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={pageState === 'submitting'}
                    className="bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold px-6 py-3 rounded-xl transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer border-none text-xs sm:text-sm"
                  >
                    {pageState === 'submitting' && <Loader2 className="w-4 h-4 animate-spin" />}
                    Submit Update Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReschedule(false)}
                    className="bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-5 py-3 rounded-xl transition-colors border border-surface-700 cursor-pointer text-xs sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
