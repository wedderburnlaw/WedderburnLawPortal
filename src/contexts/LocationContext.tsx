import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, auth } from '../utils/firebase';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';

export interface Location {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  isActive: boolean;
}

interface LocationContextType {
  activeLocationId: string;
  setActiveLocationId: (id: string) => void;
  availableLocations: Location[];
  loading: boolean;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeLocationId, setActiveLocationId] = useState<string>('main_store');
  const [availableLocations, setAvailableLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLocations = async () => {
      try {
        if (!auth.currentUser) return;
        
        // 1. Fetch all active locations
        const locSnapshot = await getDocs(collection(db, 'locations'));
        const allLocs: Location[] = [];
        locSnapshot.forEach(doc => {
          allLocs.push({ id: doc.id, ...doc.data() } as Location);
        });
        
        // 2. Determine which locations this user can access
        let adminDoc = await getDoc(doc(db, 'admins', auth.currentUser.email?.toLowerCase() || ''));
        if (!adminDoc.exists() && auth.currentUser.uid) {
          adminDoc = await getDoc(doc(db, 'admins', auth.currentUser.uid));
        }
        
        if (adminDoc.exists()) {
          const adminData = adminDoc.data();
          const allowed = adminData.allowedLocations || [];
          
          let userLocs = allLocs;
          if (adminData.role !== 'owner' && allowed.length > 0) {
            userLocs = allLocs.filter(loc => allowed.includes(loc.id));
          } else if (adminData.role !== 'owner') {
             // Fallback for staff with no explicit locations yet
             userLocs = allLocs.filter(loc => loc.id === 'main_store');
          }
          
          setAvailableLocations(userLocs);
          
          if (adminData.defaultLocation && userLocs.find(l => l.id === adminData.defaultLocation)) {
            setActiveLocationId(adminData.defaultLocation);
          } else if (userLocs.length > 0) {
            setActiveLocationId(userLocs[0].id);
          }
        }
      } catch (err) {
        console.error("Error fetching locations:", err);
      } finally {
        setLoading(false);
      }
    };

    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        fetchLocations();
      } else {
        setAvailableLocations([]);
        setActiveLocationId('main_store');
        setLoading(false);
      }
    });
    
    return () => unsubscribe();
  }, []);

  return (
    <LocationContext.Provider value={{ activeLocationId, setActiveLocationId, availableLocations, loading }}>
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationContext = () => {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocationContext must be used within a LocationProvider');
  }
  return context;
};
