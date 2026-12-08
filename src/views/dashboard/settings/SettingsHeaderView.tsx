import React from 'react';

export interface SettingsHeaderViewProps {
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

/**
 * SettingsHeaderView
 * Sovereign visual component for the System Settings header and global accordion controls.
 * Located in src/views/dashboard/settings/ and protected from upstream overwrites.
 */
export function SettingsHeaderView({
  onExpandAll,
  onCollapseAll,
}: SettingsHeaderViewProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-800">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-surface-100 tracking-tight">System Settings & Controls</h1>
        <p className="text-surface-400 text-xs sm:text-sm mt-1">
          Configure credentials, operational hours, feature modules, branding, and live service diagnostics.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onExpandAll}
          className="px-3 py-1.5 rounded-xl bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 text-xs font-semibold border border-surface-800 transition-colors cursor-pointer"
        >
          Expand All
        </button>
        <button
          type="button"
          onClick={onCollapseAll}
          className="px-3 py-1.5 rounded-xl bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-surface-100 text-xs font-semibold border border-surface-800 transition-colors cursor-pointer"
        >
          Collapse All
        </button>
      </div>
    </div>
  );
}
