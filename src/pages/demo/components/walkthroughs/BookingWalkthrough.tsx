import React, { useState } from 'react';
import { 
  Calendar, Clock, CheckCircle2, User, QrCode, Smartphone, 
  ArrowLeft, RefreshCw, ShieldCheck, Camera, Sparkles, MapPin, AlertCircle
} from 'lucide-react';

interface BookingWalkthroughProps {
  onClose?: () => void;
}

interface ServiceOffering {
  id: string;
  title: string;
  duration: string;
  price: number;
  description: string;
  category: string;
}

const SERVICES: ServiceOffering[] = [
  { id: 'srv-1', title: 'Operational Architecture Audit', duration: '60 mins', price: 175.00, description: 'Deep-dive review of existing software workflows, SaaS costs, and data structure.', category: 'Consulting' },
  { id: 'srv-2', title: 'Studio Audio Engineering & Mix Session', duration: '120 mins', price: 250.00, description: 'Dedicated recording, vocal alignment, analog summing, and master export.', category: 'Production' },
  { id: 'srv-3', title: 'Athletic Performance Tryout Pass', duration: '45 mins', price: 45.00, description: 'Admissions pass with QR code door check-in for academy tryout evaluation.', category: 'Athletics' },
];

export function BookingWalkthrough({ onClose }: BookingWalkthroughProps) {
  const [selectedService, setSelectedService] = useState<ServiceOffering>(SERVICES[0]);
  const [selectedDate, setSelectedDate] = useState<string>('2026-11-04');
  const [selectedTime, setSelectedTime] = useState<string>('11:30 AM');
  const [clientName, setClientName] = useState<string>('Marcus Vance');
  const [clientEmail, setClientEmail] = useState<string>('marcus.v@example.com');
  const [clientNotes, setClientNotes] = useState<string>('Evaluating BCOS migration from Shopify + Square.');
  
  // Step state: 'select' | 'confirmed' | 'scanner'
  const [viewStep, setViewStep] = useState<'select' | 'confirmed' | 'scanner'>('select');
  const [scannerResult, setScannerResult] = useState<'idle' | 'scanning' | 'verified'>('idle');

  const timeSlots = [
    { time: '9:00 AM', available: true },
    { time: '10:00 AM', available: false, reason: 'Google Calendar Conflict' },
    { time: '11:30 AM', available: true },
    { time: '1:00 PM', available: true },
    { time: '2:30 PM', available: false, reason: 'Buffer Time Reserved' },
    { time: '4:00 PM', available: true },
  ];

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setViewStep('confirmed');
  };

  const handleSimulateScan = () => {
    setScannerResult('scanning');
    setTimeout(() => {
      setScannerResult('verified');
    }, 1200);
  };

  const resetBooking = () => {
    setSelectedService(SERVICES[0]);
    setSelectedDate('2026-11-04');
    setSelectedTime('11:30 AM');
    setViewStep('select');
    setScannerResult('idle');
  };

  return (
    <div className="bg-surface-950 text-surface-100 min-h-screen flex flex-col font-sans select-none">
      
      {/* ── Top Header ── */}
      <header className="bg-surface-900 border-b border-surface-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-4">
          {onClose && (
            <button 
              onClick={onClose}
              className="p-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-lg font-black tracking-tight text-white">2-Way Google Calendar Scheduler & QR Scanner</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded-md">
                Booking Module
              </span>
            </div>
            <p className="text-xs text-surface-400">Zero Calendly / Acuity subscription fees • Real-time conflict buffer detection</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {viewStep === 'confirmed' && (
            <button
              onClick={() => setViewStep('scanner')}
              className="flex items-center gap-1.5 text-xs font-bold bg-primary-500 hover:bg-primary-400 text-surface-950 px-3.5 py-1.5 rounded-xl transition-all shadow"
            >
              <QrCode className="w-3.5 h-3.5" /> Test Door Ticket Scanner
            </button>
          )}
          <button 
            onClick={resetBooking}
            className="flex items-center gap-1.5 text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 px-3 py-1.5 rounded-xl border border-surface-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </header>

      {/* ── Workspace ── */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6">
        {viewStep === 'select' && (
          <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* LEFT: Service & Date Picker (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Service Selection */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-purple-400" /> Step 1: Select Session or Event
                </h2>

                <div className="space-y-3">
                  {SERVICES.map(srv => (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedService(srv)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                        selectedService.id === srv.id
                          ? 'bg-surface-950 border-purple-500 shadow-md shadow-purple-500/10'
                          : 'bg-surface-950/60 border-surface-800 hover:border-surface-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                            {srv.category}
                          </span>
                          <h3 className="text-sm font-bold text-white">{srv.title}</h3>
                        </div>
                        <p className="text-xs text-surface-400 mt-1">{srv.description}</p>
                        <p className="text-[11px] text-surface-500 mt-1 flex items-center gap-2">
                          <Clock className="w-3 h-3 text-surface-400" /> {srv.duration}
                        </p>
                      </div>
                      <span className="text-base font-black text-white shrink-0">${srv.price.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Time Slots & 2-Way Conflict Rules */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-purple-400" /> Step 2: Live Calendar Time Slots
                  </h3>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                    ● Real-Time Sync Active
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {timeSlots.map(slot => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all text-left flex flex-col justify-between ${
                        !slot.available 
                          ? 'bg-surface-950/40 border-surface-850 text-surface-600 cursor-not-allowed opacity-50'
                          : selectedTime === slot.time
                            ? 'bg-purple-500 text-white border-purple-400 shadow-md shadow-purple-500/20'
                            : 'bg-surface-950 border-surface-800 text-surface-200 hover:border-surface-700'
                      }`}
                    >
                      <span className="text-sm font-black">{slot.time}</span>
                      <span className="text-[10px] mt-1 font-normal opacity-80">
                        {slot.available ? 'Available' : slot.reason}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT: Client Intake Form & Confirmation (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-purple-400" /> Step 3: Client Intake Info
                </h3>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="text-surface-400 font-semibold block mb-1">Full Name</label>
                    <input 
                      type="text"
                      required
                      value={clientName}
                      onChange={e => setClientName(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="text-surface-400 font-semibold block mb-1">Email Address (Google Calendar Invite)</label>
                    <input 
                      type="email"
                      required
                      value={clientEmail}
                      onChange={e => setClientEmail(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="text-surface-400 font-semibold block mb-1">Intake Questionnaire / Project Scope</label>
                    <textarea 
                      rows={3}
                      value={clientNotes}
                      onChange={e => setClientNotes(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>

                {/* Booking Summary Box */}
                <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 text-xs space-y-2">
                  <div className="flex justify-between text-surface-400">
                    <span>Session:</span>
                    <span className="font-bold text-white">{selectedService.title}</span>
                  </div>
                  <div className="flex justify-between text-surface-400">
                    <span>Date & Time:</span>
                    <span className="text-purple-400 font-bold">{selectedDate} at {selectedTime}</span>
                  </div>
                  <div className="flex justify-between text-surface-400">
                    <span>Location:</span>
                    <span className="text-surface-200">60 Franklin St, East Orange (or Google Meet)</span>
                  </div>
                  <div className="flex justify-between text-sm font-black text-white pt-2 border-t border-surface-800">
                    <span>Total Fee:</span>
                    <span>${selectedService.price.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-purple-500 hover:bg-purple-400 text-white font-black py-4 rounded-2xl text-xs uppercase tracking-wider shadow-lg shadow-purple-500/20 transition-all transform active:scale-95"
                >
                  Schedule Appointment & Issue QR Pass
                </button>
              </div>

              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 text-xs text-surface-400 space-y-2">
                <div className="flex items-center gap-2 text-white font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> 2-Way Google Calendar Sync
                </div>
                <p>
                  Appointments immediately generate real events in your staff's Google Calendar with zero monthly API fees. Buffer times between meetings prevent back-to-back fatigue.
                </p>
              </div>
            </div>
          </form>
        )}

        {/* ── VIEW: Booking Confirmation & Digital QR Pass ── */}
        {viewStep === 'confirmed' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full">
                Appointment Scheduled
              </span>
              <h2 className="text-2xl font-black text-white">Your Calendar Pass is Ready</h2>
              <p className="text-xs text-surface-400">Calendar invite dispatched to {clientEmail}</p>
            </div>

            {/* Apple / Google Pass Digital Card */}
            <div className="bg-gradient-to-br from-surface-900 to-surface-950 border border-surface-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden space-y-6">
              <div className="flex items-center justify-between border-b border-surface-800 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-400">SEVENTY ONE SERVICES</span>
                  <h3 className="text-lg font-black text-white">{selectedService.title}</h3>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono font-bold text-surface-400">PASS #CAL-2026</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-surface-500 text-[10px] uppercase font-bold">Client</p>
                  <p className="font-bold text-white text-sm">{clientName}</p>
                </div>
                <div>
                  <p className="text-surface-500 text-[10px] uppercase font-bold">Time</p>
                  <p className="font-bold text-purple-400 text-sm">{selectedDate} • {selectedTime}</p>
                </div>
              </div>

              {/* QR Code Container */}
              <div className="bg-white p-5 rounded-2xl w-44 h-44 mx-auto flex items-center justify-center shadow-lg">
                <svg className="w-full h-full text-surface-950" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M2,2 H8 V8 H2 Z M4,4 H6 V6 H4 Z M2,10 H4 V12 H2 Z M6,10 H8 V14 H6 Z M10,2 H14 V4 H10 Z M16,2 H22 V8 H16 Z M18,4 H20 V6 H18 Z M10,6 H12 V8 H10 Z M14,8 H16 V10 H14 Z M2,16 H8 V22 H2 Z M4,18 H6 V20 H4 Z M10,12 H12 V14 H10 Z M14,14 H18 V16 H14 Z M12,18 H16 V22 H12 Z M18,18 H22 V22 H18 Z" />
                </svg>
              </div>

              <p className="text-center text-[10px] text-surface-500 font-mono">
                Present QR code upon arrival or click below to simulate staff scanner check-in.
              </p>

              <button
                onClick={() => setViewStep('scanner')}
                className="w-full bg-purple-500 hover:bg-purple-400 text-white font-black py-3.5 rounded-xl text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" /> Open Staff Door Scanner View
              </button>
            </div>
          </div>
        )}

        {/* ── VIEW: Staff Smartphone Door Scanner ── */}
        {viewStep === 'scanner' && (
          <div className="max-w-md mx-auto space-y-6">
            <div className="bg-surface-900 border-2 border-surface-700 rounded-[40px] p-6 shadow-2xl space-y-5 text-center">
              <div className="w-24 h-4 bg-surface-950 rounded-full mx-auto mb-2"></div>
              
              <div className="flex items-center justify-between border-b border-surface-800 pb-3">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-purple-400" /> BCOS Admissions Scanner
                </span>
                <button onClick={() => setViewStep('confirmed')} className="text-xs text-surface-400 hover:text-white">
                  Back to Pass
                </button>
              </div>

              {/* Viewfinder Window */}
              <div className="bg-surface-950 border border-surface-800 rounded-3xl p-8 flex flex-col items-center justify-center relative min-h-[260px] overflow-hidden">
                {scannerResult === 'idle' && (
                  <div className="space-y-4">
                    <div className="w-28 h-28 border-2 border-dashed border-purple-500/60 rounded-2xl flex items-center justify-center animate-pulse mx-auto">
                      <Camera className="w-8 h-8 text-purple-400" />
                    </div>
                    <p className="text-xs text-surface-400">Point smartphone camera at client pass QR code</p>
                    <button 
                      onClick={handleSimulateScan}
                      className="bg-purple-500 hover:bg-purple-400 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg"
                    >
                      Simulate Camera Scan
                    </button>
                  </div>
                )}

                {scannerResult === 'scanning' && (
                  <div className="space-y-3">
                    <div className="w-16 h-16 rounded-full border-4 border-purple-500 border-t-transparent animate-spin mx-auto"></div>
                    <p className="text-xs font-bold text-purple-400">Verifying Ticket with Firebase Sovereign Vault...</p>
                  </div>
                )}

                {scannerResult === 'verified' && (
                  <div className="space-y-3 text-emerald-400 animate-fade-in">
                    <CheckCircle2 className="w-14 h-14 mx-auto animate-bounce" />
                    <p className="text-base font-black">ADMISSION GRANTED</p>
                    <p className="text-xs text-white font-bold">{clientName}</p>
                    <p className="text-[11px] text-surface-400">{selectedService.title} • {selectedTime}</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-surface-400 pt-2 border-t border-surface-800">
                <span>Scanner Status: <strong>Online</strong></span>
                <button onClick={() => setScannerResult('idle')} className="text-purple-400 hover:underline">
                  Scan Next Ticket
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
