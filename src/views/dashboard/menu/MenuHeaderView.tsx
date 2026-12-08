import React from 'react';
import { Search, X } from 'lucide-react';
import { ModuleCategoryDef } from '../../../modules/dashboard/MenuModule';

interface MenuHeaderViewProps {
  modulesCount: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  categories: ModuleCategoryDef[];
  modules: any[];
  moduleCategoryMap: Record<string, string>;
}

export function MenuHeaderView({
  modulesCount,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  categories,
  modules,
  moduleCategoryMap,
}: MenuHeaderViewProps) {
  return (
    <>
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-surface-800 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-400 text-[10px] font-bold uppercase tracking-wider">
              Admin Center
            </span>
            <span className="text-xs text-surface-400 font-mono">
              {modulesCount} Total Modules Installed
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-surface-100 tracking-tight">
            Applications & Admin Modules
          </h1>
          <p className="text-xs sm:text-sm text-surface-400 mt-1 max-w-xl">
            Quickly navigate business operations, revenue streams, client records, and system settings.
          </p>
        </div>

        {/* Quick Search Input */}
        <div className="relative w-full md:w-80 shrink-0">
          <Search className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search apps (e.g. pos, orders, crm)..."
            className="w-full pl-10 pr-9 py-2.5 bg-surface-900 border border-surface-800 rounded-xl text-xs sm:text-sm text-surface-100 placeholder-surface-500 focus:outline-none focus:border-primary-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-surface-400 hover:text-surface-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Pills (Scrollable on Mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-2 rounded-xl font-bold uppercase tracking-wider shrink-0 transition-all cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20'
              : 'bg-surface-900 text-surface-400 hover:bg-surface-800 hover:text-surface-200 border border-surface-800'
          }`}
        >
          All Apps ({modulesCount})
        </button>

        {categories.map(cat => {
          const count = modules.filter(m => (moduleCategoryMap[m.id] || 'system') === cat.id).length;
          const isSelected = selectedCategory === cat.id;
          const CatIcon = cat.icon;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-semibold shrink-0 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-surface-800 text-surface-100 border border-primary-500/50 shadow-sm'
                  : 'bg-surface-900 text-surface-400 hover:bg-surface-850 hover:text-surface-200 border border-surface-800'
              }`}
            >
              <CatIcon className={`w-3.5 h-3.5 ${cat.color}`} />
              <span>{cat.label}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-surface-950 text-surface-400">
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
