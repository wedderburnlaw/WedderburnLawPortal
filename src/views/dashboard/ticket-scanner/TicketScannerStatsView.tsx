import React from 'react';
import { Users, ShieldCheck } from 'lucide-react';

interface TicketScannerStatsViewProps {
  totalSold: number;
  eventCheckInsCount: number;
  attendancePercent: number;
}

export function TicketScannerStatsView({
  totalSold,
  eventCheckInsCount,
  attendancePercent,
}: TicketScannerStatsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Total Tickets Sold</p>
          <p className="text-3xl font-black text-surface-100 mt-1">{totalSold}</p>
        </div>
        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
          <Users className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Checked In</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">{eventCheckInsCount}</p>
        </div>
        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
          <ShieldCheck className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex flex-col justify-between">
        <div className="flex justify-between items-center mb-2">
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Attendance Rate</p>
          <span className="text-sm font-bold text-primary-400">{attendancePercent}%</span>
        </div>
        <div className="w-full bg-surface-800 h-3 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-primary-500 to-emerald-400 h-full transition-all duration-500"
            style={{ width: `${attendancePercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
