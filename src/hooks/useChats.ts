import { useState, useEffect, useRef } from 'react';
import { chatService } from '../services/chatService';

export function useAdminChats(adminEmail: string | undefined) {
  const [sessions, setSessions] = useState<any[]>([]);
  const notifSoundRef = useRef(new Audio('/chat-notif.wav'));
  const sessionStartTime = useRef(Date.now());

  useEffect(() => {
    if (!adminEmail) return;
    
    let isInitial = true;
    const unsubscribe = chatService.listenToActiveSessions((snapshot) => {
      const sess: any[] = [];
      if (!isInitial) {
        snapshot.docChanges().forEach((change: any) => {
          if (change.type === 'modified' || change.type === 'added') {
            const data = change.doc.data();
            // Verify timestamp is not an old historical message
            let msgTime = 0;
            if (data.lastMessageAt?.toMillis) msgTime = data.lastMessageAt.toMillis();
            else if (data.lastMessageAt?.toDate) msgTime = data.lastMessageAt.toDate().getTime();
            else if (typeof data.lastMessageAt === 'number') msgTime = data.lastMessageAt;

            if (msgTime && msgTime < sessionStartTime.current - 15_000) {
              return; // Historical message from before session start - do not alert!
            }

            if (data.lastMessage && !data.lastMessage.startsWith('You:') && !data.lastMessage.startsWith('Chat Closed')) {
              notifSoundRef.current.play().catch(e => console.error("Audio blocked by browser", e));
              if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                try {
                  new Notification(`New message from ${data.contactName || 'Visitor'}`, {
                    body: data.lastMessage,
                    tag: `bcos-chat-${change.doc.id}`
                  });
                } catch (e) {
                  console.warn('Failed to display browser notification:', e);
                }
              }
            }
          }
        });
      }
      isInitial = false;
      snapshot.forEach((docSnap: any) => sess.push({ id: docSnap.id, ...docSnap.data() }));
      setSessions(sess);
    });

    return () => unsubscribe();
  }, [adminEmail]);

  return { sessions };
}

export function useChatMessages(sessionId: string | undefined) {
  const [messages, setMessages] = useState<any[]>([]);

  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = chatService.listenToMessages(sessionId, (msgs) => {
      setMessages(msgs);
    });
    return () => unsubscribe();
  }, [sessionId]);

  return { messages };
}
