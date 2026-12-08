import React from 'react';
import { DollarSign, Users, Crown, Shield } from 'lucide-react';

export interface SubscriptionsStatsViewProps {
  totalMonthlyRecurringRevenue: number;
  activeSubscribersCount: number;
  crmVipMembersCount: number;
  membershipTiersCount: number;
}

/**
 * SubscriptionsStatsView
 * Sovereign visual component for the Subscriptions & Memberships overview metric cards.
 * Located in src/views/dashboard/subscriptions/ and protected from upstream overwrites.
 */
export function SubscriptionsStatsView({
  totalMonthlyRecurringRevenue,
  activeSubscribersCount,
  crmVipMembersCount,
  membershipTiersCount,
}: SubscriptionsStatsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Estimated MRR (Monthly)</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">${(totalMonthlyRecurringRevenue || 0).toFixed(2)}/mo</p>
        </div>
        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
          <DollarSign className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Active Subscribers</p>
          <p className="text-3xl font-black text-surface-100 mt-1">
            {activeSubscribersCount}
          </p>
        </div>
        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
          <Users className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">CRM VIP Members</p>
          <p className="text-3xl font-black text-amber-400 mt-1">
            {crmVipMembersCount}
          </p>
        </div>
        <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
          <Crown className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Membership Tiers</p>
          <p className="text-3xl font-black text-sky-400 mt-1">{membershipTiersCount}</p>
        </div>
        <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl">
          <Shield className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
