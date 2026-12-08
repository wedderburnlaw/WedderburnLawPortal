import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../utils/firebase';
import { Calendar, MapPin, Users, Ticket, ArrowLeft, Image as ImageIcon, CheckCircle, Copy } from 'lucide-react';
import { StripeCheckout } from '../components/StripeCheckout';
import { AppEvent } from '../modules/dashboard/EventsModule';
import { createEvent } from 'ics';
import QRCode from 'qrcode';

export function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [event, setEvent] = useState<AppEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [customerProfile, setCustomerProfile] = useState<any>(null);
  
  // Checkout State
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [clientSecret, setClientSecret] = useState('');
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const customerId = currentUser.email ? currentUser.email.toLowerCase() : currentUser.uid;
          const snap = await getDoc(doc(db, 'pos_customers', customerId));
          if (snap.exists()) {
            setCustomerProfile(snap.data());
          }
        } catch (err) {
          console.error("Failed to fetch customer profile", err);
        }
      } else {
        setCustomerProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!id) return;
    const fetchEvent = async () => {
      try {
        const snap = await getDoc(doc(db, 'events', id));
        if (snap.exists() && snap.data().status === 'published') {
          setEvent({ id: snap.id, ...snap.data() } as AppEvent);
        } else {
          setEvent(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id]);

  const handleStartCheckout = async () => {
    if (!user) {
      // Must be logged in to buy tickets
      navigate(`/portal/login?returnTo=/events/${id}`);
      return;
    }

    if (!event) return;
    
    // Free RSVP bypasses Stripe
    if (event.price === 0) {
      await handleCompleteOrder(true);
      return;
    }

    setIsCheckingOut(true);
    try {
      const res = await fetch('/api/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          quantity: ticketQuantity,
          metadata: { type: 'ticket', eventId: event.id, customerId: user.uid }
        })
      });
      const data = await res.json();
      if (data.clientSecret && data.orderId) {
        setClientSecret(data.clientSecret);
        setPendingOrderId(data.orderId);
      } else {
        alert("Failed to initialize payment");
        setIsCheckingOut(false);
      }
    } catch (err) {
      console.error(err);
      alert("Error initializing payment");
      setIsCheckingOut(false);
    }
  };
  
  const handleCompleteOrder = async (isFree: boolean = false) => {
    if (!user || !event) return;

    try {
      // Transaction to safely decrement tickets
      const orderRef = await runTransaction(db, async (transaction) => {
        const eventRef = doc(db, 'events', event.id);
        const customerId = user.email ? user.email.toLowerCase() : user.uid;
        const custRef = doc(db, 'pos_customers', customerId);
        
        // ALL READS MUST HAPPEN FIRST
        const eventSnap = await transaction.get(eventRef);
        const custSnap = await transaction.get(custRef);
        
        if (!eventSnap.exists()) throw new Error("Event does not exist");
        
        const currentSold = eventSnap.data().ticketsSold || 0;
        const cap = eventSnap.data().capacity || 0;
        const total = event.price * ticketQuantity;
        
        if (cap > 0 && currentSold + ticketQuantity > cap) {
          throw new Error("Not enough tickets left!");
        }

        // Generate a new order doc ref
        const newOrderRef = doc(collection(db, 'pos_orders'));
        
        // Update Customer Record
        const newTotalSpent = (custSnap.exists() ? (custSnap.data().totalSpent || 0) : 0) + total;
        const newPoints = (custSnap.exists() ? (custSnap.data().loyaltyPoints || 0) : 0) + Math.floor(total);

        transaction.set(custRef, {
          email: user.email || '',
          totalSpent: newTotalSpent,
          loyaltyPoints: newPoints,
          lastPurchaseDate: serverTimestamp()
        }, { merge: true });

        // ALL WRITES MUST HAPPEN LAST
        transaction.set(newOrderRef, {
          type: 'ticket',
          eventId: event.id,
          eventTitle: event.title,
          customerId: customerId,
          customerEmail: user.email || 'guest',
          customerName: user.displayName || 'Guest User',
          quantity: ticketQuantity,
          total: total,
          status: 'paid',
          timestamp: serverTimestamp()
        });

        transaction.update(eventRef, {
          ticketsSold: currentSold + ticketQuantity
        });


        return newOrderRef;
      });

      // Generate QR Code for the order ID
      const qrData = await QRCode.toDataURL(orderRef.id, {
        width: 300,
        margin: 2,
        color: { dark: '#1e293b', light: '#ffffff' }
      });
      
      setQrCodeDataUrl(qrData);
      
      // Update order with QR code data URL (optional, but good for client portal)
      await setDoc(doc(db, 'pos_orders', orderRef.id), { qrCodeUrl: qrData }, { merge: true });

      setSuccessOrderId(orderRef.id);
      setIsCheckingOut(false);
      
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Failed to complete order.");
      setIsCheckingOut(false);
    }
  };

  const downloadICS = () => {
    if (!event || !event.date) return;
    const startDate = event.date.toDate();
    const endDate = event.endDate ? event.endDate.toDate() : new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    
    const eventDetails = {
      start: [startDate.getFullYear(), startDate.getMonth() + 1, startDate.getDate(), startDate.getHours(), startDate.getMinutes()] as any,
      end: [endDate.getFullYear(), endDate.getMonth() + 1, endDate.getDate(), endDate.getHours(), endDate.getMinutes()] as any,
      title: event.title,
      description: event.description,
      location: event.location,
      url: window.location.href,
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

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col justify-center items-center px-4">
        <Calendar className="w-16 h-16 text-surface-700 mb-4" />
        <h2 className="text-2xl font-bold text-surface-50 mb-2">Event Not Found</h2>
        <p className="text-surface-400 mb-6">This event may have been cancelled or removed.</p>
        <button onClick={() => navigate('/events')} className="text-primary-400 hover:text-primary-300 flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Back to Events
        </button>
      </div>
    );
  }

  const isSoldOut = event.capacity > 0 && (event.ticketsSold || 0) >= event.capacity;
  const ticketsLeft = event.capacity > 0 ? event.capacity - (event.ticketsSold || 0) : 'Unlimited';

  return (
    <div className="pt-24 pb-20 min-h-screen bg-surface-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <button onClick={() => navigate('/events')} className="text-surface-400 hover:text-surface-200 flex items-center gap-2 mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to all events
        </button>

        {successOrderId ? (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-8 sm:p-12 text-center shadow-2xl max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10" />
            </div>
            <h2 className="text-3xl font-bold text-surface-50 mb-4">You're going to {event.title}!</h2>
            <p className="text-surface-300 text-lg mb-8">
              Your {event.price === 0 ? 'RSVP' : 'ticket'} is confirmed. Please show this QR code at the door.
            </p>
            
            <div className="bg-white p-4 rounded-2xl inline-block shadow-lg mb-8">
              {qrCodeDataUrl && <img src={qrCodeDataUrl} alt="Ticket QR Code" className="w-64 h-64" />}
            </div>

            {customerProfile?.smsOptIn !== true && (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-4 rounded-xl text-sm mb-8 text-left">
                <p className="font-bold mb-1">Notice: SMS Ticket Not Sent</p>
                <p>You did not receive this ticket via text message because you are not opted in to SMS updates. You can always view or send your ticket to your phone from the Client Portal.</p>
              </div>
            )}
            
            <div className="space-y-4">
              <button 
                onClick={downloadICS}
                className="w-full flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-400 text-surface-900 py-3.5 px-6 rounded-xl font-bold transition-colors shadow-lg"
              >
                <Calendar className="w-5 h-5" /> Add to Calendar
              </button>
              <button 
                onClick={() => navigate('/portal')}
                className="w-full flex items-center justify-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-200 py-3.5 px-6 rounded-xl font-medium transition-colors border border-surface-700"
              >
                View in Client Portal
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              <div className="aspect-video relative bg-surface-800 rounded-3xl overflow-hidden border border-surface-700">
                {event.coverImageUrl ? (
                  <img src={event.coverImageUrl} alt={event.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-surface-500">
                    <ImageIcon className="w-16 h-16 mb-4 opacity-50" />
                    <span className="font-semibold opacity-50">No Cover Image</span>
                  </div>
                )}
              </div>
              
              <div>
                <h1 className="text-4xl md:text-5xl font-extrabold text-surface-50 mb-6 leading-tight">{event.title}</h1>
                <div className="prose prose-invert prose-surface max-w-none">
                  {event.description.split('\n').map((para, i) => (
                    <p key={i} className="text-surface-300 text-lg leading-relaxed mb-4">{para}</p>
                  ))}
                </div>
              </div>
            </div>

            {/* Sticky Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-24 bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-2xl">
                
                <div className="space-y-6 mb-8">
                  <div className="flex gap-4 items-start text-surface-300">
                    <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5 text-primary-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-surface-100">Date & Time</p>
                      <p className="text-sm">{event.date?.toDate?.()?.toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                      {event.endDate && (
                        <p className="text-sm text-surface-500">to {event.endDate?.toDate?.()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      )}
                    </div>
                  </div>

                  {event.location && (
                    <div className="flex gap-4 items-start text-surface-300">
                      <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center shrink-0">
                        <MapPin className="w-5 h-5 text-primary-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-surface-100">Location</p>
                        <p className="text-sm">{event.location}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-4 items-start text-surface-300">
                    <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center shrink-0">
                      <Ticket className="w-5 h-5 text-primary-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-surface-100">Admission</p>
                      <p className="text-xl font-bold text-primary-400 mt-1">{event.price === 0 ? 'Free' : `$${event.price.toFixed(2)}`}</p>
                      <p className="text-sm text-surface-500 mt-1">{isSoldOut ? 'Sold Out' : `${ticketsLeft} remaining`}</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-surface-800 pt-6">
                  {isCheckingOut && clientSecret ? (
                    <div className="space-y-4">
                      <div className="flex justify-between text-surface-100 font-bold mb-4">
                        <span>Total ({ticketQuantity} {ticketQuantity > 1 ? 'tickets' : 'ticket'}):</span>
                        <span>${(event.price * ticketQuantity).toFixed(2)}</span>
                      </div>
                      <StripeCheckout 
                        clientSecret={clientSecret} 
                        amount={event.price * ticketQuantity} 
                        onSuccess={async (paymentIntentId) => {
                          setIsCheckingOut(false);
                          setClientSecret('');
                          if (pendingOrderId) {
                            setSuccessOrderId(pendingOrderId);
                            // Generate QR code for the success screen
                            const qrData = await QRCode.toDataURL(pendingOrderId, {
                              width: 300,
                              margin: 2,
                              color: { dark: '#1e293b', light: '#ffffff' }
                            });
                            setQrCodeDataUrl(qrData);
                          } else {
                            alert("Ticket purchased successfully! You will receive an email confirmation.");
                          }
                        }} 
                        onCancel={() => {
                          setIsCheckingOut(false);
                          setClientSecret('');
                        }} 
                      />
                    </div>
                  ) : isSoldOut ? (
                    <button disabled className="w-full bg-surface-800 text-surface-500 py-4 rounded-xl font-bold uppercase tracking-wider cursor-not-allowed border border-surface-700">
                      Sold Out
                    </button>
                  ) : (
                    <div className="space-y-4">
                      {event.price > 0 && (
                        <div>
                          <label className="block text-sm font-medium text-surface-400 mb-2">Quantity</label>
                          <select 
                            value={ticketQuantity} 
                            onChange={(e) => setTicketQuantity(Number(e.target.value))}
                            className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                          >
                            {[1,2,3,4,5,6,7,8,9,10].map(n => (
                              <option key={n} value={n}>{n} {n === 1 ? 'ticket' : 'tickets'} — ${(event.price * n).toFixed(2)}</option>
                            ))}
                          </select>
                        </div>
                      )}
                      <button 
                        onClick={handleStartCheckout}
                        disabled={isCheckingOut}
                        className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 py-4 rounded-xl font-bold text-lg transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50"
                      >
                        {!user ? 'Login to Get Tickets' : isCheckingOut ? 'Loading...' : event.price === 0 ? 'RSVP Now' : 'Get Tickets'}
                      </button>
                    </div>
                  )}

                  <button 
                    onClick={downloadICS}
                    className="w-full flex items-center justify-center gap-2 mt-4 text-surface-400 hover:text-surface-200 py-2 transition-colors text-sm font-medium"
                  >
                    <Calendar className="w-4 h-4" /> Add to Calendar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
