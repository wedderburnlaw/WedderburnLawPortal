import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, setDoc, addDoc, increment } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const inventoryService = {
  // Listen to all inventory products
  listenToProducts: (callback: (products: any[]) => void) => {
    const q = query(collection(db, 'pos_products'));
    return onSnapshot(q, (snapshot) => {
      const fetchedProducts: any[] = [];
      snapshot.forEach((docSnap) => {
        fetchedProducts.push({ id: docSnap.id, ...docSnap.data() });
      });
      callback(fetchedProducts);
    }, (err) => console.warn('Products listener notice:', err.message));
  },

  // Listen to all categories sorted by display order
  listenToCategories: (callback: (categories: any[]) => void) => {
    const q = query(collection(db, 'pos_categories'));
    return onSnapshot(q, (snapshot) => {
      const fetchedCategories: any[] = [];
      snapshot.forEach((docSnap) => {
        fetchedCategories.push({ id: docSnap.id, ...docSnap.data() });
      });
      // Sort by order ascending, then name
      fetchedCategories.sort((a, b) => {
        const orderA = typeof a.order === 'number' ? a.order : 999;
        const orderB = typeof b.order === 'number' ? b.order : 999;
        if (orderA !== orderB) return orderA - orderB;
        return (a.name || '').localeCompare(b.name || '');
      });
      callback(fetchedCategories);
    }, (err) => console.warn('Categories listener notice:', err.message));
  },

  addCategory: async (category: { name: string; description?: string; order?: number; isVisible?: boolean }) => {
    return addDoc(collection(db, 'pos_categories'), {
      ...category,
      order: typeof category.order === 'number' ? category.order : 0,
      isVisible: category.isVisible !== false,
      createdAt: new Date().toISOString()
    });
  },

  updateCategory: async (id: string, payload: Partial<{ name: string; description?: string; order?: number; isVisible?: boolean }>) => {
    return updateDoc(doc(db, 'pos_categories', id), payload);
  },

  reorderCategories: async (orderedCategories: { id: string; order: number }[]) => {
    const promises = orderedCategories.map(cat => 
      updateDoc(doc(db, 'pos_categories', cat.id), { order: cat.order })
    );
    return Promise.all(promises);
  },

  deleteCategory: async (id: string) => {
    return deleteDoc(doc(db, 'pos_categories', id));
  },

  // Adjust product stock
  adjustStock: async (productId: string, amount: number) => {
    return setDoc(doc(db, 'pos_products', productId), { stock: increment(amount) }, { merge: true });
  },
  
  updateProduct: async (productId: string, payload: any) => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined) cleanPayload[key] = val;
    }
    return updateDoc(doc(db, 'pos_products', productId), cleanPayload);
  },

  deleteProduct: async (productId: string) => {
    return deleteDoc(doc(db, 'pos_products', productId));
  },
  
  saveProduct: async (productId: string, payload: any) => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined) cleanPayload[key] = val;
    }
    return setDoc(doc(db, 'pos_products', productId), cleanPayload, { merge: true });
  },

  addProduct: async (payload: any, locationId: string) => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined) cleanPayload[key] = val;
    }
    return addDoc(collection(db, 'pos_products'), { ...cleanPayload, locationId });
  }
};
