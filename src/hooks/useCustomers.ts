import { useState, useEffect } from 'react';
import { crmService } from '../services/crmService';

export function useCustomers(initialLimit = 50) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [limitCount, setLimitCount] = useState(initialLimit);

  useEffect(() => {
    const unsubscribe = crmService.listenToCustomers(limitCount, (fetchedCustomers) => {
      setCustomers(fetchedCustomers);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [limitCount]);

  const loadMore = () => {
    setLimitCount(prev => prev + 50);
  };

  return { customers, loading, loadMore, hasMore: customers.length >= limitCount };
}
