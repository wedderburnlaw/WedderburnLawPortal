import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import { MapPin, Search } from 'lucide-react';
import { useGooglePlacesAutocomplete } from '../../hooks/useGooglePlacesAutocomplete';
import { ParsedAddress } from '../../utils/googleMapsLoader';

export interface AddressAutocompleteInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onSelect'> {
  onAddressSelect?: (parsed: ParsedAddress, rawPlace: google.maps.places.PlaceResult) => void;
  showIcon?: boolean;
  icon?: React.ReactNode;
  iconClassName?: string;
  wrapperClassName?: string;
  types?: string[];
  countryRestrictions?: string | string[];
}

export const AddressAutocompleteInput = forwardRef<HTMLInputElement, AddressAutocompleteInputProps>(function AddressAutocompleteInput(
  {
    onAddressSelect,
    showIcon = true,
    icon,
    iconClassName = 'text-surface-500',
    wrapperClassName = 'relative w-full',
    className,
    placeholder = 'Search address or venue...',
    types = ['geocode', 'establishment'],
    countryRestrictions,
    value,
    onChange,
    disabled,
    ...props
  },
  forwardedRef
) {
  const internalInputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(forwardedRef, () => internalInputRef.current as HTMLInputElement);

  const { isLoaded } = useGooglePlacesAutocomplete(internalInputRef, {
    types,
    componentRestrictions: countryRestrictions ? { country: countryRestrictions } : undefined,
    disabled,
    onPlaceSelect: (parsed, rawPlace) => {
      // If parent supplied standard onChange, synthesize event with fullAddress
      if (onChange) {
        const syntheticEvent = {
          target: { value: parsed.fullAddress },
          currentTarget: { value: parsed.fullAddress },
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(syntheticEvent);
      }
      if (onAddressSelect) {
        onAddressSelect(parsed, rawPlace);
      }
    },
  });

  return (
    <div className={wrapperClassName}>
      {showIcon && (
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
          {icon || <MapPin className={`w-4 h-4 ${iconClassName}`} />}
        </div>
      )}
      <input
        ref={internalInputRef}
        type="text"
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        className={`${showIcon ? 'pl-10 pr-4' : 'px-4'} ${className || ''}`}
        autoComplete="off"
        {...props}
      />
    </div>
  );
});
