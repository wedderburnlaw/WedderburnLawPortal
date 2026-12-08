import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShieldCheck, 
  UserPlus, 
  LogIn, 
  Calendar, 
  FileText, 
  Bell, 
  Zap, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { useGuestAccountDetection } from '../hooks/useGuestAccountDetection';

export interface GuestAccountCallToActionProps {
  email?: string;
  name?: string;
  returnTo?: string;
  variant?: 'card' | 'banner' | 'compact';
  className?: string;
  onAction?: () => void;
  title?: string;
}

export function GuestAccountCallToAction({
  email,
  name,
  returnTo,
  variant = 'card',
  className = '',
  onAction,
  title
}: GuestAccountCallToActionProps) {
  const navigate = useNavigate();
  const brand = useDynamicBranding();
  const detection = useGuestAccountDetection(email);
  const [isExpanded, setIsExpanded] = useState(variant === 'card');

  const cleanEmail = (email || '').trim().toLowerCase();
  const destinationReturnTo = returnTo || (typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : '/portal');
  const brandName = brand.name || brand.companyName || 'our team';

  // Logical benefits for why creating an account is strictly superior to guest links
  const logicalReasons = [
    {
      icon: Calendar,
      title: 'Unified Sovereign Dashboard',
      description: 'Access all your past and upcoming consultations in one place without hunting for temporary email links.'
    },
    {
      icon: Zap,
      title: '1-Click Self-Service Control',
      description: 'Reschedule dates, adjust meeting formats (In-Person, Phone, Video), and update details instantly.'
    },
    {
      icon: FileText,
      title: 'Centralized Invoices & Files',
      description: 'Download receipts, view proposals, sign estimates, and access shared project documents anytime.'
    },
    {
      icon: Bell,
      title: 'Real-time Alerts & Calendar Sync',
      description: 'Receive immediate status updates, direct .ics calendar attachments, and automated reminders.'
    }
  ];

  const handleNavigateToRegister = () => {
    if (onAction) onAction();
    const query = new URLSearchParams({
      mode: 'register',
      returnTo: destinationReturnTo
    });
    if (cleanEmail) query.set('email', cleanEmail);
    if (name) query.set('name', name);
    navigate(`/portal/login?${query.toString()}`);
  };

  const handleNavigateToLogin = () => {
    if (onAction) onAction();
    const query = new URLSearchParams({
      mode: 'email',
      returnTo: destinationReturnTo
    });
    if (cleanEmail) query.set('email', cleanEmail);
    navigate(`/portal/login?${query.toString()}`);
  };

  const handleNavigateToPortal = () => {
    if (onAction) onAction();
    navigate('/portal');
  };

  // 1. Authenticated as the account owner
  if (detection.isAuthenticated && detection.isAccountOwner) {
    return (
      <div className={`bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3.5 sm:p-4 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Verified Account Active
              </span>
              <span className="text-[11px] px-2 py-0.5 bg-emerald-200/60 text-emerald-900 rounded-full font-medium">
                {detection.currentUser?.email}
              </span>
            </div>
            <p className="text-[11px] text-emerald-700 mt-0.5">
              All bookings, files, and interactions are linked directly to your sovereign dashboard.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleNavigateToPortal}
          className="w-full sm:w-auto px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-1.5 cursor-pointer border-none shadow-xs"
        >
          <span>Open Portal</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // 2. Client has an account registered under this email, but is interacting as an unauthenticated guest
  if (detection.hasRegisteredAccount) {
    if (variant === 'banner') {
      return (
        <div className={`bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs ${className}`}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <LogIn className="w-4 h-4" />
            </div>
            <p className="text-xs text-amber-900 leading-snug">
              <strong>Account detected for {cleanEmail}.</strong> Sign in to sync this appointment and unlock full sovereign portal management.
            </p>
          </div>
          <button
            type="button"
            onClick={handleNavigateToLogin}
            className="w-full sm:w-auto px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-1.5 cursor-pointer border-none shadow-xs"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In Now
          </button>
        </div>
      );
    }

    return (
      <div className={`bg-gradient-to-br from-amber-50 to-orange-50/40 border border-amber-200/90 rounded-3xl p-5 sm:p-6 text-slate-900 shadow-sm ${className}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 shadow-inner">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 mb-1">
                <Sparkles className="w-3 h-3 text-amber-600" /> Account Detected
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                You already have an active profile with {brandName}
              </h3>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
          We found an existing account for <strong>{cleanEmail}</strong>. You are currently viewing this page through a temporary guest token. Sign in to link this session directly to your portal dashboard for instant 1-click updates.
        </p>

        <div className="mt-4 pt-4 border-t border-amber-200/60 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 w-full sm:w-auto">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Never lose an appointment or file link again</span>
          </div>
          <button
            type="button"
            onClick={handleNavigateToLogin}
            className="w-full sm:w-auto px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer border-none shadow-md"
          >
            <LogIn className="w-4 h-4 text-amber-400" />
            Sign In to Link Booking
          </button>
        </div>
      </div>
    );
  }

  // 3. Client does NOT have an account (Guest interaction)
  if (variant === 'banner') {
    return (
      <div className={`bg-gradient-to-r from-blue-50 to-indigo-50/60 border border-blue-200/80 rounded-2xl p-3 sm:p-3.5 text-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs text-slate-800 font-medium leading-snug">
              <strong>Guest mode active.</strong> Set up a free account to track this booking, invoices, and files in one sovereign dashboard.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleNavigateToRegister}
          className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-1.5 cursor-pointer border-none shadow-xs"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Create Free Account
        </button>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left space-y-3 ${className}`}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <UserPlus className="w-3.5 h-3.5" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            {title || 'Unlock Sovereign Client Portal'}
          </h4>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed font-light">
          You are interacting as a guest. Set up a free client account to view bookings, track invoices, and reschedule anytime without relying on single-use links.
        </p>
        <button
          type="button"
          onClick={handleNavigateToRegister}
          className="w-full py-2.5 px-3 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer border-none flex items-center justify-center gap-1.5"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Create Free Account
        </button>
      </div>
    );
  }

  // Default 'card' variant: High conversion, detailed logical reasons
  return (
    <div className={`bg-gradient-to-br from-white to-slate-50 border-2 border-slate-200/90 rounded-3xl p-5 sm:p-6 text-slate-900 shadow-sm relative overflow-hidden ${className}`}>
      {/* Decorative subtle ambient element */}
      <div className="absolute top-0 right-0 -mr-12 -mt-12 w-40 h-40 bg-primary-100/40 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-start justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0 shadow-inner">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary-100 text-primary-800 mb-1">
              <Sparkles className="w-3 h-3 text-primary-600" /> Guest Session Detected
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
              {title || `Keep this booking in your sovereign dashboard`}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
          title={isExpanded ? 'Show less' : 'Show reasons to create an account'}
          aria-label={isExpanded ? 'Collapse reasons' : 'Expand reasons'}
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      <p className="text-xs text-slate-600 mt-2.5 leading-relaxed relative z-10 font-light">
        You are currently managing this booking using a temporary guest link. Creating a free account links your appointment history, invoices, and proposals directly to your personal portal with {brandName}.
      </p>

      {/* Logical Breakdown */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10 animate-fadeIn">
          {logicalReasons.map((reason, idx) => {
            const Icon = reason.icon;
            return (
              <div key={idx} className="bg-white/90 border border-slate-200/60 rounded-2xl p-3 flex items-start gap-2.5 shadow-2xs">
                <div className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-3.5 h-3.5 text-primary-600" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 leading-snug">
                    {reason.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5 font-light">
                    {reason.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CTA Buttons */}
      <div className="mt-4 pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 relative z-10">
        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 w-full sm:w-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-primary-600 shrink-0" />
          <span>Free forever · Takes 15 seconds · No credit card required</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleNavigateToLogin}
            className="w-1/2 sm:w-auto px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border-none"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={handleNavigateToRegister}
            className="w-1/2 sm:w-auto px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
          >
            <UserPlus className="w-4 h-4" />
            Create Account
          </button>
        </div>
      </div>
    </div>
  );
}
