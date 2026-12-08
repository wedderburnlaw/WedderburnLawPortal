import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { Mail, Send, Users, Trash2, CheckCircle } from 'lucide-react';
import { EmailSubscribersListView } from '../../views/dashboard/email-blasts/EmailSubscribersListView';

export function EmailBlastsModule() {
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    fetchSubscribers();
  }, []);

  const fetchSubscribers = async () => {
    try {
      const q = query(collection(db, 'subscribers'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setSubscribers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error("Error fetching subscribers:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSubscriber = async (id: string, email: string) => {
    if (window.confirm(`Are you sure you want to remove ${email} from the subscriber list?`)) {
      try {
        await deleteDoc(doc(db, 'subscribers', id));
        fetchSubscribers();
      } catch (err) {
        console.error("Error deleting subscriber:", err);
      }
    }
  };

  const handleSendBlast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    
    if (subscribers.length === 0) {
      alert("You don't have any subscribers to send to.");
      return;
    }

    if (!window.confirm(`Send this email to all ${subscribers.length} subscribers?`)) return;

    setIsSending(true);
    try {
      const emails = subscribers.map(s => s.email);

      const token = await auth.currentUser?.getIdToken();

      const response = await fetch('/api/email-blast', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ subject, message, emails })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        alert("Email blast sent successfully!");
        setSubject('');
        setMessage('');
      } else {
        alert(`Failed to send blast: ${data.error}`);
      }
    } catch (error) {
      console.error("Error sending blast:", error);
      alert("Failed to send blast.");
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-surface-400">Loading subscribers...</div>;
  }

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-8 custom-scrollbar space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-surface-100">Email Blasts</h2>
        <p className="text-surface-400">Manage your newsletter subscribers and send marketing campaigns.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Compose Email Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary-500" /> Compose Newsletter
            </h3>
            
            <form onSubmit={handleSendBlast} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Email Subject</label>
                <input 
                  type="text" 
                  required 
                  value={subject} 
                  onChange={e => setSubject(e.target.value)} 
                  placeholder="e.g. Huge Summer Sale Starts Now!"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Message Content (HTML Supported)</label>
                <p className="text-xs text-surface-500 mb-2">You can use basic HTML tags like &lt;br&gt; for line breaks, &lt;b&gt; for bold, or &lt;a href="..."&gt; for links.</p>
                <textarea 
                  required 
                  value={message} 
                  onChange={e => setMessage(e.target.value)} 
                  rows={12} 
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-4 text-surface-100 focus:outline-none focus:border-primary-500 font-mono text-sm" 
                />
              </div>

              <div className="flex justify-end pt-4 border-t border-surface-800">
                <button 
                  type="submit" 
                  disabled={isSending || subscribers.length === 0}
                  className="flex items-center gap-2 px-8 py-3 bg-primary-500 hover:bg-primary-400 text-surface-900 rounded-xl transition-colors font-bold disabled:opacity-50"
                >
                  {isSending ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-surface-900"></div>
                  ) : (
                    <><Send className="w-5 h-5" /> Send to {subscribers.length} Subscribers</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Subscribers List */}
        <div className="lg:col-span-1">
          <EmailSubscribersListView
            subscribers={subscribers}
            onDeleteSubscriber={handleDeleteSubscriber}
          />
        </div>
      </div>
    </div>
  );
}
