import React from 'react';
import { Clock } from 'lucide-react';

interface PayrollSummaryTableViewProps {
  loading: boolean;
  payroll: any[];
  canEditPayroll: boolean;
  onUpdateWage: (email: string, wage: number) => void;
  onPayViaStripe: (email: string, stripeAccountId: string, amount: number) => void;
}

export function PayrollSummaryTableView({
  loading,
  payroll,
  canEditPayroll,
  onUpdateWage,
  onPayViaStripe,
}: PayrollSummaryTableViewProps) {
  if (loading) {
    return (
      <div className="p-12 flex justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (payroll.length === 0) {
    return (
      <div className="p-12 text-center">
        <Clock className="w-12 h-12 text-surface-700 mx-auto mb-3" />
        <p className="text-surface-400">No time entries found for this period.</p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Cards (< md) */}
      <div className="md:hidden p-4 space-y-4">
        {payroll.map(row => (
          <div key={row.email} className="bg-surface-950/80 border border-surface-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-surface-100">{row.name}</p>
                <p className="text-xs text-surface-500 break-all">{row.email}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-surface-500 block">Est. Payout</span>
                <span className="text-lg font-black text-emerald-400">${row.payout.toFixed(2)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-surface-900/60 p-2.5 rounded-xl border border-surface-800/60">
              <div>
                <span className="text-surface-500 block">Hours Worked</span>
                <span className="font-bold text-surface-100 text-sm">{row.hours.toFixed(2)} hrs</span>
              </div>
              <div>
                <span className="text-surface-500 block">Hourly Rate</span>
                {canEditPayroll ? (
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className="text-surface-400 font-semibold">$</span>
                    <input
                      key={row.wage}
                      type="number"
                      defaultValue={row.wage}
                      onBlur={(e) => onUpdateWage(row.email, parseFloat(e.target.value) || 0)}
                      className="w-16 bg-surface-950 border border-surface-700 rounded px-1.5 py-0.5 text-xs text-surface-100 focus:outline-none focus:border-indigo-500"
                      title="Hourly Wage"
                    />
                    <span className="text-surface-500">/hr</span>
                  </div>
                ) : (
                  <span className="font-semibold text-surface-200">${row.wage}/hr</span>
                )}
              </div>
            </div>

            <div className="pt-1 flex items-center justify-end">
              {row.stripeAccountId ? (
                <button
                  onClick={() => onPayViaStripe(row.email, row.stripeAccountId, row.payout)}
                  className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-colors shadow-md text-center"
                >
                  Pay via Stripe (${row.payout.toFixed(2)})
                </button>
              ) : (
                <span className="text-xs text-surface-500 italic">
                  Stripe Payout Not Enrolled
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-surface-800 bg-surface-900/50">
              <th className="p-4 text-sm font-semibold text-surface-300">Employee</th>
              <th className="p-4 text-sm font-semibold text-surface-300">Total Hours</th>
              <th className="p-4 text-sm font-semibold text-surface-300">Est. Payout</th>
              <th className="p-4 text-sm font-semibold text-surface-300">Actions</th>
            </tr>
          </thead>
          <tbody>
            {payroll.map(row => (
              <tr key={row.email} className="border-b border-surface-800 hover:bg-surface-800/30 transition-colors">
                <td className="p-4">
                  <p className="font-medium text-surface-100">{row.name}</p>
                  <p className="text-xs text-surface-500">{row.email}</p>
                </td>
                <td className="p-4">
                  <span className="font-bold text-emerald-400 text-lg">{row.hours.toFixed(2)}</span>
                  <span className="text-surface-400 text-xs ml-1">hrs</span>
                  {canEditPayroll ? (
                    <div className="flex items-center gap-1 mt-1">
                      <span className="text-surface-500 text-xs">@ $</span>
                      <input 
                        key={row.wage}
                        type="number"
                        defaultValue={row.wage}
                        onBlur={(e) => onUpdateWage(row.email, parseFloat(e.target.value) || 0)}
                        className="w-16 bg-surface-950 border border-surface-800 rounded px-1 py-0.5 text-xs text-surface-100 focus:outline-none focus:border-indigo-500"
                        title="Hourly Wage"
                      />
                      <span className="text-surface-500 text-xs">/hr</span>
                    </div>
                  ) : (
                    <p className="text-xs text-surface-500">@ ${row.wage}/hr</p>
                  )}
                </td>
                <td className="p-4">
                  <span className="text-surface-200 font-medium">${row.payout.toFixed(2)}</span>
                </td>
                <td className="p-4">
                  {row.stripeAccountId ? (
                    <button
                      onClick={() => onPayViaStripe(row.email, row.stripeAccountId, row.payout)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition-colors"
                    >
                      Pay via Stripe
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 bg-surface-800 text-surface-500 text-xs font-medium rounded-lg border border-surface-700">
                      Not Enrolled
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
