import React from 'react';
import { Clock, CheckCircle2, FileText } from 'lucide-react';

export interface InvoicingStatsViewProps {
  totalOutstanding: number;
  totalPaid: number;
  totalInvoicesCount: number;
}

/**
 * InvoicingStatsView
 * Sovereign visual component for the Invoicing metrics cards.
 * Located in src/views/dashboard/invoicing/ and protected from upstream overwrites.
 */
export function InvoicingStatsView({
  totalOutstanding,
  totalPaid,
  totalInvoicesCount,
}: InvoicingStatsViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Outstanding Revenue</p>
          <p className="text-3xl font-black text-amber-400 mt-1">${(totalOutstanding || 0).toFixed(2)}</p>
        </div>
        <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
          <Clock className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Total Collected</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">${(totalPaid || 0).toFixed(2)}</p>
        </div>
        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
          <CheckCircle2 className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Total Invoices & Quotes</p>
          <p className="text-3xl font-black text-surface-100 mt-1">{totalInvoicesCount}</p>
        </div>
        <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl">
          <FileText className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
