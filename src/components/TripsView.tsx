import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  MapPin,
  Search,
  Trash2,
} from 'lucide-react';
import type { DistanceUnit, TripRecord } from '../types/travel.ts';

interface TripsViewProps {
  trips: TripRecord[];
  loading: boolean;
  error: string | null;
  isSignedIn: boolean;
  distanceUnit: DistanceUnit;
  onSignIn: () => void;
  onOpenTrip: (trip: TripRecord) => void;
  onDuplicateTrip: (trip: TripRecord) => void;
  onDeleteTrip: (tripId: number) => void;
  onStartNewTrip: () => void;
}

export function TripsView({
  trips,
  loading,
  error,
  isSignedIn,
  onSignIn,
  onOpenTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onStartNewTrip,
}: TripsViewProps) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'live' | 'demo'>('all');
  const [pendingDelete, setPendingDelete] = useState<TripRecord | null>(null);

  const filteredTrips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((trip) => {
      if (modeFilter === 'live' && trip.isDemo) return false;
      if (modeFilter === 'demo' && !trip.isDemo) return false;
      if (!q) return true;
      return (
        trip.title.toLowerCase().includes(q) ||
        trip.origin.toLowerCase().includes(q) ||
        trip.destination.toLowerCase().includes(q)
      );
    });
  }, [trips, query, modeFilter]);

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16 text-center">
        <MapPin
          className="w-8 h-8 text-slate-400 mx-auto mb-3"
          aria-hidden="true"
        />
        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          Sign in to save and manage road trips
        </h2>
        <p className="text-sm text-slate-600 mb-6 max-w-md mx-auto">
          Your saved itineraries, conversation history, and stop budgets are
          stored securely in PostgreSQL and tied privately to your account.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            Sign in with Google
          </button>
          <button
            type="button"
            onClick={onStartNewTrip}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Back to Planner
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Saved Trips
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Reopen any itinerary to refine stops with the travel agent or update
            your route.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewTrip}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          Plan new trip
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, origin, or destination"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['all', 'live', 'demo'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setModeFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all' ? 'All Trips' : tab === 'live' ? 'Live Maps' : 'Demo Samples'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-slate-200/60 animate-pulse"
            />
          ))}
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            {trips.length === 0 ? 'No saved trips yet' : 'No matching trips'}
          </h3>
          <p className="text-sm text-slate-600 mb-5">
            {trips.length === 0
              ? 'Generate your first road trip in the Planner and save it here.'
              : 'Try clearing your search or switching the filter tab.'}
          </p>
          <button
            type="button"
            onClick={onStartNewTrip}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Go to Planner
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
          {filteredTrips.map((trip) => (
            <div
              key={trip.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1 tabular-nums">
                  <span>{trip.isDemo ? 'Demo Sample' : 'Live Maps'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{trip.durationDays} days</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">${trip.budgetUsd.toLocaleString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{trip.waypointsJson?.length ?? 0} stops</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 truncate">
                  {trip.title}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5 truncate">
                  {trip.origin} to {trip.destination}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenTrip(trip)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  Open
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateTrip(trip)}
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  title="Duplicate trip"
                  aria-label={`Duplicate ${trip.title}`}
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(trip)}
                  className="p-2 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete trip"
                  aria-label={`Delete ${trip.title}`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-trip-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-6">
            <h3
              id="delete-trip-title"
              className="text-base font-semibold text-slate-900"
            >
              Delete saved trip?
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              This permanently removes <strong>{pendingDelete.title}</strong> and
              its saved chat history from your account.
            </p>
            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTrip(pendingDelete.id);
                  setPendingDelete(null);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800 transition-colors"
              >
                Delete trip
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
