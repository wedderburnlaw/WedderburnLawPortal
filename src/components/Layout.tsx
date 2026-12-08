import { Outlet, Link, useLocation } from "react-router-dom";
import {
  Home,
  Briefcase,
  Mail,
  Phone,
  MessageSquare,
  UserPlus,
  LayoutTemplate,
  Copy,
  Calendar,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppleIcon, AndroidIcon } from "./Icons";
import { motion, AnimatePresence } from "motion/react";
import { categories } from "../pages/Services";
import { ActionPopup } from "./ActionPopup";
import { downloadVCard } from "../utils/vcard";
import { siteConfig } from "../siteConfig";
import { ConnectModal, openConnectModal } from "./ConnectModal";
import { BookingModal, openBookingModal } from "./BookingModal";
import { openAngelModal } from "./AngelBackingModal";

const SERVICES_LIST = categories.flatMap((cat) =>
  cat.items.map((item) => item.name),
);

function FloatingService() {
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [currentText, setCurrentText] = useState("");
  const [movement, setMovement] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let mounted = true;

    const runCycle = () => {
      if (!mounted) return;

      const newText =
        SERVICES_LIST[Math.floor(Math.random() * SERVICES_LIST.length)];
      setCurrentText(newText);
      setPosition({
        top: 10 + Math.random() * 80,
        left: 10 + Math.random() * 80,
      });
      setMovement({
        x: -20 + Math.random() * 40,
        y: -30 - Math.random() * 30,
      });
      setIsVisible(true);

      const visibleDuration = 5000 + Math.random() * 5000;

      setTimeout(() => {
        if (!mounted) return;
        setIsVisible(false);

        const hiddenDuration = 5000 + Math.random() * 5000;
        setTimeout(runCycle, hiddenDuration);
      }, visibleDuration);
    };

    const initialDelay = Math.random() * 5000;
    const timeout = setTimeout(runCycle, initialDelay);

    return () => {
      mounted = false;
      clearTimeout(timeout);
    };
  }, []);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 0, x: 0 }}
          animate={{
            opacity: 0.6,
            y: movement.y,
            x: movement.x,
          }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 1 },
            default: { duration: 15, ease: "linear" },
          }}
          className="absolute whitespace-nowrap text-primary-500/30 font-mono text-sm sm:text-base pointer-events-none drop-shadow-[0_0_8px_rgba(245,158,11,0.2)] font-medium"
          style={{ top: `${position.top}%`, left: `${position.left}%` }}
        >
          {currentText}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function FloatingServicesBackground() {
  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 10 }).map((_, i) => (
        <FloatingService key={i} />
      ))}
    </div>
  );
}

function getDynamicEmailSubject() {
  const hour = new Date().getHours();
  let greeting = "Good evening";
  if (hour < 12) {
    greeting = "Good morning";
  } else if (hour < 18) {
    greeting = "Good afternoon";
  }
  return `${greeting}, my name is [Your Name] and I would like to connect`;
}

export function Layout() {
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="bg-surface-950 min-h-screen flex flex-col text-surface-100 antialiased selection:bg-primary-500/30 selection:text-primary-100 relative z-0">
      <div className="flex-1 relative overflow-hidden">
        {/* Cosmic Background Elements */}
        
        <div className="fixed inset-0 pointer-events-none -z-10 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.05)_0,rgba(24,24,27,1)_100%)]">
          <FloatingServicesBackground />
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
        </div>
        <Outlet />
      </div>

      <footer className="bg-surface-950/40 backdrop-blur-md text-surface-500 py-12 mt-12 border-t border-surface-800 relative z-10 pb-24 md:pb-12">
        <div className="max-w-6xl mx-auto px-6 flex flex-col justify-center items-center gap-6">
          <p className="text-sm font-mono text-center flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span>© {new Date().getFullYear()} {siteConfig.legalName || siteConfig.name}. All rights reserved.</span>
            <span className="text-surface-700 hidden sm:inline">|</span>
            <Link to="/terms?tab=terms" className="hover:text-primary-400 transition-colors">Terms of Service</Link>
            <span className="text-surface-700">•</span>
            <Link to="/terms?tab=privacy" className="hover:text-emerald-400 transition-colors">Privacy Policy</Link>
            <span className="text-surface-700">•</span>
            <Link to="/terms?tab=aup" className="hover:text-amber-400 transition-colors">Acceptable Use</Link>
            <span className="text-surface-700">•</span>
            <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-primary-400 transition-colors">Sitemap</a>
            <span className="text-surface-700">•</span>
            <button
              type="button"
              onClick={() => openAngelModal()}
              className="hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0 text-surface-500 font-mono text-sm"
              title="Angel & Patron Backing"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400/80" />
              <span>Back the Vision</span>
            </button>
          </p>
          <div className="flex flex-wrap justify-center items-center gap-2 sm:gap-4">
            <ActionPopup
              options={[
                { label: "Add to Apple", icon: <AppleIcon className="w-4 h-4" />, onClick: downloadVCard },
                { label: "Add to Google Contacts", icon: <AndroidIcon className="w-4 h-4" />, onClick: downloadVCard }
              ]}
            >
              <button
                className="p-3 text-primary-500 hover:text-primary-400 transition-colors animate-fast-glow rounded-full hover:bg-surface-800/50"
                title="Add Contact"
              >
                <UserPlus className="w-5 h-5" />
              </button>
            </ActionPopup>
            <ActionPopup
              options={[
                { label: "Copy number to clipboard", icon: <Copy className="w-4 h-4" />, onClick: () => copyToClipboard(siteConfig.phone) },
                { label: "Open phone app", icon: <Phone className="w-4 h-4" />, href: `tel:${siteConfig.phone}` },
                ...((siteConfig as any).isTextable !== false || (siteConfig as any).smsPhone
                  ? [{ label: "Open text app", icon: <MessageSquare className="w-4 h-4" />, href: `sms:${(siteConfig as any).smsPhone || siteConfig.phone}` }]
                  : [])
              ]}
            >
              <button
                className="p-3 text-primary-500 hover:text-primary-400 transition-colors animate-fast-glow rounded-full hover:bg-surface-800/50"
                style={{ animationDelay: '0.1s' }}
                title={(siteConfig as any).isTextable !== false || (siteConfig as any).smsPhone ? "Call or Text" : "Call"}
              >
                <Phone className="w-5 h-5" />
              </button>
            </ActionPopup>
            <ActionPopup
              options={[
                { label: `Connect with ${siteConfig.name}`, icon: <UserPlus className="w-4 h-4" />, onClick: () => openConnectModal() },
                { label: "Request a Meeting", icon: <Calendar className="w-4 h-4" />, onClick: () => openBookingModal() },
                { label: "Back the Vision", icon: <Sparkles className="w-4 h-4 text-amber-400" />, onClick: () => openAngelModal() },
                { label: "Open email app", icon: <Mail className="w-4 h-4" />, href: `mailto:${siteConfig.email}?subject=${encodeURIComponent(getDynamicEmailSubject())}` }
              ]}
            >
              <button
                className="p-3 text-primary-500 hover:text-primary-400 transition-colors animate-fast-glow rounded-full hover:bg-surface-800/50 cursor-pointer"
                style={{ animationDelay: '0.2s' }}
                title={`Connect with ${siteConfig.name}`}
              >
                <UserPlus className="w-5 h-5" />
              </button>
            </ActionPopup>
          </div>
        </div>
      </footer>
    </div>
  );
}
