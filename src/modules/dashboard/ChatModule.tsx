import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  MessageCircle, Send, User, CheckCircle, XCircle, Trash2, 
  ArrowRightLeft, ChevronLeft, Shield, Search, Filter, Phone, Mail, Clock 
} from 'lucide-react';
import { chatService } from '../../services/chatService';
import { useChatMessages } from '../../hooks/useChats';
import { ChatMessageRenderer } from '../../components/chat/ChatMessageRenderer';
import { ChatConversationsListView } from '../../views/dashboard/chat/ChatConversationsListView';

export function ChatModule({ 
  sessions = [], 
  adminEmail, 
  adminName, 
  adminRole, 
  teamMembers = [] 
}: any) {
  const [activeSession, setActiveSession] = useState<any>(null);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'open' | 'mine' | 'closed'>('all');
  const [showTransferDropdown, setShowTransferDropdown] = useState(false);
  const [transferUserId, setTransferUserId] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  
  const { messages } = useChatMessages(activeSession?.sessionId || activeSession?.id);

  // Auto-scroll on new message
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [messages]);

  // Keep activeSession updated with latest from real-time sessions list
  useEffect(() => {
    if (activeSession) {
      const updated = sessions.find((s: any) => s.id === activeSession.id || s.sessionId === activeSession.sessionId);
      if (updated) {
        setActiveSession(updated);
      }
    }
  }, [sessions]);

  // Filtered sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter((s: any) => {
      // 1. Tab filter
      if (filterTab === 'closed' && s.status !== 'closed') return false;
      if (filterTab === 'open' && (s.status === 'closed' || s.assignedTo)) return false;
      if (filterTab === 'mine' && s.assignedTo !== adminEmail) return false;
      if (filterTab === 'all' && s.status === 'closed') {
        // In 'all' tab, keep closed at bottom or filtered unless searched
      }

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (s.contactName || '').toLowerCase();
        const info = (s.contactInfo || '').toLowerCase();
        const phone = (s.phone || '').toLowerCase();
        const email = (s.email || '').toLowerCase();
        const lastMsg = (s.lastMessage || '').toLowerCase();
        return name.includes(q) || info.includes(q) || phone.includes(q) || email.includes(q) || lastMsg.includes(q);
      }

      return true;
    });
  }, [sessions, filterTab, searchQuery, adminEmail]);

  // Counts for tabs
  const tabCounts = useMemo(() => {
    return {
      all: sessions.filter((s: any) => s.status !== 'closed').length,
      open: sessions.filter((s: any) => s.status !== 'closed' && !s.assignedTo).length,
      mine: sessions.filter((s: any) => s.status !== 'closed' && s.assignedTo === adminEmail).length,
      closed: sessions.filter((s: any) => s.status === 'closed').length
    };
  }, [sessions, adminEmail]);

  // Send message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeSession || activeSession.status === 'closed') return;
    const textToSend = inputText;
    setInputText('');

    const targetSessionId = activeSession.sessionId || activeSession.id;

    try {
      // If session was unassigned, auto-claim quietly without duplicate "joined" spam
      if (!activeSession.assignedTo) {
        await chatService.assignSession(activeSession.id, adminEmail, adminName || 'Admin');
        setActiveSession((prev: any) => prev ? {
          ...prev,
          assignedTo: adminEmail,
          assignedName: adminName || 'Admin',
          status: 'open'
        } : null);
      }

      await chatService.sendMessage(targetSessionId, 'admin', adminName || 'Admin', textToSend, true);
    } catch (error) {
      console.error('Error sending reply:', error);
    }
  };

  // Join/Claim chat explicitly
  const handleJoinChat = async () => {
    if (!activeSession || isJoining) return;
    try {
      setIsJoining(true);
      if (!adminEmail) {
        setIsJoining(false);
        return alert("Could not identify your admin email. Please refresh.");
      }

      // Check if already assigned to this admin
      const alreadyMine = activeSession.assignedTo === adminEmail;
      
      // Update local state
      setActiveSession((prev: any) => prev ? {
        ...prev,
        assignedTo: adminEmail,
        assignedName: adminName || 'Admin',
        status: 'open'
      } : null);

      await chatService.assignSession(activeSession.id, adminEmail, adminName || 'Admin');

      // Only broadcast "has joined the chat" once if not already assigned
      if (!alreadyMine) {
        const targetSessionId = activeSession.sessionId || activeSession.id;
        await chatService.sendMessage(targetSessionId, 'system', 'System', `${adminName || 'Admin'} has joined the chat!`, true);
      }

      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } catch (err: any) {
      alert("Failed to join chat: " + (err.message || "Unknown Error."));
    } finally {
      setIsJoining(false);
    }
  };

  const handleTransferChat = async () => {
    if (!activeSession || !transferUserId) return;
    try {
      const targetAdmin = teamMembers.find((m: any) => m.id === transferUserId);
      if (!targetAdmin) return;
      const targetSessionId = activeSession.sessionId || activeSession.id;
      await chatService.assignSession(activeSession.id, targetAdmin.email, targetAdmin.displayName);
      await chatService.sendMessage(targetSessionId, 'system', 'System', `Chat transferred to ${targetAdmin.displayName}.`, true);
      setShowTransferDropdown(false);
      setTransferUserId('');
    } catch (err) {
      console.error("Error transferring", err);
    }
  };

  const handleCloseChat = async () => {
    if (!activeSession) return;
    if (window.confirm("Are you sure you want to close this chat?")) {
      try {
        const targetSessionId = activeSession.sessionId || activeSession.id;
        await chatService.closeSession(activeSession.id);
        await chatService.sendMessage(targetSessionId, 'system', 'System', 'Chat was closed by Admin.', true);
      } catch (err) {
        console.error("Error closing", err);
      }
    }
  };

  const handleDeleteChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeSession) return;
    if (window.confirm("Are you sure you want to permanently DELETE this chat? This cannot be undone.")) {
      try {
        await chatService.deleteSession(activeSession.id);
        setActiveSession(null);
      } catch (err) {
        console.error("Error deleting", err);
      }
    }
  };

  const onlineStaff = teamMembers.filter((m: any) => m.status === 'online' && m.email !== adminEmail);
  const isAssignedToMe = activeSession?.assignedTo === adminEmail;
  const isAssignedToSomeoneElse = activeSession?.assignedTo && activeSession.assignedTo !== adminEmail;

  return (
    <div className="flex-1 flex flex-col md:flex-row min-w-0 min-h-0 h-full w-full overflow-hidden bg-surface-950">
      
      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* LEFT COLUMN: CONVERSATION LIST (SIDEBAR) */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <div className={`w-full md:w-80 lg:w-96 border-r border-surface-800 flex-col bg-surface-900/60 shrink-0 h-full min-h-0 ${activeSession ? 'hidden md:flex' : 'flex'}`}>
        
        {/* Top Header */}
        <div className="p-3.5 border-b border-surface-800 bg-surface-900/90 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-surface-100 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary-500" />
              Live Visitor Chats
            </h2>
            <span className="text-[11px] font-mono text-surface-400 bg-surface-800 px-2 py-0.5 rounded-full">
              {tabCounts.all} active
            </span>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-surface-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search visitor, phone, message..."
              className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 custom-scrollbar">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                filterTab === 'all'
                  ? 'bg-primary-500 text-surface-950 shadow-sm'
                  : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800'
              }`}
            >
              All ({tabCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('open')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                filterTab === 'open'
                  ? 'bg-primary-500 text-surface-950 shadow-sm'
                  : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800'
              }`}
            >
              Unassigned ({tabCounts.open})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('mine')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                filterTab === 'mine'
                  ? 'bg-primary-500 text-surface-950 shadow-sm'
                  : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800'
              }`}
            >
              Mine ({tabCounts.mine})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('closed')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                filterTab === 'closed'
                  ? 'bg-surface-700 text-surface-200 shadow-sm'
                  : 'text-surface-500 hover:text-surface-300 hover:bg-surface-800'
              }`}
            >
              Closed ({tabCounts.closed})
            </button>
          </div>
        </div>
        
        {/* Scrollable Conversation List */}
        <ChatConversationsListView
          sessions={filteredSessions}
          activeSession={activeSession}
          adminEmail={adminEmail}
          searchQuery={searchQuery}
          onSelectSession={setActiveSession}
        />
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* RIGHT COLUMN: ACTIVE CHAT CONVERSATION VIEW */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <div className={`flex-1 flex flex-col h-full min-h-0 min-w-0 relative ${!activeSession ? 'hidden md:flex' : 'flex'}`}>
        {activeSession ? (
          <>
            {/* Chat Header */}
            <div className="p-3.5 border-b border-surface-800 bg-surface-900/90 flex items-center justify-between shrink-0 flex-wrap gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Back button on mobile */}
                <button 
                  onClick={() => setActiveSession(null)}
                  className="md:hidden p-1.5 -ml-1 text-surface-400 hover:text-surface-200 rounded-lg hover:bg-surface-800"
                  title="Back to conversation list"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="w-9 h-9 rounded-full bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 font-bold text-sm shrink-0">
                  {(activeSession.contactName || 'V').charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-surface-100 truncate flex items-center gap-2">
                    {activeSession.contactName || `Visitor ${activeSession.sessionId?.slice(-4) || ''}`}
                    {activeSession.status === 'closed' && (
                      <span className="text-[9px] font-bold uppercase text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                        Closed
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2 text-[11px] text-surface-400 truncate">
                    {activeSession.email && (
                      <span className="flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3 text-surface-500" />
                        {activeSession.email}
                      </span>
                    )}
                    {activeSession.phone && (
                      <span className="flex items-center gap-1 truncate">
                        <Phone className="w-3 h-3 text-surface-500" />
                        {activeSession.phone}
                      </span>
                    )}
                    {!activeSession.email && !activeSession.phone && (
                      <span>Session ID: {activeSession.sessionId || activeSession.id}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons in Header */}
              <div className="flex items-center gap-2 shrink-0">
                {activeSession.status !== 'closed' && (
                  <>
                    {!activeSession.assignedTo && (
                      <button 
                        onClick={handleJoinChat}
                        disabled={isJoining}
                        className="flex items-center gap-1.5 bg-primary-500 hover:bg-primary-400 text-surface-950 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-primary-500/20 disabled:opacity-50"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>{isJoining ? 'Claiming...' : 'Claim Chat'}</span>
                      </button>
                    )}

                    {isAssignedToMe && (
                      <div className="relative">
                        <button 
                          onClick={() => setShowTransferDropdown(!showTransferDropdown)}
                          className="flex items-center gap-1 bg-surface-800 hover:bg-surface-700 text-surface-300 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border border-surface-700"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>Transfer</span>
                        </button>
                        
                        {showTransferDropdown && (
                          <div className="absolute right-0 mt-2 w-48 bg-surface-850 border border-surface-700 rounded-xl shadow-xl z-50 overflow-hidden">
                            <div className="p-2 text-[10px] font-bold text-surface-400 uppercase tracking-wider">Transfer to:</div>
                            {onlineStaff.length === 0 ? (
                              <div className="p-3 text-xs text-surface-400">No other staff online</div>
                            ) : (
                              onlineStaff.map((staff: any) => (
                                <button
                                  key={staff.id}
                                  onClick={() => { setTransferUserId(staff.id); handleTransferChat(); }}
                                  className="w-full text-left px-3 py-2 text-xs text-surface-200 hover:bg-surface-750 transition-colors"
                                >
                                  {staff.displayName}
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <button 
                      onClick={handleCloseChat}
                      className="flex items-center gap-1 bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-surface-200 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border border-surface-700"
                    >
                      <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      <span>End Chat</span>
                    </button>
                  </>
                )}
                
                {adminRole === 'owner' && (
                  <button 
                    onClick={handleDeleteChat}
                    title="Delete Chat Permanently"
                    className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors border border-transparent hover:border-red-500/20"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Notification banner if assigned to colleague */}
            {isAssignedToSomeoneElse && activeSession.status !== 'closed' && (
              <div className="bg-amber-500/10 text-amber-300 text-xs py-2 px-4 border-b border-amber-500/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>This chat is claimed by <strong>{activeSession.assignedName}</strong>.</span>
                </div>
                <button
                  type="button"
                  onClick={handleJoinChat}
                  className="text-[11px] font-bold text-amber-400 underline hover:text-amber-300"
                >
                  Take Over
                </button>
              </div>
            )}

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3.5 bg-surface-950">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-surface-500 space-y-2 p-6 text-center">
                  <MessageCircle className="w-10 h-10 text-surface-800" />
                  <p className="text-xs text-surface-400 font-medium">No messages yet in this session.</p>
                </div>
              ) : (
                messages.map((msg: any) => {
                  const isUserMsg = msg.sender === 'user';
                  const isSystemMsg = msg.sender === 'system';

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUserMsg ? 'justify-start' : isSystemMsg ? 'justify-center' : 'justify-end'}`}
                    >
                      {isSystemMsg ? (
                        <div className="bg-surface-900 border border-surface-800 px-3.5 py-1.5 rounded-full text-[11px] text-surface-400 my-2 shadow-sm font-medium">
                          {msg.text}
                        </div>
                      ) : (
                        <div
                          className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-3 shadow-md ${
                            isUserMsg
                              ? 'bg-surface-850 text-surface-100 rounded-bl-none border border-surface-750'
                              : 'bg-primary-500 text-surface-950 rounded-br-none font-medium'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <span className={`text-[10px] font-bold ${isUserMsg ? 'text-primary-400' : 'text-surface-950/80'}`}>
                              {msg.senderName || (isUserMsg ? 'Visitor' : '71 Staff')}
                            </span>
                            {msg.createdAt && (
                              <span className={`text-[9px] font-mono ${isUserMsg ? 'text-surface-500' : 'text-surface-950/60'}`}>
                                {msg.createdAt?.toDate ? msg.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            )}
                          </div>
                          
                          {/* Rich message content with clickable action buttons */}
                          <ChatMessageRenderer text={msg.text} isUser={!isUserMsg} />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Bar */}
            <div className="p-3 bg-surface-900/90 border-t border-surface-800 shrink-0">
              {activeSession.status === 'closed' ? (
                <div className="text-center py-2 px-3 text-surface-500 text-xs flex items-center justify-center gap-2">
                  <span>This chat has been closed.</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await chatService.assignSession(activeSession.id, adminEmail, adminName || 'Admin');
                      setActiveSession((prev: any) => ({ ...prev, status: 'open' }));
                    }}
                    className="text-primary-400 font-bold hover:underline"
                  >
                    Reopen Chat
                  </button>
                </div>
              ) : isAssignedToSomeoneElse && adminRole !== 'owner' ? (
                <div className="text-center py-2 text-surface-500 text-xs">
                  Replying disabled while claimed by {activeSession.assignedName}.
                </div>
              ) : (
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={!activeSession.assignedTo ? "Type a reply (will auto-claim this chat)..." : "Type your message..."}
                    className="flex-1 bg-surface-950 border border-surface-800 rounded-full px-4 py-2.5 text-xs sm:text-sm text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500 transition-colors"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="w-10 h-10 rounded-full bg-primary-500 flex items-center justify-center text-surface-950 hover:bg-primary-400 transition-all disabled:opacity-40 shrink-0 shadow-lg shadow-primary-500/20"
                  >
                    <Send className="w-4 h-4 ml-0.5" />
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-surface-500 space-y-3 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-surface-900 border border-surface-800 flex items-center justify-center text-primary-500/40">
              <MessageCircle className="w-8 h-8" />
            </div>
            <div>
              <p className="text-base font-bold text-surface-200">No Chat Selected</p>
              <p className="text-xs text-surface-500 max-w-sm mt-1">
                Select any visitor conversation from the left to read messages and reply in real-time.
              </p>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
