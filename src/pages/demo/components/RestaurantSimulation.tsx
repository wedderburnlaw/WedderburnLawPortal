import React, { useState, useEffect } from 'react';
import { ChefHat, Truck, MapPin, CheckCircle, Store, MessageSquare, AlertCircle, ShoppingBag } from 'lucide-react';

interface RestaurantSimulationProps {
  orderData: any;
  onRestart: () => void;
}

export function RestaurantSimulation({ orderData, onRestart }: RestaurantSimulationProps) {
  // States: 'ordered', 'preparing', 'driver_picking_up', 'out_for_delivery', 'delivered'
  const [status, setStatus] = useState<'ordered' | 'preparing' | 'driver_picking_up' | 'out_for_delivery' | 'delivered'>('ordered');
  
  // Animation progress for delivery car: 0 to 100%
  const [deliveryProgress, setDeliveryProgress] = useState(0);

  // Automatically simulate car driving when out_for_delivery
  useEffect(() => {
    if (status === 'out_for_delivery') {
      const interval = setInterval(() => {
        setDeliveryProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 1;
        });
      }, 80);
      return () => clearInterval(interval);
    }
  }, [status]);

  const handleNextAdminStep = () => {
    if (status === 'ordered') setStatus('preparing');
    else if (status === 'preparing') setStatus('driver_picking_up');
    else if (status === 'driver_picking_up') setStatus('out_for_delivery');
    else if (status === 'out_for_delivery') {
      setStatus('delivered');
      setDeliveryProgress(100);
    }
  };

  const getStepStatusClass = (stepName: string) => {
    const statuses = ['ordered', 'preparing', 'driver_picking_up', 'out_for_delivery', 'delivered'];
    const currentIdx = statuses.indexOf(status);
    const targetIdx = statuses.indexOf(stepName);

    if (currentIdx > targetIdx) return 'border-orange-500 bg-orange-500 text-white';
    if (currentIdx === targetIdx) return 'border-orange-500 bg-orange-500/20 text-orange-400 font-bold scale-110';
    return 'border-surface-800 bg-surface-900 text-surface-500';
  };

  const getStepLineClass = (stepName: string) => {
    const statuses = ['ordered', 'preparing', 'driver_picking_up', 'out_for_delivery', 'delivered'];
    const currentIdx = statuses.indexOf(status);
    const targetIdx = statuses.indexOf(stepName);

    if (currentIdx > targetIdx) return 'bg-orange-500';
    return 'bg-surface-800';
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 font-sans py-12 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Banner */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-900 border border-surface-800 rounded-3xl p-6 gap-4 shadow-xl">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-orange-400 bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">
              Live Operations Demo
            </span>
            <h1 className="text-3xl font-black text-white mt-2 leading-tight">
              Restaurant & Dispatch Simulator
            </h1>
            <p className="text-sm text-surface-400 mt-1">
              Watch how our storefront checkout instantly bridges to kitchen staff and local delivery dispatchers.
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
          
          {/* LEFT: Customer Tracker Portal (5 cols) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl relative">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-orange-500"></div>
              
              <div className="p-6 border-b border-surface-800 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-lg text-white">Customer Order Tracker</h3>
                  <p className="text-xs text-surface-400">Order ID: #{Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
                </div>
                <div className="bg-orange-500/10 border border-orange-500/30 text-orange-400 font-bold px-3 py-1 rounded-md text-xs uppercase animate-pulse">
                  {status === 'ordered' && 'Order Placed'}
                  {status === 'preparing' && 'In Kitchen'}
                  {status === 'driver_picking_up' && 'Driver Assigned'}
                  {status === 'out_for_delivery' && 'Out for Delivery'}
                  {status === 'delivered' && 'Delivered'}
                </div>
              </div>

              {/* Live Map Box */}
              <div className="h-[280px] bg-surface-950 border-b border-surface-800 relative overflow-hidden flex items-center justify-center">
                {/* Grid line grid overlay representing a map */}
                <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:24px_24px]"></div>
                
                {/* Simulated Map Streets */}
                <svg className="absolute inset-0 w-full h-full stroke-surface-800/60 fill-none" strokeWidth="4">
                  <path d="M 0,140 H 600" />
                  <path d="M 120,0 V 300" />
                  <path d="M 450,0 V 300" />
                  <path d="M 0,220 C 100,220 200,80 300,80 H 600" />
                </svg>

                {/* Restaurant Landmark */}
                <div className="absolute left-[10%] top-[40%] flex flex-col items-center z-10">
                  <div className="w-10 h-10 rounded-full bg-orange-500 border-2 border-white flex items-center justify-center shadow-lg shadow-orange-500/40">
                    <Store className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-[10px] font-extrabold text-surface-400 mt-1 uppercase tracking-wider bg-surface-900 border border-surface-800 px-1.5 py-0.5 rounded">Gourmet Bistro</span>
                </div>

                {/* Customer Address Landmark */}
                <div className="absolute right-[12%] top-[65%] flex flex-col items-center z-10">
                  <div className="w-10 h-10 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center shadow-lg shadow-emerald-500/40">
                    <MapPin className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-[10px] font-extrabold text-surface-400 mt-1 uppercase tracking-wider bg-surface-900 border border-surface-800 px-1.5 py-0.5 rounded">Home</span>
                </div>

                {/* Delivery Vehicle Driver Marker */}
                {status !== 'ordered' && status !== 'preparing' && (
                  <div 
                    className="absolute flex flex-col items-center z-20 transition-all duration-300 pointer-events-none"
                    style={{
                      left: status === 'driver_picking_up' 
                        ? '10%' 
                        : status === 'delivered' 
                          ? '82%' 
                          : `${10 + (deliveryProgress * 0.72)}%`,
                      top: status === 'driver_picking_up' 
                        ? '40%' 
                        : status === 'delivered' 
                          ? '65%' 
                          : `${40 + (deliveryProgress * 0.25)}%`,
                    }}
                  >
                    <div className="w-9 h-9 rounded-full bg-purple-600 border border-white flex items-center justify-center shadow-2xl animate-bounce">
                      <Truck className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-[9px] font-black text-purple-400 bg-surface-900 px-1.5 py-0.5 rounded border border-surface-800 shadow">Courier</span>
                  </div>
                )}

                {/* Progress bar line overlay */}
                {status === 'out_for_delivery' && (
                  <div className="absolute bottom-4 left-6 right-6 bg-surface-900 border border-surface-800 rounded-full p-1.5 flex items-center gap-3">
                    <span className="text-[10px] font-bold text-surface-400 shrink-0">Delivery Route</span>
                    <div className="flex-1 h-1.5 bg-surface-950 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-500 transition-all duration-100" style={{ width: `${deliveryProgress}%` }}></div>
                    </div>
                    <span className="text-[10px] font-black text-purple-400 shrink-0">{deliveryProgress}%</span>
                  </div>
                )}
              </div>

              {/* Status Step Indicators */}
              <div className="p-6 space-y-6">
                
                {/* Horizontal Step Tracker */}
                <div className="relative flex justify-between items-center w-full pb-4">
                  <div className="absolute top-[16px] left-[5%] right-[5%] h-1 bg-surface-800 z-0">
                    <div className="h-full bg-orange-500 transition-all duration-500" style={{
                      width: status === 'ordered' ? '0%' : 
                             status === 'preparing' ? '25%' : 
                             status === 'driver_picking_up' ? '50%' : 
                             status === 'out_for_delivery' ? '75%' : '100%'
                    }}></div>
                  </div>

                  <div className="flex flex-col items-center z-10">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs transition-all ${getStepStatusClass('ordered')}`}>
                      1
                    </div>
                    <span className="text-[10px] font-bold text-white mt-1">Ordered</span>
                  </div>

                  <div className="flex flex-col items-center z-10">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs transition-all ${getStepStatusClass('preparing')}`}>
                      2
                    </div>
                    <span className="text-[10px] font-bold text-surface-300 mt-1">Kitchen</span>
                  </div>

                  <div className="flex flex-col items-center z-10">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs transition-all ${getStepStatusClass('driver_picking_up')}`}>
                      3
                    </div>
                    <span className="text-[10px] font-bold text-surface-300 mt-1">Dispatched</span>
                  </div>

                  <div className="flex flex-col items-center z-10">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs transition-all ${getStepStatusClass('out_for_delivery')}`}>
                      4
                    </div>
                    <span className="text-[10px] font-bold text-surface-300 mt-1">Transit</span>
                  </div>

                  <div className="flex flex-col items-center z-10">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs transition-all ${getStepStatusClass('delivered')}`}>
                      5
                    </div>
                    <span className="text-[10px] font-bold text-surface-300 mt-1">Delivered</span>
                  </div>
                </div>

                {/* Receipt Details summary */}
                <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800 space-y-3">
                  <div className="flex justify-between items-center text-xs text-surface-400">
                    <span>Client: <strong className="text-white font-bold">{orderData.customer.firstName} {orderData.customer.lastName}</strong></span>
                    <span>Method: <strong className="text-white font-bold capitalize">{orderData.fulfillmentMethod.replace('_', ' ')}</strong></span>
                  </div>
                  {orderData.customer.address && (
                    <div className="text-xs text-surface-400 flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 text-surface-500 shrink-0 mt-0.5" />
                      <span>{orderData.customer.address}</span>
                    </div>
                  )}
                  <div className="border-t border-surface-900 pt-3 flex justify-between items-center">
                    <span className="text-xs text-surface-400 font-bold">Total Paid</span>
                    <span className="text-sm font-black text-emerald-400">${orderData.fees.total.toFixed(2)}</span>
                  </div>
                </div>

                {/* Proof of Delivery Card */}
                {status === 'delivered' && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl flex gap-4 animate-in fade-in duration-500">
                    <div className="w-16 h-16 rounded-xl bg-surface-950 overflow-hidden border border-surface-800 shrink-0">
                      <img 
                        src="https://images.unsplash.com/photo-1556742049-0a67af642999?w=150&q=80" 
                        alt="Doorstep proof" 
                        className="w-full h-full object-cover opacity-80" 
                      />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">Proof of Delivery Posted</h4>
                      <p className="text-xs text-surface-400 mt-1">Your order was left securely at the doorstep. A text confirmation has been dispatched.</p>
                      <span className="text-[10px] text-emerald-400 font-bold block mt-1">✅ Delivery Complete</span>
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* RIGHT: BCOS Operating Dashboard (6 cols) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden flex flex-col justify-between min-h-[580px]">
              
              <div className="space-y-6">
                {/* Admin Header */}
                <div className="flex justify-between items-center pb-4 border-b border-surface-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                      <ChefHat className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-white text-base">BCOS Kitchen & Delivery Portal</h3>
                      <p className="text-xs text-surface-400">Merchant Panel Simulation</p>
                    </div>
                  </div>
                  <span className="bg-orange-500/10 text-orange-400 text-xs font-bold border border-orange-500/20 px-2 py-0.5 rounded">
                    Demo Mode
                  </span>
                </div>

                {/* Simulated Tablet Interface */}
                <div className="bg-surface-950 rounded-2xl border border-surface-800 p-4 space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-surface-900">
                    <span className="text-xs text-surface-400 font-bold uppercase tracking-wider">Incoming Ticket</span>
                    <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-bold border border-emerald-500/20">
                      Paid via Stripe
                    </span>
                  </div>

                  <div className="space-y-3">
                    {orderData.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 bg-surface-900 border border-surface-800 text-orange-400 font-black text-xs rounded flex items-center justify-center">
                            {item.quantity}
                          </span>
                          <span className="text-sm font-bold text-white">{item.name || item.title}</span>
                        </div>
                        <span className="text-xs text-surface-400 font-mono">${((item.price || item.unitPrice || 0) * (item.quantity || 1)).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  {orderData.customer.notes && (
                    <div className="bg-surface-900/50 p-2.5 rounded-xl border border-surface-850 text-xs text-surface-400">
                      <strong>Customer Notes:</strong> {orderData.customer.notes}
                    </div>
                  )}
                </div>

                {/* Operations Control Actions Panel */}
                <div className="bg-surface-950 p-6 rounded-2xl border border-surface-800 space-y-4">
                  <h4 className="text-xs font-bold text-surface-400 uppercase tracking-widest">Operation Actions</h4>
                  
                  {status === 'ordered' && (
                    <div className="space-y-3 animate-in fade-in duration-300">
                      <p className="text-xs text-surface-400 leading-relaxed">
                        Ticket arrived on the Kitchen POS tablet! Click below to notify customer and begin prep.
                      </p>
                      <button
                        onClick={handleNextAdminStep}
                        className="w-full bg-orange-500 hover:bg-orange-400 text-white font-extrabold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-orange-500/20"
                      >
                        Accept & Start Baking Pizza
                      </button>
                    </div>
                  )}

                  {status === 'preparing' && (
                    <div className="space-y-3 animate-in fade-in duration-300">
                      <p className="text-xs text-surface-400 leading-relaxed">
                        Pizza is in the oven! Click below once packed and ready for dispatch.
                      </p>
                      <button
                        onClick={handleNextAdminStep}
                        className="w-full bg-orange-500 hover:bg-orange-400 text-white font-extrabold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-orange-500/20"
                      >
                        Mark Prepared & Request Courier
                      </button>
                    </div>
                  )}

                  {status === 'driver_picking_up' && (
                    <div className="space-y-3 animate-in fade-in duration-300 bg-surface-900 p-4 rounded-xl border border-surface-800">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-surface-400 font-bold uppercase tracking-wider">Driver Dispatch Dispatcher</span>
                        <span className="text-[10px] text-purple-400 font-bold">1 Courier Nearby</span>
                      </div>
                      <p className="text-xs text-surface-300 mt-1">
                        Driver "Alex Rivera" is currently at the counter picking up the order.
                      </p>
                      <button
                        onClick={handleNextAdminStep}
                        className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-purple-600/20 mt-2"
                      >
                        Hand Off to Driver (Start Transit)
                      </button>
                    </div>
                  )}

                  {status === 'out_for_delivery' && (
                    <div className="space-y-3 animate-in fade-in duration-300">
                      <div className="flex justify-between items-center text-xs text-surface-400">
                        <span>Courier Status: <strong className="text-purple-400">In Route</strong></span>
                        <span>Distance: <strong>1.4 miles</strong></span>
                      </div>
                      <p className="text-xs text-surface-400">
                        The driver is navigating to the delivery coordinates. Once arrived, mark delivered.
                      </p>
                      <button
                        onClick={handleNextAdminStep}
                        disabled={deliveryProgress < 50}
                        className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-surface-950 font-black py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20"
                      >
                        {deliveryProgress < 50 
                          ? `Courier Driving (${deliveryProgress}%)` 
                          : 'Arrived: Complete & Post Photo Proof'}
                      </button>
                    </div>
                  )}

                  {status === 'delivered' && (
                    <div className="space-y-3 animate-in fade-in duration-300 text-center py-4">
                      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
                      <h4 className="font-extrabold text-white text-base">Fulfillment Loop Closed</h4>
                      <p className="text-xs text-surface-400 max-w-sm mx-auto">
                        The order was successfully delivered, CRM profiles synchronized, and loyalty rewards computed automatically.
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
                    <span>POS Kitchen Module & Tickets Syncing</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Deliveries & Courier Dispatch Webhook Connected</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Stripe Sandbox Payment Intent Resolved</span>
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
