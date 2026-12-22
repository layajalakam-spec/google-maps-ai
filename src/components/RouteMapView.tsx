import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Car,
  ExternalLink,
  Footprints,
  Heart,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
} from 'lucide-react';
import type {
  DistanceUnit,
  RouteSummary,
  TravelModeType,
  TripWaypoint,
} from '../types/travel.ts';

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function serializeEndpoint(
  value: string | google.maps.LatLngLiteral | undefined,
): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (value.lat != null && value.lng != null) {
    return `${value.lat},${value.lng}`;
  }
  return '';
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

interface WaypointMarkerProps {
  waypoint: TripWaypoint;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onSaveFavorite: (wp: TripWaypoint) => void;
}

function WaypointMarker({
  waypoint,
  index,
  isSelected,
  onSelect,
  onClose,
  onSaveFavorite,
}: WaypointMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  if (typeof waypoint.lat !== 'number' || typeof waypoint.lng !== 'number') {
    return null;
  }

  const mapsHref =
    waypoint.googleMapsUri ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(waypoint.name)}`;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: waypoint.lat, lng: waypoint.lng }}
        title={`Stop ${index + 1}: ${waypoint.name}`}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? '#0f766e' : '#1d4ed8'}
          borderColor={isSelected ? '#115e59' : '#1e3a8a'}
          glyphColor="#ffffff"
          scale={isSelected ? 1.15 : 1}
        >
          <span className="text-[11px] font-semibold leading-none tabular-nums">
            {index + 1}
          </span>
        </Pin>
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="p-1 text-slate-900">
            <div className="text-[11px] text-slate-500 mb-0.5 tabular-nums">
              Day {waypoint.day} · {waypoint.timeWindow}
            </div>
            <h4 className="font-semibold text-sm leading-snug mb-1">
              {waypoint.name}
            </h4>
            {waypoint.address && (
              <p className="text-xs text-slate-600 mb-1.5">{waypoint.address}</p>
            )}
            {waypoint.notes && (
              <p className="text-xs text-slate-500 mb-2">{waypoint.notes}</p>
            )}
            <div className="flex items-center gap-3 pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onSaveFavorite(waypoint)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                Save
              </button>
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Open in Maps
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface RouteOverlayProps {
  origin: string;
  destination: string;
  travelMode: TravelModeType;
  waypoints: TripWaypoint[];
  onSummaryChange: (summary: RouteSummary | null) => void;
  onStatusChange: (status: { loading: boolean; error: string | null }) => void;
}

function RouteOverlay({
  origin,
  destination,
  travelMode,
  waypoints,
  onSummaryChange,
  onStatusChange,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const onSummaryRef = useRef(onSummaryChange);
  const onStatusRef = useRef(onStatusChange);
  const intermediatesRef = useRef<Array<string | google.maps.LatLngLiteral>>([]);

  useEffect(() => {
    onSummaryRef.current = onSummaryChange;
    onStatusRef.current = onStatusChange;
  });

  // Only include up to 10 verified intermediate stops that differ from origin/destination
  const cleanIntermediates: Array<string | google.maps.LatLngLiteral> = [];
  for (const wp of waypoints.slice(0, 10)) {
    if (typeof wp.lat === 'number' && typeof wp.lng === 'number') {
      cleanIntermediates.push({ lat: wp.lat, lng: wp.lng });
    }
  }
  intermediatesRef.current = cleanIntermediates;

  const originKey = serializeEndpoint(origin);
  const destinationKey = serializeEndpoint(destination);
  const intermediatesKey = cleanIntermediates
    .map(serializeEndpoint)
    .filter(Boolean)
    .join('|');

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current(null);
      onStatusRef.current({ loading: false, error: null });
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${intermediatesKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originKey,
        destination: destinationKey,
        ...(intermediatesKey && intermediatesRef.current.length > 0
          ? {
              intermediates: intermediatesRef.current.map((location) => ({
                location,
              })),
            }
          : {}),
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onStatusRef.current({ loading: true, error: null });

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onStatusRef.current({ loading: false, error: null });

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onSummaryRef.current(null);
          onStatusRef.current({
            loading: false,
            error: 'No route could be computed between those locations.',
          });
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#1d4ed8',
            strokeWeight: 5,
            strokeOpacity: 0.88,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        onSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSummaryRef.current(null);
        onStatusRef.current({
          loading: false,
          error: 'Unable to load route data. Check locations or API quota.',
        });
        console.error('Route computation error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    map,
    routesLib,
    originKey,
    destinationKey,
    intermediatesKey,
    travelMode,
  ]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function formatDistance(meters: number, unit: DistanceUnit): string {
  if (unit === 'mi') {
    return `${(meters / 1609.344).toFixed(1)} mi`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(millis: number): string {
  const totalMinutes = Math.round(millis / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours <= 0) return `${mins} min`;
  return `${hours}h ${mins}m`;
}

interface DemoRouteCanvasProps {
  origin: string;
  destination: string;
  waypoints: TripWaypoint[];
  selectedWaypointId: string | null;
  onSelectWaypoint: (id: string | null) => void;
  onSaveFavorite: (wp: TripWaypoint) => void;
  onSwitchToLive: () => void;
  hasMapsKey: boolean;
}

function DemoRouteCanvas({
  origin,
  destination,
  waypoints,
  selectedWaypointId,
  onSelectWaypoint,
  onSaveFavorite,
  onSwitchToLive,
  hasMapsKey,
}: DemoRouteCanvasProps) {
  const stops = waypoints.length > 0
    ? waypoints
    : [
        ...(origin
          ? [
              {
                id: 'demo-start',
                name: origin,
                day: 1,
                timeWindow: 'Departure',
                category: 'landmark' as const,
                estimatedCostUsd: 0,
              },
            ]
          : []),
        ...(destination
          ? [
              {
                id: 'demo-end',
                name: destination,
                day: 1,
                timeWindow: 'Arrival',
                category: 'landmark' as const,
                estimatedCostUsd: 0,
              },
            ]
          : []),
      ];

  const selectedStop = stops.find((s) => s.id === selectedWaypointId) ?? null;

  return (
    <div className="relative h-full w-full bg-slate-100 overflow-hidden flex flex-col">
      {/* Subtle topographic grid canvas */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="demo-grid"
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#demo-grid)" />
        <path
          d="M 80 420 Q 220 260, 360 300 T 680 180"
          fill="none"
          stroke="rgba(29,78,216,0.18)"
          strokeWidth="3"
          strokeDasharray="8 8"
        />
        <path
          d="M 110 480 Q 300 410, 480 280 T 760 220"
          fill="none"
          stroke="rgba(15,118,110,0.12)"
          strokeWidth="2"
        />
      </svg>

      {/* Top banner inside Demo canvas */}
      <div className="relative z-10 px-5 py-3.5 bg-white/90 backdrop-blur border-b border-slate-200 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-medium text-amber-800">
            Demo Mode route diagram
          </div>
          <p className="text-xs text-slate-600 truncate">
            Interactive schematic preview — not live map tiles or GPS routing.
          </p>
        </div>
        {hasMapsKey && (
          <button
            type="button"
            onClick={onSwitchToLive}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            Switch to Live Map
          </button>
        )}
      </div>

      {/* Interactive route schematic */}
      <div className="relative z-10 flex-1 flex flex-col justify-center p-6 md:p-10 overflow-y-auto">
        {stops.length === 0 ? (
          <div className="text-center max-w-sm mx-auto">
            <Navigation
              className="w-8 h-8 text-slate-400 mx-auto mb-3"
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              No route selected yet
            </h3>
            <p className="text-xs text-slate-600">
              Choose a sample road trip route or add an origin and destination to
              visualize the itinerary legs.
            </p>
          </div>
        ) : (
          <div className="max-w-lg w-full mx-auto bg-white/95 border border-slate-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
                <RouteIcon
                  className="w-4 h-4 text-blue-700 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {origin || 'Origin'} to {destination || 'Destination'}
                </span>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                {stops.length} stops
              </span>
            </div>

            <ol className="space-y-3">
              {stops.map((stop, idx) => {
                const active = selectedWaypointId === stop.id;
                return (
                  <li key={stop.id} className="relative flex items-start gap-3">
                    {idx < stops.length - 1 && (
                      <span
                        className="absolute left-[13px] top-7 bottom-[-14px] w-px bg-blue-200"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onSelectWaypoint(active ? null : stop.id)
                      }
                      className={`w-7 h-7 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center shrink-0 transition-colors ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      {idx + 1}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectWaypoint(active ? null : stop.id)
                      }
                      className={`flex-1 text-left rounded-lg px-3 py-2 border transition-colors ${
                        active
                          ? 'bg-slate-50 border-teal-300'
                          : 'bg-white border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {stop.name}
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums shrink-0">
                          Day {stop.day}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {stop.timeWindow} · {stop.category}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {selectedStop && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate">
                    {selectedStop.name}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {selectedStop.notes || 'Sample itinerary stop'}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSaveFavorite(selectedStop)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                  >
                    <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                    Save
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedStop.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Maps
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface RouteMapViewProps {
  demoMode: boolean;
  hasMapsKey: boolean;
  origin: string;
  destination: string;
  travelMode: TravelModeType;
  distanceUnit: DistanceUnit;
  waypoints: TripWaypoint[];
  selectedWaypointId: string | null;
  onSelectWaypoint: (id: string | null) => void;
  onTravelModeChange: (mode: TravelModeType) => void;
  onSaveFavorite: (wp: TripWaypoint) => void;
  onSwitchToLive: () => void;
}

export function RouteMapView({
  demoMode,
  hasMapsKey,
  origin,
  destination,
  travelMode,
  distanceUnit,
  waypoints,
  selectedWaypointId,
  onSelectWaypoint,
  onTravelModeChange,
  onSaveFavorite,
  onSwitchToLive,
}: RouteMapViewProps) {
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeStatus, setRouteStatus] = useState<{
    loading: boolean;
    error: string | null;
  }>({ loading: false, error: null });

  if (demoMode || !hasMapsKey) {
    return (
      <DemoRouteCanvas
        origin={origin}
        destination={destination}
        waypoints={waypoints}
        selectedWaypointId={selectedWaypointId}
        onSelectWaypoint={onSelectWaypoint}
        onSaveFavorite={onSaveFavorite}
        onSwitchToLive={onSwitchToLive}
        hasMapsKey={hasMapsKey}
      />
    );
  }

  return (
    <div className="relative h-full w-full min-h-[460px]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: 36.7783, lng: -119.4179 }}
        defaultZoom={6}
        gestureHandling="greedy"
        fullscreenControl={false}
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <RouteOverlay
          origin={origin}
          destination={destination}
          travelMode={travelMode}
          waypoints={waypoints}
          onSummaryChange={setRouteSummary}
          onStatusChange={setRouteStatus}
        />

        {waypoints.map((wp, idx) => (
          <WaypointMarker
            key={wp.id}
            waypoint={wp}
            index={idx}
            isSelected={selectedWaypointId === wp.id}
            onSelect={() => onSelectWaypoint(wp.id)}
            onClose={() => onSelectWaypoint(null)}
            onSaveFavorite={onSaveFavorite}
          />
        ))}
      </GoogleMap>

      {/* Floating Route Controls & Summary Strip */}
      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 p-1 bg-white/95 backdrop-blur border border-slate-200 rounded-lg shadow-sm">
          <button
            type="button"
            onClick={() => onTravelModeChange('DRIVING')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              travelMode === 'DRIVING'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Car className="w-3.5 h-3.5" aria-hidden="true" />
            Drive
          </button>
          <button
            type="button"
            onClick={() => onTravelModeChange('WALKING')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              travelMode === 'WALKING'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
            Walk
          </button>
        </div>

        {(routeStatus.loading || routeStatus.error || routeSummary) && (
          <div className="pointer-events-auto bg-white/95 backdrop-blur border border-slate-200 rounded-lg px-3.5 py-2 shadow-sm text-xs">
            {routeStatus.loading ? (
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                Calculating route...
              </span>
            ) : routeStatus.error ? (
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {routeStatus.error}
              </span>
            ) : (
              routeSummary && (
                <div className="flex items-center gap-3 font-mono tabular-nums text-slate-900">
                  <span className="font-medium">
                    {formatDistance(routeSummary.distanceMeters, distanceUnit)}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>{formatDuration(routeSummary.durationMillis)}</span>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
