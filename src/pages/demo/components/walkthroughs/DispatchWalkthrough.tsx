import React, { useState, useEffect } from 'react';
import { 
  Truck, MapPin, Navigation, Phone, CheckCircle2, Clock, Camera, 
  ArrowLeft, ShieldCheck, RefreshCw, Send, AlertCircle, ChevronRight, User
} from 'lucide-react';

interface DispatchWalkthroughProps {
  onClose?: () => void;
}

interface DeliveryOrder {
  id: string;
  customerName: string;
  address: string;
  items: string;
  total: number;
  status: 'unassigned' | 'assigned' | 'in_transit' | 'delivered';
  assignedDriver?: string;
  driverPhone?: string;
  eta: string;
  notes: string;
}

const INITIAL_ORDERS: DeliveryOrder[] = [
  {
    id: 'DEL-401',
    customerName: 'Marcus Vance',
    address: '142 Elm Street, East Orange, NJ',
    items: '2x Reserve Cold Brew, 1x Studio Hoodie',
    total: 117.00,
    status: 'unassigned',
    eta: '22 mins',
    notes: 'Leave on front porch behind pillar. Ring doorbell.'
  },
  {
    id: 'DEL-400',
    customerName: 'Elena Rostova',
    address: '88 Washington Terrace, East Orange, NJ',
    items: '1x Steel Flask, 1x Athletic Cap',
    total: 68.00,
    status: 'in_transit',
    assignedDriver: 'Jamal Davis',
    driverPhone: '(555) 912-4402',
    eta: '8 mins',
    notes: 'Apt 4B - buzz code #1402'
  },
  {
    id: 'DEL-399',
    customerName: 'Devon Miller',
    address: '210 Main Street, Orange, NJ',
    items: '4x Artisan Matcha Can',
    total: 26.00,
    status: 'delivered',
    assignedDriver: 'Jamal Davis',
    driverPhone: '(555) 912-4402',
    eta: 'Delivered',
    notes: 'Front desk package drop'
  }
];

const AVAILABLE_DRIVERS = [
  { id: 'drv-1', name: 'Jamal Davis', vehicle: 'Eco Scooter #02', status: 'In Transit (1 Active)', battery: '88%', phone: '(555) 912-4402' },
  { id: 'drv-2', name: 'Carlos Ramos', vehicle: 'Civic Sedan #05', status: 'Available (On Standby)', battery: '100%', phone: '(555) 349-1109' },
  { id: 'drv-3', name: 'Maya Lin', vehicle: 'E-Bike Courier #01', status: 'Available (On Standby)', battery: '94%', phone: '(555) 881-2291' }
];

