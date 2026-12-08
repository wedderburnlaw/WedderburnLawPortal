import React from 'react';
import { Copy, Ban, Trash2 } from 'lucide-react';
import { DiscountCode } from '../../../modules/dashboard/DiscountsModule';

interface DiscountsTableViewProps {
  discounts: DiscountCode[];
  onToggleStatus: (id: string, currentStatus: DiscountCode['status']) => void;
  onDeleteDiscount: (id: string) => void;
}

export function DiscountsTableView({
  discounts,
  onToggleStatus,
  onDeleteDiscount,
}: DiscountsTableViewProps) {
  return (
    <>
      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-4">
        {discounts.length === 0 ? (
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 text-center text-surface-400">
            No promo codes found. Tap "Create Promo Code" to add one.
          </div>
        ) : (
          discounts.map((d) => (
            <div key={d.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-amber-400 text-lg">{d.code}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(d.code);
                        alert(`Copied ${d.code} to clipboard!`);
                      }}
                      className="p-1 rounded bg-surface-800 hover:bg-surface-700 text-surface-300"
                      title="Copy Code"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-bold text-surface-100 mt-0.5">
                    {d.type === 'percent' ? `${d.value}% OFF` : `$${d.value.toFixed(2)} OFF`}
                  </p>
                </div>
                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase shrink-0 ${
                  d.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-surface-800 text-surface-400'
                }`}>
                  {d.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-surface-950/60 p-2.5 rounded-xl border border-surface-800/60">
                <div>
                  <span className="text-surface-500 block">Min Spend</span>
                  <span className="font-semibold text-surface-200">
                    {d.minSpend && d.minSpend > 0 ? `$${d.minSpend.toFixed(2)}` : 'None'}
                  </span>
                </div>
                <div>
                  <span className="text-surface-500 block">Redemptions</span>
                  <span className="font-semibold text-surface-200">
                    {d.usedCount} {d.maxUses ? `/ ${d.maxUses}` : ''}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-surface-500 block">Expiration</span>
                  <span className="font-semibold text-surface-200">{d.expiresAt || 'Never'}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-surface-800/60">
                <button
                  onClick={() => onToggleStatus(d.id, d.status)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    d.status === 'active' ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  {d.status === 'active' ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => onDeleteDiscount(d.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Promo Codes Table (Desktop >= md) */}
      <div className="hidden md:block bg-surface-900 rounded-2xl border border-surface-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-surface-300 min-w-[750px]">
            <thead className="bg-surface-950 text-surface-400 uppercase text-xs font-semibold border-b border-surface-800">
              <tr>
                <th className="p-4">Promo Code</th>
                <th className="p-4">Discount</th>
                <th className="p-4">Min Spend</th>
                <th className="p-4">Redemptions</th>
                <th className="p-4">Expiration</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-800">
              {discounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-8 text-surface-500">
                    No promo codes found. Click "Create Promo Code" to add one.
                  </td>
                </tr>
              ) : (
                discounts.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-800/40 transition-colors">
                    <td className="p-4 font-mono font-extrabold text-amber-400 text-base">{d.code}</td>
                    <td className="p-4 font-bold text-surface-100">
                      {d.type === 'percent' ? `${d.value}% OFF` : `$${d.value.toFixed(2)} OFF`}
                    </td>
                    <td className="p-4 text-surface-400">
                      {d.minSpend && d.minSpend > 0 ? `$${d.minSpend.toFixed(2)}` : 'None'}
                    </td>
                    <td className="p-4 font-bold text-surface-300">
                      {d.usedCount} {d.maxUses ? `/ ${d.maxUses}` : ''}
                    </td>
                    <td className="p-4 text-surface-400">{d.expiresAt || 'Never'}</td>
                    <td className="p-4">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                        d.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-surface-800 text-surface-400'
                      }`}>
                        {d.status}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(d.code);
                          alert(`Copied ${d.code} to clipboard!`);
                        }}
                        title="Copy Code"
                        className="bg-surface-800 hover:bg-surface-700 text-surface-200 p-1.5 rounded-lg transition-colors inline-block"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onToggleStatus(d.id, d.status)}
                        title={d.status === 'active' ? 'Disable Code' : 'Enable Code'}
                        className={`p-1.5 rounded-lg transition-colors inline-block ${
                          d.status === 'active' ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteDiscount(d.id)}
                        title="Delete Code"
                        className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 p-1.5 rounded-lg transition-colors inline-block"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
