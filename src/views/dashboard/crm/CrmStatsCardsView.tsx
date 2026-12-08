import React from 'react';
import { TrendingUp, Calendar, FileText, ShoppingBag, Star, Clock } from 'lucide-react';

export interface CrmStatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  bg?: string;
}

export function CrmStatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = 'text-primary-400',
  bg = 'bg-primary-500/10'
}: CrmStatCardProps) {
  return (
    <div className="bg-surface-900 border border-surface-800 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between shadow-sm hover:border-surface-700 transition-colors h-full min-w-0">
      <div className="flex items-center justify-between gap-1.5 mb-2">
        <span className="text-surface-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider truncate" title={label}>{label}</span>
        <div className={`w-7 h-7 sm:w-8 sm:h-8 ${bg} rounded-xl flex items-center justify-center shrink-0`}>
          <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${color}`} />
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-base sm:text-lg lg:text-xl font-extrabold text-surface-50 tracking-tight whitespace-nowrap truncate" title={String(value)}>{value}</p>
        {sub && <p className="text-surface-400 text-[10px] sm:text-xs mt-0.5 truncate" title={sub}>{sub}</p>}
      </div>
    </div>
  );
}

export interface CrmStatsCardsViewProps {
  totalSpent: number;
  bookingsCount: number | string;
  pendingBookingsCount?: number;
  invoicesCount: number | string;
  unpaidInvoicesCount?: number;
  ordersCount: number | string;
  loyaltyPoints: number;
  tier?: string;
  lastPurchaseDate?: string;
  onSelectTab?: (tabKey: string) => void;
}

/**
 * CrmStatsCardsView
 * Sovereign visual component for the 6-card CRM customer profile metrics suite.
 * Located in src/views/dashboard/crm/ and automatically protected from upstream overwrites.
 */
export function CrmStatsCardsView({
  totalSpent,
  bookingsCount,
  pendingBookingsCount = 0,
  invoicesCount,
  unpaidInvoicesCount = 0,
  ordersCount,
  loyaltyPoints,
  tier = 'Member',
  lastPurchaseDate,
  onSelectTab,
}: CrmStatsCardsViewProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-stretch">
      <div className="min-w-0">
        <CrmStatCard
          icon={TrendingUp}
          label="Total Spent"
          value={`$${(totalSpent || 0).toFixed(2)}`}
          color="text-primary-400"
          bg="bg-primary-500/10"
        />
      </div>

      <div
        className={`min-w-0 h-full ${onSelectTab ? 'relative group cursor-pointer' : ''}`}
        onClick={() => onSelectTab?.('bookings')}
        title="View customer appointments & bookings"
      >
        <CrmStatCard
          icon={Calendar}
          label="Bookings"
          value={bookingsCount}
          color="text-emerald-400"
          bg="bg-emerald-500/10"
          sub={pendingBookingsCount > 0 ? `${pendingBookingsCount} pending` : undefined}
        />
      </div>

      <div
        className={`min-w-0 h-full ${onSelectTab ? 'relative group cursor-pointer' : ''}`}
        onClick={() => onSelectTab?.('invoices')}
        title="View customer invoices & quotes"
      >
        <CrmStatCard
          icon={FileText}
          label="Invoices"
          value={invoicesCount}
          color="text-indigo-400"
          bg="bg-indigo-500/10"
          sub={unpaidInvoicesCount > 0 ? `${unpaidInvoicesCount} unpaid` : undefined}
        />
      </div>

      <div
        className={`min-w-0 h-full ${onSelectTab ? 'relative group cursor-pointer' : ''}`}
        onClick={() => onSelectTab?.('orders')}
        title="View customer retail orders"
      >
        <CrmStatCard
          icon={ShoppingBag}
          label="Orders"
          value={ordersCount}
          color="text-amber-400"
          bg="bg-amber-500/10"
        />
      </div>

      <div className="min-w-0">
        <CrmStatCard
          icon={Star}
          label="Loyalty Pts"
          value={loyaltyPoints || 0}
          color="text-purple-400"
          bg="bg-purple-500/10"
          sub={tier}
        />
      </div>

      <div className="min-w-0">
        <CrmStatCard
          icon={Clock}
          label="Last Purchase"
          value={lastPurchaseDate || 'Never'}
          color="text-sky-400"
          bg="bg-sky-500/10"
        />
      </div>
    </div>
  );
}
