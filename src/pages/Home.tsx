import React, { useState, useRef, useEffect } from "react";
import {
  UserPlus,
  BookOpen,
  Calendar,
  Contact,
  Store,
  Ticket,
  Settings,
  LayoutTemplate,
  Sparkles,
  Globe,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { openConnectModal } from "../components/ConnectModal";
import { openBookingModal } from "../components/BookingModal";
import { auth, db } from '../utils/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, onSnapshot } from 'firebase/firestore';

// Decoupled View Components
import { HomeNavView } from "../views/home/HomeNavView";
import { HomeHeaderView } from "../views/home/HomeHeaderView";
import { HomeServicesView } from "../views/home/HomeServicesView";
import { HomeBioView } from "../views/home/HomeBioView";
import { HomePersonalityView } from "../views/home/HomePersonalityView";
import { HomePartnershipsView } from "../views/home/HomePartnershipsView";
import { HomeCtaView } from "../views/home/HomeCtaView";
import { HomeNewsletterView } from "../views/home/HomeNewsletterView";

export function Home() {
  const brand = useDynamicBranding();
  const navigate = useNavigate();
  const [isBioOpen, setIsBioOpen] = useState(false);
  const [showSecretMenu, setShowSecretMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [subEmail, setSubEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subMessage, setSubMessage] = useState("");
  const [user, setUser] = useState<any>(null);
  const [navSettings, setNavSettings] = useState<{
    visibleItems: Record<string, boolean>;
    customItems: Array<{ id: string; label: string; path: string; desc?: string; action?: string; modalId?: string }>;
  }>({
    visibleItems: {
      demo: true,
      services: true,
      blog: true,
      connect: true,
      meeting: true,
      card: true,
      store: true,
      events: true,
      booking: true,
      portal: true,
      admin: true,
    },
    customItems: []
  });

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'homepage_nav'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setNavSettings(prev => ({
          visibleItems: { ...prev.visibleItems, ...(data?.visibleItems || {}) },
          customItems: Array.isArray(data?.customItems) ? data.customItems : prev.customItems
        }));
      }
    }, (err) => {
      console.error("Error loading homepage nav settings:", err);
    });
    return () => unsub();
  }, []);

  const isNavVisible = (key: string): boolean => {
    return navSettings.visibleItems[key] !== false;
  };

  // Dynamic Navigation Engine: Merge siteConfig baseline navigation with custom client navigation
  const baseNavItems = (siteConfig as any).navigationItems || [];
  const customNavItems = navSettings.customItems || [];
  const allNavMap = new Map<string, any>();
  baseNavItems.forEach((item: any) => allNavMap.set(item.id, item));
  customNavItems.forEach((item: any) => allNavMap.set(item.id, item));
  const dynamicNavItems = Array.from(allNavMap.values()).filter(item => item.id !== 'portal' && isNavVisible(item.id));

  const getNavIcon = (item: any) => {
    switch (item.id) {
      case 'demo': return Sparkles;
      case 'services': return LayoutTemplate;
      case 'blog': return BookOpen;
      case 'connect': return UserPlus;
      case 'meeting':
      case 'booking': return Calendar;
      case 'card': return Contact;
      case 'store': return Store;
      case 'events': return Ticket;
      case 'admin': return Settings;
      default: return Globe;
    }
  };

  const handleNavItemClick = (item: any, isMobile = false) => {
    if (isMobile) setIsMobileMenuOpen(false);
    if (item.action === 'modal' && item.modalId === 'connect') {
      openConnectModal();
    } else if (item.action === 'modal' && item.modalId === 'booking') {
      openBookingModal();
    } else if (item.id === 'admin') {
      handleSecretLogin();
    } else if (item.path?.startsWith('http')) {
      window.open(item.path, '_blank', 'noopener,noreferrer');
    } else if (item.path) {
      navigate(item.path);
    }
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    
    setIsSubscribing(true);
    setSubMessage("");
    
    try {
      const q = query(collection(db, 'subscribers'), where('email', '==', subEmail.toLowerCase()));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        setSubMessage("You're already subscribed! 🎉");
      } else {
        await addDoc(collection(db, 'subscribers'), {
          email: subEmail.toLowerCase(),
          createdAt: serverTimestamp(),
          source: 'homepage'
        });
        setSubMessage("Thanks for subscribing! Keep an eye on your inbox.");
        setSubEmail("");
      }
    } catch (err) {
      console.error("Subscription error:", err);
      setSubMessage("Something went wrong. Please try again later.");
    } finally {
      setIsSubscribing(false);
    }
  };

  const lastTapRef = useRef<number>(0);

  const handleLogoTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    if (lastTapRef.current && (now - lastTapRef.current) < DOUBLE_TAP_DELAY) {
      setShowSecretMenu(prev => !prev);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleCloseBio = () => {
    setIsBioOpen(false);
  };

  const handleSecretLogin = () => {
    navigate('/login');
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 md:py-16 relative">
      {/* Top Navbar */}
      <HomeNavView
        showSecretMenu={showSecretMenu}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        dynamicNavItems={dynamicNavItems}
        getNavIcon={getNavIcon}
        onNavItemClick={handleNavItemClick}
        isPortalVisible={isNavVisible('portal')}
        currentUser={user}
      />

      {/* Intro Header & Badges */}
      <HomeHeaderView
        logo={siteConfig.logo}
        siteName={siteConfig.name}
        badges={siteConfig.badges}
        onLogoTap={handleLogoTap}
        showSecretMenu={showSecretMenu}
      />

      {/* Core Services Showcase (Replaces top Bio position) */}
      <HomeServicesView
        categories={(siteConfig.serviceCategories || []) as any}
        onInquire={(title) => openBookingModal(title)}
        onBook={(title) => openBookingModal(title)}
      />

      {/* Partnerships & Affiliations (including East Orange UEZ info) */}
      <HomePartnershipsView partnerships={siteConfig.partnerships} />

      {/* Bio Section (Relocated underneath EOUEZ info) */}
      <HomeBioView
        selfie={siteConfig.selfie}
        siteName={siteConfig.name}
        bio={siteConfig.bio}
        isBioOpen={isBioOpen}
        onOpenBio={() => setIsBioOpen(true)}
        onCloseBio={handleCloseBio}
        onConnect={() => openConnectModal()}
        onRequestMeeting={() => openBookingModal()}
      />

      {/* Brand Personality & Philosophy (Underneath EOUEZ info alongside Bio) */}
      <HomePersonalityView quote={siteConfig.quote} />

      {/* Final Call to Action & Trust Bar */}
      <HomeCtaView
        ctaHeading={siteConfig.ctaHeading}
        ctaDescription={siteConfig.ctaDescription}
        phone={brand.phone || siteConfig.phone}
        phoneFormatted={brand.phoneFormatted || siteConfig.phoneFormatted}
        address={brand.address || siteConfig.address}
        siteName={brand.name || siteConfig.name}
        legalName={brand.legalName || siteConfig.legalName}
        onConnect={() => openConnectModal()}
        onRequestMeeting={() => openBookingModal()}
        onCopyToClipboard={copyToClipboard}
      >
        <HomeNewsletterView
          email={subEmail}
          onEmailChange={setSubEmail}
          onSubmit={handleSubscribe}
          isSubscribing={isSubscribing}
          subMessage={subMessage}
        />
      </HomeCtaView>
    </main>
  );
}
