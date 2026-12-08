import React from 'react';
import { Layers, DollarSign, TrendingUp, Calendar } from 'lucide-react';

export interface AgencySubscriptionsStatsViewProps {
  metrics: {
    activeCount: number;
    paidCount: number;
    freeCount: number;
    mrr: number;
    arr: number;
    upcomingCount: number;
  };
}

/**
 * AgencySubscriptionsStatsView
 * Sovereign visual component for the 4-card Agency Retainers & Subscriptions KPI metrics suite.
 * Located in src/views/dashboard/agency-subscriptions/ and protected from upstream overwrites.
 */
export function AgencySubscriptionsStatsView({
  metrics,
}: AgencySubscriptionsStatsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-surface-900 border border-surface-800 p-5 rounded-xl flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Active Retainers</div>
          <div className="text-2xl font-black text-surface-100 mt-1">{metrics.activeCount}</div>
          <div className="text-xs text-surface-500 mt-0.5">
            {metrics.paidCount} billed · {metrics.freeCount} complimentary
          </div>
        </div>
        <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
          <Layers className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 p-5 rounded-xl flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Monthly Recurring (MRR)</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            ${(metrics.mrr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-surface-500 mt-0.5">Retainer revenue/month</div>
        </div>
        <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <DollarSign className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 p-5 rounded-xl flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Annualized Run Rate (ARR)</div>
          <div className="text-2xl font-black text-amber-400 mt-1">
            ${(metrics.arr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-surface-500 mt-0.5">Projected annual retainer volume</div>
        </div>
        <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <TrendingUp className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 p-5 rounded-xl flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Upcoming Renewals</div>
          <div className="text-2xl font-black text-violet-400 mt-1">{metrics.upcomingCount}</div>
          <div className="text-xs text-surface-500 mt-0.5">Next 14 business days</div>
        </div>
        <div className="p-3 rounded-xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
          <Calendar className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
