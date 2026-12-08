import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const teamService = {
  // Listen to all team members
  listenToTeamMembers: (callback: (members: any[]) => void) => {
    const q = query(collection(db, 'admins'));
    return onSnapshot(q, (snapshot) => {
      const members: any[] = [];
      snapshot.forEach(docSnap => members.push({ id: docSnap.id, ...docSnap.data() }));
      callback(members);
    }, (err) => console.warn('Team members listener notice:', err.message));
  }
};