export function DispatchWalkthrough({ onClose }: DispatchWalkthroughProps) {
  const [orders, setOrders] = useState<DeliveryOrder[]>(INITIAL_ORDERS);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('DEL-401');
  const [driverViewActive, setDriverViewActive] = useState<boolean>(false);
  const [driverStep, setDriverStep] = useState<'assigned' | 'arrived' | 'photo_captured' | 'completed'>('assigned');
  const [photoProof, setPhotoProof] = useState<boolean>(false);

  const selectedOrder = orders.find(o => o.id === selectedOrderId) || orders[0];

  const handleAssignDriver = (driverName: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === selectedOrderId) {
        return {
          ...o,
          status: 'assigned',
          assignedDriver: driverName,
          driverPhone: AVAILABLE_DRIVERS.find(d => d.name === driverName)?.phone || '(555) 000-0000'
        };
      }
      return o;
    }));
  };

  const handleSimulateDispatch = () => {
    setOrders(prev => prev.map(o => {
      if (o.id === selectedOrderId) {
        return { ...o, status: 'in_transit' };
      }
      return o;
    }));
  };

  const handleCompleteDelivery = () => {
    setOrders(prev => prev.map(o => {
      if (o.id === selectedOrderId) {
        return { ...o, status: 'delivered', eta: 'Delivered just now' };
      }
      return o;
    }));
    setDriverStep('completed');
  };

  const resetSimulation = () => {
    setOrders(INITIAL_ORDERS);
    setSelectedOrderId('DEL-401');
    setDriverStep('assigned');
    setPhotoProof(false);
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
              <h1 className="text-lg font-black tracking-tight text-white">Live Driver Dispatch Console</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-primary-500/10 text-primary-400 border border-primary-500/20 px-2 py-0.5 rounded-md">
                Delivery Module
              </span>
            </div>
            <p className="text-xs text-surface-400">Zero Onfleet / DoorDash commission fees • 100% In-House Fleet Routing</p>
          </div>
        </div>

        {/* Quick Stats & Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setDriverViewActive(!driverViewActive)}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              driverViewActive 
                ? 'bg-primary-500 text-surface-950 shadow-lg shadow-primary-500/20' 
                : 'bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            {driverViewActive ? 'Exit Driver Mobile View' : 'Open Driver Mobile App'}
          </button>
          <button 
            onClick={resetSimulation}
            className="flex items-center gap-1.5 text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 px-3 py-1.5 rounded-xl border border-surface-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </header>

      {/* ── Main Dispatch Center ── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        
        {/* LEFT COLUMN: Incoming Orders Queue (4 cols) */}
        <div className="lg:col-span-4 bg-surface-900 border-r border-surface-800 p-5 flex flex-col gap-4 overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-surface-400 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-primary-400" /> Active Deliveries Queue
            </h2>
            <span className="text-xs bg-surface-800 border border-surface-700 text-surface-300 px-2 py-0.5 rounded-md font-bold">
              {orders.length} Orders
            </span>
          </div>

          <div className="space-y-3">
            {orders.map(order => (
              <div
                key={order.id}
                onClick={() => setSelectedOrderId(order.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer text-left space-y-2.5 ${
                  selectedOrderId === order.id
                    ? 'bg-surface-950 border-primary-500 shadow-lg shadow-primary-500/10'
                    : 'bg-surface-950/60 border-surface-800 hover:border-surface-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-primary-400">{order.id}</span>
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                    order.status === 'unassigned' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20 animate-pulse' :
                    order.status === 'in_transit' ? 'bg-primary-500/10 text-primary-400 border-primary-500/20' :
                    order.status === 'assigned' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' :
                    'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  }`}>
                    {order.status === 'unassigned' ? 'Needs Driver' :
                     order.status === 'assigned' ? 'Driver Dispatched' :
                     order.status === 'in_transit' ? 'In Transit' : 'Delivered'}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-white">{order.customerName}</h4>
                  <p className="text-xs text-surface-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-surface-500 shrink-0" /> {order.address}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-surface-400 pt-2 border-t border-surface-850">
                  <span>{order.items}</span>
                  <span className="font-bold text-white">${order.total.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Active Drivers Roster */}
          <div className="pt-4 border-t border-surface-800 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-surface-400">
              Fleet Drivers on Shift (3)
            </h3>
            <div className="space-y-2">
              {AVAILABLE_DRIVERS.map(driver => (
                <div key={driver.id} className="p-3 rounded-xl bg-surface-950 border border-surface-800 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-white flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span> {driver.name}
                    </p>
                    <p className="text-[11px] text-surface-400">{driver.vehicle} • {driver.status}</p>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400 font-bold">{driver.battery}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER / RIGHT: Interactive Map or Driver Phone View (8 cols) */}
        <div className="lg:col-span-8 p-6 flex flex-col gap-6 overflow-y-auto">
          
          {driverViewActive ? (
            /* ── DRIVER SMARTPHONE INTERACTIVE VIEW ── */
            <div className="max-w-md mx-auto w-full bg-surface-900 border-2 border-surface-700 rounded-[40px] p-6 shadow-2xl space-y-5 relative">
              <div className="w-28 h-4 bg-surface-950 rounded-full mx-auto mb-2"></div>
              
              <div className="flex items-center justify-between border-b border-surface-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center font-bold text-xs">
                    JD
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">Driver Console: Jamal Davis</h3>
                    <p className="text-[10px] text-emerald-400 font-bold">● Active Shift • Route GPS Online</p>
                  </div>
                </div>
                <button onClick={() => setDriverViewActive(false)} className="text-xs text-surface-400 hover:text-white">
                  Close App
                </button>
              </div>

              {/* Delivery Task Card */}
              <div className="bg-surface-950 border border-surface-800 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-primary-400">Order #{selectedOrder.id}</span>
                  <span className="text-xs font-bold text-white bg-surface-800 px-2.5 py-1 rounded-lg">
                    ETA: {selectedOrder.eta}
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-black text-white">{selectedOrder.customerName}</h4>
                  <p className="text-xs text-surface-300 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-primary-400 shrink-0" />
                    {selectedOrder.address}
                  </p>
                </div>

                <div className="bg-surface-900/80 p-3 rounded-xl border border-surface-800 text-xs text-surface-400 space-y-1">
                  <p className="font-bold text-white">Delivery Instructions:</p>
                  <p className="italic">"{selectedOrder.notes}"</p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button 
                    onClick={() => alert(`Dialing customer at ${selectedOrder.customerName}: (555) 234-5678`)}
                    className="flex-1 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-surface-700 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-400" /> Call Client
                  </button>
                  <button 
                    onClick={() => alert(`Opening GPS navigation to: ${selectedOrder.address}`)}
                    className="flex-1 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" /> Navigate
                  </button>
                </div>
              </div>

              {/* Driver Action Steps */}
              <div className="space-y-3">
                {driverStep === 'assigned' && (
                  <button
                    onClick={() => {
                      handleSimulateDispatch();
                      setDriverStep('arrived');
                    }}
                    className="w-full bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-surface-950 font-black py-4 rounded-2xl text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
                  >
                    <Navigation className="w-4 h-4" /> Start Delivery Route (In Transit)
                  </button>
                )}

                {driverStep === 'arrived' && (
                  <button
                    onClick={() => setDriverStep('photo_captured')}
                    className="w-full bg-yellow-500 hover:bg-yellow-400 text-surface-950 font-black py-4 rounded-2xl text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
                  >
                    <MapPin className="w-4 h-4" /> I Have Arrived at Location
                  </button>
                )}

                {driverStep === 'photo_captured' && (
                  <div className="space-y-3 bg-surface-950 p-4 rounded-2xl border border-surface-800">
                    <p className="text-xs font-bold text-white text-center">Capture Delivery Proof Photo</p>
                    <div 
                      onClick={() => setPhotoProof(true)}
                      className="border-2 border-dashed border-surface-700 hover:border-primary-500 rounded-xl p-6 text-center cursor-pointer transition-colors"
                    >
                      {photoProof ? (
                        <div className="text-emerald-400 space-y-1">
                          <CheckCircle2 className="w-8 h-8 mx-auto" />
                          <p className="text-xs font-bold">Photo Attached: porch_drop_142.jpg</p>
                        </div>
                      ) : (
                        <div className="text-surface-400 space-y-1">
                          <Camera className="w-8 h-8 mx-auto text-primary-400" />
                          <p className="text-xs font-semibold">Tap to simulate phone camera photo snap</p>
                        </div>
                      )}
                    </div>
                    <button
                      disabled={!photoProof}
                      onClick={handleCompleteDelivery}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-black py-3 rounded-xl text-xs shadow-lg disabled:opacity-40"
                    >
                      Complete Delivery & Send SMS Proof
                    </button>
                  </div>
                )}

                {driverStep === 'completed' && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center text-emerald-400 space-y-2">
                    <CheckCircle2 className="w-8 h-8 mx-auto" />
                    <p className="text-xs font-bold">Order Delivered Successfully!</p>
                    <p className="text-[11px] text-surface-400">Customer notified via SMS • Returning to queue</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ── DISPATCH DISPATCHER RADAR MAP VIEW ── */
            <div className="space-y-6">
              
              {/* Order Inspection Banner */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-primary-400">{selectedOrder.id}</span>
                    <span className="text-xs text-surface-400">•</span>
                    <span className="text-sm font-bold text-white">{selectedOrder.customerName}</span>
                  </div>
                  <p className="text-xs text-surface-300 mt-1">{selectedOrder.address}</p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                  {selectedOrder.status === 'unassigned' ? (
                    <div className="flex items-center gap-2 w-full md:w-auto">
                      <select 
                        onChange={e => handleAssignDriver(e.target.value)}
                        defaultValue=""
                        className="bg-surface-950 border border-surface-700 text-white rounded-xl px-3 py-2 text-xs focus:outline-none"
                      >
                        <option value="" disabled>Select Fleet Driver...</option>
                        {AVAILABLE_DRIVERS.map(d => (
                          <option key={d.id} value={d.name}>{d.name} ({d.vehicle})</option>
                        ))}
                      </select>
                      <button 
                        onClick={() => handleAssignDriver('Jamal Davis')}
                        className="bg-primary-500 hover:bg-primary-400 text-surface-950 text-xs font-black px-4 py-2 rounded-xl whitespace-nowrap shadow"
                      >
                        Auto-Assign Nearest
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs text-surface-400">Driver:</span>
                        <p className="text-xs font-bold text-emerald-400">{selectedOrder.assignedDriver}</p>
                      </div>
                      <button
                        onClick={() => setDriverViewActive(true)}
                        className="bg-surface-800 hover:bg-surface-700 border border-surface-700 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5"
                      >
                        <Navigation className="w-3.5 h-3.5 text-primary-400" /> Switch to Driver Phone
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Simulated Live Vector Radar Map */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 relative overflow-hidden shadow-2xl min-h-[420px] flex flex-col justify-between">
                
                {/* Stylized Dark Grid Map Background */}
                <div className="absolute inset-0 opacity-20 pointer-events-none">
                  <div className="w-full h-full" style={{
                    backgroundImage: 'radial-gradient(circle, #38bdf8 1px, transparent 1px)',
                    backgroundSize: '32px 32px'
                  }}></div>
                </div>

                {/* Map Elements (Store Hub + Delivery Pins) */}
                <div className="relative z-10 flex-1 flex flex-col justify-center items-center">
                  
                  {/* Central Store Hub Pin */}
                  <div className="absolute top-1/4 left-1/3 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                    <div className="p-3 rounded-full bg-primary-500 text-surface-950 font-black shadow-lg shadow-primary-500/30 animate-pulse">
                      <Truck className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-extrabold bg-surface-950/90 text-white border border-surface-800 px-2 py-0.5 rounded-md mt-1">
                      71 Central Hub
                    </span>
                  </div>

                  {/* Customer Destination Pin */}
                  <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 flex flex-col items-center">
                    <div className="p-3 rounded-full bg-orange-500 text-white font-black shadow-lg shadow-orange-500/30">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-extrabold bg-surface-950/90 text-white border border-surface-800 px-2 py-0.5 rounded-md mt-1">
                      {selectedOrder.customerName} (142 Elm St)
                    </span>
                  </div>

                  {/* Active Driver In-Transit Pin */}
                  {selectedOrder.status !== 'unassigned' && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center animate-bounce">
                      <div className="p-2.5 rounded-full bg-emerald-500 text-surface-950 font-black shadow-lg shadow-emerald-500/40">
                        <Navigation className="w-4 h-4 transform rotate-45" />
                      </div>
                      <span className="text-[10px] font-bold bg-surface-950 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-md mt-1">
                        Driver: Jamal (ETA 8m)
                      </span>
                    </div>
                  )}

                  {/* Simulated Vector Route Line */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none stroke-primary-500/40 stroke-2 stroke-dasharray-4">
                    <line x1="33%" y1="28%" x2="75%" y2="72%" strokeDasharray="6,6" />
                  </svg>
                </div>

                {/* Map Bottom Telemetry Bar */}
                <div className="relative z-10 bg-surface-950/80 backdrop-blur-md border border-surface-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5 text-surface-300">
                      <Clock className="w-3.5 h-3.5 text-primary-400" /> Route Time: <strong>14 mins</strong>
                    </span>
                    <span className="text-surface-600">|</span>
                    <span className="flex items-center gap-1.5 text-surface-300">
                      <Navigation className="w-3.5 h-3.5 text-emerald-400" /> Distance: <strong>2.8 miles</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-surface-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Zero Third-Party Dispatch Fees • 100% Retained Revenue
                  </div>
                </div>

              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
