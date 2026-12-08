import React from 'react';

interface D2CStatsCardsViewProps {
  totalPublished: number;
  lifetimeUnlocksCount: number;
  membershipHookedCount: number;
  totalStreams: number;
}

export function D2CStatsCardsView({
  totalPublished,
  lifetimeUnlocksCount,
  membershipHookedCount,
  totalStreams,
}: D2CStatsCardsViewProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
      <div className="p-3.5 sm:p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-sm">
        <span className="text-[11px] font-mono text-surface-400 block mb-1 truncate">Published Drops</span>
        <span className="text-2xl sm:text-3xl font-extrabold text-surface-100">{totalPublished}</span>
        <span className="text-[10px] sm:text-xs text-emerald-400 block mt-1 font-medium truncate">Active in /media</span>
      </div>

      <div className="p-3.5 sm:p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-sm">
        <span className="text-[11px] font-mono text-surface-400 block mb-1 truncate">Lifetime Unlocks</span>
        <span className="text-2xl sm:text-3xl font-extrabold text-rose-400">{lifetimeUnlocksCount}</span>
        <span className="text-[10px] sm:text-xs text-surface-400 block mt-1 font-medium truncate">One-time purchases</span>
      </div>

      <div className="p-3.5 sm:p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-sm">
        <span className="text-[11px] font-mono text-surface-400 block mb-1 truncate">VIP Member Perks</span>
        <span className="text-2xl sm:text-3xl font-extrabold text-amber-400">{membershipHookedCount}</span>
        <span className="text-[10px] sm:text-xs text-surface-400 block mt-1 font-medium truncate">Hooked to plans</span>
      </div>

      <div className="p-3.5 sm:p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-sm">
        <span className="text-[11px] font-mono text-surface-400 block mb-1 truncate">Total Engagements</span>
        <span className="text-2xl sm:text-3xl font-extrabold text-sky-400">{totalStreams}</span>
        <span className="text-[10px] sm:text-xs text-surface-400 block mt-1 font-medium truncate">Plays & downloads</span>
      </div>
    </div>
  );
}
