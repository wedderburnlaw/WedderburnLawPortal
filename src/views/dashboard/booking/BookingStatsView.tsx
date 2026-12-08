import React from 'react';
import { CalendarCheck, Clock, CheckCircle, Calendar } from 'lucide-react';

export interface BookingStatsViewProps {
  totalBookings: number;
  pendingBookings: number;
  confirmedBookings: number;
  rescheduledBookings: number;
}

/**
 * BookingStatsView
 * Sovereign visual component for the 4-card Booking metrics suite.
 * Located in src/views/dashboard/booking/ and protected from upstream overwrites.
 */
export function BookingStatsView({
  totalBookings,
  pendingBookings,
  confirmedBookings,
  rescheduledBookings,
}: BookingStatsViewProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Total Bookings</span>
          <div className="w-7 h-7 rounded-xl bg-primary-500/10 text-primary-400 flex items-center justify-center shrink-0">
            <Calendar className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg sm:text-2xl font-black text-white mt-1">{totalBookings}</p>
        <p className="text-[11px] text-surface-500 mt-0.5 font-medium">All appointments</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Pending Action</span>
          <div className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg sm:text-2xl font-black text-amber-400 mt-1">{pendingBookings}</p>
        <p className="text-[11px] text-amber-400/70 mt-0.5 font-medium">Requires confirmation</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Confirmed</span>
          <div className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg sm:text-2xl font-black text-emerald-400 mt-1">{confirmedBookings}</p>
        <p className="text-[11px] text-emerald-400/70 mt-0.5 font-medium">Active & scheduled</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <span className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Rescheduled</span>
          <div className="w-7 h-7 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0">
            <CalendarCheck className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-lg sm:text-2xl font-black text-sky-400 mt-1">{rescheduledBookings}</p>
        <p className="text-[11px] text-sky-400/70 mt-0.5 font-medium">Time proposed</p>
      </div>
    </div>
  );
}
