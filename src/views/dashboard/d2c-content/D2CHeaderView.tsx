import React from 'react';
import { Globe, Copy, Check, Crown, Play, Sparkles, Plus } from 'lucide-react';

interface D2CHeaderViewProps {
  itemCount: number;
  itemsEmpty: boolean;
  copiedLink: string | null;
  saving: boolean;
  onCopyCatalogLink: () => void;
  onSeedStarters: () => void;
  onAddMediaDrop: () => void;
}

export function D2CHeaderView({
  itemCount,
  itemsEmpty,
  copiedLink,
  saving,
  onCopyCatalogLink,
  onSeedStarters,
  onAddMediaDrop,
}: D2CHeaderViewProps) {
  return (
    <>
      {/* Live Client Deployment Status Banner */}
      <div className="bg-gradient-to-r from-rose-950/40 via-surface-900 to-surface-900 border border-rose-500/30 rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 relative z-10">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold uppercase tracking-wider border border-rose-500/30">
                Live Public Deployment
              </span>
              <span className="text-xs text-surface-400">Public & Member Access Hub</span>
            </div>
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-white">
              Direct-to-Consumer (D2C) Sovereign Delivery Engine
            </h2>
            <p className="text-xs sm:text-sm text-surface-300 leading-relaxed">
              Publish any media format (video streams, audio/podcasts, course masterclasses, software keys, and PDF asset downloads). Customers get unlimited lifetime access with one-time payment or VIP membership perks.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0 w-full lg:w-auto">
            <a
              href="/media"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-lg shadow-rose-500/20 transition-all text-center"
            >
              <Globe className="w-4 h-4" /> Open Public Showcase (/media)
            </a>
            <button
              type="button"
              onClick={onCopyCatalogLink}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 text-xs font-semibold transition-colors cursor-pointer text-center"
            >
              {copiedLink === 'catalog' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink === 'catalog' ? 'Copied Catalog Link' : 'Copy Public URL'}</span>
            </button>
            <a
              href="/portal"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 border border-surface-700 text-xs font-semibold transition-colors text-center"
            >
              <Crown className="w-4 h-4 text-amber-400" /> Client Portal View
            </a>
          </div>
        </div>
      </div>

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 shadow-lg shadow-rose-500/10 shrink-0">
            <Play className="w-5 h-5 sm:w-6 sm:h-6 text-rose-400" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-surface-100 flex items-center gap-2 flex-wrap">
              <span>Digital Drops & Media Manager</span>
              <span className="text-[11px] bg-rose-500/20 text-rose-300 font-mono px-2 py-0.5 rounded-full border border-rose-500/30">
                {itemCount} items
              </span>
            </h1>
            <p className="text-surface-400 text-xs mt-0.5 line-clamp-1 sm:line-clamp-none">
              Configure monetization, membership tier gates, and digital asset files.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          {itemsEmpty && (
            <button
              type="button"
              onClick={onSeedStarters}
              disabled={saving}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-medium rounded-xl transition-all text-xs cursor-pointer text-center"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Load Starters</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddMediaDrop}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl transition-all shadow-lg shadow-rose-500/20 text-xs cursor-pointer text-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Media Drop</span>
          </button>
        </div>
      </div>
    </>
  );
}
