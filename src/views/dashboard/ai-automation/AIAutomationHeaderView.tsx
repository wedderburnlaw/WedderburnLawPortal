import React from 'react';
import { Sparkles, BrainCircuit, RefreshCw, Zap, Clock, Bot, Sliders, BookOpen, Activity, Gift } from 'lucide-react';

export interface AIAutomationHeaderViewProps {
  aiProvider: string;
  selectedModel?: string;
  lastScanAt?: string | null;
  scanningLeads: boolean;
  scanningHoliday?: boolean;
  scanMessage?: string | null;
  onDismissScanMessage: () => void;
  onFetchContext: () => void;
  onScanColdLeads: () => void;
  onOpenHolidayModal?: () => void;
  activeTab: 'queue' | 'holiday' | 'copilot' | 'settings' | 'playbook' | 'history';
  onSelectTab: (tab: 'queue' | 'holiday' | 'copilot' | 'settings' | 'playbook' | 'history') => void;
  pendingDraftsCount: number;
  holidayDraftsCount?: number;
}

/**
 * AIAutomationHeaderView
 * Sovereign visual component for the AI Operations header and navigation tabs.
 * Located in src/views/dashboard/ai-automation/ and protected from upstream overwrites.
 */
export function AIAutomationHeaderView({
  aiProvider,
  selectedModel,
  lastScanAt,
  scanningLeads,
  scanningHoliday,
  scanMessage,
  onDismissScanMessage,
  onFetchContext,
  onScanColdLeads,
  onOpenHolidayModal,
  activeTab,
  onSelectTab,
  pendingDraftsCount,
  holidayDraftsCount,
}: AIAutomationHeaderViewProps) {
  return (
    <div className="shrink-0 z-20 bg-surface-950 border-b border-surface-800 px-3 sm:px-6 pt-3 pb-0 space-y-3">
      {/* Title & Stats Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-900 border border-surface-800 rounded-2xl p-3.5 sm:p-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg font-bold text-surface-100">AI Operations & Workflows</h1>
              <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="capitalize">{aiProvider}</span>: <span className="truncate max-w-[120px] sm:max-w-none">{selectedModel || 'Configured Model'}</span>
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-surface-400 line-clamp-1 mt-0.5">
              Automated cold-lead staging queue, configurable check intervals, and Agentic Admin Copilot.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
          {lastScanAt && (
            <span className="text-[10px] sm:text-[11px] text-surface-500 hidden xl:inline">
              Last Scan: {lastScanAt}
            </span>
          )}
          <button
            type="button"
            onClick={onFetchContext}
            className="px-3 py-1.5 sm:py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            title="Inspect what live data and prompt rules the AI knows"
          >
            <BrainCircuit className="w-3.5 h-3.5 text-violet-400" />
            <span className="hidden sm:inline">AI Knowledge & Context</span>
            <span className="sm:hidden">Context</span>
          </button>
          <button
            type="button"
            onClick={onScanColdLeads}
            disabled={scanningLeads}
            className="px-3.5 py-1.5 sm:py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanningLeads ? 'animate-spin' : ''}`} />
            <span>{scanningLeads ? 'Scanning...' : 'Scan Cold Leads'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('holiday')}
            className={`px-3.5 py-1.5 sm:py-2 text-white text-xs font-semibold rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'holiday'
                ? 'bg-rose-600 ring-2 ring-rose-400'
                : 'bg-gradient-to-r from-rose-600 via-amber-600 to-red-600 hover:from-rose-500 hover:via-amber-500 hover:to-red-500'
            }`}
            title="Open Season's Greetings tab for personal holiday salutations"
          >
            <Gift className={`w-3.5 h-3.5 ${scanningHoliday ? 'animate-bounce' : ''}`} />
            <span>Season's Greetings</span>
          </button>
        </div>
      </div>

      {scanMessage && (
        <div className="p-2.5 bg-violet-500/10 border border-violet-500/30 rounded-xl text-xs text-violet-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-violet-400 shrink-0" />
            <span>{scanMessage}</span>
          </div>
          <button onClick={onDismissScanMessage} className="text-violet-400 hover:text-violet-200 text-xs px-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth">
        <button
          type="button"
          onClick={() => onSelectTab('queue')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'queue'
              ? 'border-violet-500 text-violet-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Review Outbox</span>
          {pendingDraftsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-violet-500 text-white">
              {pendingDraftsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('holiday')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'holiday'
              ? 'border-rose-500 text-rose-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" />
          <span>Season's Greetings</span>
          {(holidayDraftsCount || 0) > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {holidayDraftsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('copilot')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'copilot'
              ? 'border-violet-500 text-violet-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Admin Copilot (Chat & Actions)</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('settings')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'settings'
              ? 'border-violet-500 text-violet-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>AI Engine Settings</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('playbook')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'playbook'
              ? 'border-violet-500 text-violet-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Playbook & Tools</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('history')}
          className={`h-10 px-3.5 sm:px-4 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
            activeTab === 'history'
              ? 'border-violet-500 text-violet-400 bg-surface-900/60'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Activity & Audit Log</span>
        </button>
      </div>
    </div>
  );
}
