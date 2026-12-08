import React from 'react';
import { useLocationContext } from '../contexts/LocationContext';
import { MapPin } from 'lucide-react';

export const LocationSwitcher: React.FC = () => {
  const { activeLocationId, setActiveLocationId, availableLocations, loading } = useLocationContext();

  if (loading || availableLocations.length <= 1) return null;

  return (
    <div className="flex items-center space-x-2">
      <MapPin className="w-4 h-4 text-surface-400" />
      <select
        value={activeLocationId}
        onChange={(e) => setActiveLocationId(e.target.value)}
        className="bg-surface-900 border border-surface-800 rounded-md text-sm py-1 pl-2 pr-8 text-surface-200 focus:ring-primary-500 focus:border-primary-500"
      >
        {availableLocations.map((loc) => (
          <option key={loc.id} value={loc.id}>
            {loc.name}
          </option>
        ))}
      </select>
    </div>
  );
};
