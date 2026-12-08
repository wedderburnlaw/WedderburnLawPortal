import React from 'react';
import { Package, DollarSign, TrendingUp, Sparkles, AlertTriangle, AlertCircle, Filter, Boxes } from 'lucide-react';

export interface InventoryMetricsData {
  totalProducts: number;
  totalCategories: number;
  physicalUnitsOnHand: number;
  inventoryValuation: number;
  averagePrice: number;
  infiniteCount: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface InventoryMetricsViewProps {
  metrics: InventoryMetricsData;
  metricFilter: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'infinite';
  onSelectMetricFilter: (filter: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'infinite') => void;
  filteredCount: number;
}

/**
 * InventoryMetricsView
 * Sovereign visual component for the 6-card Inventory metrics suite.
 * Located in src/views/dashboard/ and automatically protected from upstream overwrites.
 * Clients and their AI assistants can freely customize every color, border, animation,
 * and layout element in this file without breaking upstream engine updates.
 */
export function InventoryMetricsView({
  metrics,
  metricFilter,
  onSelectMetricFilter,
  filteredCount,
}: InventoryMetricsViewProps) {
  const {
    totalProducts,
    totalCategories,
    physicalUnitsOnHand,
    inventoryValuation,
    averagePrice,
    infiniteCount,
    lowStockCount,
    outOfStockCount,
  } = metrics;

  return (
    <div className="space-y-4">
      {/* 6-Metric Interactive Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {/* 1. Catalog Items */}
        <button
          type="button"
          onClick={() => onSelectMetricFilter('all')}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${
            metricFilter === 'all'
              ? 'bg-surface-900 border-primary-500/80 shadow-lg shadow-primary-500/10 ring-1 ring-primary-500/50'
              : 'bg-surface-900/80 border-surface-800 hover:border-surface-700 hover:bg-surface-900'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Catalog Items</span>
            <div className="w-7 h-7 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-400">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-surface-50">{totalProducts}</div>
          <div className="text-[11px] text-surface-400 mt-1 truncate">
            Across {totalCategories} categor{totalCategories === 1 ? 'y' : 'ies'}
          </div>
        </button>

        {/* 2. Units on Hand */}
        <button
          type="button"
          onClick={() => onSelectMetricFilter(metricFilter === 'in_stock' ? 'all' : 'in_stock')}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${
            metricFilter === 'in_stock'
              ? 'bg-surface-900 border-sky-500/80 shadow-lg shadow-sky-500/10 ring-1 ring-sky-500/50'
              : 'bg-surface-900/80 border-surface-800 hover:border-surface-700 hover:bg-surface-900'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Units on Hand</span>
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-400">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-sky-400">{physicalUnitsOnHand.toLocaleString()}</div>
          <div className="text-[11px] text-surface-400 mt-1 truncate">
            Physical stock count
          </div>
        </button>

        {/* 3. Valuation */}
        <div className="p-4 rounded-2xl border border-surface-800 bg-surface-900/80 relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Stock Valuation</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400">
            ${inventoryValuation.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
          <div className="text-[11px] text-surface-400 mt-1 truncate">
            Avg: ${averagePrice.toFixed(2)}/item
          </div>
        </div>

        {/* 4. Infinite / Unlimited */}
        <button
          type="button"
          onClick={() => onSelectMetricFilter(metricFilter === 'infinite' ? 'all' : 'infinite')}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${
            metricFilter === 'infinite'
              ? 'bg-surface-900 border-emerald-500/80 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500/50'
              : 'bg-surface-900/80 border-surface-800 hover:border-surface-700 hover:bg-surface-900'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Unlimited</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400">{infiniteCount}</div>
          <div className="text-[11px] text-emerald-400/90 font-medium mt-1 truncate">
            ∞ Never out of stock
          </div>
        </button>

        {/* 5. Low Stock */}
        <button
          type="button"
          onClick={() => onSelectMetricFilter(metricFilter === 'low_stock' ? 'all' : 'low_stock')}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${
            metricFilter === 'low_stock'
              ? 'bg-surface-900 border-amber-500/80 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/50'
              : 'bg-surface-900/80 border-surface-800 hover:border-surface-700 hover:bg-surface-900'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Low Stock</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-400">{lowStockCount}</div>
          <div className="text-[11px] text-amber-400/80 font-medium mt-1 truncate">
            {lowStockCount > 0 ? '≤ 5 units left' : 'All stocks healthy'}
          </div>
        </button>

        {/* 6. Out of Stock */}
        <button
          type="button"
          onClick={() => onSelectMetricFilter(metricFilter === 'out_of_stock' ? 'all' : 'out_of_stock')}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group ${
            metricFilter === 'out_of_stock'
              ? 'bg-surface-900 border-red-500/80 shadow-lg shadow-red-500/10 ring-1 ring-red-500/50'
              : 'bg-surface-900/80 border-surface-800 hover:border-surface-700 hover:bg-surface-900'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-surface-400">Out of Stock</span>
            <div className="w-7 h-7 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black ${outOfStockCount > 0 ? 'text-red-400' : 'text-surface-400'}`}>
            {outOfStockCount}
          </div>
          <div className={`text-[11px] font-medium mt-1 truncate ${outOfStockCount > 0 ? 'text-red-400/90' : 'text-emerald-400'}`}>
            {outOfStockCount > 0 ? 'Needs restock' : 'None missing'}
          </div>
        </button>
      </div>

      {/* Filter Alert Banner (if an active metric filter is selected) */}
      {metricFilter !== 'all' && (
        <div className="flex items-center justify-between bg-primary-500/10 border border-primary-500/30 px-4 py-2.5 rounded-xl text-xs text-primary-300 mb-6">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-primary-400" />
            <span>
              Filtered by: <strong className="text-white font-bold">{
                metricFilter === 'low_stock' ? 'Low Stock (≤ 5 units)' :
                metricFilter === 'out_of_stock' ? 'Out of Stock (0 units)' :
                metricFilter === 'infinite' ? 'Always In Stock (Unlimited)' :
                'In Stock Products'
              }</strong> ({filteredCount} items shown)
            </span>
          </div>
          <button 
            type="button"
            onClick={() => onSelectMetricFilter('all')}
            className="px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            Show All
          </button>
        </div>
      )}
    </div>
  );
}
