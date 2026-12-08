import React from 'react';
import { ArrowLeft, Sliders } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BookingHeaderViewProps {
  title?: string;
  subtitle?: string;
  backTo?: string;
  isAdmin?: boolean;
  onOpenSettings?: () => void;
}

export function BookingHeaderView({
  title = "Book an Appointment",
  subtitle = "Select your service, date, and preferred time. Both you and our team will receive instant confirmation.",
  backTo = "/",
  isAdmin = false,
  onOpenSettings,
}: BookingHeaderViewProps) {
  return (
    <>
      <header className="bg-surface-900/80 border-b border-surface-800 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link
            to={backTo}
            className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium text-sm">Back</span>
          </Link>
          <h1 className="text-lg font-bold font-serif tracking-widest text-primary-400 uppercase">
            {title}
          </h1>
          <div>
            {isAdmin && onOpenSettings ? (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-bold transition-all cursor-pointer shadow-xs"
                title="Configure Booking Engine"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            ) : (
              <div className="w-12"></div>
            )}
          </div>
        </div>
      </header>

      <div className="text-center mb-6 mt-8 sm:mt-12 px-4">
        <h2 className="text-2xl sm:text-3xl font-bold text-surface-50 mb-2">
          Schedule a Meeting
        </h2>
        <p className="text-surface-400 text-sm max-w-lg mx-auto">
          {subtitle}
        </p>
      </div>
    </>
  );
}
