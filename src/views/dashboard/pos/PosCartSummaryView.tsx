import React from 'react';
import { CreditCard } from 'lucide-react';

export interface PosCartSummaryViewProps {
  subtotal: number;
  tax: number;
  taxRate: number;
  total: number;
  itemCount: number;
  onCheckout: () => void;
}

/**
 * PosCartSummaryView
 * Sovereign visual component for the POS cart subtotal, tax breakdown, and checkout button.
 * Located in src/views/dashboard/pos/ and protected from upstream overwrites.
 */
export function PosCartSummaryView({
  subtotal,
  tax,
  taxRate,
  total,
  itemCount,
  onCheckout,
}: PosCartSummaryViewProps) {
  return (
    <div className="p-4 sm:p-6 border-t border-surface-800 bg-surface-900 pb-28 md:pb-6">
      <div className="space-y-2 mb-4 sm:mb-6">
        <div className="flex justify-between text-surface-400 text-sm">
          <span>Subtotal</span>
          <span>${(subtotal || 0).toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-surface-400 text-sm items-center">
          <span className="flex items-center gap-1.5">
            Tax ({((taxRate || 0) * 100).toFixed((taxRate || 0) * 100 % 1 === 0 ? 0 : 3)}%)
          </span>
          <span>${(tax || 0).toFixed(2)}</span>
        </div>
        <div className="w-full h-px bg-surface-800 my-2"></div>
        <div className="flex justify-between items-end">
          <span className="text-surface-200 font-medium">Total</span>
          <span className="text-2xl sm:text-3xl font-bold text-primary-500">${(total || 0).toFixed(2)}</span>
        </div>
      </div>

      <button 
        type="button"
        onClick={onCheckout}
        disabled={itemCount === 0}
        className="w-full py-3.5 sm:py-4 bg-primary-500 hover:bg-primary-400 disabled:bg-surface-800 disabled:text-surface-500 text-surface-900 font-bold rounded-xl text-base sm:text-lg transition-all shadow-lg shadow-primary-500/20 disabled:shadow-none flex justify-center gap-2 items-center cursor-pointer"
      >
        <span>Checkout</span>
        <CreditCard className="w-5 h-5" />
      </button>
    </div>
  );
}
