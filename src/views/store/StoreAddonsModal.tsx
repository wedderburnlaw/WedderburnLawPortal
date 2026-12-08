import React from 'react';
import { X, FileText } from 'lucide-react';
import { Product } from '../../types';

interface StoreAddonsModalProps {
  product: Product;
  selectedAddons: Record<string, boolean>;
  onToggleAddon: (addonId: string) => void;
  onClose: () => void;
  onSkipAddons: () => void;
  onAddToCartWithOptions: (addonsToInclude: any[]) => void;
  onRequestCustomQuote: (addonsToInclude: any[]) => void;
}

export function StoreAddonsModal({
  product,
  selectedAddons,
  onToggleAddon,
  onClose,
  onSkipAddons,
  onAddToCartWithOptions,
  onRequestCustomQuote,
}: StoreAddonsModalProps) {
  const isQuoting = product.quoteOnly || product.allowQuote;
  const visibleModules = (product.modules || []).filter(mod => {
    if (product.hideAddonsOnQuote && isQuoting) return false;
    if (mod.hideOnQuote && isQuoting) return false;
    return true;
  });
  const chosenAddons = visibleModules.filter(m => selectedAddons[m.id]);
  const showPrice = !product.quoteOnly || product.showPriceOnQuote;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[70] overflow-y-auto">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl my-8">
        <div className="p-6 border-b border-surface-800 flex justify-between items-center sticky top-0 bg-surface-900/95 backdrop-blur-md z-10">
          <div>
            <h2 className="text-2xl font-bold text-white">Customize Your Package</h2>
            <p className="text-surface-400 mt-1">Select add-ons to include with {product.name}</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-surface-800 rounded-full transition-colors text-surface-400 hover:text-white"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <div className="space-y-4">
            {visibleModules.map((mod, index) => {
              const isSelected = !!selectedAddons[mod.id];
              return (
                <div 
                  key={mod.id || index}
                  onClick={() => onToggleAddon(mod.id)}
                  className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex gap-4 ${isSelected ? 'bg-primary-500/10 border-primary-500' : 'bg-surface-950 border-surface-800 hover:border-surface-700'}`}
                >
                  <div className="pt-1">
                    <div className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${isSelected ? 'bg-primary-500 border-primary-500' : 'border-surface-600'}`}>
                      {isSelected && (
                        <svg className="w-4 h-4 text-surface-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h4 className={`font-bold text-lg ${isSelected ? 'text-primary-400' : 'text-surface-100'}`}>
                        {mod.name}
                      </h4>
                      <span className="font-bold text-emerald-400">
                        {showPrice ? (
                          `+$${(mod.price || 0).toFixed(2)}`
                        ) : (
                          <span className="text-amber-400 text-xs font-semibold">Included in Scope</span>
                        )}
                      </span>
                    </div>
                    {mod.description && (
                      <p className="text-surface-400 text-sm mt-1">{mod.description}</p>
                    )}
                    {mod.subscriptionText && (
                      <div className="mt-2 text-xs font-medium text-purple-400 bg-purple-400/10 inline-block px-2 py-1 rounded">
                        {mod.subscriptionText}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 border-t border-surface-800 bg-surface-950 sticky bottom-0 z-10 flex flex-wrap gap-3">
          {!product.quoteOnly && (
            <>
              <button 
                onClick={onSkipAddons}
                className="flex-1 min-w-[120px] px-4 py-3 bg-surface-800 hover:bg-surface-700 text-white rounded-xl font-medium transition-colors"
              >
                Skip Add-ons
              </button>
              <button 
                onClick={() => onAddToCartWithOptions(chosenAddons)}
                className="flex-[2] min-w-[160px] px-4 py-3 bg-primary-500 hover:bg-primary-400 text-surface-900 rounded-xl font-bold transition-colors shadow-lg shadow-primary-500/20"
              >
                Add to Cart
              </button>
            </>
          )}

          {product.allowQuote && (
            <button
              onClick={() => onRequestCustomQuote(chosenAddons)}
              className={`${product.quoteOnly ? 'w-full' : 'flex-1 min-w-[180px]'} px-4 py-3 bg-amber-500 hover:bg-amber-400 text-surface-950 rounded-xl font-bold transition-colors shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2`}
            >
              <FileText className="w-5 h-5" />
              Request Custom Quote ({chosenAddons.length} Add-ons)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
