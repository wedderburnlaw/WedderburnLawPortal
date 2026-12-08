import React from 'react';

interface TimeclockRecentActivityViewProps {
  entries: any[];
}

export function TimeclockRecentActivityView({ entries }: TimeclockRecentActivityViewProps) {
  return (
    <section>
      <h3 className="text-xl font-bold text-surface-100 mb-6">Recent Activity</h3>
      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl space-y-3">
        {entries.length === 0 ? (
          <div className="text-center py-6 text-surface-500">No recent time entries found.</div>
        ) : (
          entries.map(entry => (
            <div key={entry.id} className="p-4 bg-surface-950 rounded-xl border border-surface-800 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-surface-200">{entry.date}</p>
                <p className="text-xs text-surface-500">
                  {entry.timestamp?.toDate ? entry.timestamp.toDate().toLocaleString() : 'Just now'}
                </p>
              </div>
              <span className={`px-3 py-1.5 text-xs font-bold rounded-md ${entry.type === 'clock_in' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                {entry.type === 'clock_in' ? 'CLOCK IN' : 'CLOCK OUT'}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
