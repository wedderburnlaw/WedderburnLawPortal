import React, { useState } from 'react';
import { Camera, CheckCircle, Ticket, User, QrCode, Smartphone, Users, Award, Shield } from 'lucide-react';

interface SportsSimulationProps {
  orderData: any;
  onRestart: () => void;
}

export function SportsSimulation({ orderData, onRestart }: SportsSimulationProps) {
  const [ticketScanned, setTicketScanned] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  
  const handleScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setTicketScanned(true);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 font-sans py-12 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Banner */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-900 border border-surface-800 rounded-3xl p-6 gap-4 shadow-xl">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-primary-400 bg-primary-500/10 px-3 py-1 rounded-full border border-primary-500/20">
              Live Operations Demo
            </span>
            <h1 className="text-3xl font-black text-white mt-2 leading-tight">
              Sports Club Check-In & Scanner Simulator
            </h1>
            <p className="text-sm text-surface-400 mt-1">
              Test the digital QR code admissions scanner and see player enrollment profiles generate inside the CRM database.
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
          
          {/* LEFT: Customer Pass Portal (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl relative">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-primary-500"></div>

              <div className="p-6 border-b border-surface-800 flex items-center justify-between">
                <h3 className="font-extrabold text-lg text-white">Customer Ticket Pass</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-all ${ticketScanned ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-orange-500/10 text-orange-400 border-orange-500/20 animate-pulse'}`}>
                  {ticketScanned ? '✓ Checked In' : '● Ready to Scan'}
                </span>
              </div>

              {/* Digital Pass Card */}
              <div className="p-6">
                <div className="bg-gradient-to-br from-surface-950 to-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden shadow-inner flex flex-col items-center">
                  
                  {/* Decorative Elements */}
                  <div className="absolute -top-10 -right-10 w-24 h-24 bg-primary-500/5 rounded-full blur-2xl"></div>
                  
                  {/* Logo Banner */}
                  <div className="text-center mb-6">
                    <span className="text-[10px] font-black uppercase tracking-widest text-primary-400">Apex Academy Pass</span>
                    <h4 className="text-xl font-black text-white tracking-tighter mt-1">2026 Fall Tryouts</h4>
                  </div>

                  {/* Simulated QR Code */}
                  <div className="bg-white p-4 rounded-2xl shadow-lg border border-surface-850 relative group">
                    <div className="w-40 h-40 flex items-center justify-center bg-white relative">
                      {/* Stylized QR Code SVG */}
                      <svg className="w-full h-full text-surface-950" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M2,2 H8 V8 H2 Z M4,4 H6 V6 H4 Z M2,10 H4 V12 H2 Z M6,10 H8 V14 H6 Z M10,2 H14 V4 H10 Z M16,2 H22 V8 H16 Z M18,4 H20 V6 H18 Z M10,6 H12 V8 H10 Z M14,8 H16 V10 H14 Z M2,16 H8 V22 H2 Z M4,18 H6 V20 H4 Z M10,12 H12 V14 H10 Z M14,14 H18 V16 H14 Z M12,18 H16 V22 H12 Z M18,18 H22 V22 H18 Z" />
                      </svg>
                      {/* Verified Badge overlay if scanned */}
                      {ticketScanned && (
                        <div className="absolute inset-0 bg-emerald-500/90 flex flex-col items-center justify-center text-surface-950 font-black text-xs gap-1.5 transition-opacity duration-300">
                          <CheckCircle className="w-8 h-8 stroke-[3]" />
                          <span>VERIFIED PASS</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Event & Player info */}
                  <div className="w-full border-t border-surface-800/80 mt-6 pt-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-surface-500">Registered Player</span>
                      <strong className="text-white font-extrabold">{orderData.sportsDetails.studentName}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-surface-500">Player DOB</span>
                      <strong className="text-white font-semibold">{orderData.sportsDetails.studentDob}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-surface-500">Parent/Guardian</span>
                      <strong className="text-white font-semibold">{orderData.customer.firstName} {orderData.customer.lastName}</strong>
                    </div>
                  </div>

                </div>
              </div>

            </div>
          </div>

          {/* RIGHT: BCOS Scanner & CRM Portal (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative min-h-[580px] flex flex-col justify-between">
              
              <div className="space-y-6">
                
                {/* Admin Header */}
                <div className="flex justify-between items-center pb-4 border-b border-surface-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-white text-base">BCOS Admissions & CRM Console</h3>
                      <p className="text-xs text-surface-400">Door Admissions Terminal</p>
                    </div>
                  </div>
                  <span className="bg-primary-500/15 text-primary-400 text-xs font-bold border border-primary-500/20 px-2.5 py-0.5 rounded">
                    Active Session
                  </span>
                </div>

                {/* Operations & QR Scanner Viewport */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  
                  {/* Scanner Box (5 cols) */}
                  <div className="md:col-span-5 bg-surface-950 border border-surface-850 rounded-2xl overflow-hidden p-4 flex flex-col items-center justify-between min-h-[220px]">
                    <div className="w-full flex justify-between items-center pb-2 border-b border-surface-900">
                      <span className="text-[10px] font-bold text-surface-400 uppercase">Camera Scanner</span>
                      <span className={`w-2 h-2 rounded-full ${isScanning ? 'bg-primary-500 animate-ping' : (ticketScanned ? 'bg-emerald-500' : 'bg-red-500')}`}></span>
                    </div>

                    <div className="w-full h-32 bg-surface-900 rounded-xl border border-surface-850 relative flex items-center justify-center overflow-hidden">
                      {isScanning ? (
                        <>
                          <QrCode className="w-12 h-12 text-primary-500 opacity-20" />
                          {/* Laser Scanning Line */}
                          <div className="absolute left-0 right-0 h-0.5 bg-primary-500 shadow-[0_0_12px_#f59e0b] top-0 animate-[scan_1.5s_ease-in-out_infinite]"></div>
                        </>
                      ) : ticketScanned ? (
                        <div className="text-center space-y-1.5 p-3 animate-in zoom-in duration-300">
                          <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto" />
                          <p className="text-[11px] font-black text-white">Admissions Allowed</p>
                          <span className="text-[9px] text-surface-400 font-mono">CODE RESOLVED</span>
                        </div>
                      ) : (
                        <div className="text-center opacity-40">
                          <Camera className="w-8 h-8 mx-auto text-surface-500" />
                          <span className="text-[10px] font-bold text-surface-400 block mt-1">Ready for input</span>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={handleScan}
                      disabled={isScanning || ticketScanned}
                      className="w-full bg-surface-800 hover:bg-primary-500 hover:text-surface-950 disabled:opacity-50 text-white font-extrabold py-2.5 rounded-xl text-xs transition-all border border-surface-700 hover:border-primary-500"
                    >
                      {isScanning ? 'Scanning...' : (ticketScanned ? 'Scan Approved' : 'Trigger Scan Camera')}
                    </button>
                  </div>

                  {/* CRM Profile Card (7 cols) */}
                  <div className="md:col-span-7 bg-surface-950/60 border border-surface-850 p-4 rounded-2xl flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 pb-2 border-b border-surface-900">
                        <Users className="w-4 h-4 text-primary-400" />
                        <h4 className="text-xs font-bold text-surface-300 uppercase tracking-wider">CRM Roster Profile</h4>
                      </div>

                      {ticketScanned ? (
                        <div className="space-y-2.5 animate-in fade-in duration-500">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary-500/10 flex items-center justify-center text-primary-400">
                              <User className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <h5 className="font-extrabold text-sm text-white">{orderData.sportsDetails.studentName}</h5>
                              <p className="text-[10px] text-surface-400">Waiver signed by {orderData.customer.firstName}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] text-surface-400 bg-surface-950 p-2.5 rounded-xl border border-surface-900">
                            <div>
                              <span>Roster Class:</span>
                              <strong className="block text-white">U14 Tryouts</strong>
                            </div>
                            <div>
                              <span>Contact email:</span>
                              <strong className="block text-white truncate">{orderData.customer.email}</strong>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className="text-surface-400 flex items-center gap-1"><Award className="w-3.5 h-3.5 text-primary-400" /> Loyalty Rewards:</span>
                            <span className="font-black text-emerald-400">+150 Points</span>
                          </div>
                        </div>
                      ) : (
                        <div className="py-8 text-center text-xs text-surface-500 italic">
                          Scan the customer's tryout ticket to load player CRM dossier profile details automatically.
                        </div>
                      )}
                    </div>

                    <div className="border-t border-surface-900 pt-3 flex justify-between items-center text-[10px] text-surface-400">
                      <span>Admissions list:</span>
                      <strong className="text-white">{ticketScanned ? '95 / 150 checked-in' : '94 / 150 checked-in'}</strong>
                    </div>
                  </div>

                </div>

              </div>

              {/* Integration Status Panel */}
              <div className="mt-8 bg-surface-950/40 p-4 border border-surface-850 rounded-2xl text-xs space-y-2">
                <h5 className="font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-emerald-400" /> Simulated Module Connections:
                </h5>
                <ul className="space-y-1 text-surface-400">
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Ticket Scanner App check-ins resolving database records</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Digital Waiver signatures archived on player profiles</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Parent profiles automatically synced to CRM contacts</span>
                  </li>
                </ul>
              </div>

            </div>
          </div>

        </div>

      </div>
      
      {/* Scanner laser keyframes style injected */}
      <style>{`
        @keyframes scan {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
      `}</style>
    </div>
  );
}
