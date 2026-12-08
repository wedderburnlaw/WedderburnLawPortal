import { useState, useEffect } from 'react';
import { eventService } from '../services/eventService';
import { useLocationContext } from '../contexts/LocationContext';

export function useEvents() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { activeLocationId } = useLocationContext();

  useEffect(() => {
    const unsubscribe = eventService.listenToEvents((fetchedEvents) => {
      const filtered = fetchedEvents.filter(e => (e.locationId || 'main_store') === activeLocationId);
      setEvents(filtered);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [activeLocationId]);

  return { events, loading };
}
