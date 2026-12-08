import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, serverTimestamp, where, getDocs, getDoc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { QrCode, Search, CheckCircle2, AlertTriangle, XCircle, Users, Calendar, ShieldCheck, RefreshCw, Camera } from 'lucide-react';
import { useEvents } from '../../hooks/useEvents';
import { TicketScannerStatsView } from '../../views/dashboard/ticket-scanner/TicketScannerStatsView';

export function TicketScannerModule({ adminEmail }: { adminEmail?: string }) {
  const { events } = useEvents();
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [scanInput, setScanInput] = useState('');
  const [isScanningCamera, setIsScanningCamera] = useState(false);
  const [activeTicket, setActiveTicket] = useState<any | null>(null);
  const [searchStatus, setSearchStatus] = useState<'idle' | 'valid' | 'already_checked_in' | 'invalid' | 'loading'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [recentCheckIns, setRecentCheckIns] = useState<any[]>([]);

  // Fetch recent check-ins
  useEffect(() => {
    let q = query(collection(db, 'pos_orders'), where('type', '==', 'ticket'), where('checkedIn', '==', true));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      // Sort by checkedInAt descending
      docs.sort((a: any, b: any) => {
        const tA = a.checkedInAt?.toDate ? a.checkedInAt.toDate().getTime() : 0;
        const tB = b.checkedInAt?.toDate ? b.checkedInAt.toDate().getTime() : 0;
        return tB - tA;
      });
      setRecentCheckIns(docs);
    });
    return () => unsub();
  }, []);

  const handleSearchTicket = async (orderIdToSearch?: string) => {
    const term = (orderIdToSearch || scanInput).trim();
    if (!term) return;

    setSearchStatus('loading');
    setErrorMessage('');
    setActiveTicket(null);

    try {
      // 1. Direct Order ID lookup
      let orderDoc = await getDoc(doc(db, 'pos_orders', term));
      let data: any = null;

      if (orderDoc.exists()) {
        data = { id: orderDoc.id, ...orderDoc.data() };
      } else {
        // 2. Search by Customer Name / Email
        const qEmail = query(
          collection(db, 'pos_orders'),
          where('type', '==', 'ticket'),
          where('customerEmail', '==', term.toLowerCase())
        );
        const emailSnap = await getDocs(qEmail);
        if (!emailSnap.empty) {
          data = { id: emailSnap.docs[0].id, ...emailSnap.docs[0].data() };
        }
      }

      if (!data) {
        setSearchStatus('invalid');
        setErrorMessage(`No ticket found matching "${term}".`);
        return;
      }

      // Check event filter if selected
      if (selectedEventId !== 'all' && data.eventId && data.eventId !== selectedEventId) {
        const matchedEvent = events.find(e => e.id === data.eventId);
        setSearchStatus('invalid');
        setErrorMessage(`This ticket is for a different event (${matchedEvent?.title || 'Other Event'}).`);
        setActiveTicket(data);
        return;
      }

      setActiveTicket(data);

      if (data.checkedIn) {
        setSearchStatus('already_checked_in');
      } else if (data.status === 'cancelled' || data.status === 'refunded') {
        setSearchStatus('invalid');
        setErrorMessage(`This ticket is ${data.status.toUpperCase()} and cannot be used.`);
      } else {
        setSearchStatus('valid');
      }

    } catch (err: any) {
      console.error('Error looking up ticket:', err);
      setSearchStatus('invalid');
      setErrorMessage(err.message || 'Failed to verify ticket.');
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!activeTicket) return;
    try {
      await updateDoc(doc(db, 'pos_orders', activeTicket.id), {
        checkedIn: true,
        checkedInAt: serverTimestamp(),
        checkedInBy: adminEmail || 'door_staff'
      });
      setSearchStatus('already_checked_in');
      setActiveTicket({
        ...activeTicket,
        checkedIn: true,
        checkedInAt: new Date(),
        checkedInBy: adminEmail || 'door_staff'
      });
    } catch (err: any) {
      console.error('Failed to confirm check in:', err);
      alert('Failed to check in attendee: ' + err.message);
    }
  };

  // Calculate Attendance Metrics for selected event
  const selectedEvent = events.find(e => e.id === selectedEventId);
  const totalSold = selectedEventId === 'all'
    ? events.reduce((sum, e) => sum + (e.ticketsSold || 0), 0)
    : (selectedEvent?.ticketsSold || 0);

  const eventCheckInsCount = selectedEventId === 'all'
    ? recentCheckIns.length
    : recentCheckIns.filter(c => c.eventId === selectedEventId).length;

  const attendancePercent = totalSold > 0 ? Math.min(100, Math.round((eventCheckInsCount / totalSold) * 100)) : 0;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Header & Event Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary-500/10 text-primary-400 rounded-xl border border-primary-500/20">
            <QrCode className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight">Door Check-In & Ticket Scanner</h1>
            <p className="text-sm text-surface-400">Scan QR codes or search attendees at the entrance in real time.</p>
          </div>
        </div>

        {/* Event Filter */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Calendar className="w-5 h-5 text-surface-400 hidden sm:block" />
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full sm:w-auto bg-surface-950 border border-surface-700 text-surface-100 rounded-xl px-4 py-2.5 font-medium focus:ring-2 focus:ring-primary-500 focus:outline-none"
          >
            <option value="all">🎟️ All Active Events</option>
            {events.map(event => (
              <option key={event.id} value={event.id}>
                {event.title} ({event.ticketsSold || 0} sold)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Attendance Stats Bar */}
      <TicketScannerStatsView
        totalSold={totalSold}
        eventCheckInsCount={eventCheckInsCount}
        attendancePercent={attendancePercent}
      />

      {/* Scanner & Ticket Verification Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Left Column: Input / Search */}
        <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 space-y-6">
          <div className="flex items-center justify-between border-b border-surface-800 pb-4">
            <h2 className="text-lg font-bold text-surface-100 flex items-center gap-2">
              <Search className="w-5 h-5 text-primary-400" /> Ticket Lookup
            </h2>
            <span className="text-xs text-surface-400 bg-surface-800 px-3 py-1 rounded-full font-mono">
              Ready to Scan
            </span>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); handleSearchTicket(); }} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                Order ID or Customer Email / Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Paste Order ID or Customer Email..."
                  className="w-full bg-surface-950 border border-surface-700 text-surface-100 rounded-xl pl-4 pr-12 py-3.5 text-base font-mono focus:ring-2 focus:ring-primary-500 focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="absolute right-2 top-2 bg-primary-600 hover:bg-primary-500 text-white p-2 rounded-lg transition-colors"
                >
                  <Search className="w-5 h-5" />
                </button>
              </div>
            </div>
          </form>

          {/* Quick instructions */}
          <div className="bg-surface-950/60 p-4 rounded-xl border border-surface-800/80 text-xs text-surface-400 space-y-2">
            <p className="font-bold text-surface-300">💡 Quick Door Tips:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Barcode scanners (USB/Bluetooth) can scan directly into the search bar.</li>
              <li>Customers can present their ticket QR from their phone, SMS text, or Client Portal.</li>
            </ul>
          </div>
        </div>

        {/* Right Column: Verification Results */}
        <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-surface-800 pb-4 mb-4">
            <h2 className="text-lg font-bold text-surface-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" /> Verification Result
            </h2>
          </div>

          {searchStatus === 'idle' && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-surface-500 space-y-3">
              <QrCode className="w-16 h-16 opacity-30 stroke-1" />
              <p className="text-sm">Scan a ticket QR code or search an order ID to verify door entry.</p>
            </div>
          )}

          {searchStatus === 'loading' && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-primary-400 space-y-3">
              <RefreshCw className="w-10 h-10 animate-spin opacity-80" />
              <p className="text-sm font-medium">Searching ticket records...</p>
            </div>
          )}

          {/* 🟢 VALID TICKET */}
          {searchStatus === 'valid' && activeTicket && (
            <div className="space-y-6">
              <div className="bg-emerald-500/10 border-2 border-emerald-500/40 p-5 rounded-2xl flex items-start gap-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 shrink-0 mt-1" />
                <div>
                  <h3 className="text-xl font-extrabold text-emerald-400 uppercase tracking-wide">Valid Ticket</h3>
                  <p className="text-sm text-surface-300 mt-1">This ticket is authentic and ready for check-in.</p>
                </div>
              </div>

              <div className="bg-surface-950 p-5 rounded-xl border border-surface-800 space-y-3 font-mono text-sm">
                <div className="flex justify-between border-b border-surface-800 pb-2">
                  <span className="text-surface-400">Order ID:</span>
                  <span className="text-surface-100 font-bold">{activeTicket.id}</span>
                </div>
                <div className="flex justify-between border-b border-surface-800 pb-2">
                  <span className="text-surface-400">Customer:</span>
                  <span className="text-surface-100 font-bold">{activeTicket.customerName || activeTicket.customerEmail || 'Guest'}</span>
                </div>
                <div className="flex justify-between border-b border-surface-800 pb-2">
                  <span className="text-surface-400">Tickets Purchased:</span>
                  <span className="text-emerald-400 font-extrabold text-base">{activeTicket.quantity || 1} Ticket(s)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-400">Total Paid:</span>
                  <span className="text-surface-100 font-bold">${(activeTicket.total || 0).toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={handleConfirmCheckIn}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-lg py-4 rounded-xl transition-colors flex items-center justify-center gap-3 shadow-lg shadow-emerald-900/30"
              >
                <CheckCircle2 className="w-6 h-6" /> CONFIRM DOOR CHECK-IN
              </button>
            </div>
          )}

          {/* ⚠️ ALREADY CHECKED IN */}
          {searchStatus === 'already_checked_in' && activeTicket && (
            <div className="space-y-6">
              <div className="bg-amber-500/10 border-2 border-amber-500/40 p-5 rounded-2xl flex items-start gap-4">
                <AlertTriangle className="w-10 h-10 text-amber-400 shrink-0 mt-1" />
                <div>
                  <h3 className="text-xl font-extrabold text-amber-400 uppercase tracking-wide">Already Checked In</h3>
                  <p className="text-sm text-surface-300 mt-1">This ticket has already been used for entry.</p>
                </div>
              </div>

              <div className="bg-surface-950 p-5 rounded-xl border border-surface-800 space-y-3 font-mono text-sm">
                <div className="flex justify-between border-b border-surface-800 pb-2">
                  <span className="text-surface-400">Customer:</span>
                  <span className="text-surface-100 font-bold">{activeTicket.customerName || activeTicket.customerEmail || 'Guest'}</span>
                </div>
                <div className="flex justify-between border-b border-surface-800 pb-2">
                  <span className="text-surface-400">Checked In At:</span>
                  <span className="text-amber-400 font-bold">
                    {activeTicket.checkedInAt?.toDate ? activeTicket.checkedInAt.toDate().toLocaleTimeString() : 'Previously'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-surface-400">Checked In By:</span>
                  <span className="text-surface-300">{activeTicket.checkedInBy || 'Door Staff'}</span>
                </div>
              </div>
            </div>
          )}

          {/* 🔴 INVALID / ERROR */}
          {searchStatus === 'invalid' && (
            <div className="space-y-6">
              <div className="bg-rose-500/10 border-2 border-rose-500/40 p-5 rounded-2xl flex items-start gap-4">
                <XCircle className="w-10 h-10 text-rose-400 shrink-0 mt-1" />
                <div>
                  <h3 className="text-xl font-extrabold text-rose-400 uppercase tracking-wide">Invalid Ticket</h3>
                  <p className="text-sm text-surface-300 mt-1">{errorMessage}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Check-Ins Log */}
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 space-y-4">
        <h2 className="text-lg font-bold text-surface-100 flex items-center gap-2">
          <Users className="w-5 h-5 text-primary-400" /> Recent Door Check-Ins
        </h2>
        
        {recentCheckIns.length === 0 ? (
          <p className="text-sm text-surface-500">No attendees checked in yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-surface-300 min-w-[600px]">
              <thead className="bg-surface-950 text-surface-400 uppercase text-xs font-semibold">
                <tr>
                  <th className="p-3 rounded-l-lg">Order ID</th>
                  <th className="p-3">Attendee</th>
                  <th className="p-3">Tickets</th>
                  <th className="p-3">Checked In Time</th>
                  <th className="p-3 rounded-r-lg">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {recentCheckIns.slice(0, 10).map((row) => (
                  <tr key={row.id} className="hover:bg-surface-800/40 transition-colors">
                    <td className="p-3 font-mono font-bold text-surface-100">{row.id}</td>
                    <td className="p-3">{row.customerName || row.customerEmail || 'Guest'}</td>
                    <td className="p-3 font-bold text-emerald-400">{row.quantity || 1}</td>
                    <td className="p-3 text-surface-400">
                      {row.checkedInAt?.toDate ? row.checkedInAt.toDate().toLocaleTimeString() : 'Just now'}
                    </td>
                    <td className="p-3 text-surface-400">{row.checkedInBy || 'Door Staff'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
