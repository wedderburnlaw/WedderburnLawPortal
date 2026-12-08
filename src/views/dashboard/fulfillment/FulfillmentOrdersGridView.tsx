import React from 'react';
import { Package, Truck, MapPin, Store, CheckCircle2 } from 'lucide-react';

interface FulfillmentOrdersGridViewProps {
  orders: any[];
  onUpdateStatus: (orderId: string, newStatus: string) => void;
  onOpenPackingModal: (order: any) => void;
  isPurchasing: string | null;
  getStatusBadge: (status: string) => React.ReactNode;
}

export function FulfillmentOrdersGridView({
  orders,
  onUpdateStatus,
  onOpenPackingModal,
  isPurchasing,
  getStatusBadge,
}: FulfillmentOrdersGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {orders.length === 0 ? (
        <div className="col-span-full py-12 text-center text-surface-500 bg-surface-900 border border-surface-800 rounded-2xl">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No active fulfillment orders found.</p>
        </div>
      ) : (
        orders.map(order => (
          <div key={order.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-6 flex flex-col">
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {order.fulfillmentMethod === 'pickup' ? (
                    <Store className="w-4 h-4 text-primary-500" />
                  ) : (
                    <Truck className="w-4 h-4 text-blue-500" />
                  )}
                  <span className="text-sm font-bold text-white uppercase tracking-wider">
                    {order.fulfillmentMethod === 'pickup' ? 'Store Pickup' : 'Shipping'}
                  </span>
                </div>
                <p className="text-xs text-surface-400 font-mono">{order.id.slice(0, 8)}</p>
              </div>
              {getStatusBadge(order.status || 'paid')}
            </div>

            <div className="mb-4">
              <p className="text-sm text-surface-100 font-medium mb-1">{order.customerEmail}</p>
              {order.fulfillmentMethod === 'postage' && order.deliveryAddress && (
                <div className="flex items-start gap-2 text-sm text-surface-400 bg-surface-950 p-2 rounded-lg mt-2 border border-surface-800">
                  <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-blue-400" />
                  <span>{order.deliveryAddress}</span>
                </div>
              )}
            </div>

            <div className="flex-1 bg-surface-950 rounded-xl p-3 mb-4 border border-surface-800 overflow-y-auto max-h-40 custom-scrollbar">
              <p className="text-xs font-bold text-surface-500 mb-2 uppercase">Order Items</p>
              {order.items?.map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between text-sm mb-1 text-surface-300">
                  <span>{item.quantity}x {item.name}</span>
                </div>
              ))}
            </div>

            <div className="mt-auto flex gap-2">
              {order.fulfillmentMethod === 'pickup' && order.status === 'paid' && (
                <button 
                  onClick={() => onUpdateStatus(order.id, 'ready_for_pickup')}
                  className="flex-1 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 py-2 rounded-xl text-sm font-bold transition-colors"
                >
                  Mark Ready
                </button>
              )}
              {order.fulfillmentMethod === 'pickup' && (order.status === 'paid' || order.status === 'ready_for_pickup') && (
                <button 
                  onClick={() => onUpdateStatus(order.id, 'completed')}
                  className="flex-1 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 py-2 rounded-xl text-sm font-bold transition-colors"
                >
                  Mark Picked Up
                </button>
              )}
              
              {order.fulfillmentMethod === 'postage' && order.status === 'paid' && !order.trackingNumber && (
                <button 
                  onClick={() => onOpenPackingModal(order)}
                  disabled={isPurchasing === order.id}
                  className="flex-1 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 py-2 rounded-xl text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer border border-blue-500/20"
                >
                  <Package className="w-4 h-4" />
                  Pack & Create Label
                </button>
              )}
              
              {order.fulfillmentMethod === 'postage' && order.trackingNumber && order.status !== 'completed' && (
                <a 
                  href={order.shippingLabelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 py-2 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-blue-500/20"
                >
                  View Label
                </a>
              )}
              {order.fulfillmentMethod === 'postage' && order.trackingNumber && order.status !== 'completed' && (
                <button 
                  onClick={() => onUpdateStatus(order.id, 'completed')}
                  className="flex-1 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 py-2 rounded-xl text-sm font-bold transition-colors"
                >
                  Mark Completed
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
