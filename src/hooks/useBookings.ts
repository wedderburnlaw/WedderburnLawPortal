import { useState, useEffect } from 'react';
import { bookingService } from '../services/bookingService';
import { useLocationContext } from '../contexts/LocationContext';

export function useBookings() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { activeLocationId } = useLocationContext();

  useEffect(() => {
    const unsubscribe = bookingService.listenToBookings((fetchedBookings) => {
      // Ensure web bookings (no locationId or default 'main_store') are visible to admins
      const filtered = (!activeLocationId || activeLocationId === 'all')
        ? fetchedBookings
        : fetchedBookings.filter(b => !b.locationId || b.locationId === activeLocationId || b.locationId === 'main_store');
      setBookings(filtered);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [activeLocationId]);

  return { bookings, loading };
}
