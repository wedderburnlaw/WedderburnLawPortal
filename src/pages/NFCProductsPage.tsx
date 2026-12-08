import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wifi, CreditCard, FileText, Sparkles, CheckCircle2, ArrowRight,
  ArrowLeft, ShoppingBag, Smartphone, Layers, Globe, RefreshCw,
  ShieldCheck, Share2, MapPin, Store, Utensils, Building2,
  Palette, UserPlus, Phone, Mail, Award, Check
} from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { openConnectModal } from '../components/ConnectModal';

interface ProductCardProps {
  title: string;
  badge: string;
  badgeColor: string;
  icon: any;
  materials: string[];
  description: string;
  features: string[];
  useCases: string[];
  highlight: string;
}

export function NFCProductsPage() {
  const [activeTab, setActiveTab] = useState<'all' | 'cards' | 'paper' | 'stickers'>('all');

  const products: ProductCardProps[] = [
    {
      title: 'Smart NFC Business Cards',
      badge: 'Executive & Metal Finish',
      badgeColor: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      icon: CreditCard,
      materials: ['Matte Black Laser-Cut Metal', 'Natural Bamboo & Walnut Wood', 'Ultra-Heavyweight PVC'],
      description: 'The definitive physical networking tool. A single tap against any smartphone instantly exchanges contact information, downloads your complete vCard address book profile, and logs their details back into your in-house CRM.',
      features: [
        'Instant 1-tap contact exchange (vCard download)',
        'Frictionless 2-way lead capture syncing directly into CRM',
        'Laser-engraved custom branding, logos, and typography',
        'Built-in QR code fallback for 100% universal device compatibility',
        'Lifetime durability — eliminate paper card reorders forever'
      ],
      useCases: ['Business Executives & Founders', 'Sales Professionals & Realtors', 'Independent Contractors', 'Artists & Audio Engineers'],
      highlight: 'Never order paper business cards again. One permanent card for a lifetime of frictionless connections.'
    },
    {
      title: 'Smart NFC Paper Stationery',
      badge: 'Stationary Advertising',
      badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      icon: FileText,
      materials: ['Heavyweight Textured Stationery', 'Laminated Linen Cardstock', 'Certified Archival Stock'],
      description: 'Ultra-thin microchips embedded invisibly within high-grade paper stock. Transform physical stationary, executive proposals, brochures, and certificates into interactive digital launchpads with a single smartphone tap.',
      features: [
        'Invisible microchip embedding inside premium stationery',
        'Tap to launch custom websites, portfolios, or confidential proposals',
        'Direct connection to digital contracts, payment portals, or video pitches',
        'Zero-app requirement on all modern iPhones and Android devices',
        'Cloud-reprogrammable destination URL over the air'
      ],
      useCases: ['Luxury Stationery & Brand Letterheads', 'Formal Event & Gala Invitations', 'Product Certificates of Authenticity', 'Real Estate & Architectural Proposals'],
      highlight: 'Stationary advertising that bridges physical tactile print directly to your custom interactive digital portal.'
    },
    {
      title: 'Smart NFC Sticker Paper & Adhesive Decals',
      badge: 'Deploy Everywhere',
      badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      icon: Layers,
      materials: ['Weatherproof Vinyl Adhesive', 'High-Tack Gloss Paper Decals', 'Clear Film Overlay Stickers'],
      description: 'Versatile adhesive smart stickers you can place virtually anywhere. Turn counters, windows, dining tables, packaging, product tags, and event signage into interactive digital touchpoints for instant customer interaction.',
      features: [
        'Industrial peel-and-stick adhesive for indoor and outdoor surfaces',
        'Tap to open digital menus, Google Review pages, or direct checkout',
        'Instant Wi-Fi connection or customer portal launch without typing',
        'Water-resistant, scratch-proof, and UV-stabilized coating',
        'Track physical tap engagement and stationary advertising conversions'
      ],
      useCases: ['Restaurant Dining Tables & Bars', 'Storefront Windows & POS Checkout Counters', 'Product Packaging & Delivery Boxes', 'Vehicle Decals & Event Booths'],
      highlight: 'Turn any physical stationary surface into an instant digital portal with zero app installation.'
    }
  ];

  const capabilities = [
    {
      title: 'Universal Phone Compatibility',
      desc: 'NFC sensors are built into all iPhones (iPhone 7 through iPhone 16) and Android phones. Zero apps or downloads required.',
      icon: Smartphone
    },
    {
      title: 'Over-The-Air Cloud Reprogramming',
      desc: 'Change your tap destination URL, business phone, or linked website anytime via the cloud without reprinting or buying new stock.',
      icon: RefreshCw
    },
    {
      title: 'Two-Way CRM Lead Integration',
      desc: 'Whenever a client taps, they can submit their phone number or email back in 5 seconds, logging directly into your live CRM.',
      icon: Share2
    },
    {
      title: 'Dual NFC + QR Redundancy',
      desc: 'Every item can be paired with an encoded custom QR code to guarantee accessibility even for older devices or camera users.',
      icon: Globe
    },
    {
      title: 'Stationary Advertising ROI',
      desc: 'Track and measure physical engagement. Know exactly how many customers tap your stickers, stationery, and cards.',
      icon: Sparkles
    },
    {
      title: 'Durable & Weatherproof',
      desc: 'Built with rugged materials, water-resistant laminates, and shielded microchips designed to withstand daily use and handling.',
      icon: ShieldCheck
    }
  ];

  const industries = [
    {
      icon: Store,
      name: 'Retail & Boutiques',
      application: 'Smart stickers on checkout counters and bags for 1-tap customer loyalty, reviews, and reorders.'
    },
    {
      icon: Utensils,
      name: 'Restaurants & Cafes',
      application: 'Waterproof smart stickers on dining tables for contactless digital menus, Wi-Fi login, and tips.'
    },
    {
      icon: Building2,
      name: 'Real Estate & Construction',
      application: 'Smart paper brochures and metal cards linking directly to 3D virtual walkthroughs and floorplans.'
    },
    {
      icon: Palette,
      name: 'Creative Studios & Audio',
      application: 'Stickers on physical merchandise and smart cards linking to audio showcases and digital art galleries.'
    }
  ];

  const filteredProducts = activeTab === 'all' 
    ? products 
    : activeTab === 'cards' 
    ? [products[0]] 
    : activeTab === 'paper' 
    ? [products[1]] 
    : [products[2]];

  const handleInquire = (productTitle?: string) => {
    openConnectModal(
      ['Technology & Consulting', 'Website & Software Services'],
      productTitle 
        ? `Inquiring about ${productTitle} (custom encoding and stationary branding)` 
        : 'Inquiring about Smart NFC Products (Cards, Stationery Paper & Adhesive Stickers)'
    );
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 selection:bg-primary-500/30 selection:text-primary-300">
      
      {/* Top Breadcrumb Nav */}
      <div className="max-w-6xl mx-auto px-6 pt-8 pb-4">
        <Link 
          to="/platform" 
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-surface-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Business Core OS
        </Link>
      </div>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-12 md:py-20 border-b border-surface-800/80">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30 mb-6">
              <Wifi className="w-3.5 h-3.5 text-purple-400 rotate-90" />
              Next-Gen Contactless NFC Physical-to-Digital Bridge
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-extrabold text-white tracking-tight leading-[1.1] mb-6">
              Smart NFC Cards, Paper & Adhesive Stickers
            </h1>
            
            <p className="text-lg sm:text-xl text-surface-300 font-light leading-relaxed mb-8">
              One tap against any smartphone unlocks your world. Program premium physical cards, luxury stationery paper, and adhesive sticker decals to launch custom websites, exchange vCards directly into client address books, and log leads into your CRM—with zero apps required.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => handleInquire()}
                className="px-6 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
              >
                <UserPlus className="w-4 h-4" />
                Inquire & Custom Order
              </button>

              <Link
                to="/card"
                className="px-6 py-3.5 bg-surface-900 hover:bg-surface-800 text-surface-100 font-semibold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
              >
                <CreditCard className="w-4 h-4 text-purple-400" />
                Try Interactive Card Demo
              </Link>

              <Link
                to="/store"
                className="px-6 py-3.5 bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-white font-semibold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                Online Store
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Product Category Filter Tabs */}
      <section className="py-6 bg-surface-900/50 border-b border-surface-800/80 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { id: 'all', label: 'All Products' },
              { id: 'cards', label: 'Smart NFC Cards' },
              { id: 'paper', label: 'Smart NFC Paper' },
              { id: 'stickers', label: 'Smart Sticker Paper' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-primary-500 text-black shadow-md'
                    : 'bg-surface-800 text-surface-300 hover:text-white hover:bg-surface-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono text-surface-400 hidden sm:block">
            ⚡ Powered by NTAG215 / NTAG216 Cloud Microchips
          </div>
        </div>
      </section>

      {/* Product Lineup Deep-Dive */}
      <section className="py-16 sm:py-24 border-b border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6 space-y-16">
          {filteredProducts.map((p, idx) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-surface-900/80 border border-surface-800 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden"
              >
                <div className="grid lg:grid-cols-12 gap-8 items-start">
                  
                  {/* Left Column: Product Details */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center shrink-0">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider mb-1 ${p.badgeColor}`}>
                          {p.badge}
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                          {p.title}
                        </h2>
                      </div>
                    </div>

                    <p className="text-sm sm:text-base text-surface-300 leading-relaxed font-light">
                      {p.description}
                    </p>

                    <div className="bg-surface-950/70 border border-surface-800/80 rounded-2xl p-4">
                      <span className="text-xs font-mono font-bold text-primary-400 uppercase tracking-wider block mb-2">
                        Premium Material Options:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {p.materials.map(m => (
                          <span key={m} className="px-3 py-1 rounded-lg bg-surface-900 text-surface-200 text-xs font-medium border border-surface-700/80">
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2">
                      <span className="text-xs font-bold text-surface-400 uppercase tracking-wider block">
                        Core Capabilities:
                      </span>
                      <ul className="space-y-2 text-xs sm:text-sm text-surface-300">
                        {p.features.map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleInquire(p.title)}
                        className="px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-md flex items-center gap-2 text-xs uppercase tracking-wider cursor-pointer border-none"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Inquire About {p.title}
                      </button>

                      <Link
                        to="/store"
                        className="px-4 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white rounded-xl transition-colors text-xs font-semibold flex items-center gap-1.5 border border-surface-700"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                        Check Store Availability
                      </Link>
                    </div>
                  </div>

                  {/* Right Column: Visual Card Showcase & Use Cases */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="bg-gradient-to-br from-surface-950 to-surface-900 border border-primary-500/20 rounded-2xl p-6 shadow-inner text-center space-y-4">
                      
                      {/* Product Visual Mock */}
                      <div className="relative mx-auto w-full max-w-[280px] h-[170px] rounded-2xl bg-gradient-to-tr from-slate-950 via-slate-900 to-zinc-900 border border-white/20 p-5 shadow-2xl flex flex-col justify-between overflow-hidden text-left">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-primary-500/20 text-primary-300 font-black text-xs flex items-center justify-center border border-primary-500/30">
                              71
                            </div>
                            <span className="text-xs font-bold text-white">Seventy One Services</span>
                          </div>
                          <Wifi className="w-4 h-4 text-primary-400 rotate-90 animate-pulse" />
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="w-8 h-5 rounded bg-amber-400/90 border border-amber-300/60 flex items-center justify-center">
                            <div className="w-5 h-2.5 border border-amber-900/40 rounded-2xs"></div>
                          </div>
                          <span className="text-[10px] font-mono text-surface-400">TAP SMART CHIP</span>
                        </div>

                        <div className="flex justify-between items-end border-t border-white/10 pt-2 text-[10px] text-surface-400 font-mono">
                          <span>{p.title}</span>
                          <span className="text-primary-400 font-bold">1-TAP SYNC</span>
                        </div>
                      </div>

                      <p className="text-xs text-primary-300/90 font-medium italic">
                        "{p.highlight}"
                      </p>
                    </div>

                    <div className="bg-surface-950/60 border border-surface-800 rounded-2xl p-5 space-y-3">
                      <span className="text-xs font-bold text-surface-200 uppercase tracking-wider block">
                        Ideal Applications:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {p.useCases.map(uc => (
                          <span key={uc} className="px-3 py-1 bg-surface-900 rounded-lg text-surface-300 text-xs border border-surface-800">
                            • {uc}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Technology & Capabilities Grid */}
      <section className="py-16 sm:py-24 bg-surface-900/30 border-b border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono font-bold text-primary-400 uppercase tracking-widest block mb-2">
              Architecture & Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight">
              Why Smart NFC Changes the Marketing Equation
            </h2>
            <p className="text-surface-400 text-sm sm:text-base mt-4 font-light">
              Traditional printed stationery and paper cards get thrown away. Smart NFC hardware transforms every physical item into an interactive, trackable, and dynamically reprogrammable digital bridge.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {capabilities.map(cap => {
              const CapIcon = cap.icon;
              return (
                <div 
                  key={cap.title}
                  className="bg-surface-900/80 border border-surface-800 rounded-2xl p-6 space-y-3 hover:border-primary-500/40 transition-all shadow-sm"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center">
                    <CapIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">{cap.title}</h3>
                  <p className="text-xs sm:text-sm text-surface-400 leading-relaxed font-light">{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stationary Advertising by Industry */}
      <section className="py-16 sm:py-24 border-b border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono font-bold text-purple-400 uppercase tracking-widest block mb-2">
              Stationary Advertising in Action
            </span>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight">
              Real-World Deployment Scenarios
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {industries.map(ind => {
              const IndIcon = ind.icon;
              return (
                <div key={ind.name} className="bg-surface-900/60 border border-surface-800 rounded-2xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300 flex items-center justify-center">
                    <IndIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{ind.name}</h3>
                  <p className="text-xs text-surface-400 leading-relaxed">{ind.application}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="bg-gradient-to-r from-surface-900 via-primary-950/40 to-surface-900 border border-primary-500/30 rounded-3xl p-8 sm:p-12 text-center relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-1/4 w-64 h-64 bg-primary-500/10 rounded-full blur-[80px] pointer-events-none"></div>

            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-primary-500/10 text-primary-300 border border-primary-500/20">
                <Wifi className="w-3.5 h-3.5 text-primary-400 rotate-90" />
                Custom In-House Encoding & Delivery
              </span>

              <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight">
                Ready to Upgrade to Smart NFC Physical Hardware?
              </h2>

              <p className="text-sm sm:text-base text-surface-300 font-light leading-relaxed">
                We handle the hardware encoding, QR generation, custom branding, and native CRM syncing. Get your custom metal cards, stationery paper, or sticker decal rolls delivered ready to tap.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => handleInquire()}
                  className="px-6 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
                >
                  <UserPlus className="w-4 h-4" />
                  Inquire About This Service
                </button>

                <Link
                  to="/card"
                  className="px-6 py-3.5 bg-surface-900 hover:bg-surface-800 text-surface-200 hover:text-white font-semibold rounded-xl transition-all border border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-purple-400" />
                  View Interactive Card Demo
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
