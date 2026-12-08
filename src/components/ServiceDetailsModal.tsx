import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, AlertTriangle, CheckCircle2, ArrowRight, ShieldCheck, Database, Layers, ExternalLink, Mic2, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { categories } from '../pages/Services';
import { openConnectModal } from './ConnectModal';
import { siteConfig } from '../siteConfig';

interface ServiceDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategoryIndex?: number;
}

export function ServiceDetailsModal({ isOpen, onClose, initialCategoryIndex = 0 }: ServiceDetailsModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(initialCategoryIndex);
  const navigate = useNavigate();

  useEffect(() => {
    setSelectedIndex(initialCategoryIndex);
  }, [initialCategoryIndex, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentCat = categories[selectedIndex] || categories[0];
  const Icon = currentCat.icon;

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-surface-950/80 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 280 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-3xl bg-surface-900 border border-surface-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] my-auto text-left"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-surface-800 bg-surface-900/90 backdrop-blur-sm sticky top-0 z-10">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center ${currentCat.bgColor} ${currentCat.color} border ${currentCat.borderColor} shrink-0`}>
                <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-display font-bold text-surface-100 truncate">
                    {currentCat.title}
                  </h2>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20 shrink-0">
                    In-House & Self-Hosted
                  </span>
                </div>
                <p className="text-xs text-surface-400 font-medium truncate hidden sm:block">
                  Solving operational problems & eliminating third-party SaaS reliance
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-surface-800/80 hover:bg-surface-700 text-surface-400 hover:text-surface-100 flex items-center justify-center transition-colors shrink-0 ml-2 cursor-pointer border-none"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Category Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-2 bg-surface-950/60 border-b border-surface-800 overflow-x-auto scrollbar-none">
            {categories.map((cat, idx) => {
              const CatIcon = cat.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedIndex(idx)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                    isSelected
                      ? 'bg-primary-500/15 text-primary-400 border-primary-500/40 shadow-sm'
                      : 'bg-transparent text-surface-400 hover:text-surface-200 border-transparent hover:bg-surface-800/50'
                  }`}
                >
                  <CatIcon className="w-3.5 h-3.5" />
                  <span>{cat.title.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {/* Modal Main Body Scrollable */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-left">
            {/* Overview / Description */}
            <div className="p-4 rounded-2xl bg-surface-950/50 border border-surface-800/80 text-surface-300 text-xs sm:text-sm leading-relaxed">
              {currentCat.description}
            </div>

            {/* Special Callout Banner for Website Services (BCOS & Smart Cards) */}
            {(currentCat.title.toLowerCase().includes('website') || currentCat.title.toLowerCase().includes('bcos')) && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-primary-500/10 to-emerald-500/10 border border-primary-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Layers className="w-4 h-4 text-primary-400" />
                    <h4 className="text-xs font-bold text-primary-200 uppercase tracking-wider">Live System & Smart Card Showcase</h4>
                  </div>
                  <p className="text-xs text-surface-300 leading-relaxed">
                    Explore live interactive demos of our <strong className="text-surface-100">Pocket Admin, Stripe & Square Tap-to-Pay, Mobile Time Clock, Smart Business Cards, and D2C Stream Engine</strong> with zero extra software subscriptions.
                  </p>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    navigate('/platform');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs uppercase tracking-wider transition-all shrink-0 cursor-pointer border-none shadow-md shadow-primary-500/10"
                >
                  <span>Explore Platform & Cards</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Special Callout Banner for Studio Booking (if configured) */}
            {(() => {
              const partnerships = ((siteConfig as any).partnerships || []) as any[];
              const studioPartner = partnerships.find((p: any) => p.id === 'psdbhs') || (siteConfig.name === '71' ? partnerships[1] : null);
              if (!studioPartner || !currentCat.title.toLowerCase().includes('audio')) return null;
              return (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-primary-500/10 to-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Mic2 className="w-4 h-4 text-amber-400" />
                      <h4 className="text-xs font-bold text-amber-200 uppercase tracking-wider">{studioPartner.subtitle || 'In-House Studio Engineer'}</h4>
                    </div>
                    <p className="text-xs text-surface-300 leading-relaxed">
                      {studioPartner.summary || studioPartner.description || ''}
                    </p>
                  </div>
                  {studioPartner.secondaryLink && (
                    <a
                      href={studioPartner.secondaryLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold text-xs uppercase tracking-wider transition-all shrink-0 no-underline shadow-md shadow-amber-500/10"
                    >
                      <span>{studioPartner.secondaryLinkText || 'Book Studio Space'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              );
            })()}

            {/* Problems Solved Section */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs sm:text-sm font-bold text-surface-100 uppercase tracking-wider">
                  Problems This Solves
                </h3>
              </div>
              <div className="space-y-2.5">
                {(currentCat as any).problemsSolved?.map((prob: string, i: number) => {
                  const [headline, ...rest] = prob.split(': ');
                  return (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-amber-500/5 border border-amber-500/15">
                      <div className="w-2 h-2 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                      <div className="text-xs sm:text-sm leading-snug">
                        <span className="font-semibold text-amber-200">{headline}: </span>
                        <span className="text-surface-300">{rest.join(': ')}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* What I Can Do / Solutions Provided */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4 text-primary-400" />
                <h3 className="text-xs sm:text-sm font-bold text-surface-100 uppercase tracking-wider">
                  What I Can Do (Solutions & Capabilities)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(currentCat as any).solutionsProvided?.map((sol: string, i: number) => {
                  const [title, ...rest] = sol.split(': ');
                  return (
                    <div key={i} className="p-3.5 rounded-xl bg-primary-500/5 border border-primary-500/15 flex flex-col justify-between">
                      <div className="flex items-center gap-2 mb-1.5">
                        <ShieldCheck className="w-4 h-4 text-primary-400 shrink-0" />
                        <h4 className="text-xs font-bold text-primary-300">{title}</h4>
                      </div>
                      <p className="text-xs text-surface-300 leading-relaxed font-light">
                        {rest.join(': ')}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Included Modules / Items */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Layers className="w-4 h-4 text-surface-400" />
                <h3 className="text-xs sm:text-sm font-bold text-surface-100 uppercase tracking-wider">
                  Key Modules & Features
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentCat.items.map((item: any, i: number) => (
                  <div key={i} className="p-3 rounded-xl bg-surface-800/40 border border-surface-800 text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary-500" />
                      <h5 className="text-xs font-semibold text-surface-200">{item.name}</h5>
                    </div>
                    <p className="text-[11px] text-surface-400 leading-relaxed pl-3.5">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Action CTA */}
          <div className="p-4 sm:p-5 border-t border-surface-800 bg-surface-950/90 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-surface-400 text-xs text-center sm:text-left">
              <Database className="w-4 h-4 text-primary-500 shrink-0" />
              <span>100% In-House Data Ownership • Zero Third-Party SaaS Reliance</span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => {
                  onClose();
                  navigate('/platform');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-primary-400 font-bold text-xs uppercase tracking-wider transition-all border border-surface-700 cursor-pointer"
              >
                <span>View Platform</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  onClose();
                  openConnectModal([currentCat.title]);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-primary-500/10 shrink-0 cursor-pointer border-none"
              >
                <span>Connect & Inquire</span>
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
