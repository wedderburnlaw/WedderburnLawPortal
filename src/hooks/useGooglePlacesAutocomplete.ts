import React, { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps, parseGooglePlace, ParsedAddress } from '../utils/googleMapsLoader';

interface UseGooglePlacesAutocompleteOptions {
  types?: string[];
  componentRestrictions?: { country: string | string[] };
  onPlaceSelect?: (parsed: ParsedAddress, rawPlace: google.maps.places.PlaceResult) => void;
  disabled?: boolean;
}

export function useGooglePlacesAutocomplete(
  inputRef: React.RefObject<HTMLInputElement | null>,
  options: UseGooglePlacesAutocompleteOptions = {}
) {
  const [isLoaded, setIsLoaded] = useState(false);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const onPlaceSelectRef = useRef(options.onPlaceSelect);

  useEffect(() => {
    onPlaceSelectRef.current = options.onPlaceSelect;
  }, [options.onPlaceSelect]);

  useEffect(() => {
    if (options.disabled) return;

    let isMounted = true;
    let placeChangedListener: google.maps.MapsEventListener | null = null;

    loadGoogleMaps().then((maps) => {
      if (!isMounted || !maps || !inputRef.current) return;
      setIsLoaded(true);

      try {
        const autocomplete = new maps.places.Autocomplete(inputRef.current, {
          types: options.types || ['geocode', 'establishment'],
          componentRestrictions: options.componentRestrictions,
          fields: ['formatted_address', 'geometry', 'name', 'address_components'],
        });

        autocompleteRef.current = autocomplete;

        placeChangedListener = autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place) return;
          const parsed = parseGooglePlace(place);
          if (onPlaceSelectRef.current) {
            onPlaceSelectRef.current(parsed, place);
          }
        });

        // Prevent Enter key in autocomplete dropdown from accidentally submitting parent form
        const handleKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Enter') {
            const pacContainer = document.querySelector('.pac-container');
            const hasVisiblePac = pacContainer && window.getComputedStyle(pacContainer).display !== 'none';
            const pacItemSelected = document.querySelector('.pac-item-selected');
            if (hasVisiblePac && pacItemSelected) {
              // User is selecting an autocomplete item with Enter
              e.preventDefault();
            }
          }
        };

        const inputElem = inputRef.current;
        inputElem.addEventListener('keydown', handleKeyDown);

        return () => {
          inputElem.removeEventListener('keydown', handleKeyDown);
        };
      } catch (err) {
        console.warn('[GoogleMaps] Error initializing Autocomplete:', err);
      }
    });

    return () => {
      isMounted = false;
      if (placeChangedListener) {
        placeChangedListener.remove();
      }
      if (typeof window !== 'undefined' && window.google?.maps?.event && autocompleteRef.current) {
        window.google.maps.event.clearInstanceListeners(autocompleteRef.current);
      }
      autocompleteRef.current = null;
    };
  }, [inputRef, options.disabled, JSON.stringify(options.types), JSON.stringify(options.componentRestrictions)]);

  return { isLoaded, autocomplete: autocompleteRef.current };
}
