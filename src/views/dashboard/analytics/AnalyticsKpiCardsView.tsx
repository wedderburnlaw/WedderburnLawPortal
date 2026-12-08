import React from 'react';
import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, Receipt, Package, CreditCard, Activity, Users } from 'lucide-react';

export interface AnalyticsKpiCardsViewProps {
  financialMetrics: {
    totalLifetimeGross: number;
    periodRevenue: number;
    invoiceOutstanding: number;
    totalInvoicesCount: number;
    invoicesPaidCount: number;
    totalPaidTransactionsCount: number;
    averageOrderValue: number;
  };
  showInvoicesPrimary: boolean;
  totalProductsCount: number;
  lowStockProductsCount: number;
  totalCustomersCount: number;
  topCustomersCount: number;
}

/**
 * AnalyticsKpiCardsView
 * Sovereign visual component for the 4 master KPI cards in the Analytics dashboard.
 * Located in src/views/dashboard/analytics/ and protected from upstream overwrites.
 */
export function AnalyticsKpiCardsView({
  financialMetrics,
  showInvoicesPrimary,
  totalProductsCount,
  lowStockProductsCount,
  totalCustomersCount,
  topCustomersCount,
}: AnalyticsKpiCardsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {/* Total Lifetime Collected */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden group shadow-lg"
      >
        <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-110 transition-transform duration-500">
          <DollarSign className="w-24 h-24 text-primary-500" />
        </div>
        <div className="relative z-10">
          <div className="w-11 h-11 rounded-2xl bg-primary-500/10 text-primary-400 border border-primary-500/20 flex items-center justify-center mb-4">
            <TrendingUp className="w-5 h-5" />
          </div>
          <p className="text-surface-400 text-xs font-mono uppercase tracking-wider mb-1">
            Lifetime Gross Collected
          </p>
          <h3 className="text-3xl font-bold text-surface-50 font-mono tracking-tight">
            ${(financialMetrics.totalLifetimeGross || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
          <p className="text-[11px] text-surface-400 mt-2 font-light">
            Selected period: <span className="font-semibold text-emerald-400 font-mono">${(financialMetrics.periodRevenue || 0).toFixed(2)}</span>
          </p>
        </div>
      </motion.div>

      {/* Secondary Card: Outstanding Receivables or Catalog Products */}
      {showInvoicesPrimary ? (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden group shadow-lg"
        >
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-110 transition-transform duration-500">
            <Receipt className="w-24 h-24 text-amber-500" />
          </div>
          <div className="relative z-10">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mb-4">
              <Receipt className="w-5 h-5" />
            </div>
            <p className="text-surface-400 text-xs font-mono uppercase tracking-wider mb-1">
              Open Receivables (Invoices)
            </p>
            <h3 className="text-3xl font-bold text-amber-400 font-mono tracking-tight">
              ${(financialMetrics.invoiceOutstanding || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
            <p className="text-[11px] text-surface-400 mt-2 font-light">
              {(financialMetrics.totalInvoicesCount || 0) - (financialMetrics.invoicesPaidCount || 0)} invoices pending payment
            </p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden group shadow-lg"
        >
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-110 transition-transform duration-500">
            <Package className="w-24 h-24 text-amber-500" />
          </div>
          <div className="relative z-10">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mb-4">
              <Package className="w-5 h-5" />
            </div>
            <p className="text-surface-400 text-xs font-mono uppercase tracking-wider mb-1">
              Catalog Products
            </p>
            <h3 className="text-3xl font-bold text-surface-50 font-mono tracking-tight">
              {totalProductsCount}
            </h3>
            <p className="text-[11px] text-surface-400 mt-2 font-light">
              {lowStockProductsCount} low stock warnings
            </p>
          </div>
        </motion.div>
      )}

      {/* Total Transactions & Volume */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden group shadow-lg"
      >
        <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-110 transition-transform duration-500">
          <Activity className="w-24 h-24 text-blue-500" />
        </div>
        <div className="relative z-10">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center mb-4">
            <CreditCard className="w-5 h-5" />
          </div>
          <p className="text-surface-400 text-xs font-mono uppercase tracking-wider mb-1">
            Total Paid Transactions
          </p>
          <h3 className="text-3xl font-bold text-surface-50 font-mono tracking-tight">
            {financialMetrics.totalPaidTransactionsCount}
          </h3>
          <p className="text-[11px] text-surface-400 mt-2 font-light">
            Avg Ticket Size: <span className="font-semibold text-blue-400 font-mono">${(financialMetrics.averageOrderValue || 0).toFixed(2)}</span>
          </p>
        </div>
      </motion.div>

      {/* CRM Client Base */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden group shadow-lg"
      >
        <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:scale-110 transition-transform duration-500">
          <Users className="w-24 h-24 text-emerald-500" />
        </div>
        <div className="relative z-10">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mb-4">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-surface-400 text-xs font-mono uppercase tracking-wider mb-1">
            CRM Client Profiles
          </p>
          <h3 className="text-3xl font-bold text-surface-50 font-mono tracking-tight">
            {totalCustomersCount}
          </h3>
          <p className="text-[11px] text-surface-400 mt-2 font-light">
            {topCustomersCount} tracked high-value VIP spenders
          </p>
        </div>
      </motion.div>
    </div>
  );
}
