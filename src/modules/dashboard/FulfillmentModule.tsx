import React, { useState } from 'react';
import { Package, Truck, Search, MapPin, CheckCircle2, Store, X, Scale, Box } from 'lucide-react';
import { useOrders } from '../../hooks/useOrders';
import { orderService } from '../../services/orderService';
import { CustomRole } from './SettingsModule';
import { auth } from '../../utils/firebase';
import { FulfillmentOrdersGridView } from '../../views/dashboard/fulfillment/FulfillmentOrdersGridView';

export function FulfillmentModule({ adminRole, customRole }: { adminRole: 'owner' | 'staff' | null, customRole?: CustomRole | null }) {
  const { orders } = useOrders();
  const [searchQuery, setSearchQuery] = useState('');
  const [isPurchasing, setIsPurchasing] = useState<string | null>(null);

  // Consolidated Packaging Modal State
  const [isPackingModalOpen, setIsPackingModalOpen] = useState(false);
  const [packingOrder, setPackingOrder] = useState<any | null>(null);
  const [packageDimensions, setPackageDimensions] = useState({ length: 8, width: 6, height: 4, weight: 1 });
  const [packageAddress, setPackageAddress] = useState('');

  // Filter for fulfillment orders (pickup and postage)
  const fulfillmentOrders = orders.filter(order => 
    (order.fulfillmentMethod === 'pickup' || order.fulfillmentMethod === 'postage') &&
    order.status !== 'pending' &&
    order.status !== 'refunded'
  );

  const filteredOrders = fulfillmentOrders.filter(order => {
    const s = searchQuery.toLowerCase();
    return (
      order.id.toLowerCase().includes(s) ||
      (order.customerEmail || '').toLowerCase().includes(s)
    );
  });

  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    try {
      await orderService.updateOrderStatus(orderId, newStatus);
    } catch (err) {
      console.error("Failed to update status", err);
      alert("Failed to update order status.");
    }
  };

  // Open One-Box Consolidation & Packaging Modal
  const handleOpenPackingModal = (order: any) => {
    const shippableItems = order.items?.filter((item: any) => item.shippingAvailable) || [];
    const targetItems = shippableItems.length > 0 ? shippableItems : (order.items || []);

    // Calculate aggregated weight & bounding box
    const totalEstWeight = targetItems.reduce((sum: number, it: any) => {
      const w = Number(it.shippoWeight) || 0.5;
      const q = Number(it.quantity) || 1;
      return sum + (w * q);
    }, 0);

    const maxL = Math.max(8, ...(targetItems.map((it: any) => Number(it.shippoLength) || 0)));
    const maxW = Math.max(6, ...(targetItems.map((it: any) => Number(it.shippoWidth) || 0)));
    const totalH = Math.max(4, targetItems.reduce((acc: number, it: any) => acc + (Number(it.shippoHeight) || 1), 0));

    setPackingOrder(order);
    setPackageDimensions({
      length: maxL || 8,
      width: maxW || 6,
      height: Math.min(18, totalH || 4),
      weight: Number(Math.max(0.2, totalEstWeight).toFixed(2)) || 1
    });
    setPackageAddress(order.deliveryAddress || '');
    setIsPackingModalOpen(true);
  };

  const handleExecutePurchaseLabel = async () => {
    if (!packingOrder) return;
    try {
      setIsPurchasing(packingOrder.id);
      
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/shippo', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({
          orderId: packingOrder.id,
          deliveryAddress: packageAddress,
          customerName: packingOrder.customerName || packingOrder.customerEmail?.split('@')[0] || 'Customer',
          customerEmail: packingOrder.customerEmail,
          dimensions: packageDimensions
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to purchase label');
      }

      const result = await res.json();
      setIsPackingModalOpen(false);
      
      // Automatically open the generated printable shipping label
      if (result.labelUrl) {
        window.open(result.labelUrl, '_blank');
      }
      alert("Shipping Label generated successfully!");
    } catch (err: any) {
      console.error("Label Error", err);
      alert(err.message || "Could not generate shipping label");
    } finally {
      setIsPurchasing(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'paid': return <span className="px-2 py-1 bg-yellow-500/10 text-yellow-500 rounded-md text-xs font-bold">Needs Fulfillment</span>;
      case 'ready_for_pickup': return <span className="px-2 py-1 bg-blue-500/10 text-blue-500 rounded-md text-xs font-bold">Ready for Pickup</span>;
      case 'shipped': return <span className="px-2 py-1 bg-purple-500/10 text-purple-500 rounded-md text-xs font-bold">Shipped</span>;
      case 'completed': return <span className="px-2 py-1 bg-emerald-500/10 text-emerald-500 rounded-md text-xs font-bold">Completed</span>;
      default: return <span className="px-2 py-1 bg-surface-800 text-surface-400 rounded-md text-xs font-bold">{status}</span>;
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-8 custom-scrollbar space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white mb-1">Fulfillment</h2>
          <p className="text-surface-400 text-sm">Manage Store Pickups and Shipping orders.</p>
        </div>
        
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, email..."
            className="w-full md:w-64 bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-4 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-primary-500"
          />
        </div>
      </div>

      <FulfillmentOrdersGridView
        orders={filteredOrders}
        onUpdateStatus={handleUpdateStatus}
        onOpenPackingModal={handleOpenPackingModal}
        isPurchasing={isPurchasing}
        getStatusBadge={getStatusBadge}
      />

      {/* Consolidated Packaging & Label Modal */}
      {isPackingModalOpen && packingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-surface-800 bg-surface-950/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <Box className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-surface-100">Consolidate & Pack Order</h3>
                  <p className="text-xs text-surface-400">Order #{packingOrder.id.slice(0, 8).toUpperCase()} • {packingOrder.customerEmail}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsPackingModalOpen(false)}
                className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
              {/* Items included in this box */}
              <div className="bg-surface-950 rounded-2xl p-4 border border-surface-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-surface-400 uppercase tracking-wider">
                  <span>Packed Items in this Box</span>
                  <span className="text-blue-400 font-medium lowercase">1 consolidated parcel</span>
                </div>
                <div className="space-y-1.5 pt-1">
                  {packingOrder.items?.map((it: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-xs text-surface-200">
                      <span>{it.quantity}x {it.name}</span>
                      <span className="text-surface-400">{((Number(it.shippoWeight) || 0.5) * (Number(it.quantity) || 1)).toFixed(1)} lbs</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Single Box Scale Weight & Dimensions */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-blue-400" />
                    <span>Final Scale Weight & Dimensions</span>
                  </label>
                  <span className="text-[11px] text-surface-500">Weigh consolidated box</span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-surface-400 mb-1">Length (in)</label>
                    <input 
                      type="number"
                      min="1"
                      step="0.5"
                      value={packageDimensions.length}
                      onChange={(e) => setPackageDimensions({ ...packageDimensions, length: Number(e.target.value) })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-surface-400 mb-1">Width (in)</label>
                    <input 
                      type="number"
                      min="1"
                      step="0.5"
                      value={packageDimensions.width}
                      onChange={(e) => setPackageDimensions({ ...packageDimensions, width: Number(e.target.value) })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-surface-400 mb-1">Height (in)</label>
                    <input 
                      type="number"
                      min="1"
                      step="0.5"
                      value={packageDimensions.height}
                      onChange={(e) => setPackageDimensions({ ...packageDimensions, height: Number(e.target.value) })}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-surface-400 mb-1 font-bold text-blue-400">Weight (lbs)</label>
                    <input 
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={packageDimensions.weight}
                      onChange={(e) => setPackageDimensions({ ...packageDimensions, weight: Number(e.target.value) })}
                      className="w-full bg-surface-950 border border-blue-500/50 rounded-xl px-3 py-2 text-sm text-surface-100 focus:outline-none focus:border-blue-500 font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Delivery Address Verification */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-surface-300 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-400" />
                    <span>Destination Shipping Address</span>
                  </label>
                  <span className="text-[11px] text-surface-500">Edit if apartment/suite missing</span>
                </div>
                <textarea 
                  rows={2}
                  value={packageAddress}
                  onChange={(e) => setPackageAddress(e.target.value)}
                  placeholder="Street address, City, State ZIP, Country"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-xs text-surface-100 focus:outline-none focus:border-blue-500 resize-none font-mono"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-surface-800 bg-surface-950/50 flex gap-3">
              <button 
                type="button"
                onClick={() => setIsPackingModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-surface-800 text-surface-400 hover:text-surface-100 hover:bg-surface-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="button"
                onClick={handleExecutePurchaseLabel}
                disabled={isPurchasing !== null || !packageAddress.trim()}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isPurchasing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Purchasing Postage...</span>
                  </>
                ) : (
                  <>
                    <Package className="w-4 h-4" />
                    <span>Buy & Print Label</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
