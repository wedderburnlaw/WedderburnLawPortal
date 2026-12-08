import React, { useState } from 'react';
import { Calendar, User, Clipboard, CheckCircle, Mail, AlertCircle, Phone, Clock, FileText, ArrowRight } from 'lucide-react';

interface ServicesSimulationProps {
  orderData: any;
  onRestart: () => void;
}

export function ServicesSimulation({ orderData, onRestart }: ServicesSimulationProps) {
  const [bookingApproved, setBookingApproved] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleApprove = () => {
    setBookingApproved(true);
  };

  const handleSendReminder = () => {
    setEmailSent(true);
    setTimeout(() => setEmailSent(false), 3000);
  };

  const getWeekDays = () => {
    // Generate dates around the selected date
    const baseDate = new Date(orderData.serviceDetails?.date || '2026-08-17');
    const days = [];
    const startOfWeek = new Date(baseDate);
    startOfWeek.setDate(baseDate.getDate() - baseDate.getDay() + 1); // Get Monday

    for (let i = 0; i < 5; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push({
        name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i],
        dayStr: d.getDate().toString(),
        isMatch: d.toDateString() === baseDate.toDateString()
      });
    }
    return days;
  };

  const daysOfWeek = getWeekDays();
  const timeSlots = ['9:00 AM', '10:00 AM', '11:30 AM', '1:00 PM', '2:30 PM', '4:00 PM'];

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 font-sans py-12 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Banner */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-900 border border-surface-800 rounded-3xl p-6 gap-4 shadow-xl">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-purple-400 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
              Live Operations Demo
            </span>
            <h1 className="text-3xl font-black text-white mt-2 leading-tight">
              Service Appointment & CRM Simulator
            </h1>
            <p className="text-sm text-surface-400 mt-1">
              Verify how storefront booking appointments auto-schedule inside calendars and populate CRM customer intake forms.
            </p>
          </div>
          <button
            onClick={onRestart}
            className="bg-surface-800 hover:bg-surface-700 border border-surface-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow"
          >
            Restart Demo
          </button>
        </div>

        {/* Double-Sided Viewport */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT: Customer Appointment Pass (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl relative">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-purple-500"></div>

              <div className="p-6 border-b border-surface-800 flex items-center justify-between">
                <h3 className="font-extrabold text-lg text-white">Booking Confirmation</h3>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition-all ${bookingApproved ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'}`}>
                  {bookingApproved ? 'Confirmed' : 'Awaiting Review'}
                </span>
              </div>

              {/* Appointment Card Details */}
              <div className="p-6 space-y-6">
                
                <div className="bg-surface-950 p-6 rounded-2xl border border-surface-850 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-black text-white text-base">Elite Consultation Slot</h4>
                      <p className="text-xs text-surface-400 mt-0.5 capitalize">Fulfillment: In-Store Consultation</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                      <Calendar className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-b border-surface-900 py-4">
                    <div className="space-y-1">
                      <span className="text-[10px] text-surface-500 font-bold uppercase tracking-wider block">Scheduled Date</span>
                      <div className="flex items-center gap-1.5 text-xs text-white font-extrabold">
                        <Clock className="w-3.5 h-3.5 text-purple-400" />
                        <span>{orderData.serviceDetails?.date}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] text-surface-500 font-bold uppercase tracking-wider block">Scheduled Time</span>
                      <div className="flex items-center gap-1.5 text-xs text-white font-extrabold">
                        <Clock className="w-3.5 h-3.5 text-purple-400" />
                        <span>{orderData.serviceDetails?.time}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-surface-400">
                    <div className="flex justify-between">
                      <span>Assigned Expert:</span>
                      <strong className="text-white font-bold">Sarah Connor (Lead)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Paid:</span>
                      <strong className="text-emerald-400 font-bold">${orderData.fees.total.toFixed(2)}</strong>
                    </div>
                  </div>
                </div>

                {/* Google Calendar invite option */}
                <div className="bg-surface-950 p-4 border border-surface-850 rounded-2xl text-center space-y-2.5">
                  <p className="text-xs text-surface-400 leading-relaxed">
                    Add this schedule invite directly to your digital calendar.
                  </p>
                  <button 
                    onClick={handleSendReminder}
                    className="w-full bg-surface-800 hover:bg-surface-700 text-white font-bold py-2 px-4 rounded-xl text-xs transition-colors border border-surface-700"
                  >
                    {emailSent ? '✓ Calendar Invite Dispatched' : 'Sync to Google Calendar'}
                  </button>
                </div>

              </div>

            </div>
          </div>

          {/* RIGHT: BCOS Booking Calendar & CRM Intake (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative min-h-[580px] flex flex-col justify-between">
              
              <div className="space-y-6">
                
                {/* Admin Header */}
                <div className="flex justify-between items-center pb-4 border-b border-surface-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-white text-base">BCOS Scheduler & Client CRM</h3>
                      <p className="text-xs text-surface-400">Merchant Calendar Panel</p>
                    </div>
                  </div>
                  <span className="bg-purple-500/15 text-purple-400 text-xs font-bold border border-purple-500/20 px-2 py-0.5 rounded">
                    Active Session
                  </span>
                </div>

                {/* Booking Calendar Slot Sync */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-surface-400 uppercase tracking-widest flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-purple-400" /> BCOS Calendar Slot Check
                  </h4>
                  
                  {/* Calendar Matrix representation */}
                  <div className="bg-surface-950 p-4 border border-surface-850 rounded-2xl space-y-3">
                    <div className="grid grid-cols-5 gap-2 border-b border-surface-900 pb-2 text-center text-xs font-bold">
                      {daysOfWeek.map((day, idx) => (
                        <div key={idx} className={day.isMatch ? 'text-purple-400' : 'text-surface-500'}>
                          <span className="block text-[10px] uppercase font-normal">{day.name}</span>
                          <span className="text-sm font-black">{day.dayStr}</span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 text-[10px]">
                      {timeSlots.slice(0, 4).map((slot, idx) => {
                        const isBookedSlot = slot === orderData.serviceDetails?.time;
                        return (
                          <div key={idx} className="grid grid-cols-5 gap-2 text-center">
                            {daysOfWeek.map((day, dIdx) => {
                              const match = day.isMatch && isBookedSlot;
                              return (
                                <div 
                                  key={dIdx} 
                                  className={`py-1.5 rounded font-semibold border ${
                                    match 
                                      ? 'bg-purple-500/20 border-purple-500 text-purple-300 font-bold scale-[1.03] shadow shadow-purple-500/10' 
                                      : 'bg-surface-900 border-surface-850 text-surface-600'
                                  }`}
                                >
                                  {match ? 'Booked' : slot}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* CRM Intake Profile submission */}
                <div className="bg-surface-950 p-4 border border-surface-850 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-surface-900">
                    <FileText className="w-4 h-4 text-purple-400" />
                    <h4 className="text-xs font-bold text-surface-300 uppercase tracking-wider">CRM Client Intake Form</h4>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center bg-surface-900 p-2.5 rounded-xl border border-surface-850">
                      <div>
                        <span className="text-[10px] text-surface-500 uppercase block font-semibold">Client Dossier</span>
                        <strong className="text-white font-bold">{orderData.customer.firstName} {orderData.customer.lastName}</strong>
                      </div>
                      <span className="text-[10px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded">VIP Client</span>
                    </div>

                    <div className="bg-surface-900 p-2.5 rounded-xl border border-surface-850 space-y-1">
                      <span className="text-[10px] text-surface-500 uppercase block font-semibold">Project Brief</span>
                      <p className="text-surface-300 italic leading-relaxed text-[11px]">
                        "{orderData.customer.notes || 'No custom brief provided'}"
                      </p>
                    </div>
                  </div>
                </div>

                {/* Operations Control Actions Panel */}
                <div className="bg-surface-950 p-5 border border-surface-850 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-surface-400 uppercase tracking-widest">Appointment Status</h4>

                  {!bookingApproved ? (
                    <div className="space-y-3 animate-in fade-in duration-300">
                      <p className="text-xs text-surface-400 leading-relaxed">
                        Booking invite and questionnaire answers have populated in CRM database. Accept appointment to seal schedule lock.
                      </p>
                      <button
                        onClick={handleApprove}
                        className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/20"
                      >
                        Approve Appointment & Send Calendar Invite
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3 animate-in fade-in duration-300 text-center py-2">
                      <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto" />
                      <h4 className="font-extrabold text-white text-sm">Appointment Locked</h4>
                      <p className="text-xs text-surface-400 max-w-sm mx-auto">
                        Intake reviewed, calendar slots blocked, and email reminders automatically registered in campaign queue.
                      </p>
                    </div>
                  )}
                </div>

              </div>

              {/* Integration Status Panel */}
              <div className="mt-8 bg-surface-950/40 p-4 border border-surface-850 rounded-2xl text-xs space-y-2">
                <h5 className="font-black text-white uppercase tracking-wider">Simulated Module Connections:</h5>
                <ul className="space-y-1 text-surface-400">
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Calendar sync checking conflicts in real time</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Intake submissions automatically archiving to CRM history</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Loyalty campaigns triggering based on consult checks</span>
                  </li>
                </ul>
              </div>

            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
