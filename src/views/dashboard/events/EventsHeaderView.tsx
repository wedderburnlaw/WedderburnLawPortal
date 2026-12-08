import React from 'react';
import { Calendar, Search, RefreshCw, Settings, Plus } from 'lucide-react';

interface EventsHeaderViewProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  eventsCount: number;
  adminRole?: string | null;
  isSyncing: boolean;
  onSyncIcal: () => void;
  onOpenSettings: () => void;
  onOpenAdd: () => void;
}

export function EventsHeaderView({
  searchQuery,
  setSearchQuery,
  eventsCount,
  adminRole,
  isSyncing,
  onSyncIcal,
  onOpenSettings,
  onOpenAdd,
}: EventsHeaderViewProps) {
  return (
    <div className="p-6 border-b border-surface-800 bg-surface-900/50 backdrop-blur-md">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-50 flex items-center gap-3">
            <Calendar className="w-7 h-7 text-primary-400" />
            Events Management
          </h1>
          <p className="text-surface-400 text-sm mt-1">Schedule, monetize, and manage attendees for your events</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
            <input 
              type="text" 
              placeholder="Search events..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>
          {adminRole === 'owner' && (
            <>
              <button 
                onClick={onSyncIcal}
                disabled={isSyncing}
                className="flex items-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-200 px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap border border-surface-700 disabled:opacity-50"
                title="Sync Google Calendar"
              >
                <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
              <button 
                onClick={onOpenSettings}
                className="flex items-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-200 px-4 py-2.5 rounded-xl font-medium transition-colors whitespace-nowrap border border-surface-700"
              >
                <Settings className="w-5 h-5" />
              </button>
            </>
          )}
          <button 
            onClick={onOpenAdd}
            className="flex items-center gap-2 bg-primary-500 hover:bg-primary-400 text-surface-900 px-4 py-2.5 rounded-xl font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-5 h-5" /> <span className="hidden sm:inline">Create Event</span>
          </button>
        </div>
      </div>
    </div>
  );
}
