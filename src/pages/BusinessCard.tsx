import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mail, Phone, UserPlus, MessageSquare, Globe, LayoutTemplate, 
  QrCode, Copy, MapPin, CheckCircle2, ChevronRight, Calendar
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { categories } from './Services';
import { siteConfig } from '../siteConfig';

import { AppleIcon, AndroidIcon } from '../components/Icons';
import { ActionPopup } from '../components/ActionPopup';
import { ServiceDetailsModal } from '../components/ServiceDetailsModal';
import { downloadVCard } from '../utils/vcard';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ConnectModal } from '../components/ConnectModal';
import { BookingModal, openBookingModal } from '../components/BookingModal';

export function BusinessCard() {
  const brand = useDynamicBranding();
  const brandName = brand.name || siteConfig.name;
  const brandLegalName = brand.legalName || brand.name || siteConfig.legalName;
  const brandTagline = brand.tagline || siteConfig.tagline;
  const brandPhone = brand.phone || siteConfig.phone;
  const brandPhoneDisplay = brand.phoneFormatted || brand.phone || siteConfig.phoneDisplay;
  const brandEmail = brand.email || siteConfig.email;
  const brandAddressFull = brand.address?.full || siteConfig.address?.full;
  const brandGoogleMapsUrl = brand.address?.googleMapsUrl || siteConfig.address?.googleMapsUrl;
  const brandAppleMapsUrl = brand.address?.appleMapsUrl || siteConfig.address?.appleMapsUrl;
  const brandDomain = brand.domain || siteConfig.domain || (typeof window !== 'undefined' ? window.location.host : 'localhost');
  const brandWebsiteDisplay = brandDomain.replace(/^https?:\/\//, '');

  const navigate = useNavigate();
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [backRotation, setBackRotation] = useState({ x: 180, y: 0 });
  const pointerDown = useRef<{x: number, y: number, time: number} | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [modalCategoryIndex, setModalCategoryIndex] = useState<number | null>(null);

  // Authentication & CRM Connection States
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [crmProfile, setCrmProfile] = useState<any | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [phoneInput, setPhoneInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isSaved, setIsSaved] = useState(false);

  // Frictionless Contact Exchange Modal State
  const [isExchangeModalOpen, setIsExchangeModalOpen] = useState(false);
  const openExchangeModal = () => setIsExchangeModalOpen(true);

  // Alternating Name State (Legal Business Name <-> Short Identity)
  const alternateNames = [
    brandLegalName || 'Personal Hub',
    brandName || '71'
  ];
  const [nameIndex, setNameIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setNameIndex((prev) => (prev + 1) % alternateNames.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [alternateNames.length]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        setIsProfileLoading(true);
        const customerId = user.email ? user.email.toLowerCase() : user.uid;
        try {
          const docSnap = await getDoc(doc(db, 'pos_customers', customerId));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setCrmProfile(data);
            if (data.phone) {
              setPhoneInput(data.phone);
            }
          }
        } catch (err) {
          console.error("Failed to load customer profile:", err);
        } finally {
          setIsProfileLoading(false);
        }
      } else {
        setCrmProfile(null);
        setIsProfileLoading(false);
      }
    });
    return unsub;
  }, []);

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !phoneInput.trim()) return;
    setIsSavingPhone(true);
    setSaveError('');
    try {
      const customerId = currentUser.email ? currentUser.email.toLowerCase() : currentUser.uid;
      await setDoc(doc(db, 'pos_customers', customerId), { 
        phone: phoneInput.trim(),
        smsOptIn: true 
      }, { merge: true });
      
      setIsSaved(true);
      setCrmProfile((prev: any) => ({ ...prev, phone: phoneInput.trim(), smsOptIn: true }));

      // Trigger the welcome SMS!
      fetch('/api/sms-welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId })
      }).catch((err) => console.error('Failed to trigger SMS welcome:', err));
    } catch (err) {
      console.error("Error saving phone number:", err);
      setSaveError("Failed to save phone number.");
    } finally {
      setIsSavingPhone(false);
    }
  };

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('a, button, input, textarea, select, form, [role="button"]')) return;
    pointerDown.current = { x: e.clientX, y: e.clientY, time: Date.now() };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!pointerDown.current) return;
    if ((e.target as HTMLElement).closest('a, button, input, textarea, select, form, [role="button"]')) return;

    const dx = e.clientX - pointerDown.current.x;
    const dy = e.clientY - pointerDown.current.y;
    const dt = Date.now() - pointerDown.current.time;
    
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    pointerDown.current = null;

    if (Math.max(absDx, absDy) > 40 && dt < 1000) {
      // Swipe
      if (rotation.x !== 0 || rotation.y !== 0) {
        setRotation({ x: 0, y: 0 });
      } else {
        const newRot = absDx > absDy 
          ? { x: 0, y: dx > 0 ? 180 : -180 }
          : { x: dy > 0 ? -180 : 180, y: 0 };
        setBackRotation(newRot);
        setRotation(newRot);
      }
    } else if (Math.max(absDx, absDy) < 10) {
      // Tap
      if (rotation.x !== 0 || rotation.y !== 0) {
        setRotation({ x: 0, y: 0 });
      } else {
        const directions = [
          { x: 180, y: 0 },
          { x: -180, y: 0 },
          { x: 0, y: 180 },
          { x: 0, y: -180 }
        ];
        const newRot = directions[Math.floor(Math.random() * directions.length)];
        setBackRotation(newRot);
        setRotation(newRot);
      }
    }
  };

  const isFlipped = rotation.x !== 0 || rotation.y !== 0;

  return (
    <main className="fixed inset-0 w-full h-[100dvh] bg-surface-900 flex items-center justify-center p-2 sm:p-4 overflow-hidden" style={{ perspective: '2000px' }}>
      {/* Backdrop ambient gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.12)_0,rgba(24,24,27,1)_100%)] -z-10"></div>

      {/* The Physical Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotateX: rotation.x, rotateY: rotation.y }}
        transition={{ 
          opacity: { duration: 0.4 },
          scale: { type: "spring", damping: 30, stiffness: 100 },
          y: { type: "spring", damping: 30, stiffness: 100 },
          rotateX: { type: "spring", damping: 20, stiffness: 80 },
          rotateY: { type: "spring", damping: 20, stiffness: 80 }
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => pointerDown.current = null}
        className="relative w-full max-w-[480px] h-full max-h-[97dvh] landscape:max-w-[1100px] landscape:max-h-[90dvh] cursor-pointer shrink-0"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* FRONT FACE */}
        <div 
          className={`absolute inset-0 rounded-3xl sm:rounded-[3rem] shadow-2xl ${isFlipped ? 'pointer-events-none' : 'pointer-events-auto'}`}
          style={{ 
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg)',
            boxShadow: "0 25px 50px -12px rgba(217,119,6,0.15), 0 0 30px -5px rgba(217,119,6,0.05)"
          }}
        >
          <div className="w-full h-full bg-white rounded-3xl sm:rounded-[3rem] flex flex-col landscape:flex-row overflow-hidden border border-primary-100 relative">
            {/* Share QR Code Button */}
            <div className="absolute top-6 right-6 sm:top-8 sm:right-8 z-20 landscape:right-10 landscape:top-6">
              <Link to="/code" className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-10 landscape:h-10 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-slate-400 hover:text-primary-500 hover:bg-primary-50 transition-colors shadow-sm" title="Share QR Codes">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-4 landscape:h-4" />
              </Link>
            </div>

            {/* Accent Edge */}
            <div className="h-3 w-full landscape:w-4 landscape:h-full bg-gradient-to-r landscape:bg-gradient-to-b from-primary-300 via-primary-500 to-primary-600 shrink-0"></div>

            {/* Inner Content Wrapper */}
            <div className="flex-1 flex flex-col overflow-y-auto">
              <div className="flex flex-col landscape:flex-row items-center justify-center p-6 sm:p-8 landscape:px-6 landscape:py-2 gap-6 landscape:gap-4 m-auto w-full min-h-full">
                
                {/* Branding / Profile */}
                <div className="flex flex-col items-center justify-center text-center shrink-0">
                  <div className="w-32 h-32 sm:w-48 sm:h-48 landscape:w-20 landscape:h-20 mb-4 sm:mb-6 landscape:mb-2 flex items-center justify-center relative">
                    <div className="absolute inset-0 bg-primary-500/10 rounded-full blur-xl transition-colors"></div>
                    <img
                      src={brand.logoUrl || siteConfig.selfie}
                      alt={`${brandName} Profile`}
                      className="w-full h-full object-contain drop-shadow-md relative z-10"
                    />
                  </div>
                  <div className="h-14 sm:h-16 landscape:h-10 flex items-center justify-center overflow-hidden mb-3 landscape:mb-1 w-full">
                    <AnimatePresence mode="wait">
                      <motion.h1 
                        key={alternateNames[nameIndex]}
                        initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                        transition={{ duration: 0.4, ease: "easeInOut" }}
                        className={`font-display font-bold text-slate-900 tracking-tight text-center leading-tight whitespace-nowrap ${
                          nameIndex === 1 
                            ? 'text-4xl sm:text-5xl landscape:text-3xl' 
                            : 'text-2xl sm:text-3xl landscape:text-xl'
                        }`}
                      >
                        {alternateNames[nameIndex]}
                      </motion.h1>
                    </AnimatePresence>
                  </div>
                  <p className="text-[11px] landscape:text-[10px] font-bold text-primary-600 uppercase tracking-[0.25em] max-w-[280px] landscape:max-w-[200px] leading-relaxed">
                    {brandTagline}
                  </p>
                </div>

                {/* Divider */}
                <div className="w-24 h-[2px] landscape:w-[2px] landscape:h-28 bg-slate-100 shrink-0 hidden landscape:block"></div>
                <div className="w-24 h-[2px] bg-slate-100 shrink-0 landscape:hidden my-4 sm:my-6"></div>

                {/* Contact Information */}
                <div className="w-full max-w-sm landscape:max-w-md flex flex-col justify-center space-y-4 landscape:space-y-0 landscape:grid landscape:grid-cols-2 landscape:gap-x-4 landscape:gap-y-2">
                <div className="flex flex-col gap-3 landscape:gap-1.5 p-2 sm:p-3 -m-2 sm:-m-3 rounded-2xl hover:bg-primary-50 transition-colors group">
                  <button 
                    onClick={() => handleCopy(brandPhoneDisplay, "phone")}
                    className="min-w-0 w-full text-left relative"
                    title="Copy to clipboard"
                  >
                    <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-slate-400 font-semibold mb-1 leading-none">Mobile</p>
                    <p className="text-[14px] sm:text-lg landscape:text-[13px] font-medium text-slate-700 group-hover:text-primary-700 transition-colors leading-none">
                      {copiedField === 'phone' ? 'Copied!' : brandPhoneDisplay}
                    </p>
                  </button>
                  <div className="flex gap-3 landscape:gap-2">
                    <ActionPopup
                      options={[
                        { label: "Copy number to clipboard", icon: <Copy className="w-4 h-4" />, onClick: () => handleCopy(brandPhoneDisplay, "phone") },
                        { label: "Open phone app", icon: <Phone className="w-4 h-4" />, href: `tel:${brandPhone}` },
                        ...(brand.isTextable !== false || brand.smsPhone
                          ? [{ label: "Open text app", icon: <MessageSquare className="w-4 h-4" />, href: `sms:${brand.smsPhone || brandPhone}` }]
                          : [])
                      ]}
                    >
                      <button className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-full bg-slate-50 flex items-center justify-center hover:bg-primary-100 hover:text-primary-600 text-slate-400 transition-colors shadow-sm border border-slate-100" title={brand.isTextable !== false || brand.smsPhone ? "Call or Text" : "Call"}>
                        <Phone className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-3.5 landscape:h-3.5" />
                      </button>
                    </ActionPopup>
                    <ActionPopup
                      options={[
                        { label: "Add to Apple", icon: <AppleIcon className="w-4 h-4" />, onClick: () => downloadVCard(brand) },
                        { label: "Add to Google Contacts", icon: <AndroidIcon className="w-4 h-4" />, onClick: () => downloadVCard(brand) }
                      ]}
                    >
                      <button
                        title="Add Contact"
                        className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-full flex items-center justify-center text-surface-900 bg-gradient-to-r from-primary-300 to-primary-500 hover:from-primary-400 hover:to-primary-600 transition-all shadow-sm"
                      >
                        <UserPlus className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-3.5 landscape:h-3.5" />
                      </button>
                    </ActionPopup>
                  </div>
                </div>

                <div className="flex flex-col gap-3 landscape:gap-1.5 p-2 sm:p-3 -m-2 sm:-m-3 rounded-2xl hover:bg-primary-50 transition-colors group">
                  <button 
                    onClick={() => handleCopy(brandEmail, "email")}
                    className="min-w-0 w-full text-left relative"
                    title="Copy to clipboard"
                  >
                    <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-slate-400 font-semibold mb-1 leading-none">Email</p>
                    <p className="text-[13px] sm:text-lg landscape:text-[13px] font-medium text-slate-700 group-hover:text-primary-700 transition-colors leading-none">
                      {copiedField === 'email' ? 'Copied!' : brandEmail}
                    </p>
                  </button>
                  <div className="flex gap-3 landscape:gap-2">
                    <ActionPopup
                      options={[
                        { label: `Connect with ${brandName}`, icon: <UserPlus className="w-4 h-4" />, onClick: openExchangeModal },
                        { label: "Request a Meeting", icon: <Calendar className="w-4 h-4" />, onClick: () => openBookingModal() },
                        { label: "Open email app", icon: <Mail className="w-4 h-4" />, href: `mailto:${brandEmail}?subject=General Inquiry` }
                      ]}
                    >
                      <button className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-full bg-slate-50 flex items-center justify-center hover:bg-primary-100 hover:text-primary-600 text-slate-400 transition-colors shadow-sm border border-slate-100" title="Message me">
                        <Mail className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-3.5 landscape:h-3.5" />
                      </button>
                    </ActionPopup>
                  </div>
                </div>

                <div className="flex flex-col gap-3 landscape:gap-1.5 p-2 sm:p-3 -m-2 sm:-m-3 rounded-2xl hover:bg-primary-50 transition-colors group">
                  <button 
                    onClick={() => handleCopy(brandAddressFull, "address")}
                    className="min-w-0 w-full text-left relative"
                    title="Copy to clipboard"
                  >
                    <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-slate-400 font-semibold mb-1 leading-none">Office</p>
                    <p className="text-[13px] sm:text-lg landscape:text-[13px] font-medium text-slate-700 group-hover:text-primary-700 transition-colors leading-tight">
                      {copiedField === 'address' ? 'Copied!' : brandAddressFull}
                    </p>
                  </button>
                  <div className="flex gap-3 landscape:gap-2">
                    <ActionPopup
                      options={[
                        { label: "Open in Google Maps", icon: <MapPin className="w-4 h-4" />, href: brandGoogleMapsUrl },
                        { label: "Open in Apple Maps", icon: <MapPin className="w-4 h-4" />, href: brandAppleMapsUrl },
                        { label: "Copy Address", icon: <Copy className="w-4 h-4" />, onClick: () => handleCopy(brandAddressFull, "address") }
                      ]}
                    >
                      <button className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-full bg-slate-50 flex items-center justify-center hover:bg-primary-100 hover:text-primary-600 text-slate-400 transition-colors shadow-sm border border-slate-100" title="Office Location">
                        <MapPin className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-3.5 landscape:h-3.5" />
                      </button>
                    </ActionPopup>
                  </div>
                </div>

                <div className="flex flex-col gap-2 p-2 sm:p-3 -m-2 sm:-m-3 rounded-2xl hover:bg-primary-50 transition-colors group">
                  <Link to="/" className="min-w-0 w-full text-left relative">
                    <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-slate-400 font-semibold mb-1 leading-none">Website</p>
                    <p className="text-[14px] sm:text-lg landscape:text-[13px] font-medium text-slate-700 group-hover:text-primary-700 transition-colors leading-none">
                      {brandWebsiteDisplay}
                    </p>
                  </Link>
                </div>

            {/* CRM Connection Section */}
            <div className="col-span-2 mt-4 pt-4 border-t border-slate-100/80">
              {isProfileLoading ? (
                <div className="flex justify-center py-2">
                  <div className="w-5 h-5 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
                </div>
              ) : isSaved ? (
                <div className="w-full bg-emerald-50 border border-emerald-200/80 rounded-xl p-3 text-center space-y-2">
                  <p className="text-xs font-bold text-emerald-700 flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Contact Exchanged with {brandName}!
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => openBookingModal()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer border-none"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Request Meeting
                    </button>
                    <button
                      onClick={openExchangeModal}
                      className="text-[11px] text-slate-500 hover:text-primary-600 underline bg-transparent border-none cursor-pointer"
                    >
                      Update details
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={openExchangeModal}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-primary-500/10 cursor-pointer border-none"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Connect</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => openBookingModal()}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer border-none text-center"
                  >
                    <Calendar className="w-4 h-4 text-primary-400 shrink-0" />
                    <span>Book Meeting</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

        {/* BACK FACE */}
        <div 
          className={`absolute inset-0 rounded-3xl landscape:rounded-[3rem] shadow-2xl ${isFlipped ? 'pointer-events-auto' : 'pointer-events-none'}`}
          style={{ 
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: `rotateX(${backRotation.x}deg) rotateY(${backRotation.y}deg)`
          }}
        >
          <div className="w-full h-full bg-surface-950 text-white rounded-3xl landscape:rounded-[3rem] flex flex-col items-center justify-center p-6 sm:p-8 landscape:py-2 landscape:px-6 border border-surface-800 relative overflow-hidden">
          {/* Share QR Code Button */}
          <div className="absolute top-6 right-6 sm:top-8 sm:right-8 z-20 landscape:right-10 landscape:top-6">
            <Link to="/code" className="w-10 h-10 sm:w-12 sm:h-12 landscape:w-10 landscape:h-10 bg-surface-900 border border-surface-800 rounded-full flex items-center justify-center text-surface-400 hover:text-primary-500 hover:border-primary-500/30 transition-colors shadow-sm" title="Share QR Codes">
              <QrCode className="w-4 h-4 sm:w-5 sm:h-5 landscape:w-4 landscape:h-4" />
            </Link>
          </div>

          <div className="flex-1 flex flex-col w-full h-full overflow-hidden">
            <div className="flex flex-col items-center justify-center w-full h-full max-w-5xl text-center m-auto py-2">
            {/* Minimal Logo / Name */}
            <div className="h-10 sm:h-12 landscape:h-8 flex items-center justify-center overflow-hidden mb-2 landscape:mb-1 shrink-0 w-full">
              <AnimatePresence mode="wait">
                <motion.h2 
                  key={alternateNames[nameIndex]}
                  initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -8, filter: 'blur(3px)' }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                  className={`font-display font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary-200 to-primary-500 leading-tight whitespace-nowrap text-center ${
                    nameIndex === 1
                      ? 'text-3xl sm:text-4xl landscape:text-2xl'
                      : 'text-xl sm:text-2xl md:text-3xl landscape:text-lg'
                  }`}
                >
                  {alternateNames[nameIndex]}
                </motion.h2>
              </AnimatePresence>
            </div>
            <p className="text-[9px] sm:text-[10px] landscape:text-[8px] font-bold text-primary-500/80 uppercase tracking-[0.3em] mb-4 sm:mb-6 landscape:mb-1 shrink-0">
              {siteConfig.tagline}
            </p>
            
            {/* Services List */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-4 gap-4 sm:gap-6 landscape:gap-4 text-left mb-4 sm:mb-6 landscape:mb-1 flex-1 min-h-0">
              {categories.map((cat, idx) => (
                <div key={idx} className="flex flex-col justify-between h-full group">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2 landscape:mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <cat.icon className="w-4 h-4 text-primary-500/70 shrink-0" />
                        <h3 className="text-[10px] sm:text-[11px] landscape:text-[9px] font-bold text-primary-100 uppercase tracking-wider truncate">{cat.title}</h3>
                      </div>
                    </div>
                    <ul className="text-[10px] landscape:text-[10px] text-surface-400 space-y-1.5 list-none pl-6 mb-3">
                      {cat.items.map((item, i) => (
                        <li key={i} className="leading-tight relative before:content-[''] before:absolute before:left-[-12px] before:top-[5px] before:w-1 before:h-1 before:bg-primary-500/50 before:rounded-full">{item.name}</li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setModalCategoryIndex(idx);
                    }}
                    className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-semibold text-primary-400 hover:text-primary-300 bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/20 hover:border-primary-500/40 rounded-lg px-2 py-1 transition-all w-fit cursor-pointer border-none"
                    title={`Learn more about ${cat.title}`}
                  >
                    <span>Learn More</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            
            {/* Icons row */}
            <div className="flex items-center justify-center gap-4 landscape:gap-6 mt-auto shrink-0 pt-1">
              <ActionPopup
                options={[
                  { label: "Copy number to clipboard", icon: <Copy className="w-4 h-4" />, onClick: () => handleCopy(brandPhoneDisplay, "phone") },
                  { label: "Open phone app", icon: <Phone className="w-4 h-4" />, href: `tel:${brandPhone}` },
                  ...(brand.isTextable !== false || brand.smsPhone
                    ? [{ label: "Open text app", icon: <MessageSquare className="w-4 h-4" />, href: `sms:${brand.smsPhone || brandPhone}` }]
                    : [])
                ]}
              >
                <button className="w-10 h-10 landscape:w-10 landscape:h-10 rounded-full bg-surface-900 border border-surface-800 hover:border-primary-500/30 flex items-center justify-center text-surface-400 hover:text-primary-400 transition-colors" title={brand.isTextable !== false || brand.smsPhone ? "Call or Text" : "Call"}>
                  <Phone className="w-4 h-4 landscape:w-4 landscape:h-4" />
                </button>
              </ActionPopup>

              <ActionPopup
                options={[
                  { label: "Open in Google Maps", icon: <MapPin className="w-4 h-4" />, href: brandGoogleMapsUrl },
                  { label: "Open in Apple Maps", icon: <MapPin className="w-4 h-4" />, href: brandAppleMapsUrl },
                  { label: "Copy Address", icon: <Copy className="w-4 h-4" />, onClick: () => handleCopy(brandAddressFull, "address") }
                ]}
              >
                <button className="w-10 h-10 landscape:w-10 landscape:h-10 rounded-full bg-surface-900 border border-surface-800 hover:border-primary-500/30 flex items-center justify-center text-surface-400 hover:text-primary-400 transition-colors" title="Office Location">
                  <MapPin className="w-4 h-4 landscape:w-4 landscape:h-4" />
                </button>
              </ActionPopup>
              
              <ActionPopup
                options={[
                  { label: "Add to Apple", icon: <AppleIcon className="w-4 h-4" />, onClick: () => downloadVCard(brand) },
                  { label: "Add to Google Contacts", icon: <AndroidIcon className="w-4 h-4" />, onClick: () => downloadVCard(brand) }
                ]}
              >
                <button
                  title="Add Contact"
                  className="w-10 h-10 landscape:w-10 landscape:h-10 rounded-full flex items-center justify-center text-surface-900 bg-gradient-to-r from-primary-300 to-primary-500 hover:from-primary-400 hover:to-primary-600 transition-all shadow-sm"
                >
                  <UserPlus className="w-4 h-4 landscape:w-4 landscape:h-4" />
                </button>
              </ActionPopup>

              <ActionPopup
                options={[
                  { label: `Connect with ${brandName}`, icon: <UserPlus className="w-4 h-4" />, onClick: openExchangeModal },
                  { label: "Request a Meeting", icon: <Calendar className="w-4 h-4" />, onClick: () => openBookingModal() },
                  { label: "Open email app", icon: <Mail className="w-4 h-4" />, href: `mailto:${brandEmail}?subject=General Inquiry` }
                ]}
              >
                <button className="w-10 h-10 landscape:w-10 landscape:h-10 rounded-full bg-surface-900 border border-surface-800 hover:border-primary-500/30 flex items-center justify-center text-surface-400 hover:text-primary-400 transition-colors" title="Message me">
                  <Mail className="w-4 h-4 landscape:w-4 landscape:h-4" />
                </button>
              </ActionPopup>

              <Link to="/" className="w-10 h-10 landscape:w-10 landscape:h-10 rounded-full bg-surface-900 border border-surface-800 hover:border-primary-500/30 flex items-center justify-center text-surface-400 hover:text-primary-400 transition-colors" title="Visit Website">
                <Globe className="w-4 h-4 landscape:w-4 landscape:h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  </motion.div>

      {/* Learn More Details Modal */}
      <ServiceDetailsModal
        isOpen={modalCategoryIndex !== null}
        onClose={() => setModalCategoryIndex(null)}
        initialCategoryIndex={modalCategoryIndex ?? 0}
      />

      {/* Frictionless Contact Exchange Modal */}
      <ConnectModal
        isOpen={isExchangeModalOpen}
        onClose={() => setIsExchangeModalOpen(false)}
        onSuccess={() => setIsSaved(true)}
      />
    </main>
  );
}
