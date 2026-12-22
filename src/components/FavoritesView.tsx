import React, { useMemo, useState } from 'react';
import { ExternalLink, Heart, Plus, Search, Trash2 } from 'lucide-react';
import { LivePlaceSearchInput, PlainPlaceInput } from './PlaceSearchInput.tsx';
import type {
  FavoritePlaceRecord,
  SelectedPlacePayload,
  StopCategory,
} from '../types/travel.ts';

interface FavoritesViewProps {
  favorites: FavoritePlaceRecord[];
  loading: boolean;
  error: string | null;
  isSignedIn: boolean;
  liveMapsEnabled: boolean;
  onSignIn: () => void;
  onAddFavorite: (payload: {
    placeId: string;
    name: string;
    googleMapsUri: string;
    address: string;
    category: StopCategory;
    notes: string;
  }) => Promise<void>;
  onDeleteFavorite: (id: number) => void;
}

const CATEGORIES: StopCategory[] = [
  'landmark',
  'scenic',
  'dining',
  'stay',
  'activity',
  'fuel',
];

export function FavoritesView({
  favorites,
  loading,
  error,
  isSignedIn,
  liveMapsEnabled,
  onSignIn,
  onAddFavorite,
  onDeleteFavorite,
}: FavoritesViewProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newPlaceId, setNewPlaceId] = useState('');
  const [newMapsUri, setNewMapsUri] = useState('');
  const [newCategory, setNewCategory] = useState<StopCategory>('landmark');
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return favorites.filter((fav) => {
      if (categoryFilter !== 'all' && fav.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        fav.name.toLowerCase().includes(q) ||
        fav.address.toLowerCase().includes(q) ||
        fav.notes.toLowerCase().includes(q)
      );
    });
  }, [favorites, filterQuery, categoryFilter]);

  const handlePlaceSelect = (place: SelectedPlacePayload) => {
    setNewName(place.name);
    setNewAddress(place.address);
    setNewPlaceId(place.placeId);
    setNewMapsUri(place.googleMapsUri ?? '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await onAddFavorite({
        placeId: newPlaceId,
        name: newName.trim(),
        googleMapsUri: newMapsUri,
        address: newAddress.trim(),
        category: newCategory,
        notes: newNotes.trim(),
      });
      setNewName('');
      setNewAddress('');
      setNewPlaceId('');
      setNewMapsUri('');
      setNewNotes('');
    } finally {
      setSaving(false);
    }
  };

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16 text-center">
        <Heart
          className="w-8 h-8 text-slate-400 mx-auto mb-3"
          aria-hidden="true"
        />
        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          Sign in to bookmark favorite places
        </h2>
        <p className="text-sm text-slate-600 mb-6 max-w-md mx-auto">
          Save scenic overlooks, restaurants, and overnight stays to reuse across
          future road trips.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  const InputComponent = liveMapsEnabled ? LivePlaceSearchInput : PlainPlaceInput;

  return (
    <section className="max-w-6xl mx-auto px-6 py-8">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Favorite Places
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Build a personal library of stops, dining rooms, and scenic viewpoints.
        </p>
      </div>

      {/* Add Favorite Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-6 bg-white border border-slate-200 rounded-xl p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900 mb-4">
          Add a place
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <InputComponent
              id="favorite-place-input"
              label="Place name"
              value={newName}
              onChange={(val) => {
                setNewName(val);
                if (!val) {
                  setNewPlaceId('');
                  setNewMapsUri('');
                }
              }}
              onPlaceSelect={handlePlaceSelect}
              placeholder={
                liveMapsEnabled
                  ? 'Search Google Maps places...'
                  : 'Enter a place name'
              }
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="favorite-category"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Category
            </label>
            <select
              id="favorite-category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as StopCategory)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 capitalize"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="capitalize">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label
              htmlFor="favorite-notes"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Notes
            </label>
            <input
              id="favorite-notes"
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Best at sunset, parking tip..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving || !newName.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save place'}
            </button>
          </div>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter saved places"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {['all', ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 rounded-xl bg-slate-200/60 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            No favorite places saved yet
          </h3>
          <p className="text-sm text-slate-600">
            Save stops directly from the map, grounded agent sources, or the
            form above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((fav) => {
            const mapsUrl =
              fav.googleMapsUri ||
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fav.name)}`;
            return (
              <div
                key={fav.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-slate-500 capitalize mb-1">
                    {fav.category}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    {fav.name}
                  </h3>
                  {fav.address && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {fav.address}
                    </p>
                  )}
                  {fav.notes && (
                    <p className="text-xs text-slate-500 mt-2">{fav.notes}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                  >
                    Open in Maps
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteFavorite(fav.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
