import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, orderBy } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const socialService = {
  listenToPosts: (callback: (posts: any[]) => void) => {
    const q = query(collection(db, 'social_posts'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const posts: any[] = [];
      snapshot.forEach((docSnap) => {
        posts.push({ id: docSnap.id, ...docSnap.data() });
      });
      callback(posts);
    }, (err) => console.warn('Social posts listener notice:', err.message));
  },

  savePost: async (payload: any) => {
    return addDoc(collection(db, 'social_posts'), { ...payload, createdAt: new Date().toISOString() });
  },

  updatePost: async (postId: string, payload: any) => {
    return updateDoc(doc(db, 'social_posts', postId), payload);
  },

  deletePost: async (postId: string) => {
    return deleteDoc(doc(db, 'social_posts', postId));
  }
};
