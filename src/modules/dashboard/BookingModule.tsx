import React, { useState } from 'react';
import { Calendar, CalendarPlus, User, Mail, Phone, Briefcase, Clock, CheckCircle, Search, CalendarCheck, Trash2, XCircle, RefreshCw, Video, Copy, ExternalLink, Sliders, MapPin, Building2, X, PhoneCall } from 'lucide-react';
import { useBookings } from '../../hooks/useBookings';
import { bookingService } from '../../services/bookingService';
import { eventService } from '../../services/eventService';
import { BookingSettingsModal } from '../../components/BookingSettingsModal';
import { openBookingModal } from '../../components/BookingModal';
import { CustomRole } from './SettingsModule';
import { siteConfig } from '../../siteConfig';
import { useDynamicBranding } from '../../hooks/useDynamicBranding';
import { AddressAutocompleteInput } from '../../components/common/AddressAutocompleteInput';
import { BookingStatsView } from '../../views/dashboard/booking/BookingStatsView';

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
  meetingType?: 'in_person' | 'phone' | 'video';
  meetingLocation?: string;
  instructions?: string;
  meetingRoomId?: string;
  meetingUrl?: string;
  proposedDate?: string;
  proposedTime?: string;
  proposedMeetingType?: 'in_person' | 'phone' | 'video';
  proposedMeetingLocation?: string;
  rescheduleNote?: string;
  rescheduleProposedBy?: string;
  timestamp: any;
}

