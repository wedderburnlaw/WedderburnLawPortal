import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, addDoc, serverTimestamp, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Tag, Plus, Search, Copy, CheckCircle2, Ban, Calendar, Trash2 } from 'lucide-react';
import { DiscountsTableView } from '../../views/dashboard/discounts/DiscountsTableView';

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSpend?: number;
  maxUses?: number;
  usedCount: number;
  expiresAt?: string;
  status: 'active' | 'disabled';
  createdAt: any;
}

export function DiscountsModule() {
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState<number>(20);
  const [minSpend, setMinSpend] = useState<number>(0);
  const [maxUses, setMaxUses] = useState<number>(100);
  const [expiresAt, setExpiresAt] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'discounts'));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as DiscountCode));
      docs.sort((a, b) => (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0) - (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0));
      setDiscounts(docs);
    });
    return () => unsub();
  }, []);

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || value <= 0) return;

    try {
      await addDoc(collection(db, 'discounts'), {
        code: code.toUpperCase().trim(),
        type,
        value: Number(value),
        minSpend: Number(minSpend || 0),
        maxUses: Number(maxUses || 0),
        usedCount: 0,
        expiresAt: expiresAt || null,
        status: 'active',
        createdAt: serverTimestamp()
      });
      setIsModalOpen(false);
      setCode('');
      setValue(20);
      setMinSpend(0);
      setMaxUses(100);
      setExpiresAt('');
    } catch (err: any) {
      alert('Failed to create discount code: ' + err.message);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: DiscountCode['status']) => {
    try {
      await updateDoc(doc(db, 'discounts', id), {
        status: currentStatus === 'active' ? 'disabled' : 'active'
      });
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleDeleteDiscount = async (id: string) => {
    if (!window.confirm('Delete this promo code permanently?')) return;
    try {
      await deleteDoc(doc(db, 'discounts', id));
    } catch (err: any) {
      console.error(err);
    }
  };

  const filteredDiscounts = discounts.filter(d => d.code.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
            <Tag className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight">Promo Codes & Discount Engine</h1>
            <p className="text-sm text-surface-400">Create promotional discount codes for Store checkout, POS, and Events.</p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 text-white font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-amber-900/30 shrink-0"
        >
          <Plus className="w-5 h-5" /> Create Promo Code
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-surface-900 p-4 rounded-2xl border border-surface-800">
        <div className="relative max-w-md">
          <Search className="w-5 h-5 absolute left-3 top-3 text-surface-500" />
          <input
            type="text"
            placeholder="Search promo code..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <DiscountsTableView
        discounts={filteredDiscounts}
        onToggleStatus={handleToggleStatus}
        onDeleteDiscount={handleDeleteDiscount}
      />

      {/* Modal: Create Discount */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-md p-6 space-y-6 max-h-[90vh] overflow-y-auto my-auto shadow-2xl">
            <h2 className="text-xl font-bold text-surface-100 border-b border-surface-800 pb-4">Create Promo Code</h2>
            <form onSubmit={handleCreateDiscount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Promo Code (e.g. SUMMER20) *</label>
                <input
                  type="text"
                  required
                  placeholder="SUMMER20"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm font-mono font-bold text-amber-400 focus:outline-none focus:border-amber-500 uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Discount Type</label>
                  <select
                    value={type}
                    onChange={e => setType(e.target.value as any)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2.5 text-sm text-surface-100 focus:outline-none"
                  >
                    <option value="percent">Percentage (% Off)</option>
                    <option value="fixed">Fixed Dollar ($ Off)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Discount Amount *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={value}
                    onChange={e => setValue(Number(e.target.value))}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Min Spend ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={minSpend}
                    onChange={e => setMinSpend(Number(e.target.value))}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Max Redemptions</label>
                  <input
                    type="number"
                    min="1"
                    value={maxUses}
                    onChange={e => setMaxUses(Number(e.target.value))}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Expiration Date (Optional)</label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={e => setExpiresAt(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none"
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
                  className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm transition-colors shadow-lg shadow-amber-900/30"
                >
                  Save Promo Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
