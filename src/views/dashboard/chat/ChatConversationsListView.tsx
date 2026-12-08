import React from 'react';
import { MessageCircle } from 'lucide-react';

interface ChatConversationsListViewProps {
  sessions: any[];
  activeSession: any;
  adminEmail: string;
  searchQuery: string;
  onSelectSession: (session: any) => void;
}

export function ChatConversationsListView({
  sessions,
  activeSession,
  adminEmail,
  searchQuery,
  onSelectSession,
}: ChatConversationsListViewProps) {
  return (
    <div className="flex-1 overflow-y-auto divide-y divide-surface-800/40">
      {sessions.length === 0 ? (
        <div className="p-8 text-center text-surface-500 text-xs space-y-1">
          <MessageCircle className="w-8 h-8 text-surface-700 mx-auto mb-2 opacity-50" />
          <p className="font-medium text-surface-400">No conversations found</p>
          <p className="text-[11px] text-surface-600">
            {searchQuery ? 'Try matching another name or keyword.' : 'New website chats will appear here in real-time.'}
          </p>
        </div>
      ) : (
        sessions.map((session: any) => {
          const isSelected = (activeSession?.id === session.id) || (activeSession?.sessionId === session.sessionId);
          const isClosed = session.status === 'closed';
          const isMine = session.assignedTo === adminEmail;
          const hasUnread = Boolean(session.hasUnreadAdmin);

          const timeStr = session.lastMessageAt?.toDate 
            ? session.lastMessageAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '';

          return (
            <button
              key={session.id}
              onClick={() => onSelectSession(session)}
              className={`w-full text-left p-3.5 transition-all flex items-start gap-3 relative ${
                isSelected 
                  ? 'bg-primary-500/10 border-l-4 border-l-primary-500' 
                  : 'hover:bg-surface-850 border-l-4 border-l-transparent'
              }`}
            >
              {/* Visitor Avatar */}
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border text-xs font-bold ${
                isSelected 
                  ? 'bg-primary-500 text-surface-950 border-primary-400' 
                  : 'bg-surface-800 text-surface-300 border-surface-700'
              }`}>
                {(session.contactName || 'V').charAt(0).toUpperCase()}
              </div>

              {/* Snippet Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className={`text-xs font-bold truncate pr-2 ${isSelected ? 'text-primary-300' : 'text-surface-100'}`}>
                    {session.contactName || `Visitor ${session.sessionId?.slice(-4) || ''}`}
                  </span>
                  <span className="text-[10px] text-surface-500 shrink-0 font-mono">
                    {timeStr}
                  </span>
                </div>

                <p className={`text-xs truncate ${hasUnread ? 'font-semibold text-surface-200' : 'text-surface-400'}`}>
                  {session.lastMessage || 'Conversation started'}
                </p>

                {/* Metadata tags */}
                <div className="flex items-center gap-1.5 mt-1.5">
                  {isClosed ? (
                    <span className="text-[9px] uppercase font-bold text-red-400 bg-red-500/10 border border-red-500/20 px-1.5 py-0.2 rounded">
                      Closed
                    </span>
                  ) : isMine ? (
                    <span className="text-[9px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded">
                      You
                    </span>
                  ) : session.assignedTo ? (
                    <span className="text-[9px] font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.2 rounded truncate max-w-[120px]">
                      {session.assignedName || 'Staff'}
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.2 rounded flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                      Unassigned
                    </span>
                  )}

                  {hasUnread && (
                    <span className="w-2 h-2 rounded-full bg-primary-500 shrink-0 ml-auto" title="New Message"></span>
                  )}
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );
}
