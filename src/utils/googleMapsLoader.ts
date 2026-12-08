/**
 * Google Maps Places API Singleton Loader & Address Parser
 */

export interface ParsedAddress {
  fullAddress: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  lat?: number;
  lng?: number;
  name?: string;
}

let googleMapsPromise: Promise<typeof google.maps | null> | null = null;

export function getGoogleMapsApiKey(): string {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY) {
    return (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY;
  }
  if (typeof process !== 'undefined' && process.env?.VITE_GOOGLE_MAPS_API_KEY) {
    return process.env.VITE_GOOGLE_MAPS_API_KEY;
  }
  return '';
}

/**
 * Loads the Google Maps JavaScript API with the Places library.
 * Safe to call multiple times; returns the same singleton Promise.
 */
export function loadGoogleMaps(): Promise<typeof google.maps | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  // Already loaded
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }

  if (googleMapsPromise) {
    return googleMapsPromise;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    console.warn('[GoogleMaps] VITE_GOOGLE_MAPS_API_KEY is not configured in environment variables.');
    return Promise.resolve(null);
  }

  googleMapsPromise = new Promise((resolve) => {
    // Check if script tag is already in DOM
    const existingScript = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if (window.google?.maps?.places) {
          resolve(window.google.maps);
        } else {
          resolve(null);
        }
      });
      existingScript.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (window.google?.maps?.places) {
        resolve(window.google.maps);
      } else {
        resolve(null);
      }
    };

    script.onerror = (err) => {
      console.warn('[GoogleMaps] Failed to load Google Maps script:', err);
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return googleMapsPromise;
}

/**
 * Extracts normalized address fields (street, city, state, zip) from a Google Place result.
 */
export function parseGooglePlace(place: google.maps.places.PlaceResult): ParsedAddress {
  let streetNumber = '';
  let route = '';
  let city = '';
  let state = '';
  let zip = '';
  let country = '';

  if (place.address_components) {
    for (const component of place.address_components) {
      const types = component.types;
      if (types.includes('street_number')) {
        streetNumber = component.long_name || component.short_name;
      } else if (types.includes('route')) {
        route = component.long_name || component.short_name;
      } else if (types.includes('locality')) {
        city = component.long_name;
      } else if (types.includes('sublocality_level_1') && !city) {
        city = component.long_name;
      } else if (types.includes('postal_town') && !city) {
        city = component.long_name;
      } else if (types.includes('administrative_area_level_1')) {
        state = component.short_name || component.long_name;
      } else if (types.includes('postal_code')) {
        zip = component.long_name || component.short_name;
      } else if (types.includes('country')) {
        country = component.short_name || component.long_name;
      }
    }
  }

  const street = [streetNumber, route].filter(Boolean).join(' ').trim();
  const fullAddress = place.formatted_address || (place.name ? `${place.name}, ${street}` : street) || '';

  const lat = place.geometry?.location ? place.geometry.location.lat() : undefined;
  const lng = place.geometry?.location ? place.geometry.location.lng() : undefined;

  return {
    fullAddress,
    street: street || (place.name && !place.formatted_address ? place.name : ''),
    city,
    state,
    zip,
    country,
    lat,
    lng,
    name: place.name,
  };
}
