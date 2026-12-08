import React from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';

export interface ContractsStatsViewProps {
  totalCount: number;
  pendingCount: number;
  signedCount: number;
  draftCount: number;
}

/**
 * ContractsStatsView
 * Sovereign visual component for the 4-card Contracts & Legal Documents metrics suite.
 * Located in src/views/dashboard/contracts/ and protected from upstream overwrites.
 */
export function ContractsStatsView({
  totalCount,
  pendingCount,
  signedCount,
  draftCount,
}: ContractsStatsViewProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
      <div className="bg-zinc-900 border border-zinc-800 p-3 sm:p-4 rounded-xl shadow-sm">
        <span className="text-xs text-zinc-400 uppercase font-semibold">Total Documents</span>
        <p className="text-lg sm:text-2xl font-black text-zinc-100 mt-1">{totalCount}</p>
      </div>

      <div className="bg-zinc-900 border border-amber-500/30 p-3 sm:p-4 rounded-xl shadow-sm">
        <span className="text-xs text-amber-400 uppercase font-semibold flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" /> Awaiting Signature
        </span>
        <p className="text-lg sm:text-2xl font-black text-amber-400 mt-1">{pendingCount}</p>
      </div>

      <div className="bg-zinc-900 border border-emerald-500/30 p-3 sm:p-4 rounded-xl shadow-sm">
        <span className="text-xs text-emerald-400 uppercase font-semibold flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> Signed & Executed
        </span>
        <p className="text-lg sm:text-2xl font-black text-emerald-400 mt-1">{signedCount}</p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 p-3 sm:p-4 rounded-xl shadow-sm">
        <span className="text-xs text-zinc-400 uppercase font-semibold">Drafts</span>
        <p className="text-lg sm:text-2xl font-black text-zinc-300 mt-1">{draftCount}</p>
      </div>
    </div>
  );
}
