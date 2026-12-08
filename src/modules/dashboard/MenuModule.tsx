import React, { useState, useMemo } from 'react';
import { 
  MessageCircle, Settings, Users, Calendar, Ticket, FileText, 
  Package, CreditCard, Receipt, BarChart3, Search, ShoppingBag, 
  Truck, Megaphone, Clock, Sparkles, LayoutGrid, Home, Gamepad2,
  DollarSign, ChevronRight, X
} from 'lucide-react';
import { MenuHeaderView } from '../../views/dashboard/menu/MenuHeaderView';

export interface ModuleCategoryDef {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  badgeBg: string;
}

export const MODULE_CATEGORIES: ModuleCategoryDef[] = [
  {
    id: 'commerce',
    label: 'Commerce & Revenue',
    description: 'Point of sale, invoices, orders, memberships, and digital drops',
    icon: ShoppingBag,
    color: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
  },
  {
    id: 'clients',
    label: 'Clients & Communication',
    description: 'CRM accounts, live staff chats, video rooms, and reviews',
    icon: Users,
    color: 'text-blue-400',
    badgeBg: 'bg-blue-500/10 border-blue-500/20 text-blue-300'
  },
  {
    id: 'operations',
    label: 'Operations & Logistics',
    description: 'Appointments, event tickets, warehouse fulfillment, and driver dispatch',
    icon: Truck,
    color: 'text-amber-400',
    badgeBg: 'bg-amber-500/10 border-amber-500/20 text-amber-300'
  },
  {
    id: 'marketing',
    label: 'Marketing & Growth',
    description: 'Email blasts, SMS notifications, social campaigns, and SEO blog CMS',
    icon: Megaphone,
    color: 'text-violet-400',
    badgeBg: 'bg-violet-500/10 border-violet-500/20 text-violet-300'
  },
  {
    id: 'staff',
    label: 'Staff & Workplace',
    description: 'Employee timeclock hours, shifts, and team payroll management',
    icon: Clock,
    color: 'text-teal-400',
    badgeBg: 'bg-teal-500/10 border-teal-500/20 text-teal-300'
  },
  {
    id: 'system',
    label: 'System & Tools',
    description: 'Platform settings, navigation toggles, diagnostics, and quick shortcuts',
    icon: Settings,
    color: 'text-surface-300',
    badgeBg: 'bg-surface-800 border-surface-700 text-surface-300'
  }
];

// Map module IDs to their respective category
const MODULE_CATEGORY_MAP: Record<string, string> = {
  // Commerce & Revenue
  pos: 'commerce',
  orders: 'commerce',
  invoices: 'commerce',
  inventory: 'commerce',
  subscriptions: 'commerce',
  agency_subscriptions: 'commerce',
  gift_cards: 'commerce',
  discounts: 'commerce',
  d2c_content: 'commerce',

  // Clients & Communication
  crm: 'clients',
  chats: 'clients',
  video_rooms: 'clients',
  reviews: 'clients',
  forms: 'clients',

  // Operations & Logistics
  booking: 'operations',
  events: 'operations',
  ticket_scanner: 'operations',
  fulfillment: 'operations',
  deliveries: 'operations',
  driver_app: 'operations',

  // Marketing & Growth
  email_blasts: 'marketing',
  sms_blasts: 'marketing',
  social_media: 'marketing',
  blog: 'marketing',
  analytics: 'marketing',

  // Staff & Workplace
  payroll: 'staff',
  timeclock: 'staff',

  // System & Tools
  settings: 'system',
  home: 'system',
  uno: 'system'
};

