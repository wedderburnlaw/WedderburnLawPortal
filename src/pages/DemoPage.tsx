import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DEMO_TEMPLATES } from '../utils/demoData';
import { 
  ArrowRight, Sparkles, UserPlus, Smartphone, Truck, Package, 
  Calendar, Users, DollarSign, ShieldCheck, CheckCircle2, Lock, 
  ExternalLink, Layers, ArrowUpRight
} from 'lucide-react';
import { openConnectModal } from '../components/ConnectModal';

// Interactive Walkthrough Components
import { PosWalkthrough } from './demo/components/walkthroughs/PosWalkthrough';
import { DispatchWalkthrough } from './demo/components/walkthroughs/DispatchWalkthrough';
import { FulfillmentWalkthrough } from './demo/components/walkthroughs/FulfillmentWalkthrough';
import { BookingWalkthrough } from './demo/components/walkthroughs/BookingWalkthrough';
import { CrmPortalWalkthrough } from './demo/components/walkthroughs/CrmPortalWalkthrough';
import { SaaSComparisonCalculator } from './demo/components/walkthroughs/SaaSComparisonCalculator';

export function DemoPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Walkthrough state ('none' | 'pos' | 'dispatch' | 'fulfillment' | 'booking' | 'crm' | 'roi')
  const [activeWalkthrough, setActiveWalkthrough] = useState<string>(() => {
    return searchParams.get('module') || 'none';
  });

  useEffect(() => {
    const mod = searchParams.get('module');
    if (mod && ['pos', 'dispatch', 'fulfillment', 'booking', 'crm', 'roi'].includes(mod)) {
      setActiveWalkthrough(mod);
    } else if (!mod) {
      setActiveWalkthrough('none');
    }
  }, [searchParams]);

  const launchWalkthrough = (moduleKey: string) => {
    setActiveWalkthrough(moduleKey);
    setSearchParams({ module: moduleKey });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeWalkthrough = () => {
    setActiveWalkthrough('none');
    setSearchParams({});
  };

  // Render Walkthrough Sub-Apps
  if (activeWalkthrough === 'pos') {
    return <PosWalkthrough onClose={closeWalkthrough} />;
  }
  if (activeWalkthrough === 'dispatch') {
    return <DispatchWalkthrough onClose={closeWalkthrough} />;
  }
  if (activeWalkthrough === 'fulfillment') {
    return <FulfillmentWalkthrough onClose={closeWalkthrough} />;
  }
  if (activeWalkthrough === 'booking') {
    return <BookingWalkthrough onClose={closeWalkthrough} />;
  }
  if (activeWalkthrough === 'crm') {
    return <CrmPortalWalkthrough onClose={closeWalkthrough} />;
  }
  if (activeWalkthrough === 'roi') {
    return <SaaSComparisonCalculator onClose={closeWalkthrough} />;
  }

  // ─── Module Walkthroughs Definition ───
  const MODULE_WALKTHROUGHS = [
    {
      id: 'pos',
      title: 'POS & Unified Register',
      badge: 'Touch POS & Tap to Pay',
      badgeColor: 'text-primary-400 bg-primary-500/10 border-primary-500/20',
      icon: Smartphone,
      description: 'Touch-optimized register screen with simulated Tap to Pay on Phone (iOS/Android), cash drawer calculator, sales tax rules, and live digital thermal receipts.',
      cta: 'Launch Touch Register',
      features: ['Tap to Pay on Phone (NFC)', 'Cash Tender & Change Calc', 'Tax Presets (Standard / UEZ)', 'Thermal Receipt Generator']
    },
    {
      id: 'dispatch',
      title: 'Live Driver Dispatch Radar',
      badge: 'Delivery & Logistics',
      badgeColor: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
      icon: Truck,
      description: 'Real-time dispatch board showing fleet GPS tracking, incoming order queues, driver auto-assignment, and the interactive smartphone driver app with photo delivery proof.',
      cta: 'Launch Fleet Radar',
      features: ['Live Vector GPS Map', 'Driver Assignment Queue', 'Mobile Driver App Viewport', 'Photo Proof of Delivery']
    },
    {
      id: 'fulfillment',
      title: 'Warehouse Inventory & Barcode',
      badge: 'Inventory & Stock Control',
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      icon: Package,
      description: 'Warehouse packing queue with interactive laser barcode scanner simulation, multi-channel stock sync, automated low-stock warnings, and USPS 4x6 thermal shipping labels.',
      cta: 'Launch Packing Queue',
      features: ['Barcode Scanner Simulator', 'Low-Stock Reorder Triggers', 'USPS 4x6 Thermal Label', 'Automatic Inventory Decrement']
    },
    {
      id: 'booking',
      title: 'Google Calendar Scheduler',
      badge: 'Appointments & Events',
      badgeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      icon: Calendar,
      description: '2-way appointment scheduling with buffer conflict rules, dynamic client intake questionnaires, Apple/Google wallet digital pass issuance, and door ticket admissions scanner.',
      cta: 'Launch Scheduler',
      features: ['2-Way Google Calendar Sync', 'Conflict Buffer Rules', 'Digital Wallet QR Pass', 'Mobile Admissions Scanner']
    },
    {
      id: 'crm',
      title: 'Sovereign CRM & Client Portal',
      badge: 'Customer Operations',
      badgeColor: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
      icon: Users,
      description: 'Dual-sided experience: Merchant Staff CRM (lifetime value, purchase history, private notes) and the Customer Self-Service Portal (/portal) with passwordless OTP login.',
      cta: 'Launch CRM & Portal',
      features: ['Customer Spend & Loyalty Ledger', 'Staff Internal Notes', 'Self-Service Portal (/portal)', 'Passwordless OTP Sign-in']
    },
    {
      id: 'roi',
      title: 'Zero-SaaS ROI Calculator',
      badge: 'Save $5k–$15k+ Every 3 Yrs',
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      icon: DollarSign,
      description: 'Calculate your exact multi-year cash savings by eliminating recurring software subscriptions (Shopify + Toast + Klaviyo + Acuity) in favor of BCOS with $0/mo software fees.',
      cta: 'Calculate Your Savings',
      features: ['Custom Location & Volume Sliders', 'Itemized SaaS Cost Breakdown', '3-Year Retained Profit Forecast', 'Sovereign Data Vault Guarantee']
    },
  ];

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 flex flex-col font-sans selection:bg-primary-500 selection:text-surface-950">
      
      {/* ── Top Conversion Banner ── */}
      <div className="bg-gradient-to-r from-surface-900 via-surface-950 to-surface-900 border-b border-surface-800 px-4 py-3 sticky top-0 z-50 shadow-2xl backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs md:text-sm">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-surface-300">
              Business Core OS: <strong className="text-white font-bold">100% In-House Private Cloud Vault • Zero Monthly SaaS Fees</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => openConnectModal(['Website & Software Services'], 'Requesting a live 1-on-1 BCOS architecture walkthrough')}
              className="bg-primary-500 hover:bg-primary-400 text-surface-950 font-black px-4 py-1.5 rounded-xl transition-all text-xs md:text-sm shadow-lg shadow-primary-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Book 1-on-1 Walkthrough
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Container ── */}
      <div className="max-w-7xl mx-auto w-full px-4 pt-12 pb-20 space-y-16">
        
        {/* ── Hero Header ── */}
        <div className="text-center max-w-3xl mx-auto space-y-5">
          <span className="text-xs font-black tracking-widest text-primary-400 uppercase bg-primary-500/10 px-4 py-1.5 rounded-full border border-primary-500/20 inline-block">
            Zero-Friction Live Sandboxes
          </span>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white leading-tight">
            Interactive BCOS Modules
          </h1>
          <p className="text-surface-300 text-base md:text-lg leading-relaxed">
            Test our actual business operating software from the inside out. Click any operational module below to test live in-store registers, real-time driver dispatch, barcode picking queues, and client portals—zero fake checkouts required.
          </p>
        </div>

        {/* ── SECTION 1: Direct Module Walkthroughs (6 Live Sandboxes) ── */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-surface-800 pb-4">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Direct Operational Sandboxes</h2>
              <p className="text-xs text-surface-400 mt-0.5">Instant, single-click access to test each BCOS operational module</p>
            </div>
            <span className="text-xs bg-surface-900 border border-surface-800 text-surface-300 px-3 py-1 rounded-full font-bold">
              6 Interactive Mini-Apps
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {MODULE_WALKTHROUGHS.map((m) => {
              const IconComp = m.icon;
              return (
                <div
                  key={m.id}
                  onClick={() => launchWalkthrough(m.id)}
                  className="p-7 rounded-3xl text-left border border-surface-800 bg-surface-900/70 hover:bg-surface-900 hover:border-primary-500/60 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between shadow-xl hover:shadow-2xl hover:shadow-primary-500/10 transform hover:-translate-y-1 cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="p-3 rounded-2xl bg-surface-950 border border-surface-800 text-primary-400 group-hover:bg-primary-500 group-hover:text-surface-950 transition-colors">
                        <IconComp className="w-6 h-6" />
                      </div>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md border ${m.badgeColor}`}>
                        {m.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xl font-black text-white group-hover:text-primary-400 transition-colors">
                        {m.title}
                      </h3>
                      <p className="text-xs text-surface-400 leading-relaxed mt-2">
                        {m.description}
                      </p>
                    </div>

                    {/* Feature Bullets */}
                    <ul className="space-y-1.5 pt-2 border-t border-surface-850 text-xs text-surface-300">
                      {m.features.map((feat, i) => (
                        <li key={i} className="flex items-center gap-2 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-surface-800">
                    <button className="w-full flex items-center justify-center gap-2 text-xs font-black text-white bg-surface-800 group-hover:bg-primary-500 group-hover:text-surface-950 py-3 rounded-xl transition-all shadow">
                      {m.cta} <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── SECTION 2: Full Industry Storefront Sandboxes ── */}
        <div className="space-y-6 pt-8">
          <div className="flex items-center justify-between border-b border-surface-800 pb-4">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Full Industry Solution Demos</h2>
              <p className="text-xs text-surface-400 mt-0.5">Explore complete end-to-end customer storefronts paired with backend staff portals</p>
            </div>
            <span className="text-xs bg-surface-900 border border-surface-800 text-surface-300 px-3 py-1 rounded-full font-bold">
              4 Industry Stacks
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {DEMO_TEMPLATES.map((tmpl) => (
              <div
                key={tmpl.id}
                className="p-6 rounded-3xl text-left border border-surface-800 bg-surface-900/60 hover:bg-surface-900 hover:border-surface-700 transition-all duration-300 relative overflow-hidden group flex flex-col justify-between shadow-xl"
              >
                <div>
                  <div className="mb-3">
                    <span className="text-[10px] font-black text-primary-400 bg-primary-500/10 px-2.5 py-1 rounded-md border border-primary-500/20 uppercase tracking-wider">
                      {tmpl.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-white mb-2 group-hover:text-primary-400 transition-colors">
                    {tmpl.title}
                  </h3>
                  <p className="text-xs text-surface-400 leading-relaxed mb-6">
                    {tmpl.description}
                  </p>
                </div>

                <div className="space-y-2 pt-4 border-t border-surface-800">
                  <button
                    onClick={() => navigate(`/demo/${tmpl.id}`)}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-surface-800 hover:bg-surface-700 p-2.5 rounded-xl border border-surface-700 transition-colors"
                  >
                    Browse Storefront <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      navigate(`/demo/${tmpl.id}`);
                      // Storefront will allow instant 1-click simulator jump
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-primary-400 hover:text-primary-300 bg-primary-500/10 hover:bg-primary-500/20 p-2 rounded-xl border border-primary-500/20 transition-colors"
                  >
                    ⚡ Test Operations Simulator
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── SECTION 3: The Sovereign Data Vault Guarantee ── */}
        <div className="bg-gradient-to-br from-surface-900 to-surface-950 border border-surface-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">The Sovereign Data Vault Guarantee</h3>
                <p className="text-xs text-emerald-400 font-bold">100% In-House Private Google Firebase Infrastructure</p>
              </div>
            </div>
            <p className="text-xs text-surface-300 leading-relaxed">
              When you purchase Business Core OS from Seventy One Services LLC, your database, client authentication, and payment records are hosted inside your own private cloud node. Zero third-party platform lock-in, zero monthly software subscription bills, and zero provider peeking. You hold the master credentials from day one.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              onClick={() => launchWalkthrough('roi')}
              className="w-full sm:w-auto bg-surface-800 hover:bg-surface-700 text-white border border-surface-700 font-bold px-5 py-3 rounded-xl text-xs transition-colors text-center"
            >
              Calculate SaaS Savings
            </button>
            <button
              onClick={() => openConnectModal(['Website & Software Services'], 'BCOS Private Vault Intake')}
              className="w-full sm:w-auto bg-primary-500 hover:bg-primary-400 text-surface-950 font-black px-6 py-3 rounded-xl text-xs shadow-lg shadow-primary-500/20 transition-all text-center"
            >
              Schedule Intake Call
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
