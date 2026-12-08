import { collection, query, onSnapshot, doc, updateDoc, setDoc, deleteDoc, addDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const eventService = {
  // Listen to all events
  listenToEvents: (callback: (events: any[]) => void) => {
    const q = query(collection(db, 'events'));
    return onSnapshot(q, (snapshot) => {
      const fetchedEvents: any[] = [];
      snapshot.forEach(docSnap => {
        fetchedEvents.push({ id: docSnap.id, ...docSnap.data() });
      });
      callback(fetchedEvents);
    }, (err) => console.warn('Events listener notice:', err.message));
  },

  // Update event
  updateEvent: async (eventId: string, payload: any) => {
    return updateDoc(doc(db, 'events', eventId), payload);
  },

  // Delete event
  deleteEvent: async (eventId: string) => {
    return deleteDoc(doc(db, 'events', eventId));
  },
  
  // Add Event
  addEvent: async (payload: any) => {
    return addDoc(collection(db, 'events'), payload);
  },
  
  // Save Event
  saveEvent: async (eventId: string, payload: any) => {
    return setDoc(doc(db, 'events', eventId), payload, { merge: true });
  }
};
