import { useState, useEffect } from 'react';
import { orderService } from '../services/orderService';
import { useLocationContext } from '../contexts/LocationContext';

export function useDeliveries(initialLimit = 50) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [limitCount, setLimitCount] = useState(initialLimit);

  useEffect(() => {
    const unsubscribe = orderService.listenToDeliveries(limitCount, (fetchedOrders) => {
      setOrders(fetchedOrders);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [limitCount]);

  const loadMore = () => setLimitCount(prev => prev + 50);

  return { orders, loading, loadMore, hasMore: orders.length >= limitCount };
}

export function useOrders(initialLimit = 50) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [limitCount, setLimitCount] = useState(initialLimit);
  const { activeLocationId } = useLocationContext();

  useEffect(() => {
    const unsubscribe = orderService.listenToOrders(limitCount, (fetchedOrders) => {
      const filtered = fetchedOrders.filter(o => (o.locationId || 'main_store') === activeLocationId);
      setOrders(filtered);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [limitCount, activeLocationId]);

  const loadMore = () => setLimitCount(prev => prev + 50);

  return { orders, loading, loadMore, hasMore: orders.length >= limitCount };
}

export function useCustomerOrders(customerId: string | undefined, initialLimit = 50) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [limitCount, setLimitCount] = useState(initialLimit);

  useEffect(() => {
    if (!customerId) return;
    const unsubscribe = orderService.listenToCustomerOrders(customerId, limitCount, (fetchedOrders) => {
      setOrders(fetchedOrders);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [customerId, limitCount]);

  const loadMore = () => setLimitCount(prev => prev + 50);

  return { orders, loading, loadMore, hasMore: orders.length >= limitCount };
}
