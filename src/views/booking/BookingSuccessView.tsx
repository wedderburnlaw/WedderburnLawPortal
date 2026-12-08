import React from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GuestAccountCallToAction } from '../../components/GuestAccountCallToAction';

interface BookingSuccessViewProps {
  booking: {
    name: string;
    email: string;
    date: string;
    time: string;
    service: string;
    price?: number;
    paymentStatus?: string;
    meetingType?: 'in_person' | 'phone' | 'video';
    meetingLocation?: string;
  };
  currentUser: any;
  onReturnHome?: () => void;
}

export function BookingSuccessView({
  booking,
  currentUser,
  onReturnHome
}: BookingSuccessViewProps) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4 text-center">
      <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border-2 border-slate-200 text-center space-y-4 animate-fadeIn">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div>
          <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2">
            Request Sent
          </span>
          <h1 className="text-2xl font-display font-bold text-slate-900 leading-tight">
            Thank You{booking.name ? `, ${booking.name}` : ''}!
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-xs mx-auto leading-relaxed">
            Your appointment request for <strong>{booking.date}</strong> at{' '}
            <strong>{booking.time}</strong> has been received.
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-700 text-left space-y-1.5">
          <p className="flex items-center gap-1.5">
            <strong>Format:</strong>
            <span className="px-2 py-0.5 rounded-full font-bold text-[11px] bg-slate-200 text-slate-800">
              {booking.meetingType === 'in_person'
                ? '🏢 In-Person'
                : booking.meetingType === 'phone'
                  ? '📞 Phone Call'
                  : '🎥 Video Call'}
            </span>
          </p>
          {booking.meetingLocation && (
            <p className="text-slate-600 text-[11px] leading-relaxed">
              <strong>Location / Details:</strong> {booking.meetingLocation}
            </p>
          )}
        </div>

        <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-3 text-center">
          <p className="text-xs font-semibold text-blue-700 flex items-center justify-center gap-1.5">
            <Mail className="w-4 h-4 shrink-0 text-blue-600" />
            Check your email for your tentative calendar invite (.ics). We will review and confirm shortly!
          </p>
        </div>

        <GuestAccountCallToAction
          email={booking.email}
          name={booking.name}
          variant="card"
          className="text-left"
        />

        <div className="pt-2">
          <button
            onClick={onReturnHome || (() => navigate('/'))}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border-none"
          >
            Return Home
          </button>
        </div>
      </div>
    </div>
  );
}
