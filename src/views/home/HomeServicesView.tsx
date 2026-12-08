import React from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Sparkles, LayoutTemplate } from 'lucide-react';
import type { ServiceCategory } from '../services/ServicesCategorySection';

interface HomeServicesViewProps {
  categories: ServiceCategory[];
  onInquire?: (categoryTitle: string) => void;
  onBook?: (categoryTitle: string) => void;
}

// Helper to resolve the dedicated deep-dive destination for each service category
export function getCategoryDestination(category: ServiceCategory): string {
  if ((category as any).link) {
    return (category as any).link;
  }
  const title = (category.title || '').toLowerCase();
  if (
    title.includes('website') ||
    title.includes('software') ||
    title.includes('business core') ||
    title.includes('bcos') ||
    title.includes('technology') ||
    title.includes('consulting')
  ) {
    return '/platform';
  }
  if (title.includes('audio') || title.includes('music') || title.includes('sound')) {
    return '/audio';
  }
  if (title.includes('ai') || title.includes('creative') || title.includes('art')) {
    return '/ai-art';
  }
  const categoryId = category.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `/services#${categoryId}`;
}

export function HomeServicesView({ categories, onInquire, onBook }: HomeServicesViewProps) {
  if (!categories || categories.length === 0) return null;

  const handleBook = (categoryTitle: string) => {
    if (onBook) {
      onBook(categoryTitle);
    } else if (onInquire) {
      onInquire(categoryTitle);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ margin: "-80px" }}
      transition={{ duration: 0.6 }}
      className="relative z-10 max-w-5xl mx-auto mb-16 sm:mb-20"
    >
      {/* Section Header */}
      <div className="text-center mb-10 sm:mb-12 space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-900/80 border border-surface-800 text-primary-400 font-mono text-xs uppercase tracking-wider backdrop-blur-md">
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Core Services & Solutions</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-display font-bold text-surface-100 tracking-tight">
          What We Build & Deliver
        </h2>
        <p className="text-surface-400 text-sm sm:text-base font-light max-w-2xl mx-auto leading-relaxed">
          Comprehensive digital solutions tailored for sovereign data ownership, professional audio production, generative creative assets, and strategic operations.
        </p>
      </div>

      {/* Dynamic Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {categories.map((category, index) => {
          const Icon = category.icon;
          const categoryId = category.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const destinationUrl = getCategoryDestination(category);

          return (
            <motion.div
              key={categoryId || index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ margin: "-50px" }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-surface-900/60 backdrop-blur-md rounded-[2.5rem] p-6 sm:p-8 md:p-9 shadow-2xl border border-surface-800 flex flex-col justify-between hover:border-surface-700 transition-all group relative overflow-hidden"
            >
              {/* Background Ambient Glow */}
              <div
                className={`absolute top-0 right-0 w-64 h-64 ${category.bgColor || 'bg-primary-500/10'} opacity-20 rounded-full blur-[80px] pointer-events-none -translate-y-1/2 translate-x-1/2 group-hover:opacity-30 transition-opacity`}
              />

              <div className="relative z-10 space-y-4">
                {/* Header: Icon & Category Title */}
                <div className="flex items-center gap-4">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${category.bgColor || 'bg-primary-500/10'} ${category.color || 'text-primary-400'} border ${category.borderColor || 'border-primary-500/20'} shadow-inner group-hover:scale-105 transition-transform`}
                  >
                    {Icon ? <Icon className="w-7 h-7" /> : <Sparkles className="w-7 h-7" />}
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-display font-bold text-surface-100 group-hover:text-primary-300 transition-colors">
                      {category.title}
                    </h3>
                  </div>
                </div>

                {/* Description */}
                <p className="text-surface-300 text-sm sm:text-base font-light leading-relaxed">
                  {category.description}
                </p>

                {/* Featured Capabilities / Sub-Items */}
                {category.items && category.items.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {category.items.slice(0, 3).map((item, itemIdx) => (
                      <span
                        key={itemIdx}
                        className="px-2.5 py-1 rounded-lg bg-surface-800/80 text-surface-300 font-mono text-[11px] border border-surface-700/60"
                      >
                        {item.name}
                      </span>
                    ))}
                    {category.items.length > 3 && (
                      <span className="px-2.5 py-1 rounded-lg bg-surface-800/40 text-surface-400 font-mono text-[11px]">
                        +{category.items.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons: Book Service & Learn More */}
              <div className="mt-8 pt-6 border-t border-surface-800/80 flex items-center gap-3 relative z-10">
                <button
                  type="button"
                  onClick={() => handleBook(category.title)}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-primary-500 hover:bg-primary-400 text-surface-950 transition-all shadow-md shadow-primary-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Service</span>
                </button>

                <Link
                  to={destinationUrl}
                  className="flex-1 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-surface-800/80 hover:bg-surface-700 text-surface-200 hover:text-white border border-surface-700 hover:border-primary-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer text-center"
                >
                  <span>Learn More</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
}
