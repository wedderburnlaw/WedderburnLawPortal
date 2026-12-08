import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Truck, CheckCircle2, Navigation } from 'lucide-react';
import { useDeliveries } from '../../hooks/useOrders';
import { orderService } from '../../services/orderService';
import { useAdminTeam } from '../../hooks/useAdminTeam';
import { auth } from '../../utils/firebase';
import { DeliveriesCardsListView } from '../../views/dashboard/deliveries/DeliveriesCardsListView';

export function DeliveriesModule({ adminEmail }: { adminEmail: string }) {
  const { orders, loading } = useDeliveries();
  const { teamMembers } = useAdminTeam(adminEmail);
  const [searchQuery, setSearchQuery] = useState('');
  const [assignedDrivers, setAssignedDrivers] = useState<Record<string, string>>({});

  const handleAcceptDelivery = async (orderId: string, paymentIntentId: string, total: number, selectedDriverEmail: string) => {
    if (!selectedDriverEmail) {
      alert("Please select a driver to assign this delivery to.");
      return;
    }
    if (!window.confirm(`Accept this delivery and assign it to ${selectedDriverEmail}?`)) return;
    
    try {
      // Update Order Status
      await orderService.updateOrderStatus(orderId, 'accepted', {
        driverEmail: selectedDriverEmail,
        driverStatus: 'preparing'
      });
      alert(`Delivery accepted and assigned to ${selectedDriverEmail}!`);
    } catch (err: any) {
      console.error(err);
      alert("Error accepting delivery: " + err.message);
    }
  };

  const handleRefundOrder = async (orderId: string, paymentIntentId: string) => {
    if (!window.confirm("Are you sure you want to cancel and fully refund this order?")) return;
    try {
      if (paymentIntentId) {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch('/api/refund-payment', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
          },
          body: JSON.stringify({ paymentIntentId })
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Refund failed');
        }
      }
      
      await orderService.updateOrderStatus(orderId, 'cancelled');
      alert('Order successfully cancelled and refunded.');
    } catch (err: any) {
      console.error('Refund Error:', err);
      alert('Error refunding order: ' + err.message);
    }
  };



  const filteredOrders = orders.filter(order => {
    const s = searchQuery.toLowerCase();
    return (
      order.id.toLowerCase().includes(s) ||
      (order.customerEmail || 'guest').toLowerCase().includes(s)
    );
  });

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar bg-surface-950 space-y-6">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-surface-100 mb-2">Dispatch</h2>
            <p className="text-surface-400 text-sm">Accept delivery orders, capture payments, and track routes.</p>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search address, email..."
              className="w-full md:w-64 bg-surface-900 border border-surface-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <DeliveriesCardsListView
          loading={loading}
          orders={filteredOrders}
          assignedDrivers={assignedDrivers}
          setAssignedDrivers={setAssignedDrivers}
          teamMembers={teamMembers}
          onAcceptDelivery={handleAcceptDelivery}
          onRefundOrder={handleRefundOrder}
        />
      </div>
    </div>
  );
}
