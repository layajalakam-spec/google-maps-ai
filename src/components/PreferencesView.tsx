import React, { useEffect, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import type {
  BudgetTier,
  DistanceUnit,
  TravelPace,
  TravelStyle,
  UserPreferences,
} from '../types/travel.ts';

interface PreferencesViewProps {
  preferences: UserPreferences;
  isSignedIn: boolean;
  saving: boolean;
  error: string | null;
  onSignIn: () => void;
  onSave: (prefs: UserPreferences) => Promise<void>;
}

export function PreferencesView({
  preferences,
  isSignedIn,
  saving,
  error,
  onSignIn,
  onSave,
}: PreferencesViewProps) {
  const [form, setForm] = useState<UserPreferences>(preferences);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm(preferences);
  }, [preferences]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSave(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <section className="max-w-3xl mx-auto px-6 py-8">
      <div className="pb-6 border-b border-slate-200 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Travel Preferences
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Personalize every AI-generated itinerary with your default budget,
            pace, travel style, and routing options.
          </p>
        </div>
        <SlidersHorizontal
          className="w-5 h-5 text-slate-400 shrink-0 mt-1"
          aria-hidden="true"
        />
      </div>

      {!isSignedIn && (
        <div className="mt-6 px-4 py-3.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-blue-900">
            Changes apply to your current session. Sign in with Google to save
            your preferences across devices in PostgreSQL.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            Sign in
          </button>
        </div>
      )}

      {error && (
        <div className="mt-5 px-4 py-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div>
          <label
            htmlFor="pref-home"
            className="block text-sm font-medium text-slate-900 mb-1.5"
          >
            Default starting city
          </label>
          <input
            id="pref-home"
            type="text"
            value={form.homeLocation}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, homeLocation: e.target.value }))
            }
            placeholder="e.g., Bengaluru, India or San Francisco, CA"
            className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="pref-budget"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Budget tier
            </label>
            <select
              id="pref-budget"
              value={form.budgetTier}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  budgetTier: e.target.value as BudgetTier,
                }))
              }
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="budget">Budget-conscious</option>
              <option value="moderate">Moderate comfort</option>
              <option value="luxury">Luxury stays &amp; dining</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-style"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Primary travel style
            </label>
            <select
              id="pref-style"
              value={form.travelStyle}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  travelStyle: e.target.value as TravelStyle,
                }))
              }
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="scenic">Scenic drives &amp; viewpoints</option>
              <option value="foodie">Local food &amp; coffee stops</option>
              <option value="adventure">Outdoor trails &amp; adventure</option>
              <option value="cultural">Heritage, art &amp; culture</option>
              <option value="family">Family-friendly stops</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-pace"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Daily itinerary pace
            </label>
            <select
              id="pref-pace"
              value={form.pace}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  pace: e.target.value as TravelPace,
                }))
              }
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="relaxed">Relaxed (2–3 stops/day)</option>
              <option value="balanced">Balanced (4–5 stops/day)</option>
              <option value="packed">Packed (see as much as possible)</option>
            </select>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-900 mb-1.5">
              Distance units
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(['km', 'mi'] as DistanceUnit[]).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, distanceUnit: unit }))
                  }
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    form.distanceUnit === unit
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {unit === 'km' ? 'Kilometers (km)' : 'Miles (mi)'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="text-sm font-medium text-slate-900">
            Route preferences
          </div>
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.avoidTolls}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, avoidTolls: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Prefer avoiding toll roads when planning routes
          </label>
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.avoidHighways}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  avoidHighways: e.target.checked,
                }))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Favor scenic backroads over major expressways
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="text-xs text-emerald-700 flex items-center gap-1.5 min-h-[20px]">
            {savedNotice && (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Preferences saved
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
        </div>
      </form>
    </section>
  );
}
