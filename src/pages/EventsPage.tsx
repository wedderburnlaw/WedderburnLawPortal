import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, where, orderBy } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { Calendar, MapPin, Ticket, Users, Image as ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppEvent } from '../modules/dashboard/EventsModule';

export function EventsPage() {
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'events'),
      where('status', '==', 'published')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const eventsData: AppEvent[] = [];
      snapshot.forEach((doc) => {
        eventsData.push({ id: doc.id, ...doc.data() } as AppEvent);
      });
      // Sort in memory because we are filtering on 'status' and querying 'date' requires a composite index
      eventsData.sort((a, b) => {
        if (!a.date || !b.date) return 0;
        const getMillis = (d: any) => typeof d.toMillis === 'function' ? d.toMillis() : (d.getTime ? d.getTime() : 0);
        return getMillis(a.date) - getMillis(b.date);
      });
      setEvents(eventsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="pt-24 pb-20 min-h-screen bg-surface-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-surface-50 mb-6">Upcoming Events</h1>
          <p className="text-xl text-surface-400">Join us at our next live experience.</p>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-16 text-center max-w-2xl mx-auto">
            <Calendar className="w-16 h-16 mx-auto text-surface-600 mb-6" />
            <h2 className="text-2xl font-bold text-surface-50 mb-2">No Upcoming Events</h2>
            <p className="text-surface-400">We don't have any public events scheduled right now. Check back soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {events.map(event => (
              <Link 
                key={event.id}
                to={`/events/${event.id}`}
                className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden group hover:border-primary-500/50 transition-all flex flex-col hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary-500/10"
              >
                <div className="aspect-[4/3] relative bg-surface-800 overflow-hidden">
                  {event.coverImageUrl ? (
                    <img src={event.coverImageUrl} alt={event.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-surface-500">
                      <ImageIcon className="w-12 h-12 mb-3 opacity-50" />
                      <span className="text-sm font-semibold opacity-50">No Cover</span>
                    </div>
                  )}
                  
                  {/* Date Chip */}
                  {event.date && (
                    <div className="absolute top-4 left-4 bg-surface-900/90 backdrop-blur-md border border-surface-700 rounded-xl px-3 py-2 text-center shadow-lg">
                      <p className="text-xs font-bold text-primary-400 uppercase tracking-wider leading-none mb-1">
                        {(typeof event.date.toDate === 'function' ? event.date.toDate() : event.date).toLocaleDateString('en-US', { month: 'short' })}
                      </p>
                      <p className="text-xl font-black text-surface-50 leading-none">
                        {(typeof event.date.toDate === 'function' ? event.date.toDate() : event.date).getDate()}
                      </p>
                    </div>
                  )}
                  
                  {/* Price Chip */}
                  <div className="absolute bottom-4 right-4 bg-surface-900/90 backdrop-blur-md border border-surface-700 rounded-full px-4 py-1.5 shadow-lg">
                    <p className="text-sm font-bold text-surface-50">
                      {event.price === 0 ? 'Free' : `$${event.price.toFixed(2)}`}
                    </p>
                  </div>
                </div>
                
                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="text-xl font-bold text-surface-50 mb-4 line-clamp-2">{event.title}</h3>
                  
                  <div className="space-y-3 mt-auto">
                    <div className="flex items-center gap-3 text-surface-300">
                      <Calendar className="w-4 h-4 text-surface-500 shrink-0" />
                      <span className="text-sm">{(typeof event.date?.toDate === 'function' ? event.date.toDate() : event.date)?.toLocaleString([], { hour: '2-digit', minute: '2-digit', weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-3 text-surface-300">
                        <MapPin className="w-4 h-4 text-surface-500 shrink-0" />
                        <span className="text-sm line-clamp-1">{event.location}</span>
                      </div>
                    )}
                    
                    <div className="mt-6 pt-6 border-t border-surface-800 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-surface-400">
                        <Users className="w-4 h-4" />
                        <span>{event.capacity === 0 ? 'Unlimited' : `${Math.max(0, event.capacity - (event.ticketsSold || 0))} left`}</span>
                      </div>
                      <span className="text-primary-400 font-semibold text-sm group-hover:text-primary-300 transition-colors flex items-center gap-1">
                        View Details →
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
