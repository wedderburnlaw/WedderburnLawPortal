import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, getDoc, doc, setDoc, addDoc, serverTimestamp, deleteDoc, where, getDocs, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { Calendar, Plus, Search, Edit2, Trash2, MapPin, Users, Link as LinkIcon, Ticket, X, Image as ImageIcon, Copy, Settings, RefreshCw } from 'lucide-react';
import { createEvent } from 'ics';
import { CustomRole } from './SettingsModule';
import { siteConfig } from '../../siteConfig';
import { useLoadScript, Autocomplete } from '@react-google-maps/api';
import { useEvents } from '../../hooks/useEvents';
import { eventService } from '../../services/eventService';
import { inventoryService } from '../../services/inventoryService';
import { useLocationContext } from '../../contexts/LocationContext';
import { EventsHeaderView } from '../../views/dashboard/events/EventsHeaderView';
import { EventsGridView } from '../../views/dashboard/events/EventsGridView';

const libraries: ("places")[] = ["places"];

export interface AppEvent {
  id: string;
  title: string;
  description: string;
  date: any; // Firestore Timestamp
  endDate?: any; // Firestore Timestamp
  location: string;
  capacity: number;
  ticketsSold: number;
  price: number;
  coverImageUrl: string;
  status: 'draft' | 'published' | 'cancelled';
  createdAt: any;
}

