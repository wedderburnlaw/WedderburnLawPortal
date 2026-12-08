import React from 'react';
import { 
  Phone, 
  MessageSquare, 
  Contact, 
  Copy, 
  MapPin, 
  UserPlus, 
  Calendar, 
  Shield, 
  Scale, 
  Lock 
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ActionPopup } from '../../components/ActionPopup';

interface HomeCtaViewProps {
  ctaHeading: string;
  ctaDescription: string;
  phone: string;
  phoneFormatted: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip: string;
    full: string;
    googleMapsUrl: string;
    appleMapsUrl: string;
  };
  siteName: string;
  legalName?: string;
  onConnect: () => void;
  onRequestMeeting: () => void;
  onCopyToClipboard: (text: string) => void;
  children?: React.ReactNode; // For newsletter slot
}

export function HomeCtaView({
  ctaHeading,
  ctaDescription,
  phone,
  phoneFormatted,
  address,
  siteName,
  legalName,
  onConnect,
  onRequestMeeting,
  onCopyToClipboard,
  children
}: HomeCtaViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="mt-32 mb-16 relative z-10 text-center"
    >
      <div className="bg-gradient-to-b from-surface-900/40 to-transparent border-t border-surface-800 pt-16 pb-8 rounded-[3rem]">
        <h2 className="text-3xl md:text-4xl font-display font-bold text-surface-100 mb-6">
          {ctaHeading}
        </h2>
        <p className="text-surface-400 max-w-xl mx-auto mb-10 text-lg font-light">
          {ctaDescription}
        </p>

        <div className="max-w-2xl mx-auto bg-surface-900/60 backdrop-blur-md border border-surface-800 rounded-3xl p-8 mb-10 text-left grid sm:grid-cols-2 gap-8 shadow-xl">
          <div className="flex flex-col items-center sm:items-start max-w-fit mx-auto">
            <h3 className="text-surface-500 text-sm font-medium uppercase tracking-wider mb-3 w-full text-center sm:text-left">Direct Line</h3>
            <ActionPopup
              options={[
                { label: "Copy number to clipboard", icon: <Copy className="w-4 h-4" />, onClick: () => onCopyToClipboard(phone) },
                { label: "Open phone app", icon: <Phone className="w-4 h-4" />, href: `tel:${phone}` },
                { label: "Open text app", icon: <MessageSquare className="w-4 h-4" />, href: `sms:${phone}` }
              ]}
            >
              <button className="text-surface-100 text-xl font-medium hover:text-primary-500 transition-colors flex items-center gap-2">
                <Phone className="w-5 h-5 text-primary-500" />
                {phoneFormatted}
              </button>
            </ActionPopup>
            <p className="text-surface-500 text-sm mt-1 w-full text-center sm:text-left">Available for calls and texts</p>
          </div>

          <div className="flex flex-col items-center sm:items-start max-w-fit mx-auto">
            <h3 className="text-surface-500 text-sm font-medium uppercase tracking-wider mb-3 w-full text-center sm:text-left">Office</h3>
            <ActionPopup
              options={[
                { label: "Open in Google Maps", icon: <MapPin className="w-4 h-4" />, href: address.googleMapsUrl },
                { label: "Open in Apple Maps", icon: <MapPin className="w-4 h-4" />, href: address.appleMapsUrl },
                { label: "Copy Address", icon: <Copy className="w-4 h-4" />, onClick: () => onCopyToClipboard(address.full) }
              ]}
            >
              <button className="text-surface-100 text-base flex items-start gap-2 text-left hover:text-primary-500 transition-colors">
                <Contact className="w-5 h-5 text-primary-500 shrink-0 mt-0.5" />
                <span>{address.street}<br/>{address.city}, {address.state} {address.zip}</span>
              </button>
            </ActionPopup>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={onConnect}
            className="inline-flex items-center justify-center gap-2 px-8 py-4 w-full sm:w-auto bg-primary-500 hover:bg-primary-400 text-surface-900 rounded-full font-bold text-base transition-all shadow-[0_0_30px_rgba(245,158,11,0.25)] hover:shadow-[0_0_50px_rgba(245,158,11,0.4)] hover:scale-105 group cursor-pointer border-none"
          >
            <UserPlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
            Connect with {siteName}
          </button>
          <button 
            type="button"
            onClick={onRequestMeeting}
            className="inline-flex items-center justify-center gap-2 px-8 py-4 w-full sm:w-auto bg-surface-800 hover:bg-surface-700 text-white rounded-full font-bold text-base transition-all border border-surface-700 hover:scale-105 group cursor-pointer"
          >
            <Calendar className="w-5 h-5 text-primary-400 group-hover:scale-110 transition-transform" />
            Request a Meeting
          </button>
        </div>

        {/* Embedded Children (Newsletter) */}
        {children}

        {/* Legal Documents & Privacy Policy Trust Bar */}
        <div className="mt-14 max-w-2xl mx-auto px-4">
          <div className="bg-surface-900/60 backdrop-blur-md border border-surface-800 rounded-3xl p-6 sm:p-7 shadow-xl text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono font-semibold">
              <Shield className="w-3.5 h-3.5" />
              <span>Sovereign Data Vault Guarantee</span>
            </div>
            <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed max-w-lg mx-auto">
              100% in-house private cloud deployment with zero telemetry backdoors, zero data selling, and zero recurring platform software fees.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <Link
                to="/terms?tab=terms"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-950 border border-surface-800 hover:border-primary-500/40 text-surface-300 hover:text-white text-xs font-medium transition-colors"
              >
                <Scale className="w-3.5 h-3.5 text-primary-400" />
                <span>Terms of Service</span>
              </Link>

              <Link
                to="/terms?tab=privacy"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-950 border border-surface-800 hover:border-emerald-500/40 text-surface-300 hover:text-white text-xs font-medium transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Privacy Policy</span>
              </Link>

              <Link
                to="/terms?tab=aup"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-950 border border-surface-800 hover:border-amber-500/40 text-surface-300 hover:text-white text-xs font-medium transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Acceptable Use</span>
              </Link>
            </div>

            <p className="text-[11px] text-surface-500 font-mono pt-1">
              {legalName || siteName}{address?.city ? ` • ${address.city}${address.state ? `, ${address.state}` : ''}` : ''}
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
