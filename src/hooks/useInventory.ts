import { useState, useEffect } from 'react';
import { inventoryService } from '../services/inventoryService';
import { useLocationContext } from '../contexts/LocationContext';

export function useInventory() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { activeLocationId } = useLocationContext();

  useEffect(() => {
    let prodsLoaded = false;
    let catsLoaded = false;

    const unsubProducts = inventoryService.listenToProducts((fetchedProducts) => {
      const filtered = fetchedProducts.filter(p => (p.locationId || 'main_store') === activeLocationId);
      setProducts(filtered);
      prodsLoaded = true;
      if (catsLoaded) setLoading(false);
    });

    const unsubCategories = inventoryService.listenToCategories((fetchedCategories) => {
      setCategories(fetchedCategories);
      catsLoaded = true;
      if (prodsLoaded) setLoading(false);
    });

    return () => {
      unsubProducts();
      unsubCategories();
    };
  }, [activeLocationId]);

  return { products, categories, loading };
}
