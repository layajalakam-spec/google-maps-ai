import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions.ts';
import type { SelectedPlacePayload } from '../types/travel.ts';

interface PlaceSearchInputBaseProps {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect?: (place: SelectedPlacePayload) => void;
  placeholder?: string;
  label?: string;
  id?: string;
  className?: string;
}

/** Places-API-enabled input (must be rendered inside <APIProvider>). */
export function LivePlaceSearchInput({
  value,
  onChange,
  onPlaceSelect,
  placeholder = 'Search city, landmark, or address',
  label,
  id,
  className = '',
}: PlaceSearchInputBaseProps) {
  const placesLib = useMapsLibrary('places');
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(value, open);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const prediction = suggestion.placePrediction;
      const fallbackText = prediction.text?.text ?? value;

      setPicking(true);
      setOpen(false);
      onChange(fallbackText);

      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'googleMapsURI',
          ],
        });

        const payload: SelectedPlacePayload = {
          placeId: place.id ?? prediction.placeId ?? '',
          name: place.displayName ?? fallbackText,
          address: place.formattedAddress ?? fallbackText,
          lat: place.location?.lat(),
          lng: place.location?.lng(),
          googleMapsUri: place.googleMapsURI ?? undefined,
        };

        onChange(payload.name || payload.address);
        onPlaceSelect?.(payload);
        resetSession();
      } catch (err) {
        console.error('Place detail fetch failed:', err);
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onPlaceSelect?.({
          placeId: prediction.placeId ?? '',
          name: fallbackText,
          address: fallbackText,
        });
      } finally {
        setPicking(false);
      }
    },
    [placesLib, onChange, onPlaceSelect, resetSession, value],
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-600 mb-1"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
        />
        {(isLoading || picking) && (
          <Loader2
            className="w-4 h-4 text-blue-600 animate-spin absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        )}
      </div>

      {open && (error || suggestions.length > 0) && (
        <div className="absolute z-40 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden max-h-64 overflow-y-auto">
          {error ? (
            <div className="p-3 text-xs text-slate-600 flex items-center justify-between gap-2">
              <span>Unable to fetch live suggestions right now.</span>
              <button
                type="button"
                onClick={retry}
                className="text-blue-700 font-medium hover:underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          ) : (
            <ul role="listbox">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                const key = pred.placeId || pred.text?.text || Math.random();
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => void handleSelect(suggestion)}
                      className="w-full text-left px-3 py-2.5 text-sm text-slate-800 hover:bg-slate-50 flex items-start gap-2.5 border-b border-slate-100 last:border-b-0 transition-colors"
                    >
                      <MapPin
                        className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">{pred.text?.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Plain text fallback input when Demo Mode is active or no Maps key is present. */
export function PlainPlaceInput({
  value,
  onChange,
  placeholder = 'Enter city, landmark, or stop',
  label,
  id,
  className = '',
}: PlaceSearchInputBaseProps) {
  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-600 mb-1"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <MapPin
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
        />
      </div>
    </div>
  );
}