// Convert Google Drive link to direct embed link
const formatImageUrl = (url: string) => {
  if (url.includes('drive.google.com/file/d/')) {
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/uc?id=${match[1]}`;
    }
  }
  return url;
};

export function EventsModule({ adminRole, customRole }: { adminRole?: string | null, customRole?: CustomRole | null }) {
  const { events } = useEvents();
  const { activeLocationId } = useLocationContext();
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AppEvent | null>(null);
  
  // Settings Modal
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [calendarUrl, setCalendarUrl] = useState('');
  const [icalUrl, setIcalUrl] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [autoPublish, setAutoPublish] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '', // datetime-local string
    endDate: '', // datetime-local string
    location: '',
    capacity: 0,
    price: 0,
    coverImageUrl: '',
    status: 'draft' as AppEvent['status']
  });

  const { isLoaded } = useLoadScript({
    googleMapsApiKey: (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries,
  });

  const [autocomplete, setAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);

  const onLoad = (autoC: google.maps.places.Autocomplete) => setAutocomplete(autoC);

  const onPlaceChanged = () => {
    if (autocomplete !== null) {
      const place = autocomplete.getPlace();
      setFormData({...formData, location: place.formatted_address || place.name || ''});
    }
  };

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'events'));
        if (snap.exists()) {
          setCalendarUrl(snap.data().googleCalendarUrl || '');
          setIcalUrl(snap.data().googleIcalUrl || '');
          setAutoPublish(snap.data().autoPublish || false);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSettings();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let finalUrl = calendarUrl;
      // If they pasted the full iframe code, extract the src URL
      if (finalUrl.includes('<iframe')) {
        const match = finalUrl.match(/src="([^"]+)"/);
        if (match && match[1]) {
          finalUrl = match[1];
        }
      }
      
      await setDoc(doc(db, 'settings', 'events'), { googleCalendarUrl: finalUrl, googleIcalUrl: icalUrl, autoPublish }, { merge: true });
      setCalendarUrl(finalUrl);
      setIsSettingsModalOpen(false);
    } catch (err) {
      console.error(err);
      alert('Failed to save settings');
    }
  };

  const parseIcalDate = (str: string) => {
    // 20240101T120000Z or 20240101T120000
    const match = str.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
    if (match) {
      return new Date(Date.UTC(
        parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]),
        parseInt(match[4]), parseInt(match[5]), parseInt(match[6])
      ));
    }
    // All day
    const matchDate = str.match(/^(\d{4})(\d{2})(\d{2})/);
    if (matchDate) {
      return new Date(parseInt(matchDate[1]), parseInt(matchDate[2]) - 1, parseInt(matchDate[3]));
    }
    return null;
  };

  const handleSyncIcal = async () => {
    if (!icalUrl) {
      alert("Please configure your 'Public address in iCal format' in Settings first.");
      return;
    }
    setIsSyncing(true);
    try {
      // Append a cache-buster so Google Calendar gives us the fresh file instead of a cached "Busy" version
      const cacheBustedUrl = icalUrl.includes('?') 
        ? `${icalUrl}&nocache=${Date.now()}` 
        : `${icalUrl}?nocache=${Date.now()}`;
        
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/fetch-ical?url=${encodeURIComponent(cacheBustedUrl)}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) throw new Error("Failed to fetch iCal feed");
      const text = await res.text();
      
      // Unfold lines
      const lines = text.split(/\r\n|\n|\r/);
      const unfolded = [];
      for (const line of lines) {
        if (line.startsWith(' ') || line.startsWith('\t')) {
          if (unfolded.length > 0) unfolded[unfolded.length - 1] += line.substring(1);
        } else {
          unfolded.push(line);
        }
      }

      const parsedEvents = [];
      let currentEvent: any = null;
      for (const line of unfolded) {
        if (line.startsWith('BEGIN:VEVENT')) {
          currentEvent = {};
        } else if (line.startsWith('END:VEVENT')) {
          if (currentEvent && currentEvent.title && currentEvent.date) {
            // Only add if it's in the future or within the last 30 days
            if (currentEvent.date.getTime() > Date.now() - 30 * 24 * 60 * 60 * 1000) {
               parsedEvents.push(currentEvent);
            }
          }
          currentEvent = null;
        } else if (currentEvent) {
          if (line.startsWith('SUMMARY:')) currentEvent.title = line.substring(8).replace(/\\,/g, ',');
          else if (line.startsWith('DESCRIPTION:')) currentEvent.description = line.substring(12).replace(/\\n/g, '\n').replace(/\\,/g, ',');
          else if (line.startsWith('LOCATION:')) currentEvent.location = line.substring(9).replace(/\\,/g, ',');
          else if (line.startsWith('DTSTART')) {
             const val = line.split(':')[1];
             if (val) currentEvent.date = parseIcalDate(val);
          }
          else if (line.startsWith('DTEND')) {
             const val = line.split(':')[1];
             if (val) currentEvent.endDate = parseIcalDate(val);
          }
        }
      }

      let newCount = 0;
      for (const ev of parsedEvents) {
        // Check if event exists by matching Title and Date (within same day)
        const exists = events.some(existing => {
           if (!existing.date || existing.title !== ev.title) return false;
           const exDate = existing.date.toDate();
           return Math.abs(exDate.getTime() - ev.date.getTime()) < 24 * 60 * 60 * 1000;
        });

        if (!exists) {
          await addDoc(collection(db, 'events'), {
            title: ev.title,
            description: ev.description || '',
            location: ev.location || '',
            date: ev.date,
            endDate: ev.endDate || null,
            capacity: 0,
            price: 0,
            coverImageUrl: '',
            status: autoPublish ? 'published' : 'draft',
            ticketsSold: 0,
            createdAt: serverTimestamp(),
            locationId: activeLocationId
          });
          newCount++;
        }
      }
      
      alert(`Sync Complete! Imported ${newCount} new event${newCount !== 1 ? 's' : ''} as ${autoPublish ? 'Published (Live)' : 'Drafts'}.`);

    } catch (err) {
      console.error(err);
      alert("Failed to sync calendar. Make sure the iCal URL is correct and public.");
    } finally {
      setIsSyncing(false);
    }
  };

  const filteredEvents = events.filter(e => {
    const matchesSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          e.location.toLowerCase().includes(searchQuery.toLowerCase());
                          
    // If no search query, only show future/today events
    if (!searchQuery && e.date) {
      // Create a date for "start of today" to compare against
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return matchesSearch && e.date.toDate() >= today;
    }
    
    return matchesSearch;
  });

  const openAddModal = () => {
    setEditingEvent(null);
    setFormData({
      title: '',
      description: '',
      date: '',
      endDate: '',
      location: siteConfig.address?.full || '',
      capacity: 0,
      price: 0,
      coverImageUrl: '',
      status: 'draft'
    });
    setIsEventModalOpen(true);
  };

  const openEditModal = (event: AppEvent) => {
    setEditingEvent(event);
    
    // Convert Firestore Timestamp to datetime-local string
    const formatDateTime = (ts: any) => {
      if (!ts) return '';
      const d = ts.toDate();
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    setFormData({
      title: event.title,
      description: event.description || '',
      date: formatDateTime(event.date),
      endDate: formatDateTime(event.endDate),
      location: event.location || '',
      capacity: event.capacity || 0,
      price: event.price || 0,
      coverImageUrl: event.coverImageUrl || '',
      status: event.status || 'draft'
    });
    setIsEventModalOpen(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Are you sure you want to delete "${title}"?`)) {
      try {
        // 1. Check for sold tickets
        const ordersRef = collection(db, 'pos_orders');
        const q = query(ordersRef, where('eventId', '==', id), where('status', '==', 'paid'));
        const orderDocs = await getDocs(q);
        
        const hasTickets = !orderDocs.empty;
        let shouldRefund = false;
        
        if (hasTickets) {
          shouldRefund = window.confirm(`This event has ${orderDocs.size} paid ticket(s). Do you want to automatically refund all buyers via Stripe?`);
        }

        // 2. Process Refunds if requested
        if (shouldRefund) {
          for (const orderDoc of orderDocs.docs) {
            const orderData = orderDoc.data();
            if (orderData.stripePaymentId) {
              try {
                const token = await auth.currentUser?.getIdToken();
                await fetch('/api/refund-payment', {
                  method: 'POST',
                  headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` 
                  },
                  body: JSON.stringify({ paymentIntentId: orderData.stripePaymentId })
                });
                await updateDoc(doc(db, 'pos_orders', orderDoc.id), { status: 'refunded' });
              } catch (e) {
                console.error("Failed to refund order", orderDoc.id, e);
              }
            }
          }
          alert(`Successfully refunded ${orderDocs.size} orders.`);
        }

        // 3. Delete inventory product if it exists
        await deleteDoc(doc(db, 'pos_products', id));

        // 4. Delete the event itself
        await eventService.deleteEvent(id);
        
      } catch (error) {
        console.error("Error deleting event: ", error);
        alert("Failed to delete event and associated data.");
      }
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.date) {
      alert("Title and Date are required.");
      return;
    }

    const eventData = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      date: new Date(formData.date),
      endDate: formData.endDate ? new Date(formData.endDate) : null,
      location: formData.location.trim(),
      capacity: Number(formData.capacity) || 0,
      price: Number(formData.price) || 0,
      coverImageUrl: formatImageUrl(formData.coverImageUrl.trim()),
      status: formData.status,
      updatedAt: serverTimestamp()
    };

    try {
      if (editingEvent) {
        await eventService.saveEvent(editingEvent.id, eventData);
        
        // Ensure pos_product is updated if it exists and is published
        if (eventData.status === 'published') {
           const productData = {
             name: `Ticket: ${eventData.title}`,
             price: eventData.price,
             category: 'Event Ticket',
             eventId: editingEvent.id,
             stock: eventData.capacity - (editingEvent.ticketsSold || 0),
             updatedAt: new Date().toISOString()
           };
           await inventoryService.saveProduct(editingEvent.id, productData);
        }
      } else {
        const docRef = await eventService.addEvent({
          ...eventData,
          ticketsSold: 0,
          createdAt: new Date().toISOString(),
          locationId: activeLocationId
        });
        
        if (eventData.status === 'published') {
          const productData = {
             name: `Ticket: ${eventData.title}`,
             price: eventData.price,
             category: 'Event Ticket',
             eventId: docRef.id,
             stock: eventData.capacity,
             createdAt: new Date().toISOString()
           };
           await inventoryService.saveProduct(docRef.id, productData);
        }
      }
      setIsEventModalOpen(false);
    } catch (error) {
      console.error("Error saving event: ", error);
      alert("Failed to save event.");
    }
  };

  const generateGoogleCalendarLink = (event: AppEvent) => {
    if (!event.date) return '#';
    const startDate = event.date.toDate();
    const endDate = event.endDate ? event.endDate.toDate() : new Date(startDate.getTime() + 2 * 60 * 60 * 1000); // Default 2 hours
    
    const formatParam = (date: Date) => date.toISOString().replace(/-|:|\.\d\d\d/g, '');
    
    const url = new URL('https://calendar.google.com/calendar/render');
    url.searchParams.append('action', 'TEMPLATE');
    url.searchParams.append('text', event.title);
    url.searchParams.append('dates', `${formatParam(startDate)}/${formatParam(endDate)}`);
    if (event.description) url.searchParams.append('details', event.description);
    if (event.location) url.searchParams.append('location', event.location);
    
    return url.toString();
  };

  const downloadICS = (event: AppEvent) => {
    if (!event.date) return;
    const startDate = event.date.toDate();
    const endDate = event.endDate ? event.endDate.toDate() : new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    
    const eventDetails = {
      start: [startDate.getFullYear(), startDate.getMonth() + 1, startDate.getDate(), startDate.getHours(), startDate.getMinutes()] as any,
      end: [endDate.getFullYear(), endDate.getMonth() + 1, endDate.getDate(), endDate.getHours(), endDate.getMinutes()] as any,
      title: event.title,
      description: event.description,
      location: event.location,
      url: window.location.origin + '/events/' + event.id,
    };

    createEvent(eventDetails, (error, value) => {
      if (error) {
        console.error(error);
        return;
      }
      const blob = new Blob([value], { type: 'text/calendar;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${event.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.ics`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-surface-950 relative overflow-hidden">
      <EventsHeaderView
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        eventsCount={events.length}
        adminRole={adminRole}
        isSyncing={isSyncing}
        onSyncIcal={handleSyncIcal}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenAdd={openAddModal}
      />

      <EventsGridView
        events={filteredEvents}
        adminRole={adminRole}
        customRole={customRole}
        calendarUrl={calendarUrl}
        onEdit={openEditModal}
        onDelete={handleDelete}
        generateGoogleCalendarLink={generateGoogleCalendarLink}
        downloadICS={downloadICS}
      />

      {/* Add/Edit Modal */}
      {isEventModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-surface-800 shrink-0">
              <h3 className="text-xl font-bold text-surface-100">{editingEvent ? 'Edit Event' : 'Create New Event'}</h3>
              <button 
                onClick={() => setIsEventModalOpen(false)}
                className="text-surface-400 hover:text-surface-200 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
              <form id="event-form" onSubmit={handleSaveEvent} className="space-y-5">
                
                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-1">Event Title *</label>
                  <input 
                    type="text" 
                    required
                    value={formData.title}
                    onChange={e => setFormData({...formData, title: e.target.value})}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="e.g. Summer Live Concert"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-300 mb-1">Start Date & Time *</label>
                    <input 
                      type="datetime-local" 
                      required
                      value={formData.date}
                      onChange={e => setFormData({...formData, date: e.target.value})}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-300 mb-1">End Date & Time</label>
                    <input 
                      type="datetime-local" 
                      value={formData.endDate}
                      onChange={e => setFormData({...formData, endDate: e.target.value})}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="relative">
                  <label className="block text-sm font-medium text-surface-300 mb-1">Location</label>
                  {isLoaded ? (
                    <Autocomplete onLoad={onLoad} onPlaceChanged={onPlaceChanged}>
                      <input 
                        type="text" 
                        value={formData.location}
                        onChange={e => setFormData({...formData, location: e.target.value})}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        placeholder="e.g. Main Stage, Central Park"
                      />
                    </Autocomplete>
                  ) : (
                    <input 
                      type="text" 
                      value={formData.location}
                      onChange={e => setFormData({...formData, location: e.target.value})}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      placeholder="Loading maps..."
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-surface-300 mb-1">Ticket Price ($) *</label>
                    <input 
                      type="number" 
                      min="0"
                      step="0.01"
                      required
                      value={formData.price}
                      onChange={e => setFormData({...formData, price: parseFloat(e.target.value) || 0})}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      placeholder="0 for Free RSVP"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-surface-300 mb-1">Capacity (Max Tickets) *</label>
                    <input 
                      type="number" 
                      min="0"
                      required
                      value={formData.capacity}
                      onChange={e => setFormData({...formData, capacity: parseInt(e.target.value, 10) || 0})}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      placeholder="Leave 0 for unlimited"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-1">Cover Image Link (Google Drive, Photos, etc.)</label>
                  <input 
                    type="url" 
                    value={formData.coverImageUrl}
                    onChange={e => setFormData({...formData, coverImageUrl: e.target.value})}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    placeholder="https://drive.google.com/file/d/..."
                  />
                  <p className="text-xs text-surface-500 mt-1">Make sure the Google Drive link is set to "Anyone with the link can view".</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-1">Description</label>
                  <textarea 
                    rows={4}
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 resize-none transition-colors"
                    placeholder="Event details, line-up, rules, etc."
                  ></textarea>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">Publish Status</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="status"
                        value="draft"
                        checked={formData.status === 'draft'}
                        onChange={(e) => setFormData({...formData, status: e.target.value as AppEvent['status']})}
                        className="text-primary-500 focus:ring-primary-500 bg-surface-950 border-surface-800"
                      />
                      <span className="text-surface-200">Draft (Hidden)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="status"
                        value="published"
                        checked={formData.status === 'published'}
                        onChange={(e) => setFormData({...formData, status: e.target.value as AppEvent['status']})}
                        className="text-primary-500 focus:ring-primary-500 bg-surface-950 border-surface-800"
                      />
                      <span className="text-surface-200">Published (Live)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="status"
                        value="cancelled"
                        checked={formData.status === 'cancelled'}
                        onChange={(e) => setFormData({...formData, status: e.target.value as AppEvent['status']})}
                        className="text-primary-500 focus:ring-primary-500 bg-surface-950 border-surface-800"
                      />
                      <span className="text-red-400">Cancelled</span>
                    </label>
                  </div>
                </div>

              </form>
            </div>
            
            <div className="p-6 border-t border-surface-800 flex justify-end gap-3 shrink-0 bg-surface-900 rounded-b-2xl">
              <button 
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit"
                form="event-form"
                className="bg-primary-500 hover:bg-primary-400 text-surface-900 px-6 py-2.5 rounded-xl font-bold transition-colors shadow-lg shadow-primary-500/20"
              >
                {editingEvent ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center p-6 border-b border-surface-800">
              <h3 className="text-xl font-bold text-surface-100">Calendar Settings</h3>
              <button 
                onClick={() => setIsSettingsModalOpen(false)}
                className="text-surface-400 hover:text-surface-200 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={saveSettings} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">Google Calendar Embed URL</label>
                <textarea 
                  rows={3}
                  value={calendarUrl}
                  onChange={e => setCalendarUrl(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors resize-none"
                  placeholder="<iframe src='https://calendar.google.com/calendar/embed?src=...' />"
                ></textarea>
                <p className="text-xs text-surface-500 mt-1">
                  For the visual calendar display.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">Public address in iCal format (.ics)</label>
                <input 
                  type="url"
                  value={icalUrl}
                  onChange={e => setIcalUrl(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                  placeholder="https://calendar.google.com/calendar/ical/.../public/basic.ics"
                />
                <p className="text-xs text-surface-500 mt-1">
                  Found in your Google Calendar settings. Required to automatically import events to the dashboard!
                </p>
              </div>

              <div className="flex items-center justify-between p-4 bg-surface-950 rounded-xl border border-surface-800">
                <div>
                  <p className="text-sm font-medium text-surface-200">Auto-publish on sync</p>
                  <p className="text-xs text-surface-500 mt-0.5">Imported events go Live immediately instead of saving as Drafts</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoPublish(prev => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                    autoPublish ? 'bg-primary-500' : 'bg-surface-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      autoPublish ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setIsSettingsModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="bg-primary-500 hover:bg-primary-400 text-surface-900 px-6 py-2.5 rounded-xl font-bold transition-colors"
                >
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
