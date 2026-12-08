import React, { useState } from 'react';
import { 
  DollarSign, TrendingUp, ShieldCheck, ArrowRight, CheckCircle2, 
  XCircle, ArrowLeft, RefreshCw, Sparkles, AlertCircle, Lock
} from 'lucide-react';
import { openConnectModal } from '../../../../components/ConnectModal';

interface SaaSComparisonCalculatorProps {
  onClose?: () => void;
}

export function SaaSComparisonCalculator({ onClose }: SaaSComparisonCalculatorProps) {
  const [locations, setLocations] = useState<number>(1);
  const [orderVolume, setOrderVolume] = useState<number>(350);
  const [includeDelivery, setIncludeDelivery] = useState<boolean>(true);
  const [includeMarketing, setIncludeMarketing] = useState<boolean>(true);

  // Calculate SaaS monthly costs
  const shopifyBase = 39.00;
  const posPro = locations * 89.00;
  const emailMarketing = includeMarketing ? (orderVolume > 500 ? 85.00 : 45.00) : 0;
  const bookingApp = 25.00;
  const dispatchSoftware = includeDelivery ? 150.00 : 0;
  const appPlugins = 60.00; // reviews, inventory sync, custom forms

  const monthlySaaSBleed = shopifyBase + posPro + emailMarketing + bookingApp + dispatchSoftware + appPlugins;
  const annualSaaSBleed = monthlySaaSBleed * 12;
  const threeYearSaaSBleed = annualSaaSBleed * 3;

  // BCOS Costs
  const bcosMonthlySoftwareFee = 0.0;
  const bcosTurnkeySetupFee = 1250.00;
  const threeYearBcosCost = bcosTurnkeySetupFee; // one-time fixed

  const threeYearNetSavings = Math.max(0, threeYearSaaSBleed - threeYearBcosCost);

  return (
    <div className="bg-surface-950 text-surface-100 min-h-screen flex flex-col font-sans select-none">
      
      {/* ── Top Header ── */}
      <header className="bg-surface-900 border-b border-surface-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-4">
          {onClose && (
            <button 
              onClick={onClose}
              className="p-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-lg font-black tracking-tight text-white">SaaS Cost Elimination & ROI Calculator</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                Zero-SaaS Architecture
              </span>
            </div>
            <p className="text-xs text-surface-400">Calculate how much cash your business retains by replacing recurring software subscriptions with BCOS.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => openConnectModal(['Website & Software Services'], 'BCOS SaaS Cost Elimination Inquiry')}
            className="flex items-center gap-1.5 text-xs font-black bg-primary-500 hover:bg-primary-400 text-surface-950 px-4 py-2 rounded-xl transition-all shadow-lg shadow-primary-500/20"
          >
            Deploy This System <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── Main Content ── */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-8">
        
        {/* Interactive Sliders & Toggles */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Register Count Slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-surface-400 uppercase">Physical Locations / Registers:</span>
              <span className="font-black text-white text-sm">{locations} Register{locations > 1 ? 's' : ''}</span>
            </div>
            <input 
              type="range"
              min="1"
              max="5"
              step="1"
              value={locations}
              onChange={e => setLocations(parseInt(e.target.value))}
              className="w-full accent-primary-500 h-2 bg-surface-950 rounded-lg cursor-pointer"
            />
            <p className="text-[11px] text-surface-500">Shopify POS Pro charges $89/mo for every active terminal.</p>
          </div>

          {/* Monthly Orders Slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-surface-400 uppercase">Monthly Customer Transactions:</span>
              <span className="font-black text-white text-sm">{orderVolume} Orders</span>
            </div>
            <input 
              type="range"
              min="50"
              max="2000"
              step="50"
              value={orderVolume}
              onChange={e => setOrderVolume(parseInt(e.target.value))}
              className="w-full accent-primary-500 h-2 bg-surface-950 rounded-lg cursor-pointer"
            />
            <p className="text-[11px] text-surface-500">Tier pricing scales aggressively on HubSpot & Klaviyo.</p>
          </div>

          {/* Module Toggles */}
          <div className="space-y-2 text-xs">
            <span className="font-bold text-surface-400 uppercase block">Active Capabilities:</span>
            <div className="flex flex-col gap-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-surface-300 hover:text-white">
                <input 
                  type="checkbox"
                  checked={includeDelivery}
                  onChange={e => setIncludeDelivery(e.target.checked)}
                  className="rounded border-surface-700 bg-surface-950 accent-primary-500 w-4 h-4"
                />
                <span>Local Driver Dispatch (e.g. Onfleet $150/mo)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-surface-300 hover:text-white">
                <input 
                  type="checkbox"
                  checked={includeMarketing}
                  onChange={e => setIncludeMarketing(e.target.checked)}
                  className="rounded border-surface-700 bg-surface-950 accent-primary-500 w-4 h-4"
                />
                <span>Automated Email & SMS CRM Blasts</span>
              </label>
            </div>
          </div>
        </div>

        {/* ── Side-by-Side Cost Comparison Cards ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* LEFT: Fragmented Third-Party SaaS Stack */}
          <div className="bg-surface-900 border border-red-500/30 rounded-3xl p-6 shadow-xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-red-500"></div>

            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-red-400 bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
                  Fragmented SaaS Model
                </span>
                <h3 className="text-2xl font-black text-white mt-2">The Monthly SaaS Bleed</h3>
              </div>
              <XCircle className="w-8 h-8 text-red-400" />
            </div>

            <div className="space-y-3 text-xs border-y border-surface-800 py-4">
              <div className="flex justify-between">
                <span className="text-surface-400">Shopify Core Plan:</span>
                <span className="font-mono text-white font-bold">${shopifyBase.toFixed(2)}/mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-400">Shopify POS Pro ({locations} terminal):</span>
                <span className="font-mono text-white font-bold">${posPro.toFixed(2)}/mo</span>
              </div>
              {includeMarketing && (
                <div className="flex justify-between">
                  <span className="text-surface-400">Klaviyo / Mailchimp Email Blasts:</span>
                  <span className="font-mono text-white font-bold">${emailMarketing.toFixed(2)}/mo</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-surface-400">Acuity / Calendly Booking:</span>
                <span className="font-mono text-white font-bold">${bookingApp.toFixed(2)}/mo</span>
              </div>
              {includeDelivery && (
                <div className="flex justify-between">
                  <span className="text-surface-400">Onfleet Delivery Driver Dispatch:</span>
                  <span className="font-mono text-white font-bold">${dispatchSoftware.toFixed(2)}/mo</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-surface-400">App Store Plugins (Backups, reviews, forms):</span>
                <span className="font-mono text-white font-bold">${appPlugins.toFixed(2)}/mo</span>
              </div>
            </div>

            <div className="space-y-2 bg-surface-950 p-4 rounded-2xl border border-surface-800 text-xs">
              <div className="flex justify-between text-surface-400">
                <span>Monthly Recurring Bill:</span>
                <span className="text-base font-black text-red-400">${monthlySaaSBleed.toFixed(2)} / mo</span>
              </div>
              <div className="flex justify-between text-surface-400">
                <span>Annual Cash Outflow:</span>
                <span className="font-bold text-white">${annualSaaSBleed.toFixed(2)} / yr</span>
              </div>
              <div className="flex justify-between text-sm font-black text-red-400 pt-2 border-t border-surface-800">
                <span>3-Year Cumulative Cost:</span>
                <span>${threeYearSaaSBleed.toFixed(2)}</span>
              </div>
            </div>

            <div className="text-[11px] text-surface-500 space-y-1">
              <p>⚠️ Price hikes occur every year without your consent.</p>
              <p>⚠️ If you stop paying monthly, they shut down your store and lock your client data.</p>
            </div>
          </div>

          {/* RIGHT: Business Core OS (BCOS) Sovereign Architecture */}
          <div className="bg-surface-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-emerald-500"></div>

            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                  Business Core OS Standard
                </span>
                <h3 className="text-2xl font-black text-white mt-2">100% In-House Ownership</h3>
              </div>
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>

            <div className="space-y-3 text-xs border-y border-surface-800 py-4">
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">Touch POS & Hardware-Free Tap to Pay:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 / mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">2-Way Google Calendar Scheduler:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 / mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">Fleet Delivery Driver Dispatch & Radar:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 / mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">Warehouse Barcode Fulfillment & Inventory:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 / mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">Private Sovereign Cloud Data Vault (Firebase):</span>
                <span className="font-mono text-emerald-400 font-bold">FREE FOREVER</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-300 font-semibold">Customer Self-Service Account Portal:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 / mo</span>
              </div>
            </div>

            <div className="space-y-2 bg-surface-950 p-4 rounded-2xl border border-surface-800 text-xs">
              <div className="flex justify-between text-surface-400">
                <span>Monthly Recurring Bill:</span>
                <span className="text-base font-black text-emerald-400">$0.00 / month</span>
              </div>
              <div className="flex justify-between text-surface-400">
                <span>Turnkey Deployment & Asset Intake:</span>
                <span className="font-bold text-white">$1,250.00 (One-Time Fixed)</span>
              </div>
              <div className="flex justify-between text-sm font-black text-emerald-400 pt-2 border-t border-surface-800">
                <span>3-Year Cumulative Cost:</span>
                <span>$1,250.00 Flat</span>
              </div>
            </div>

            {/* 3-Year Savings Highlight Box */}
            <div className="bg-gradient-to-r from-emerald-500/20 to-primary-500/20 border border-emerald-500/40 rounded-2xl p-5 text-center space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                Your 3-Year Retained Cash Profit
              </span>
              <p className="text-3xl font-black text-white">
                +${threeYearNetSavings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-surface-300">
                Direct savings kept in your bank account instead of paying SaaS software licenses.
              </p>
            </div>
          </div>
        </div>

        {/* ── Sovereign Data Vault Guarantee ── */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary-400" />
              <h4 className="text-lg font-black text-white">The Sovereign Data Vault Guarantee</h4>
            </div>
            <p className="text-xs text-surface-400 leading-relaxed">
              When we deploy your BCOS stack, the Google Firebase infrastructure (database, authentication, media storage) is registered directly under your root account. You hold 100% of the cryptographic keys. Seventy One Services LLC has zero recurring backdoors and zero claims to your data.
            </p>
          </div>

          <button
            onClick={() => openConnectModal(['Website & Software Services'], 'Requesting BCOS Private Architecture Walkthrough')}
            className="w-full md:w-auto bg-surface-800 hover:bg-surface-700 text-white border border-surface-700 font-bold px-6 py-3.5 rounded-2xl text-xs transition-colors shrink-0"
          >
            Book Architecture Walkthrough
          </button>
        </div>

      </div>
    </div>
  );
}