export function MenuModule({ setCurrentView, items }: { setCurrentView: (view: string) => void, items: any[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Filter out the menu itself
  const modules = useMemo(() => items.filter(item => item.id !== 'menu'), [items]);

  // Group modules by category
  const groupedModules = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const groups: Record<string, any[]> = {};

    MODULE_CATEGORIES.forEach(cat => {
      groups[cat.id] = [];
    });

    modules.forEach(mod => {
      // Determine category (fallback to 'system' for custom plugins/modules)
      const catId = MODULE_CATEGORY_MAP[mod.id] || 'system';
      
      // Match search query
      const matchesSearch = !q || (
        mod.label?.toLowerCase().includes(q) ||
        mod.id?.toLowerCase().includes(q)
      );

      // Match category filter
      const matchesCategory = selectedCategory === 'all' || selectedCategory === catId;

      if (matchesSearch && matchesCategory) {
        if (!groups[catId]) groups[catId] = [];
        groups[catId].push(mod);
      }
    });

    return groups;
  }, [modules, searchQuery, selectedCategory]);

  const totalVisibleCount = useMemo(() => {
    return Object.values(groupedModules).reduce((acc: number, curr: any) => acc + (curr?.length || 0), 0);
  }, [groupedModules]);

  const handleModuleClick = (mod: any) => {
    if (mod.id === 'driver_app') {
      window.location.href = '/driver';
    } else if (mod.id === 'uno') {
      window.location.href = '/uno';
    } else if (mod.id === 'home') {
      window.location.href = '/';
    } else {
      setCurrentView(mod.id);
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-4 sm:p-6 md:p-8 pb-32 md:pb-12 custom-scrollbar">
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        
        <MenuHeaderView
          modulesCount={modules.length}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          categories={MODULE_CATEGORIES}
          modules={modules}
          moduleCategoryMap={MODULE_CATEGORY_MAP}
        />

        {/* Empty Search State */}
        {totalVisibleCount === 0 && (
          <div className="text-center py-16 bg-surface-900/40 rounded-3xl border border-surface-800/80 p-6">
            <Search className="w-10 h-10 text-surface-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-surface-200">No matching apps found</h3>
            <p className="text-xs text-surface-400 mt-1">
              No module matches "{searchQuery}". Try searching for another name or switch categories.
            </p>
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
              className="mt-4 px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold"
            >
              Clear Filter
            </button>
          </div>
        )}

        {/* Grouped Modules Sections */}
        <div className="space-y-8 sm:space-y-10">
          {MODULE_CATEGORIES.map(cat => {
            const groupItems = groupedModules[cat.id] || [];
            if (groupItems.length === 0) return null;

            const CatIcon = cat.icon;

            return (
              <section key={cat.id} className="space-y-3.5">
                {/* Category Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-surface-900 border border-surface-800 flex items-center justify-center shadow-sm">
                      <CatIcon className={`w-4 h-4 ${cat.color}`} />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-surface-100 flex items-center gap-2">
                        <span>{cat.label}</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${cat.badgeBg}`}>
                          {groupItems.length} {groupItems.length === 1 ? 'module' : 'modules'}
                        </span>
                      </h2>
                      <p className="text-[11px] text-surface-400 hidden sm:block">
                        {cat.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Modules Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                  {groupItems.map(mod => {
                    const Icon = mod.icon;

                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => handleModuleClick(mod)}
                        className="group relative flex flex-col items-center justify-center p-4 sm:p-5 bg-surface-900 border border-surface-800 rounded-2xl hover:bg-surface-850 hover:border-surface-700 transition-all duration-200 shadow-md hover:shadow-xl hover:-translate-y-0.5 cursor-pointer text-center text-left"
                      >
                        {(mod as any).badgeCount && (mod as any).badgeCount > 0 && (
                          <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-extrabold shadow-md animate-pulse">
                            {(mod as any).badgeCount}
                          </span>
                        )}
                        <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${mod.bg} flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105 shadow-inner`}>
                          <Icon className={`w-6 h-6 sm:w-7 sm:h-7 ${mod.color}`} />
                        </div>
                        <span className="text-surface-200 font-semibold text-xs sm:text-sm line-clamp-1 group-hover:text-surface-100">
                          {mod.label}
                        </span>
                        <span className="text-[10px] text-surface-500 uppercase tracking-wider font-mono mt-0.5 group-hover:text-surface-400">
                          {cat.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

      </div>
    </div>
  );
}
