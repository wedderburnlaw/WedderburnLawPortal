import React from 'react';
import { Calendar, Edit2, Trash2, MapPin, Users, Ticket, Image as ImageIcon, Link as LinkIcon, Download } from 'lucide-react';
import { AppEvent } from '../../../modules/dashboard/EventsModule';

interface EventsGridViewProps {
  events: AppEvent[];
  adminRole?: string | null;
  customRole?: any;
  calendarUrl?: string;
  onEdit: (event: AppEvent) => void;
  onDelete: (id: string, title: string) => void;
  generateGoogleCalendarLink: (event: AppEvent) => string;
  downloadICS: (event: AppEvent) => void;
}

export function EventsGridView({
  events,
  adminRole,
  customRole,
  calendarUrl,
  onEdit,
  onDelete,
  generateGoogleCalendarLink,
  downloadICS,
}: EventsGridViewProps) {
  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8 pb-28 md:pb-8">
      {calendarUrl && (
        <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl p-2">
          <iframe 
            src={calendarUrl} 
            style={{ borderWidth: 0 }} 
            width="100%" 
            height="600" 
            frameBorder="0" 
            scrolling="no"
            className="rounded-2xl"
            title="Google Calendar"
          ></iframe>
        </div>
      )}

      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-surface-400">
          <Calendar className="w-16 h-16 mb-4 text-surface-700" />
          <p className="text-lg font-medium text-surface-300">No events found</p>
          <p className="text-sm text-surface-500 mt-1">Click "Create Event" to schedule your first event.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {events.map(event => (
            <div key={event.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden group hover:border-primary-500/50 transition-colors flex flex-col">
              <div className="aspect-video relative bg-surface-800">
                {event.coverImageUrl ? (
                  <img src={event.coverImageUrl} alt={event.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-surface-500">
                    <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
                    <span className="text-xs uppercase tracking-wider font-semibold opacity-50">No Cover Image</span>
                  </div>
                )}
                <div className="absolute top-3 right-3 flex gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wide backdrop-blur-md shadow-lg ${
                    event.status === 'published' ? 'bg-green-500/80 text-white' : 
                    event.status === 'draft' ? 'bg-surface-900/80 text-surface-200' : 
                    'bg-red-500/80 text-white'
                  }`}>
                    {event.status}
                  </span>
                </div>
              </div>
              
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="text-lg font-bold text-surface-50 line-clamp-2 leading-tight">{event.title}</h3>
                  <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-2">
                    <button onClick={() => onEdit(event)} className="p-2 text-surface-400 hover:text-primary-400 transition-colors rounded-lg hover:bg-surface-800" title="Edit">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {(adminRole === 'owner' || customRole?.permissions?.canDeleteEvents) && (
                      <button onClick={() => onDelete(event.id, event.title)} className="p-2 text-surface-400 hover:text-red-400 transition-colors rounded-lg hover:bg-surface-800" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="space-y-2 mt-auto">
                  <div className="flex items-center gap-2 text-sm text-surface-300">
                    <Calendar className="w-4 h-4 text-surface-500 shrink-0" />
                    <span className="truncate">{event.date?.toDate?.()?.toLocaleString()}</span>
                  </div>
                  {event.location && (
                    <div className="flex items-center gap-2 text-sm text-surface-300">
                      <MapPin className="w-4 h-4 text-surface-500 shrink-0" />
                      <span className="truncate">{event.location}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm mt-4 pt-4 border-t border-surface-800">
                    <div className="flex items-center gap-2 text-surface-300 font-medium">
                      <Ticket className="w-4 h-4 text-primary-400" />
                      {event.price === 0 ? 'Free' : `$${event.price.toFixed(2)}`}
                    </div>
                    <div className="flex items-center gap-1.5 text-surface-400">
                      <Users className="w-4 h-4" />
                      <span>{event.ticketsSold || 0} / {event.capacity || '∞'}</span>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Actions Bar */}
              <div className="p-3 bg-surface-950/50 border-t border-surface-800 flex items-center justify-between gap-2">
                <a 
                  href={generateGoogleCalendarLink(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-semibold text-surface-300 hover:text-primary-400 transition-colors p-2 rounded-lg hover:bg-surface-800/80"
                  title="Add to Google Calendar"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Google Cal</span>
                </a>
                <button
                  onClick={() => downloadICS(event)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-surface-300 hover:text-primary-400 transition-colors p-2 rounded-lg hover:bg-surface-800/80"
                  title="Download .ics File"
                >
                  <Download className="w-4 h-4" />
                  <span>.iCal</span>
                </button>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/events/${event.id}`);
                    alert("Public Event Link copied to clipboard!");
                  }}
                  className="flex items-center gap-1.5 text-xs font-semibold text-surface-300 hover:text-primary-400 transition-colors p-2 rounded-lg hover:bg-surface-800/80"
                  title="Copy Link"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>Share</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