export function BookingModule({ adminRole }: { adminRole: 'owner' | CustomRole | null }) {
  const { bookings, loading } = useBookings();
  const brand = useDynamicBranding();
  const [searchQuery, setSearchQuery] = useState('');
  const [isConfirming, setIsConfirming] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showPastBookings, setShowPastBookings] = useState(false);
  const [rescheduleData, setRescheduleData] = useState<{ id: string; date: string; time: string; note: string } | null>(null);

  // Helper to determine if a booking date is before today (in local timezone)
  const isPastBooking = (bookingDateStr?: string) => {
    if (!bookingDateStr) return false;
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = String(today.getMonth() + 1).padStart(2, '0');
    const todayDay = String(today.getDate()).padStart(2, '0');
    const todayIso = `${todayYear}-${todayMonth}-${todayDay}`;

    let cleanDate = String(bookingDateStr).trim();
    if (cleanDate.includes('T')) {
      cleanDate = cleanDate.split('T')[0];
    }
    const parsed = new Date(cleanDate);
    if (!isNaN(parsed.getTime())) {
      const bYear = parsed.getFullYear();
      const bMonth = String(parsed.getMonth() + 1).padStart(2, '0');
      const bDay = String(parsed.getDate()).padStart(2, '0');
      const bIso = `${bYear}-${bMonth}-${bDay}`;
      return bIso < todayIso;
    }
    return cleanDate < todayIso;
  };

  // Configurable Booking Confirmation Modal State
  const [confirmModalBooking, setConfirmModalBooking] = useState<Booking | null>(null);
  const [confirmMeetingType, setConfirmMeetingType] = useState<'in_person' | 'phone' | 'video'>('in_person');
  const defaultLocation = (brand.address?.full || siteConfig.address?.full || 'Main Location').trim();
  const [confirmLocation, setConfirmLocation] = useState(defaultLocation);
  const [confirmInstructions, setConfirmInstructions] = useState('');

  const openConfirmModal = (booking: Booking) => {
    setConfirmModalBooking(booking);
    const initialType = booking.proposedMeetingType || booking.meetingType || 'in_person';
    setConfirmMeetingType(initialType);
    let initLoc = (booking.proposedMeetingLocation || booking.meetingLocation || '').toString().replace(/undefined/gi, '').trim();
    if (!initLoc || initLoc === 'Main Location' || initLoc === 'Business Location' || initLoc === 'Business Headquarters') {
      if (initialType === 'in_person') initLoc = defaultLocation;
      else if (initialType === 'phone') initLoc = booking.phone ? `Direct Call: ${booking.phone}` : 'Client Phone';
      else initLoc = booking.meetingUrl || `${window.location.origin}/call/${booking.id}`;
    }
    setConfirmLocation(initLoc);
    setConfirmInstructions(booking.instructions || (booking.rescheduleNote ? `Client terms: ${booking.rescheduleNote}` : ''));
  };

  const handleFormatChange = (newType: 'in_person' | 'phone' | 'video') => {
    setConfirmMeetingType(newType);
    if (newType === 'in_person') {
      setConfirmLocation(defaultLocation);
    } else if (newType === 'phone') {
      setConfirmLocation(confirmModalBooking?.phone ? `Direct Call: ${confirmModalBooking.phone}` : 'Client Phone');
    } else {
      setConfirmLocation(confirmModalBooking?.meetingUrl || `${window.location.origin}/call/${confirmModalBooking?.id}`);
    }
  };

  const handleFinalConfirm = async () => {
    if (!confirmModalBooking) return;
    const booking = confirmModalBooking;
    setIsConfirming(booking.id);
    try {
      const bookingToken = booking.token || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2));
      const finalDate = booking.proposedDate || booking.date;
      const finalTime = booking.proposedTime || booking.time;

      const clientName = (
        booking.name ||
        (booking as any).clientName ||
        (booking as any).customerName ||
        [(booking as any).firstName, (booking as any).lastName].filter(Boolean).join(' ') ||
        'Valued Client'
      ).toString().replace(/undefined/gi, '').trim() || 'Valued Client';

      const serviceName = (
        booking.service ||
        (Array.isArray(booking.services) ? booking.services.filter(Boolean).join(', ') : '') ||
        (typeof booking.services === 'string' ? booking.services : '') ||
        'Consultation'
      ).toString().replace(/undefined/gi, '').trim() || 'Consultation';

      let validatedLocation = confirmLocation.trim();
      if (confirmMeetingType === 'in_person' && (!validatedLocation || validatedLocation === 'Main Location' || validatedLocation === 'Business Location' || validatedLocation === 'Business Headquarters')) {
        validatedLocation = defaultLocation;
      }

      const updateData: any = {
        name: clientName,
        service: serviceName,
        services: Array.isArray(booking.services) && booking.services.length > 0 ? booking.services : [serviceName],
        status: 'confirmed',
        confirmedAt: new Date().toISOString(),
        meetingType: confirmMeetingType,
        meetingLocation: validatedLocation,
        instructions: confirmInstructions,
        date: finalDate,
        time: finalTime,
        token: bookingToken,
        proposedDate: null,
        proposedTime: null,
        proposedMeetingType: null,
        proposedMeetingLocation: null,
        rescheduleNote: null,
        rescheduleProposedBy: null,
      };
      if (booking.rescheduleNote) {
        updateData.notes = booking.rescheduleNote;
      }

      // 1. Immediately update status in Firestore so dashboard updates in real-time
      await bookingService.updateBooking(booking.id, updateData);

      // 2. Dispatch confirmation email & calendar invite with a timeout to prevent hanging
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9000);
        const res = await fetch('/api/booking-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking: {
              ...booking,
              name: clientName,
              service: serviceName,
              services: [serviceName],
              token: bookingToken,
              date: finalDate,
              time: finalTime,
              meetingType: confirmMeetingType,
              meetingLocation: validatedLocation,
              instructions: confirmInstructions,
            },
            meetingType: confirmMeetingType,
            meetingLocation: validatedLocation,
            instructions: confirmInstructions
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.eventId) {
            await bookingService.updateBooking(booking.id, {
              googleCalendarEventId: data.eventId
            });
          }
        }
      } catch (emailErr) {
        console.warn("Email dispatch notice (status is already confirmed in database):", emailErr);
      }

      alert(`Booking confirmed! The appointment for ${booking.name} is now confirmed.`);
      setConfirmModalBooking(null);
    } catch (err: any) {
      console.error("Confirmation error:", err);
      alert(err.message || 'Error confirming booking.');
    } finally {
      setIsConfirming(null);
    }
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (window.confirm("Are you sure you want to cancel this booking?")) {
      try {
        // 1. Immediately mark cancelled in Firestore
        await bookingService.updateBooking(booking.id, {
          status: 'cancelled',
          cancelledAt: new Date().toISOString()
        });

        // 2. Send cancellation email with timeout
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 9000);
          await fetch('/api/booking-cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ booking }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
        } catch (mailErr) {
          console.warn("Cancellation notification notice:", mailErr);
        }

        alert('Booking cancelled successfully.');
      } catch (err: any) {
        console.error("Cancellation error:", err);
        alert(err.message || 'Error cancelling booking.');
      }
    }
  };

  const handleAdminReschedule = async (booking: Booking) => {
    if (!rescheduleData) return;
    try {
      // 1. Immediately update status in Firestore
      await bookingService.updateBooking(booking.id, {
        date: rescheduleData.date,
        time: rescheduleData.time,
        status: 'reschedule_requested',
        rescheduleNote: rescheduleData.note
      });

      // 2. Dispatch reschedule proposal email with timeout
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9000);
        await fetch('/api/booking-reschedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            booking, 
            newDate: rescheduleData.date, 
            newTime: rescheduleData.time, 
            note: rescheduleData.note, 
            proposer: 'owner' 
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
      } catch (mailErr) {
        console.warn("Reschedule notification notice:", mailErr);
      }

      alert('Reschedule requested successfully.');
      setRescheduleData(null);
    } catch (err: any) {
      console.error("Reschedule error:", err);
      alert(err.message || 'Error requesting reschedule.');
    }
  };

  const handleConvertToEvent = async (booking: Booking) => {
    if (window.confirm("Convert this booking into a public event? This will create a draft in your Events tab.")) {
      try {
        let dateParts = (booking.date || '').split('-');
        if (dateParts.length !== 3 || dateParts.some(p => isNaN(Number(p)))) {
          const d = new Date(booking.date);
          if (!isNaN(d.getTime())) {
            dateParts = [String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')];
          } else {
            const tomorrow = new Date(Date.now() + 86400000);
            dateParts = [String(tomorrow.getFullYear()), String(tomorrow.getMonth() + 1).padStart(2, '0'), String(tomorrow.getDate()).padStart(2, '0')];
          }
        }
        const [year, month, day] = dateParts.map(Number);
        let [hour, minute] = (booking.time || '13:00').replace(/[^0-9:]/g, '').split(':').map(Number);
        if (isNaN(hour)) hour = 13;
        if (isNaN(minute)) minute = 0;
        const eventDate = new Date(year, (month || 1) - 1, day || 1, hour, minute);
        
        await bookingService.updateBooking(booking.id, {
          status: 'confirmed'
        });

        // Add to events collection
        await eventService.addEvent({
          title: `Booking: ${booking.service} with ${booking.name}`,
          description: `Booking Notes: ${booking.notes || 'None'}`,
          date: eventDate,
          location: 'TBD',
          capacity: 1,
          ticketsSold: 1,
          price: 0,
          coverImageUrl: '',
          status: 'draft',
          createdAt: new Date().toISOString()
        });

        alert("Successfully converted to an Event! Check your Events tab.");
      } catch (err) {
        console.error(err);
        alert("Failed to convert to event.");
      }
    }
  };

  const generateGoogleCalendarLink = (booking: Booking) => {
    try {
      let dateParts = (booking.date || '').split('-');
      if (dateParts.length !== 3 || dateParts.some(p => isNaN(Number(p)))) {
        const d = new Date(booking.date);
        if (!isNaN(d.getTime())) {
          dateParts = [String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')];
        } else {
          const tomorrow = new Date(Date.now() + 86400000);
          dateParts = [String(tomorrow.getFullYear()), String(tomorrow.getMonth() + 1).padStart(2, '0'), String(tomorrow.getDate()).padStart(2, '0')];
        }
      }
      const [year, month, day] = dateParts.map(Number);
      let [hour, minute] = (booking.time || '13:00').replace(/[^0-9:]/g, '').split(':').map(Number);
      if (isNaN(hour)) hour = 13;
      if (isNaN(minute)) minute = 0;
      if ((booking.time || '').toLowerCase().includes('pm') && hour < 12) hour += 12;
      if ((booking.time || '').toLowerCase().includes('am') && hour === 12) hour = 0;
      
      // Create Date objects (local time)
      const startDate = new Date(year, (month || 1) - 1, day || 1, hour, minute);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // 1 hour duration
      
      // Format to YYYYMMDDTHHMMSSZ (UTC) for Google Calendar
      const formatToUTC = (date: Date) => {
        return isNaN(date.getTime()) ? '' : date.toISOString().replace(/-|:|\.\d\d\d/g, '');
      };
      
      const startStr = formatToUTC(startDate);
      const endStr = formatToUTC(endDate);
      
      const text = encodeURIComponent(`${booking.service} with ${booking.name}`);
      const resolvedLoc = booking.meetingLocation || (booking.meetingType === 'in_person' ? (brand.address?.full || siteConfig.address?.full || '60 Franklin Street, East Orange, NJ 07017') : booking.meetingType === 'phone' ? `Direct Phone Call (${booking.phone || 'Provided Number'})` : 'Live Video Call Room');
      const details = encodeURIComponent(`Email: ${booking.email}\nPhone: ${booking.phone || 'N/A'}\nFormat / Location: ${resolvedLoc}\nNotes: ${booking.notes || 'None'}`);
      const loc = encodeURIComponent(resolvedLoc);
      
      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${startStr}/${endStr}&details=${details}&location=${loc}`;
    } catch (e) {
      console.warn('Calendar link warning:', e);
      return `https://calendar.google.com/calendar`;
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to completely delete this booking request?")) {
      try {
        await bookingService.deleteBooking(id);
      } catch (err) {
        console.error("Error deleting booking:", err);
        alert("Failed to delete booking.");
      }
    }
  };

  const formatBookingTimestamp = (b: any) => {
    const ts = b.timestamp || b.createdAt;
    if (!ts) return b.date ? `${b.date} ${b.time || ''}`.trim() : 'Recently';
    if (typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleString();
    }
    if (ts.seconds) {
      return new Date(ts.seconds * 1000).toLocaleString();
    }
    if (ts instanceof Date) {
      return ts.toLocaleString();
    }
    if (typeof ts === 'string' || typeof ts === 'number') {
      const d = new Date(ts);
      return isNaN(d.getTime()) ? 'Recently' : d.toLocaleString();
    }
    return 'Recently';
  };

  const pastBookingsCount = bookings.filter(b => isPastBooking(b.date)).length;
  const upcomingBookingsCount = bookings.length - pastBookingsCount;

  const filteredBookings = bookings.filter(b => {
    // Hide bookings dated before today unless user toggles them visible
    if (!showPastBookings && isPastBooking(b.date)) {
      return false;
    }
    const q = searchQuery.toLowerCase();
    const name = (b.name || '').toLowerCase();
    const email = (b.email || '').toLowerCase();
    const service = (b.service || (Array.isArray(b.services) ? b.services.join(', ') : '')).toLowerCase();
    return name.includes(q) || email.includes(q) || service.includes(q);
  });

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-bold text-surface-100 mb-2">Booking Manager</h2>
            <p className="text-surface-400">Review incoming requests, manage appointments, and configure booking rules.</p>
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-500" />
              <input 
                type="text" 
                placeholder="Search bookings..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => openBookingModal()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-sm shadow-lg shadow-primary-500/20 transition-all shrink-0 cursor-pointer"
              title="Schedule an appointment or send a calendar invitation"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>+ Schedule / Invite Client</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 font-semibold text-sm border border-surface-800 transition-all shrink-0 shadow-sm"
              title="Configure Booking Engine (Services, Free/Paid Pricing, Hours, Policy)"
            >
              <Sliders className="w-4 h-4 text-surface-400" />
              <span>Booking Settings</span>
            </button>
          </div>
        </div>

        {/* Decoupled Sovereign Visual Component: BookingStatsView (protected from upstream overwrites) */}
        <BookingStatsView
          totalBookings={bookings.length}
          pendingBookings={bookings.filter(b => b.status === 'pending').length}
          confirmedBookings={bookings.filter(b => b.status === 'confirmed').length}
          rescheduledBookings={bookings.filter(b => b.status === 'reschedule_requested').length}
        />

        {/* Bookings List Header & Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-surface-200">
              {showPastBookings ? 'All Appointments' : 'Today & Upcoming Appointments'}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-surface-900 border border-surface-800 text-surface-400 font-mono">
              {filteredBookings.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPastBookings(!showPastBookings)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                showPastBookings 
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20' 
                  : 'bg-surface-900 text-surface-300 hover:text-surface-100 border-surface-800 hover:border-surface-700'
              }`}
              title={showPastBookings ? 'Hide past bookings before today' : 'Show past bookings before today'}
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{showPastBookings ? 'Viewing All History' : 'Viewing Upcoming Only'}</span>
              {pastBookingsCount > 0 && !showPastBookings && (
                <span className="px-1.5 py-0.5 rounded-md bg-surface-800 text-[10px] text-surface-400 font-mono">
                  {pastBookingsCount} past hidden
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Bookings List */}
        <div className="space-y-4">
          {loading ? (
            <div className="flex justify-center items-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="text-center py-20 bg-surface-900 border border-surface-800 rounded-3xl space-y-3">
              <CalendarCheck className="w-16 h-16 mx-auto text-surface-600 mb-2" />
              <p className="text-surface-300 font-semibold">No appointments found.</p>
              {!showPastBookings && pastBookingsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPastBookings(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-xs font-bold text-amber-400 border border-surface-700 transition-colors cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Show {pastBookingsCount} past booking{pastBookingsCount === 1 ? '' : 's'}</span>
                </button>
              )}
            </div>
          ) : (
            filteredBookings.map((booking) => (
              <div key={booking.id} className="flex flex-col gap-4">
                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between gap-6 hover:border-surface-700 transition-colors">
                  
                  <div className="space-y-4 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        booking.status === 'confirmed' ? 'bg-green-500/10 text-green-400' : 
                        booking.status === 'cancelled' ? 'bg-red-500/10 text-red-400' : 
                        booking.status === 'reschedule_requested' ? 'bg-blue-500/10 text-blue-400' : 
                        'bg-amber-500/10 text-amber-400'
                      }`}>
                        {booking.status.replace('_', ' ')}
                      </span>
                      {booking.meetingType && (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${
                          booking.meetingType === 'in_person' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                          booking.meetingType === 'phone' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                          'bg-amber-500/10 text-amber-400 border-amber-500/30'
                        }`}>
                          {booking.meetingType === 'in_person' && <><Building2 className="w-3.5 h-3.5" /> In-Person</>}
                          {booking.meetingType === 'phone' && <><PhoneCall className="w-3.5 h-3.5" /> Phone Call</>}
                          {booking.meetingType === 'video' && <><Video className="w-3.5 h-3.5" /> Video Meeting</>}
                        </span>
                      )}
                      <span className="text-surface-400 text-sm">
                        Requested {formatBookingTimestamp(booking)}
                      </span>
                    </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-surface-100 font-bold text-lg">
                        <User className="w-5 h-5 text-surface-500" /> {booking.name}
                      </div>
                      <div className="flex items-center gap-2 text-surface-300 text-sm">
                        <Mail className="w-4 h-4 text-surface-500" /> {booking.email}
                      </div>
                      {booking.phone && (
                        <div className="flex items-center gap-2 text-surface-300 text-sm">
                          <Phone className="w-4 h-4 text-surface-500" /> {booking.phone}
                        </div>
                      )}
                    </div>
                    
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-surface-100 font-semibold">
                          <Briefcase className="w-5 h-5 text-primary-500 shrink-0" />
                          <span className="truncate">{booking.service || (Array.isArray(booking.services) ? booking.services.join(', ') : 'Consultation')}</span>
                        </div>
                      <div className="flex items-center gap-2 text-surface-300 text-sm">
                        <Calendar className="w-4 h-4 text-primary-500" /> {booking.date}
                      </div>
                      <div className="flex items-center gap-2 text-surface-300 text-sm">
                        <Clock className="w-4 h-4 text-primary-500" /> {booking.time}
                      </div>
                      {booking.meetingLocation && (
                        <div className="flex items-center gap-2 text-surface-300 text-xs pt-1">
                          <MapPin className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                          <span className="truncate text-surface-200">{booking.meetingLocation}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {booking.instructions && (
                    <div className="bg-surface-950 p-3 rounded-xl text-xs text-primary-300 border border-primary-500/20">
                      <strong>Client Instructions:</strong> {booking.instructions}
                    </div>
                  )}

                  {booking.notes && (
                    <div className="bg-surface-950 p-4 rounded-xl text-sm text-surface-300 italic border border-surface-800">
                      "{booking.notes}"
                    </div>
                  )}

                  {booking.status === 'reschedule_requested' && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 text-xs space-y-1.5 animate-in fade-in">
                      <div className="flex items-center gap-1.5 font-bold text-blue-300">
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Client Requested Changes / New Terms:</span>
                      </div>
                      {booking.proposedDate && (
                        <p className="text-surface-200">
                          <strong className="text-surface-400">Proposed Date & Time:</strong> {booking.proposedDate} at {booking.proposedTime}
                        </p>
                      )}
                      {booking.proposedMeetingType && (
                        <p className="text-surface-200">
                          <strong className="text-surface-400">Proposed Format:</strong>{' '}
                          <span className="font-semibold text-blue-200">
                            {booking.proposedMeetingType === 'in_person' ? '🏢 In-Person' : booking.proposedMeetingType === 'phone' ? '📞 Phone Call' : '🎥 Video Call'}
                          </span>
                          {booking.proposedMeetingLocation && ` (${booking.proposedMeetingLocation})`}
                        </p>
                      )}
                      {booking.rescheduleNote && (
                        <p className="text-amber-200 italic pt-0.5">
                          "{booking.rescheduleNote}"
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex flex-col md:items-end gap-3 justify-between w-full md:w-auto">
                  {booking.status === 'pending' ? (
                    <div className="flex flex-col gap-2 w-full">
                      <button
                        onClick={() => openConfirmModal(booking)}
                        disabled={isConfirming === booking.id}
                        className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold px-6 py-3 rounded-xl transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isConfirming === booking.id ? (
                          <div className="w-5 h-5 border-2 border-surface-900 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <><CheckCircle className="w-5 h-5" /> Confirm Appointment</>
                        )}
                      </button>
                      <button
                        onClick={() => handleConvertToEvent(booking)}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm border border-surface-700"
                      >
                        <CalendarCheck className="w-4 h-4" /> Convert to Event
                      </button>
                    </div>
                  ) : booking.status === 'reschedule_requested' ? (
                    <div className="flex flex-col gap-2 w-full">
                      <button
                        onClick={() => openConfirmModal(booking)}
                        disabled={isConfirming === booking.id}
                        className="w-full bg-blue-500 hover:bg-blue-400 text-surface-900 font-bold px-6 py-3 rounded-xl transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isConfirming === booking.id ? (
                          <div className="w-5 h-5 border-2 border-surface-900 border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <><CheckCircle className="w-5 h-5" /> Approve & Confirm</>
                        )}
                      </button>
                      <button
                        onClick={() => handleCancelBooking(booking)}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm border border-surface-700"
                      >
                        <XCircle className="w-4 h-4" /> Cancel Booking
                      </button>
                    </div>
                  ) : booking.status === 'confirmed' ? (
                    <div className="flex flex-col gap-2 w-full">
                      <div className="text-green-400 font-bold flex items-center justify-center gap-2 px-6 py-2.5 bg-green-500/10 rounded-xl border border-green-500/20 w-full text-sm">
                        <CheckCircle className="w-4 h-4" /> Confirmed
                      </div>

                      {booking.meetingType === 'video' ? (
                        <a
                          href={booking.meetingUrl || `/call/${booking.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-surface-950 rounded-xl transition-all shadow-md shadow-amber-500/10 w-full"
                        >
                          <Video className="w-3.5 h-3.5" /> Join Video Call
                        </a>
                      ) : booking.meetingType === 'in_person' ? (
                        <a
                          href={`https://maps.google.com/?q=${encodeURIComponent(booking.meetingLocation || defaultLocation)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-xl transition-all w-full"
                        >
                          <MapPin className="w-3.5 h-3.5" /> View on Google Maps
                        </a>
                      ) : booking.phone ? (
                        <a
                          href={`tel:${booking.phone}`}
                          className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 rounded-xl transition-all w-full"
                        >
                          <PhoneCall className="w-3.5 h-3.5" /> Call Client ({booking.phone})
                        </a>
                      ) : null}

                      <a
                        href={generateGoogleCalendarLink(booking)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl transition-colors border border-surface-700 w-full"
                      >
                        <Calendar className="w-3.5 h-3.5" /> Add to My G-Cal
                      </a>
                      <button
                        onClick={() => openConfirmModal(booking)}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs border border-surface-700"
                        title="Change meeting format or instructions"
                      >
                        <Sliders className="w-3.5 h-3.5 text-primary-400" /> Edit Format / Location
                      </button>
                      <button
                        onClick={() => handleConvertToEvent(booking)}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs border border-surface-700"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" /> Convert to Event
                      </button>
                      <button
                        onClick={() => setRescheduleData({ id: booking.id, date: booking.date, time: booking.time, note: '' })}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs border border-surface-700"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Reschedule
                      </button>
                      <button
                        onClick={() => handleCancelBooking(booking)}
                        className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs border border-red-500/20"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Booking
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 w-full">
                      <div className="text-red-400 font-bold flex items-center justify-center gap-2 px-6 py-3 bg-red-500/10 rounded-xl border border-red-500/20 w-full">
                        <XCircle className="w-5 h-5" /> Cancelled
                      </div>
                    </div>
                  )}

                  {(adminRole === 'owner' || (typeof adminRole !== 'string' && adminRole?.permissions?.canDeleteBookings)) && (
                    <button
                      onClick={() => handleDelete(booking.id)}
                      className="flex items-center gap-2 text-surface-500 hover:text-red-400 transition-colors text-sm font-medium p-2 mt-auto"
                    >
                      <Trash2 className="w-4 h-4" /> Delete Booking
                    </button>
                  )}
                </div>

              </div>
              {rescheduleData?.id === booking.id && (
                <div className="bg-surface-950 p-6 rounded-2xl border border-surface-800 space-y-4">
                  <h4 className="font-bold text-surface-100 flex items-center gap-2">
                    <RefreshCw className="w-5 h-5 text-primary-500" /> Propose Reschedule
                  </h4>
                  <p className="text-sm text-surface-400">Propose a new date and time for this booking. The user will receive an email and can confirm.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-surface-400 uppercase tracking-wider">New Date</label>
                      <input 
                        type="date" 
                        className="w-full bg-surface-900 border border-surface-800 rounded-xl p-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" 
                        value={rescheduleData.date} 
                        onChange={e => setRescheduleData({...rescheduleData, date: e.target.value})} 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-surface-400 uppercase tracking-wider">New Time</label>
                      <input 
                        type="time" 
                        className="w-full bg-surface-900 border border-surface-800 rounded-xl p-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors" 
                        value={rescheduleData.time} 
                        onChange={e => setRescheduleData({...rescheduleData, time: e.target.value})} 
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-surface-400 uppercase tracking-wider">Note for Client (Optional)</label>
                    <textarea 
                      placeholder="Why are you rescheduling? (e.g. Schedule conflict...)" 
                      className="w-full bg-surface-900 border border-surface-800 rounded-xl p-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors resize-none" 
                      rows={2}
                      value={rescheduleData.note} 
                      onChange={e => setRescheduleData({...rescheduleData, note: e.target.value})} 
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button 
                      onClick={() => handleAdminReschedule(booking)} 
                      className="bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold px-6 py-2.5 rounded-xl transition-colors shadow-lg shadow-primary-500/20"
                    >
                      Send Request
                    </button>
                    <button 
                      onClick={() => setRescheduleData(null)} 
                      className="bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium px-6 py-2.5 rounded-xl transition-colors border border-surface-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              </div>
            ))
          )}
        </div>
      </div>

      <BookingSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Configurable Booking Confirmation Modal */}
      {confirmModalBooking && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 w-full max-w-xl shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-surface-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                  <CheckCircle className="w-6 h-6 text-primary-400" />
                  Confirm Appointment
                </h3>
                <p className="text-xs text-surface-400 mt-1">
                  Configure meeting format, location, and client instructions. An official email with an attached <code>.ics</code> calendar invite will be dispatched.
                </p>
              </div>
              <button
                onClick={() => setConfirmModalBooking(null)}
                className="text-surface-400 hover:text-white p-1 rounded-lg hover:bg-surface-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Client & Booking Summary */}
            <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800 space-y-2 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-surface-100 text-sm flex items-center gap-1.5">
                  <User className="w-4 h-4 text-primary-400" /> {confirmModalBooking.name}
                </span>
                <span className="text-surface-400 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> {confirmModalBooking.email}
                </span>
                {confirmModalBooking.phone && (
                  <span className="text-surface-400 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {confirmModalBooking.phone}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-surface-300 pt-1 border-t border-surface-900 flex-wrap gap-2">
                <span className="font-medium text-primary-300">
                  {confirmModalBooking.service || 'Consultation'}
                </span>
                <span className="flex items-center gap-2">
                  <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-primary-400" /> {confirmModalBooking.date}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-primary-400" /> {confirmModalBooking.time}</span>
                </span>
              </div>
              {confirmModalBooking.notes && (
                <p className="text-surface-400 italic pt-1 border-t border-surface-900">
                  "{confirmModalBooking.notes}"
                </p>
              )}
            </div>

            {/* Meeting Format Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-surface-300 uppercase tracking-wider block">
                Select Meeting Format
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFormatChange('in_person')}
                  className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    confirmMeetingType === 'in_person'
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 ring-2 ring-emerald-500/20'
                      : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  <Building2 className={`w-5 h-5 mb-2 ${confirmMeetingType === 'in_person' ? 'text-emerald-400' : 'text-surface-500'}`} />
                  <div>
                    <p className="text-xs font-bold text-surface-100">In-Person</p>
                    <p className="text-[10px] text-surface-400 mt-0.5">Physical office or store</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleFormatChange('phone')}
                  className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    confirmMeetingType === 'phone'
                      ? 'bg-sky-500/15 border-sky-500 text-sky-200 ring-2 ring-sky-500/20'
                      : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  <PhoneCall className={`w-5 h-5 mb-2 ${confirmMeetingType === 'phone' ? 'text-sky-400' : 'text-surface-500'}`} />
                  <div>
                    <p className="text-xs font-bold text-surface-100">Phone Call</p>
                    <p className="text-[10px] text-surface-400 mt-0.5">Direct phone call</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleFormatChange('video')}
                  className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    confirmMeetingType === 'video'
                      ? 'bg-amber-500/15 border-amber-500 text-amber-200 ring-2 ring-amber-500/20'
                      : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                  }`}
                >
                  <Video className={`w-5 h-5 mb-2 ${confirmMeetingType === 'video' ? 'text-amber-400' : 'text-surface-500'}`} />
                  <div>
                    <p className="text-xs font-bold text-surface-100">Video Call</p>
                    <p className="text-[10px] text-surface-400 mt-0.5">1-click WebRTC room</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Location / Meeting Link Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-surface-300 uppercase tracking-wider block">
                  {confirmMeetingType === 'in_person' ? 'Physical Meeting Address' : confirmMeetingType === 'phone' ? 'Phone Number to Call' : 'Video Room URL'}
                </label>
                {confirmMeetingType === 'in_person' && (
                  <div className="flex items-center gap-2">
                    {(brand.address?.full || siteConfig.address?.full) && (
                      <button
                        type="button"
                        onClick={() => setConfirmLocation(brand.address?.full || siteConfig.address?.full || '')}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer bg-transparent border-none p-0 flex items-center gap-1"
                      >
                        Fill HQ Address
                      </button>
                    )}
                    {confirmModalBooking.meetingLocation && confirmModalBooking.meetingLocation !== (brand.address?.full || siteConfig.address?.full) && (
                      <button
                        type="button"
                        onClick={() => setConfirmLocation(confirmModalBooking.meetingLocation || '')}
                        className="text-[11px] text-sky-400 hover:text-sky-300 font-medium cursor-pointer bg-transparent border-none p-0 flex items-center gap-1"
                      >
                        Fill Client Location
                      </button>
                    )}
                  </div>
                )}
              </div>
              {confirmMeetingType === 'in_person' ? (
                <AddressAutocompleteInput
                  value={confirmLocation}
                  onChange={(e) => setConfirmLocation(e.target.value)}
                  onAddressSelect={(parsed) => setConfirmLocation(parsed.fullAddress)}
                  placeholder={brand.address?.full || siteConfig.address?.full || 'e.g. 123 Business Way, Suite 100'}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl py-2.5 text-surface-100 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                />
              ) : (
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
                  <input
                    type="text"
                    value={confirmLocation}
                    onChange={(e) => setConfirmLocation(e.target.value)}
                    placeholder={
                      confirmMeetingType === 'phone'
                        ? 'e.g. +1 555-019-2834'
                        : 'https://domain.com/call/room'
                    }
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                  />
                </div>
              )}
            </div>

            {/* Client Instructions Textarea */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-surface-300 uppercase tracking-wider block">
                Special Instructions for Client (Optional)
              </label>
              <textarea
                value={confirmInstructions}
                onChange={(e) => setConfirmInstructions(e.target.value)}
                placeholder={
                  confirmMeetingType === 'in_person'
                    ? 'e.g. Free parking in rear lot. Buzz suite 71 on arrival.'
                    : confirmMeetingType === 'phone'
                    ? 'e.g. Please be at a quiet location with your project notes ready.'
                    : 'e.g. Please use Chrome or Safari and test your microphone beforehand.'
                }
                rows={2}
                className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-surface-100 text-sm focus:outline-none focus:border-primary-500 transition-colors resize-none"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-800">
              <button
                type="button"
                onClick={() => setConfirmModalBooking(null)}
                className="px-5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFinalConfirm}
                disabled={isConfirming === confirmModalBooking.id}
                className="px-6 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-sm transition-colors shadow-lg shadow-primary-500/20 flex items-center gap-2 disabled:opacity-50"
              >
                {isConfirming === confirmModalBooking.id ? (
                  <div className="w-4 h-4 border-2 border-surface-950 border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                <span>Confirm & Send Official Invite</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
