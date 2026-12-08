import React from 'react';
import { DollarSign, CheckCircle2, Gift } from 'lucide-react';

interface GiftCardsStatsViewProps {
  totalActiveLiability: number;
  activeCardsCount: number;
  totalCardsCount: number;
}

export function GiftCardsStatsView({
  totalActiveLiability,
  activeCardsCount,
  totalCardsCount,
}: GiftCardsStatsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Total Gift Card Value Active</p>
          <p className="text-3xl font-black text-pink-400 mt-1">${totalActiveLiability.toFixed(2)}</p>
        </div>
        <div className="p-3 bg-pink-500/10 text-pink-400 rounded-xl">
          <DollarSign className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Active Gift Cards</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">
            {activeCardsCount}
          </p>
        </div>
        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
          <CheckCircle2 className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Total Issued</p>
          <p className="text-3xl font-black text-surface-100 mt-1">{totalCardsCount}</p>
        </div>
        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
          <Gift className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
