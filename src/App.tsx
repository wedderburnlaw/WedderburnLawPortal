/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { siteConfig } from './siteConfig';
import LockoutPage from './components/LockoutPage';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Services } from './pages/Services';
import { BusinessCard } from './pages/BusinessCard';
import { Code } from './pages/Code';
import { Contact } from './pages/Contact';
import { TermsOfService } from './pages/TermsOfService';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Checkout } from './pages/Checkout';
import { PortalLogin } from './pages/PortalLogin';
import { PortalDashboard } from './pages/PortalDashboard';
import { EventsPage } from './pages/EventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { FormSessionPage } from './pages/FormSessionPage';
import { StorePage } from './pages/StorePage';
import { BCOSModulePage } from './pages/BCOSModulePage';
import { BookingPage } from './pages/BookingPage';
import { ManageBooking } from './pages/ManageBooking';
import { KeyboardShortcuts } from './components/KeyboardShortcuts';
import { ChatWidget } from './components/ChatWidget';
import { ThemeProvider } from './components/ThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Blog } from './pages/Blog';
import { BlogPost } from './pages/BlogPost';
import { DriverApp } from './pages/DriverApp';
import { OrderTracking } from './pages/OrderTracking';
import { Platform } from './pages/Platform';
import FAQPage from './pages/FAQ';
import { Welcome } from './pages/Welcome';
import { SquareCallback } from './pages/SquareCallback';
import { DemoPage } from './pages/DemoPage';
import { DemoSite } from './pages/demo/DemoSite';
import { UnoGame } from './pages/games/UnoGame';
import { GamesPage } from './pages/GamesPage';
import { VideoCallPage } from './pages/VideoCallPage';
import { AudioEngineeringPage } from './pages/AudioEngineeringPage';
import { AICreativePage } from './pages/AICreativePage';
import { NFCProductsPage } from './pages/NFCProductsPage';
import { D2CShowcasePage } from './pages/D2CShowcasePage';
import SignContractPage from './pages/SignContractPage';
import { LiveStreamPage } from './pages/LiveStreamPage';
 => import('./pages/BCOSCapabilitiesPage').catch(() => ({ default: () => null })));

import { ConnectModal } from './components/ConnectModal';
import { BookingModal } from './components/BookingModal';
import { RequestInvoiceModal } from './components/RequestInvoiceModal';
import { AngelBackingModal } from './components/AngelBackingModal';
import { ScrollToTop } from './components/ScrollToTop';
import { SEOHead } from './components/SEOHead';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './utils/firebase';
import { useCacheBuster } from './hooks/useCacheBuster';
import { syncLicenseToFirestore } from './utils/licenseHelper';

import { DynamicBrandingProvider, useDynamicBranding } from './hooks/useDynamicBranding';

function ConditionalChatWidget() {
  const location = useLocation();
  const [chatSettings, setChatSettings] = useState<{ enabled: boolean; disabledPages: string[] }>({
    enabled: true,
    disabledPages: []
  });

  useEffect(() => {
    try {
      const unsub = onSnapshot(doc(db, 'settings', 'chat_widget'), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setChatSettings({
            enabled: data.enabled !== false,
            disabledPages: Array.isArray(data.disabledPages) ? data.disabledPages : []
          });
        }
      }, (err) => {
        console.warn('Chat widget settings listener:', err);
      });
      return () => unsub();
    } catch (e) {
      // Ignore
    }
  }, []);

  const isDemoSite = location.pathname.startsWith('/demo');
  if (['/dashboard', '/card', '/code', '/uno'].includes(location.pathname) || location.pathname.startsWith('/call') || location.pathname.startsWith('/sign') || isDemoSite) {
    return null;
  }
  if (!chatSettings.enabled) return null;
  if (chatSettings.disabledPages.includes(location.pathname)) return null;

  return <ChatWidget />;
}

