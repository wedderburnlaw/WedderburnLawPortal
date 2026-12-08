import React from 'react';
import { Search, MapPin, Truck, CheckCircle2 } from 'lucide-react';

interface DeliveriesCardsListViewProps {
  loading: boolean;
  orders: any[];
  assignedDrivers: Record<string, string>;
  setAssignedDrivers: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  teamMembers: any[];
  onAcceptDelivery: (orderId: string, paymentIntentId: string, total: number, selectedDriverEmail: string) => void;
  onRefundOrder: (orderId: string, paymentIntentId: string) => void;
}

export function DeliveriesCardsListView({
  loading,
  orders,
  assignedDrivers,
  setAssignedDrivers,
  teamMembers,
  onAcceptDelivery,
  onRefundOrder,
}: DeliveriesCardsListViewProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-20 bg-surface-900 rounded-2xl border border-surface-800">
        <Truck className="w-12 h-12 text-surface-600 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-surface-100 mb-1">No Deliveries Found</h3>
        <p className="text-surface-500">There are currently no delivery requests.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {orders.map(order => (
        <div key={order.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-6 flex flex-col hover:border-purple-500/50 transition-colors shadow-xl">
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className={`px-2 py-1 text-xs font-bold rounded-full ${
                order.status === 'pending_delivery' ? 'bg-amber-500/20 text-amber-400' :
                order.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                'bg-purple-500/20 text-purple-400'
              }`}>
                {order.status === 'pending_delivery' ? 'Awaiting Dispatch' : 
                 order.status === 'completed' ? 'Delivered' : 'In Progress'}
              </span>
              <p className="text-xs text-surface-500 mt-2">Order #{order.id.slice(-6).toUpperCase()}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-surface-100">${order.total.toFixed(2)}</p>
              <p className="text-xs text-surface-500">{order.items?.length || 0} items</p>
            </div>
          </div>

          <div className="space-y-3 mb-6 flex-1">
            <div className="flex items-start gap-3 text-sm">
              <Search className="w-4 h-4 text-surface-500 shrink-0 mt-0.5" />
              <span className="text-surface-300 break-all">{order.customerEmail}</span>
            </div>
            <div className="flex items-start gap-3 text-sm bg-surface-950 p-3 rounded-lg border border-surface-800">
              <MapPin className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <span className="text-surface-200">{order.deliveryAddress}</span>
            </div>
          </div>

          {/* Action Buttons */}
          {order.status === 'pending_delivery' ? (
            <div className="space-y-3">
              <select 
                className="w-full bg-surface-950 border border-surface-800 text-surface-100 p-3 rounded-xl focus:outline-none focus:border-primary-500"
                value={assignedDrivers[order.id] || ''}
                onChange={(e) => setAssignedDrivers(prev => ({ ...prev, [order.id]: e.target.value }))}
              >
                <option value="">-- Select Driver to Assign --</option>
                {teamMembers.map(member => (
                  <option key={member.id} value={member.id}>
                    {member.firstName} {member.lastName} {member.isOnline ? '(Online)' : ''} {member.isClockedIn ? '(Clocked In)' : ''}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => onAcceptDelivery(order.id, order.paymentIntentId, order.total, assignedDrivers[order.id] || '')}
                  className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-xl transition-colors shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                  disabled={!assignedDrivers[order.id]}
                >
                  <CheckCircle2 className="w-5 h-5" /> Dispatch
                </button>
                <button 
                  onClick={() => onRefundOrder(order.id, order.paymentIntentId)}
                  className="w-full py-3 bg-red-600/10 hover:bg-red-600/20 text-red-500 font-medium rounded-xl transition-colors border border-red-500/20 flex items-center justify-center gap-2"
                >
                  Cancel & Refund
                </button>
              </div>
            </div>
          ) : order.status === 'completed' ? (
            <div className="w-full py-3 bg-emerald-500/10 text-emerald-400 font-medium rounded-xl flex items-center justify-center gap-2 border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5" /> Delivered
            </div>
          ) : (
            <div className="w-full py-3 bg-purple-500/10 text-purple-400 font-medium rounded-xl flex items-center justify-center gap-2 border border-purple-500/20">
              <Truck className="w-5 h-5" /> En Route (Driver App)
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
