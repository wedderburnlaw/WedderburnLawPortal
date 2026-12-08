import React from 'react';
import { ShieldCheck, Video, PlusCircle, Radio } from 'lucide-react';

export interface VideoRoomsHeaderViewProps {
  activeSection: 'broadcast' | 'rooms';
  onSelectSection: (section: 'broadcast' | 'rooms') => void;
  isLive: boolean;
  onCreateRoomClick: () => void;
}

/**
 * VideoRoomsHeaderView
 * Sovereign visual component for the Video Rooms & Broadcast Studio header and navigation tabs.
 * Located in src/views/dashboard/video-rooms/ and protected from upstream overwrites.
 */
export function VideoRoomsHeaderView({
  activeSection,
  onSelectSection,
  isLive,
  onCreateRoomClick,
}: VideoRoomsHeaderViewProps) {
  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-surface-800">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Native WebRTC • P2P Encrypted • $0 Additional Cost
          </div>
          <h2 className="text-3xl font-bold text-surface-100 flex items-center gap-3">
            <Video className="w-8 h-8 text-amber-500" /> Video Conference Rooms
          </h2>
          <p className="text-surface-400 mt-1">
            Create, open, and close consultation rooms. Only open rooms allow clients to join; closed rooms lock clients out automatically.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCreateRoomClick}
            className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-surface-950 font-bold px-6 py-3 rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Create New Room</span>
          </button>
        </div>
      </div>

      {/* Broadcast Studio vs Consultation Rooms Tab Switcher */}
      <div className="flex items-center gap-3 p-1.5 bg-surface-900 border border-surface-800 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => onSelectSection('broadcast')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            activeSection === 'broadcast'
              ? 'bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-lg shadow-red-500/20'
              : 'text-surface-400 hover:text-white'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Live Broadcast Studio</span>
          {isLive && (
            <span className="w-2 h-2 rounded-full bg-white animate-ping ml-1" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('rooms')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            activeSection === 'rooms'
              ? 'bg-surface-800 text-white shadow-md'
              : 'text-surface-400 hover:text-white'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>Meeting & Consultation Rooms</span>
        </button>
      </div>
    </div>
  );
}
