import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, orderBy } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const bookingService = {
  // Listen to all bookings
  listenToBookings: (callback: (bookings: any[]) => void) => {
    // Listen to collection without strict orderBy so documents missing a specific timestamp key are never omitted
    return onSnapshot(
      collection(db, 'bookings'),
      (snapshot) => {
        const fetchedBookings: any[] = [];
        snapshot.forEach(docSnap => {
          fetchedBookings.push({ id: docSnap.id, ...docSnap.data() });
        });

        // Robust client-side sort: newest first
        fetchedBookings.sort((a: any, b: any) => {
          const getMs = (item: any) => {
            if (item.timestamp?.toMillis) return item.timestamp.toMillis();
            if (item.createdAt?.toMillis) return item.createdAt.toMillis();
            if (item.timestamp?.seconds) return item.timestamp.seconds * 1000;
            if (item.createdAt?.seconds) return item.createdAt.seconds * 1000;
            if (item.timestamp instanceof Date) return item.timestamp.getTime();
            if (item.createdAt instanceof Date) return item.createdAt.getTime();
            if (typeof item.timestamp === 'string' || typeof item.timestamp === 'number') {
              const parsed = new Date(item.timestamp).getTime();
              if (!isNaN(parsed)) return parsed;
            }
            if (typeof item.createdAt === 'string' || typeof item.createdAt === 'number') {
              const parsed = new Date(item.createdAt).getTime();
              if (!isNaN(parsed)) return parsed;
            }
            if (item.date) {
              const parsed = new Date(`${item.date}T${item.time || '00:00'}`).getTime();
              if (!isNaN(parsed)) return parsed;
            }
            return 0;
          };
          return getMs(b) - getMs(a);
        });

        callback(fetchedBookings);
      },
      (err) => {
        console.error('Error listening to bookings collection in Firestore:', err);
      }
    );
  },

  // Update booking
  updateBooking: async (bookingId: string, payload: any) => {
    return updateDoc(doc(db, 'bookings', bookingId), payload);
  },

  // Delete booking
  deleteBooking: async (bookingId: string) => {
    return deleteDoc(doc(db, 'bookings', bookingId));
  }
};
