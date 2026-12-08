import React from 'react';

export interface OrdersStatsViewProps {
  totalVolume: number;
  totalEntriesCount: number;
  totalGrossRevenue: number;
  totalOutstanding: number;
  invoicesCount: number;
}

/**
 * OrdersStatsView
 * Sovereign visual component for the 4-card Orders & Transactions metrics suite.
 * Located in src/views/dashboard/orders/ and protected from upstream overwrites.
 */
export function OrdersStatsView({
  totalVolume,
  totalEntriesCount,
  totalGrossRevenue,
  totalOutstanding,
  invoicesCount,
}: OrdersStatsViewProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <p className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Total Volume</p>
        <p className="text-lg sm:text-2xl font-black text-white mt-1">
          ${(totalVolume || 0).toFixed(2)}
        </p>
        <p className="text-[11px] text-surface-500 mt-0.5 font-medium">{totalEntriesCount} total entries</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <p className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Paid & Collected</p>
        <p className="text-lg sm:text-2xl font-black text-emerald-400 mt-1">
          ${(totalGrossRevenue || 0).toFixed(2)}
        </p>
        <p className="text-[11px] text-emerald-400/70 mt-0.5 font-medium">Fully settled</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <p className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Pending / Due</p>
        <p className="text-lg sm:text-2xl font-black text-amber-400 mt-1">
          ${(totalOutstanding || 0).toFixed(2)}
        </p>
        <p className="text-[11px] text-amber-400/70 mt-0.5 font-medium">Awaiting payment</p>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-sm">
        <p className="text-[10px] uppercase font-bold text-surface-400 tracking-wider">Invoices & Quotes</p>
        <p className="text-lg sm:text-2xl font-black text-sky-400 mt-1">
          {invoicesCount}
        </p>
        <p className="text-[11px] text-sky-400/70 mt-0.5 font-medium">B2B client billings</p>
      </div>
    </div>
  );
}
