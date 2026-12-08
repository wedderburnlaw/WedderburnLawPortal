import { collection, query, orderBy, onSnapshot, doc, getDoc, updateDoc, setDoc, serverTimestamp, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const chatService = {
  // Listen to all active sessions (for Admin Dashboard)
  listenToActiveSessions: (callback: (snapshot: any) => void) => {
    const q = query(collection(db, 'activeSessions'), orderBy('lastMessageAt', 'desc'));
    return onSnapshot(q, callback, (err) => console.error('Snapshot Error in activeSessions:', err));
  },

  // Listen to a specific chat session's messages
  listenToMessages: (sessionId: string, callback: (messages: any[]) => void) => {
    const messagesRef = collection(db, 'chats', sessionId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snapshot) => {
      const msgs: any[] = [];
      snapshot.forEach(docSnap => msgs.push({ id: docSnap.id, ...docSnap.data() }));
      callback(msgs);
    }, (err) => console.warn('Chat messages listener notice:', err.message));
  },

  // Assign a session to an admin
  assignSession: async (sessionId: string, adminEmail: string, adminName: string) => {
    await updateDoc(doc(db, 'activeSessions', sessionId), {
      assignedTo: adminEmail,
      assignedName: adminName,
      status: 'open',
      hasUnreadAdmin: false
    });
  },

  // Send a message
  sendMessage: async (sessionId: string, sender: string, senderName: string, text: string, isAdmin: boolean) => {
    const msgData = {
      text,
      sender,
      senderName,
      createdAt: serverTimestamp()
    };
    
    // Add message
    const msgRef = doc(collection(db, 'chats', sessionId, 'messages'), `msg_${Date.now()}`);
    await setDoc(msgRef, msgData);
    
    // Update session
    await updateDoc(doc(db, 'activeSessions', sessionId), {
      lastMessage: `${senderName}: ${text}`,
      lastMessageAt: serverTimestamp(),
      hasUnreadAdmin: !isAdmin,
      hasUnreadUser: isAdmin
    });
  },

  // Close a session
  closeSession: async (sessionId: string) => {
    await updateDoc(doc(db, 'activeSessions', sessionId), {
      status: 'closed',
      lastMessage: 'Chat Closed',
      lastMessageAt: serverTimestamp()
    });
  },

  // Delete a session
  deleteSession: async (sessionId: string) => {
    // Delete all messages in the session
    const messagesRef = collection(db, 'chats', sessionId, 'messages');
    const msgSnapshot = await getDocs(messagesRef);
    const batch = writeBatch(db);
    msgSnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();

    // Delete the session document itself
    await deleteDoc(doc(db, 'activeSessions', sessionId));
  }
};
