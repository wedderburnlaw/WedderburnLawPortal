import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, addDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Gift, Plus, Search, DollarSign, Copy, CheckCircle2, Clock, Ban } from 'lucide-react';
import { GiftCardsStatsView } from '../../views/dashboard/gift-cards/GiftCardsStatsView';

export interface GiftCard {
  id: string;
  code: string;
  initialBalance: number;
  currentBalance: number;
  assignedEmail?: string;
  status: 'active' | 'empty' | 'disabled';
  createdAt: any;
}

export function GiftCardsModule() {
  const [giftCards, setGiftCards] = useState<GiftCard[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialAmount, setInitialAmount] = useState<number>(50);
  const [recipientEmail, setRecipientEmail] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'gift_cards'));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as GiftCard));
      docs.sort((a, b) => (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0) - (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0));
      setGiftCards(docs);
    });
    return () => unsub();
  }, []);

  const generateCode = () => {
    const part = () => Math.floor(1000 + Math.random() * 9000).toString();
    return `GC-${part()}-${part()}-${part()}`;
  };

  const handleIssueGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (initialAmount <= 0) {
      alert('Please enter a valid gift card amount.');
      return;
    }

    const code = generateCode();
    try {
      await addDoc(collection(db, 'gift_cards'), {
        code,
        initialBalance: Number(initialAmount),
        currentBalance: Number(initialAmount),
        assignedEmail: recipientEmail.toLowerCase() || null,
        status: 'active',
        createdAt: serverTimestamp()
      });
      setIsModalOpen(false);
      setInitialAmount(50);
      setRecipientEmail('');
    } catch (err: any) {
      console.error(err);
      alert('Failed to issue gift card: ' + err.message);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: GiftCard['status']) => {
    try {
      const nextStatus = currentStatus === 'active' ? 'disabled' : 'active';
      await updateDoc(doc(db, 'gift_cards', id), { status: nextStatus });
    } catch (err: any) {
      console.error(err);
    }
  };

  const filteredCards = giftCards.filter(card => {
    const matchesSearch = card.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (card.assignedEmail && card.assignedEmail.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const totalActiveLiability = giftCards
    .filter(c => c.status === 'active')
    .reduce((sum, c) => sum + (c.currentBalance || 0), 0);

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-pink-500/10 text-pink-400 rounded-xl border border-pink-500/20">
            <Gift className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight">Gift Cards & Store Credit</h1>
            <p className="text-sm text-surface-400">Issue digital gift cards scannable at POS or redeemable online.</p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-pink-600 hover:bg-pink-500 text-white font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-pink-900/30 shrink-0"
        >
          <Plus className="w-5 h-5" /> Issue Digital Gift Card
        </button>
      </div>

      {/* Stats Overview */}
      <GiftCardsStatsView
        totalActiveLiability={totalActiveLiability}
        activeCardsCount={giftCards.filter(c => c.status === 'active' && c.currentBalance > 0).length}
        totalCardsCount={giftCards.length}
      />

      {/* Search Bar */}
      <div className="bg-surface-900 p-4 rounded-2xl border border-surface-800">
        <div className="relative max-w-md">
          <Search className="w-5 h-5 absolute left-3 top-3 text-surface-500" />
          <input
            type="text"
            placeholder="Search by 16-digit code or email..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-pink-500"
          />
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-4">
        {filteredCards.length === 0 ? (
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 text-center text-surface-400">
            No gift cards found. Tap "Issue Digital Gift Card" to generate one.
          </div>
        ) : (
          filteredCards.map((card) => (
            <div key={card.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-pink-400 text-base tracking-wider">{card.code}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(card.code);
                        alert(`Copied Code ${card.code} to clipboard!`);
                      }}
                      className="p-1 rounded bg-surface-800 hover:bg-surface-700 text-surface-300"
                      title="Copy Code"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-surface-400 mt-1">
                    {card.assignedEmail ? (
                      <span>Recipient: <strong className="text-surface-200">{card.assignedEmail}</strong></span>
                    ) : (
                      <span className="italic text-surface-500">Unassigned / Unclaimed</span>
                    )}
                  </p>
                </div>
                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase shrink-0 ${
                  card.status === 'active' && card.currentBalance > 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                  card.currentBalance === 0 ? 'bg-surface-800 text-surface-400' :
                  'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}>
                  {card.currentBalance === 0 ? 'Empty' : card.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-surface-950/60 p-2.5 rounded-xl border border-surface-800/60">
                <div>
                  <span className="text-surface-500 block">Initial Value</span>
                  <span className="font-semibold text-surface-200">${(card.initialBalance || 0).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-surface-500 block">Remaining Balance</span>
                  <span className="font-extrabold text-emerald-400 text-sm">${(card.currentBalance || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-surface-800/60">
                <button
                  onClick={() => handleToggleStatus(card.id, card.status)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    card.status === 'active' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  {card.status === 'active' ? 'Disable Card' : 'Enable Card'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Gift Cards Table (Desktop >= md) */}
      <div className="hidden md:block bg-surface-900 rounded-2xl border border-surface-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-surface-300 min-w-[700px]">
            <thead className="bg-surface-950 text-surface-400 uppercase text-xs font-semibold border-b border-surface-800">
              <tr>
                <th className="p-4">Gift Card Code</th>
                <th className="p-4">Assigned Client</th>
                <th className="p-4">Original Value</th>
                <th className="p-4">Remaining Balance</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-800">
              {filteredCards.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center p-8 text-surface-500">
                    No gift cards found. Click "Issue Digital Gift Card" to generate one.
                  </td>
                </tr>
              ) : (
                filteredCards.map((card) => (
                  <tr key={card.id} className="hover:bg-surface-800/40 transition-colors">
                    <td className="p-4 font-mono font-extrabold text-surface-100 tracking-wider">
                      {card.code}
                    </td>
                    <td className="p-4 text-surface-300">
                      {card.assignedEmail || <span className="text-surface-500 italic">Unassigned (Unclaimed)</span>}
                    </td>
                    <td className="p-4 text-surface-400">${(card.initialBalance || 0).toFixed(2)}</td>
                    <td className="p-4 font-extrabold text-emerald-400">${(card.currentBalance || 0).toFixed(2)}</td>
                    <td className="p-4">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                        card.status === 'active' && card.currentBalance > 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        card.currentBalance === 0 ? 'bg-surface-800 text-surface-400' :
                        'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {card.currentBalance === 0 ? 'Empty' : card.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(card.code);
                          alert(`Copied Code ${card.code} to clipboard!`);
                        }}
                        title="Copy Code"
                        className="bg-surface-800 hover:bg-surface-700 text-surface-200 p-1.5 rounded-lg transition-colors inline-block"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(card.id, card.status)}
                        title={card.status === 'active' ? 'Disable Gift Card' : 'Enable Gift Card'}
                        className={`p-1.5 rounded-lg transition-colors inline-block ${
                          card.status === 'active' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Issue Gift Card */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-md p-6 space-y-6 max-h-[90vh] overflow-y-auto my-auto shadow-2xl">
            <h2 className="text-xl font-bold text-surface-100 border-b border-surface-800 pb-4 flex items-center gap-2">
              <Gift className="w-6 h-6 text-pink-400" /> Issue Digital Gift Card
            </h2>

            <form onSubmit={handleIssueGiftCard} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                  Gift Card Value ($) *
                </label>
                <input
                  type="number"
                  min="5"
                  step="5"
                  required
                  value={initialAmount}
                  onChange={e => setInitialAmount(Number(e.target.value))}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-lg font-bold text-emerald-400 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                  Assign To Client Email (Optional)
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={e => setRecipientEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-surface-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-surface-700 text-surface-300 hover:bg-surface-800 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-sm transition-colors shadow-lg shadow-pink-900/30"
                >
                  Generate Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