function AppContent() {
  useCacheBuster();
  const brand = useDynamicBranding();

  useEffect(() => {
    if (brand?.name) {
      document.title = brand.tagline ? `${brand.legalName || brand.name} | ${brand.tagline}` : (brand.legalName || brand.name);
    }
  }, [brand?.name, brand?.legalName, brand?.tagline]);

  return (
    <>
      <SEOHead />
      <ScrollToTop />
      <KeyboardShortcuts />
      <ConditionalChatWidget />
      <ConnectModal enableGlobalListener />
      <BookingModal enableGlobalListener />
      <RequestInvoiceModal enableGlobalListener />
      <AngelBackingModal enableGlobalListener />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="services" element={<Services />} />
          <Route path="contact" element={<Contact />} />
          <Route path="blog" element={<Blog />} />
          <Route path="blog/:id" element={<BlogPost />} />
          <Route path="faq" element={<FAQPage />} />
          <Route path="games" element={<GamesPage />} />
          <Route path="castcade" element={<GamesPage />} />
        </Route>
        <Route path="/uno" element={<UnoGame />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/demo/:type" element={<DemoSite />} />
        <Route path="/card" element={<BusinessCard />} />
        <Route path="/code" element={<Code />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<TermsOfService defaultTab="privacy" />} />
        <Route path="/privacy-policy" element={<TermsOfService defaultTab="privacy" />} />
        <Route path="/aup" element={<TermsOfService defaultTab="aup" />} />
        <Route path="/portal/login" element={<PortalLogin />} />
        <Route path="/portal/*" element={<PortalDashboard />} />
        <Route path="/media" element={<D2CShowcasePage />} />
        <Route path="/content" element={<D2CShowcasePage />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/square-callback" element={<SquareCallback />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/invoice/:invoiceId" element={<Checkout />} />
        <Route path="/sign/:contractId" element={<SignContractPage />} />
        <Route path="/pay/:orderId" element={<Checkout />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/store" element={<StorePage />} />
        <Route path="/store/:slug" element={<StorePage />} />
        <Route path="/track/:orderId" element={<OrderTracking />} />
        <Route path="/call" element={<VideoCallPage />} />
        <Route path="/call/:roomId" element={<VideoCallPage />} />
        <Route path="/live" element={<LiveStreamPage />} />
        <Route path="/live/:streamId" element={<LiveStreamPage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/booking/manage" element={<ManageBooking />} />
        <Route path="/forms/session/:id" element={<FormSessionPage />} />
        <Route path="/driver" element={<DriverApp />} />
        <Route path="/platform" element={<Platform />} />
        <Route path="/platform/module/:id" element={<BCOSModulePage />} />
        <Route path="/product/business-core-os" element={<Platform />} /></React.Suspense>} /></React.Suspense>} /></React.Suspense>} /></React.Suspense>} />
        <Route path="/audio" element={<AudioEngineeringPage />} />
        <Route path="/music-production" element={<AudioEngineeringPage />} />
        <Route path="/audio-engineering" element={<AudioEngineeringPage />} />
        <Route path="/ai-art" element={<AICreativePage />} />
        <Route path="/creative-services" element={<AICreativePage />} />
        <Route path="/creative" element={<AICreativePage />} />} />} />
        <Route path="/nfc" element={<NFCProductsPage />} />
        <Route path="/smart-nfc" element={<NFCProductsPage />} />
        <Route path="/nfc-products" element={<NFCProductsPage />} />
      </Routes>
    </>
  );
}

import { LocationProvider } from './contexts/LocationContext';

export default function App() {
  const [isLocked, setIsLocked] = useState(false);
  const [isChecking, setIsChecking] = useState(() => {
    if (typeof window === 'undefined') return false;
    const h = window.location.hostname;
    return !(h === 'localhost' || h === '127.0.0.1' || h.includes('seventy1.net'));
  });

  useEffect(() => {
    // Automatically self-heal Firestore settings/modules from local license manifest
    syncLicenseToFirestore(db);

    // Skip remote verification in local development or on the main Seventy One Services platform
    if (
      typeof window === 'undefined' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('seventy1.net')
    ) {
      return;
    }

    const checkStatus = async () => {
      try {
        const rawHostname = window.location.hostname;
        const cleanHost = rawHostname.replace(/^www\./, '');
        const configDomain = (siteConfig as any)?.domain && (siteConfig as any).domain !== 'yourdomain.com'
          ? (siteConfig as any).domain.replace(/^www\./, '')
          : '';
        const domainParam = configDomain || cleanHost;

        // Use canonical www.seventy1.net to prevent cross-origin 308 redirect CORS blocking
        let res: Response | null = null;
        try {
          res = await fetch(`https://www.seventy1.net/api/verify-license?domain=${encodeURIComponent(domainParam)}&hostname=${encodeURIComponent(rawHostname)}`);
        } catch {
          res = await fetch(`https://seventy1.net/api/verify-license?domain=${encodeURIComponent(domainParam)}&hostname=${encodeURIComponent(rawHostname)}`);
        }

        if (res && (res.status === 403 || res.status === 402)) {
          setIsLocked(true);
          return;
        }

        const data = await res?.json().catch(() => null);
        if (
          res?.status === 403 ||
          (data?.valid === false && data?.status !== 'not_found') ||
          data?.status === 'cancelled' ||
          data?.status === 'past_due' ||
          data?.status === 'payment_required' ||
          data?.status === 'suspended' ||
          data?.status === 'locked'
        ) {
          setIsLocked(true);
        } else if (data?.valid === true) {
          // Keep local Firestore module settings in real-time sync with upstream retention configuration
          if (Array.isArray(data.configuredModules) || data.allowCustomModules !== undefined) {
            setDoc(doc(db, 'settings', 'modules'), {
              allowedModules: data.configuredModules || null,
              allowCustomModules: data.allowCustomModules !== false
            }, { merge: true }).catch(() => {});
          }
        }
      } catch (err) {
        // Fail open on innocent network glitches
        console.warn('License verification skipped:', err);
      } finally {
        setIsChecking(false);
      }
    };

    checkStatus();
  }, []);

  if (isChecking) {
    return <div className="min-h-screen bg-black" />;
  }

  if (isLocked) {
    return <LockoutPage />;
  }

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LocationProvider>
          <DynamicBrandingProvider>
            <BrowserRouter>
              <AppContent />
            </BrowserRouter>
          </DynamicBrandingProvider>
        </LocationProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
