import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, where, setDoc, doc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Clock, Calculator, Calendar as CalendarIcon, Download, Search } from 'lucide-react';
import { PayrollSummaryTableView } from '../../views/dashboard/payroll/PayrollSummaryTableView';

interface TimeEntry {
  id: string;
  adminEmail: string;
  adminName: string;
  type: 'clock_in' | 'clock_out';
  timestamp: any;
  date: string;
}

export function PayrollModule({ adminRole, customRole }: { adminRole?: string, customRole?: any }) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const canEditPayroll = adminRole === 'owner' || (customRole && customRole.permissions?.canEditPayroll);
  const [admins, setAdmins] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  
  // Date filters
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Note: In production you might want a composite index for date + orderBy timestamp
    // We'll just fetch recent ones and filter client-side for simplicity if indexing isn't setup
    const q = query(
      collection(db, 'time_entries'),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: TimeEntry[] = [];
      snapshot.forEach(docSnap => data.push({ id: docSnap.id, ...docSnap.data() } as TimeEntry));
      
      // Sort by timestamp descending
      data.sort((a, b) => {
        const timeA = a.timestamp?.toMillis() || 0;
        const timeB = b.timestamp?.toMillis() || 0;
        return timeB - timeA;
      });
      
      setEntries(data);
      setLoading(false);
    });

    const unsubAdmins = onSnapshot(collection(db, 'admins'), (snapshot) => {
      const adminsData: Record<string, any> = {};
      snapshot.forEach(docSnap => {
        adminsData[docSnap.id] = docSnap.data();
      });
      setAdmins(adminsData);
    });

    return () => {
      unsubscribe();
      unsubAdmins();
    };
  }, [startDate, endDate]);

  // Calculate hours worked per employee
  const calculatePayroll = () => {
    const employeeData: Record<string, { name: string, totalMs: number, entries: TimeEntry[] }> = {};

    // Group by employee
    entries.forEach(entry => {
      if (!employeeData[entry.adminEmail]) {
        employeeData[entry.adminEmail] = { name: entry.adminName || entry.adminEmail, totalMs: 0, entries: [] };
      }
      employeeData[entry.adminEmail].entries.push(entry);
    });

    // Calculate time pairs
    const results = [];
    for (const email in employeeData) {
      const data = employeeData[email];
      // Sort entries ascending for calculation
      const sortedEntries = [...data.entries].sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));
      
      let totalMs = 0;
      let lastClockIn = null;

      for (const entry of sortedEntries) {
        if (entry.type === 'clock_in') {
          lastClockIn = entry.timestamp?.toMillis();
        } else if (entry.type === 'clock_out' && lastClockIn) {
          totalMs += (entry.timestamp?.toMillis() || 0) - lastClockIn;
          lastClockIn = null; // Reset
        }
      }

      // If they are still clocked in, add time up to NOW
      if (lastClockIn) {
        totalMs += Date.now() - lastClockIn;
      }

      const hours = totalMs / (1000 * 60 * 60);
      const wage = admins[email]?.hourlyWage ?? 15;
      const stripeAccountId = admins[email]?.stripeAccountId;
      const payout = hours * wage;
      results.push({ email, name: data.name, hours, wage, payout, stripeAccountId });
    }

    return results;
  };

  const handleUpdateWage = async (email: string, wage: number) => {
    try {
      await setDoc(doc(db, 'admins', email), { hourlyWage: wage }, { merge: true });
    } catch (err) {
      console.error(err);
      alert('Failed to update wage.');
    }
  };

  const handlePayViaStripe = async (email: string, accountId: string, amount: number) => {
    if (window.confirm(`Are you sure you want to pay $${amount.toFixed(2)} to ${email} via Stripe?`)) {
      try {
        const res = await fetch('/api/connect/transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accountId, amount, description: `Payroll for ${email}` })
        });
        const data = await res.json();
        if (data.success) {
          alert('Transfer successful!');
        } else {
          alert('Transfer failed: ' + data.error);
        }
      } catch (err) {
        console.error(err);
        alert('Error initiating transfer.');
      }
    }
  };

  const payrollData = calculatePayroll();
  
  const filteredPayroll = payrollData.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar bg-surface-950 space-y-6">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row justify-between gap-6">
          <div>
            <h2 className="text-3xl font-bold text-surface-100 mb-2">Payroll & Timesheets</h2>
            <p className="text-surface-400">Track employee hours and calculate payroll.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 bg-surface-900 border border-surface-800 rounded-xl p-2">
              <CalendarIcon className="w-4 h-4 text-surface-400 ml-2" />
              <input 
                type="date" 
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="bg-transparent text-sm text-surface-100 focus:outline-none px-2 [&::-webkit-calendar-picker-indicator]:invert-[0.8]" 
              />
              <span className="text-surface-500">to</span>
              <input 
                type="date" 
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="bg-transparent text-sm text-surface-100 focus:outline-none px-2 [&::-webkit-calendar-picker-indicator]:invert-[0.8]" 
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Payroll Summary */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6 border-b border-surface-800 flex justify-between items-center bg-surface-900/50">
                <div className="flex items-center gap-3">
                  <Calculator className="w-5 h-5 text-purple-400" />
                  <h3 className="font-bold text-surface-100">Payroll Summary</h3>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search staff..."
                    className="w-full sm:w-64 bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-4 py-2 text-sm text-surface-100 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <PayrollSummaryTableView
                loading={loading}
                payroll={filteredPayroll}
                canEditPayroll={canEditPayroll}
                onUpdateWage={handleUpdateWage}
                onPayViaStripe={handlePayViaStripe}
              />
            </div>
          </div>

          {/* Right Column: Raw Logs */}
          <div className="space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 shadow-xl h-[600px] flex flex-col">
              <div className="flex items-center gap-3 mb-6 shrink-0">
                <Clock className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-surface-100">Raw Time Logs</h3>
              </div>
              
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3">
                {loading ? (
                  <div className="text-center py-4 text-surface-500">Loading logs...</div>
                ) : entries.length === 0 ? (
                  <div className="text-center py-4 text-surface-500">No logs found.</div>
                ) : (
                  entries.map(entry => (
                    <div key={entry.id} className="p-3 bg-surface-950 rounded-xl border border-surface-800 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-surface-200">{entry.adminName || entry.adminEmail.split('@')[0]}</p>
                        <p className="text-xs text-surface-500">
                          {entry.timestamp ? entry.timestamp.toDate().toLocaleString() : 'Just now'}
                        </p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-bold rounded-md ${entry.type === 'clock_in' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                        {entry.type === 'clock_in' ? 'IN' : 'OUT'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
