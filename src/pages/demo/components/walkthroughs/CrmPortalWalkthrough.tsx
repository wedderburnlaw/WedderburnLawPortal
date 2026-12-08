import React, { useState } from 'react';
import { 
  Users, UserCheck, ShoppingBag, Calendar, MessageSquare, ArrowLeft, 
  RefreshCw, ShieldCheck, Tag, Star, CreditCard, Sparkles, Send, Download
} from 'lucide-react';

interface CrmPortalWalkthroughProps {
  onClose?: () => void;
}

export function CrmPortalWalkthrough({ onClose }: CrmPortalWalkthroughProps) {
  // Toggle between 'staff_crm' and 'customer_portal'
  const [activeView, setActiveView] = useState<'staff_crm' | 'customer_portal'>('staff_crm');
  const [selectedCustomer, setSelectedCustomer] = useState<'marcus' | 'elena'>('marcus');
  const [messages, setMessages] = useState<string[]>([
    'Hello Marcus, your studio hoodie order #PKG-9102 has been packed and is ready for dispatch!',
    'Thanks! Can I also book an audio mix session for next Wednesday afternoon?'
  ]);
  const [inputMessage, setInputMessage] = useState<string>('');

  const customerData = {
    marcus: {
      name: 'Marcus Vance',
      email: 'marcus.v@example.com',
      phone: '(555) 234-5678',
      spend: '$1,420.00',
      ordersCount: 8,
      points: 420,
      tags: ['VIP', 'Repeat Buyer', 'Consulting Client'],
      notes: 'Prefers digital receipts sent via email. Fast turnaround needed for audio projects.',
      recentOrders: [
        { id: 'ORD-8821', date: 'Oct 30, 2026', total: 117.00, status: 'Out for Delivery' },
        { id: 'ORD-8714', date: 'Oct 14, 2026', total: 320.00, status: 'Fulfilled' },
        { id: 'ORD-8501', date: 'Sep 22, 2026', total: 175.00, status: 'Fulfilled' },
      ]
    },
    elena: {
      name: 'Elena Rostova',
      email: 'elena.r@example.com',
      phone: '(555) 876-5432',
      spend: '$2,850.00',
      ordersCount: 14,
      points: 850,
      tags: ['Wholesale', 'VIP Partner'],
      notes: 'Bulk merchandise client. Requires commercial tax exemption certificates on file.',
      recentOrders: [
        { id: 'ORD-8800', date: 'Oct 28, 2026', total: 650.00, status: 'Fulfilled' },
        { id: 'ORD-8690', date: 'Oct 02, 2026', total: 1200.00, status: 'Fulfilled' },
      ]
    }
  };

  const current = customerData[selectedCustomer];

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    setMessages(prev => [...prev, inputMessage.trim()]);
    setInputMessage('');
  };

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
              <h1 className="text-lg font-black tracking-tight text-white">Sovereign CRM & Client Account Portal</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-primary-500/10 text-primary-400 border border-primary-500/20 px-2 py-0.5 rounded-md">
                CRM Module
              </span>
            </div>
            <p className="text-xs text-surface-400">Zero HubSpot / Klaviyo CRM monthly fees • 100% In-House Private Customer Ledger</p>
          </div>
        </div>

        {/* View Switcher: Staff Dashboard vs Client Portal */}
        <div className="flex items-center gap-3">
          <div className="bg-surface-950 border border-surface-800 p-1 rounded-2xl flex items-center">
            <button
              onClick={() => setActiveView('staff_crm')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeView === 'staff_crm'
                  ? 'bg-primary-500 text-surface-950 shadow-md shadow-primary-500/20'
                  : 'text-surface-400 hover:text-white'
              }`}
            >
              Staff CRM View (/dashboard)
            </button>
            <button
              onClick={() => setActiveView('customer_portal')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeView === 'customer_portal'
                  ? 'bg-emerald-500 text-surface-950 shadow-md shadow-emerald-500/20'
                  : 'text-surface-400 hover:text-white'
              }`}
            >
              Client Self-Service Portal (/portal)
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Workspace ── */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6">
        
        {activeView === 'staff_crm' ? (
          /* ── STAFF CRM VIEW ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Customer Roster List (4 cols) */}
            <div className="lg:col-span-4 bg-surface-900 border border-surface-800 rounded-3xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-primary-400" /> Customer Directory
                </h3>
                <span className="text-[10px] font-bold bg-surface-800 text-surface-300 border border-surface-700 px-2 py-0.5 rounded">
                  2 VIP Selected
                </span>
              </div>

              <div className="space-y-2">
                {[
                  { key: 'marcus', name: 'Marcus Vance', email: 'marcus.v@example.com', spend: '$1,420.00', tag: 'VIP' },
                  { key: 'elena', name: 'Elena Rostova', email: 'elena.r@example.com', spend: '$2,850.00', tag: 'Wholesale' },
                ].map(cust => (
                  <div
                    key={cust.key}
                    onClick={() => setSelectedCustomer(cust.key as any)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      selectedCustomer === cust.key
                        ? 'bg-surface-950 border-primary-500 shadow-lg shadow-primary-500/10'
                        : 'bg-surface-950/60 border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white">{cust.name}</h4>
                      <span className="text-[10px] font-bold text-primary-400 bg-primary-500/10 border border-primary-500/20 px-2 py-0.5 rounded">
                        {cust.tag}
                      </span>
                    </div>
                    <p className="text-xs text-surface-400 mt-0.5">{cust.email}</p>
                    <div className="flex items-center justify-between text-xs pt-2 mt-2 border-t border-surface-850">
                      <span className="text-surface-500">Total Spend:</span>
                      <span className="font-bold text-white">{cust.spend}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Customer Dossier Card (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* Profile Header */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 text-surface-950 flex items-center justify-center font-black text-xl shadow-lg shadow-primary-500/20">
                      {current.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-black text-white">{current.name}</h2>
                        <span className="text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                          Active Client
                        </span>
                      </div>
                      <p className="text-xs text-surface-400 mt-0.5">{current.email} • {current.phone}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setActiveView('customer_portal')}
                      className="text-xs font-bold bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      View As Customer Portal →
                    </button>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-surface-950 border border-surface-800 rounded-2xl p-3.5">
                    <span className="text-[10px] uppercase font-bold text-surface-500">Lifetime Spend</span>
                    <p className="text-lg font-black text-white mt-1">{current.spend}</p>
                  </div>
                  <div className="bg-surface-950 border border-surface-800 rounded-2xl p-3.5">
                    <span className="text-[10px] uppercase font-bold text-surface-500">Orders Logged</span>
                    <p className="text-lg font-black text-white mt-1">{current.ordersCount} Purchases</p>
                  </div>
                  <div className="bg-surface-950 border border-surface-800 rounded-2xl p-3.5">
                    <span className="text-[10px] uppercase font-bold text-surface-500">Loyalty Rewards</span>
                    <p className="text-lg font-black text-primary-400 mt-1">{current.points} Points</p>
                  </div>
                  <div className="bg-surface-950 border border-surface-800 rounded-2xl p-3.5">
                    <span className="text-[10px] uppercase font-bold text-surface-500">Sovereign Cloud</span>
                    <p className="text-lg font-black text-emerald-400 mt-1">100% Private</p>
                  </div>
                </div>

                {/* Staff Private Notes */}
                <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 text-xs space-y-1">
                  <span className="font-bold text-surface-400 uppercase text-[10px]">Private Staff Internal Notes:</span>
                  <p className="text-surface-200 italic">"{current.notes}"</p>
                </div>

                {/* Recent Purchases & Receipts */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-surface-400">
                    Order Transaction History
                  </h4>
                  <div className="space-y-2">
                    {current.recentOrders.map(ord => (
                      <div key={ord.id} className="p-3.5 rounded-xl bg-surface-950 border border-surface-800 flex items-center justify-between text-xs">
                        <div className="space-y-0.5">
                          <p className="font-bold text-white">{ord.id} • {ord.date}</p>
                          <p className="text-[11px] text-surface-400">Status: <strong className="text-emerald-400">{ord.status}</strong></p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-white text-sm">${ord.total.toFixed(2)}</span>
                          <button 
                            onClick={() => alert(`Opening thermal invoice copy for ${ord.id}`)}
                            className="p-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-300"
                            title="Download Receipt"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ── CUSTOMER SELF-SERVICE PORTAL VIEW (/portal) ── */
          <div className="max-w-3xl mx-auto space-y-6">
            
            {/* Customer Welcome Header */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                  Customer Self-Service Portal
                </span>
                <h2 className="text-2xl font-black text-white mt-2">Welcome back, {current.name}</h2>
                <p className="text-xs text-surface-400">Zero passwords needed: Secure One-Time PIN (OTP) login</p>
              </div>

              <div className="text-right">
                <span className="text-xs text-surface-400">Available Loyalty Points</span>
                <p className="text-2xl font-black text-primary-400">{current.points} pts</p>
              </div>
            </div>

            {/* Live Interactive Messages with Business */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-400" /> Direct Support & Project Thread
              </h3>

              <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-3 min-h-[160px] max-h-[220px] overflow-y-auto">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
                    <div className={`p-3 rounded-2xl max-w-md text-xs ${
                      i % 2 === 0 
                        ? 'bg-surface-800 text-surface-200 rounded-tl-sm' 
                        : 'bg-primary-500 text-surface-950 font-semibold rounded-tr-sm'
                    }`}>
                      {msg}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Type a message to Seventy One Services staff..."
                  value={inputMessage}
                  onChange={e => setInputMessage(e.target.value)}
                  className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <button 
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shadow"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </div>

            {/* Client Receipts & Downloads */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-primary-400" /> My Orders & Downloads
              </h3>

              <div className="space-y-2">
                {current.recentOrders.map(ord => (
                  <div key={ord.id} className="p-3.5 rounded-2xl bg-surface-950 border border-surface-800 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-white">{ord.id} • {ord.date}</p>
                      <p className="text-[11px] text-emerald-400 font-semibold">● {ord.status}</p>
                    </div>
                    <button 
                      onClick={() => alert(`Downloading verified receipt PDF for ${ord.id}`)}
                      className="flex items-center gap-1.5 text-xs font-bold text-surface-300 hover:text-white bg-surface-800 px-3 py-1.5 rounded-xl border border-surface-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Receipt
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
