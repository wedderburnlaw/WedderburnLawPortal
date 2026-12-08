import React from 'react';
import { 
  Phone, 
  MessageSquare, 
  Contact, 
  Copy, 
  MapPin, 
  UserPlus, 
  Calendar, 
  Home 
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ActionPopup } from '../../components/ActionPopup';

interface ServicesCtaSectionProps {
  businessName: string;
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
  onConnect: () => void;
  onRequestMeeting: () => void;
  onCopyToClipboard: (text: string) => void;
}

export function ServicesCtaSection({
  businessName,
  phone,
  phoneFormatted,
  address,
  onConnect,
  onRequestMeeting,
  onCopyToClipboard
}: ServicesCtaSectionProps) {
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
          Ready to get started?
        </h2>
        <p className="text-surface-400 max-w-xl mx-auto mb-10 text-lg font-light">
          Contact me today to discuss your project requirements and receive a personalized quote.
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
            type="button"
            onClick={onConnect}
            className="inline-flex items-center justify-center gap-2 px-8 py-4 w-full sm:w-auto bg-primary-500 hover:bg-primary-400 text-surface-900 rounded-full font-bold text-base transition-all shadow-[0_0_30px_rgba(245,158,11,0.25)] hover:shadow-[0_0_50px_rgba(245,158,11,0.4)] hover:scale-105 group cursor-pointer border-none"
          >
            Connect with {businessName}
            <UserPlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
          </button>
          <button 
            type="button"
            onClick={onRequestMeeting}
            className="inline-flex items-center justify-center gap-2 px-8 py-4 w-full sm:w-auto bg-surface-800 hover:bg-surface-700 text-white rounded-full font-bold text-base transition-all border border-surface-700 hover:scale-105 group cursor-pointer"
          >
            <Calendar className="w-5 h-5 text-primary-400 group-hover:scale-110 transition-transform" />
            Request a Meeting
          </button>
          <Link 
            to="/" 
            onClick={() => window.scrollTo(0, 0)} 
            className="inline-flex items-center justify-center gap-2 px-8 py-4 w-full sm:w-auto bg-surface-900/80 backdrop-blur-md hover:bg-surface-800 text-surface-200 rounded-full font-medium transition-all border border-surface-800 shadow-lg shadow-black/40 group"
          >
            <Home className="w-5 h-5 group-hover:-translate-y-1 transition-transform" /> 
            Back to Home
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
