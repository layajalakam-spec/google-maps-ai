import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Heart,
  Loader2,
  LocateFixed,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DemoShowcase } from './components/DemoShowcase.tsx';
import { FavoritesView } from './components/FavoritesView.tsx';
import { MarkdownItinerary } from './components/MarkdownItinerary.tsx';
import {
  LivePlaceSearchInput,
  PlainPlaceInput,
} from './components/PlaceSearchInput.tsx';
import { PreferencesView } from './components/PreferencesView.tsx';
import { RouteMapView } from './components/RouteMapView.tsx';
import { TripsView } from './components/TripsView.tsx';
import type { DemoRouteTemplate } from './lib/demo-data.ts';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  AppView,
  ChatMessage,
  FavoritePlaceRecord,
  GroundedPlace,
  SelectedPlacePayload,
  StopCategory,
  StructuredPlanResponse,
  TravelModeType,
  TripRecord,
  TripWaypoint,
  UserPreferences,
} from './types/travel.ts';

const MAPS_API_KEY = (
  import.meta.env['VITE_GOOGLE_MAPS_API_KEY'] as string | undefined
)?.trim() ?? '';

const DEFAULT_PREFERENCES: UserPreferences = {
  homeLocation: '',
  budgetTier: 'moderate',
  travelStyle: 'scenic',
  pace: 'balanced',
  distanceUnit: 'km',
  avoidTolls: false,
  avoidHighways: false,
};

const QUICK_REFINEMENTS = [
  'Make it more budget-friendly',
  'Add scenic viewpoints along the route',
  'Suggest authentic local food stops',
  'Keep daily driving under 3 hours',
];

function createLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface WorkspaceShellProps {
  hasMapsKey: boolean;
}

function WorkspaceShell({ hasMapsKey }: WorkspaceShellProps) {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [view, setView] = useState<AppView>('planner');
  const [demoMode, setDemoMode] = useState(!hasMapsKey);
  const [showShowcase, setShowShowcase] = useState(true);
  const [plannerTab, setPlannerTab] = useState<'chat' | 'itinerary'>('chat');

  // Auth state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMenuOpen, setAuthMenuOpen] = useState(false);

  // Persisted data
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefError, setPrefError] = useState<string | null>(null);

  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsError, setTripsError] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<FavoritePlaceRecord[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState<string | null>(null);

  // Active trip draft state
  const [activeTripId, setActiveTripId] = useState<number | null>(null);
  const [tripTitle, setTripTitle] = useState('Untitled Road Trip');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [durationDays, setDurationDays] = useState(3);
  const [budgetUsd, setBudgetUsd] = useState(900);
  const [travelMode, setTravelMode] = useState<TravelModeType>('DRIVING');
  const [isDemoTrip, setIsDemoTrip] = useState(false);
  const [summaryMarkdown, setSummaryMarkdown] = useState('');
  const [groundedPlaces, setGroundedPlaces] = useState<GroundedPlace[]>([]);
  const [waypoints, setWaypoints] = useState<TripWaypoint[]>([]);
  const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(
    null,
  );

  // Custom stop adder inside Itinerary tab
  const [customStopName, setCustomStopName] = useState('');
  const [customStopPlace, setCustomStopPlace] =
    useState<SelectedPlacePayload | null>(null);
  const [customStopDay, setCustomStopDay] = useState(1);

  // Conversational Agent state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);

  // Saving & UI notifications
  const [savingTrip, setSavingTrip] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'error';
  } | null>(null);

  const promptRef = useRef<HTMLTextAreaElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const authMenuRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'error' = 'info') => {
      setToast({ text, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 3600);
    },
    [],
  );

  // Listen for Maps quota / auth failures
  useEffect(() => {
    const handleQuota = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Close auth dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        authMenuRef.current &&
        !authMenuRef.current.contains(e.target as Node)
      ) {
        setAuthMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Scroll chat to newest message
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, agentLoading]);

  // Load user profile, trips, favorites, preferences from PostgreSQL
  const loadAccountData = useCallback(async () => {
    setTripsLoading(true);
    setFavoritesLoading(true);
    setTripsError(null);
    setFavoritesError(null);
    try {
      const [meRes, tripsRes, favsRes] = await Promise.all([
        authFetch('/api/me'),
        authFetch('/api/trips'),
        authFetch('/api/favorites'),
      ]);

      if (meRes.ok) {
        const meData = (await meRes.json()) as { preferences?: UserPreferences };
        if (meData.preferences) {
          setPreferences({
            homeLocation: meData.preferences.homeLocation ?? '',
            budgetTier: meData.preferences.budgetTier ?? 'moderate',
            travelStyle: meData.preferences.travelStyle ?? 'scenic',
            pace: meData.preferences.pace ?? 'balanced',
            distanceUnit: meData.preferences.distanceUnit ?? 'km',
            avoidTolls: Boolean(meData.preferences.avoidTolls),
            avoidHighways: Boolean(meData.preferences.avoidHighways),
          });
        }
      }

      if (tripsRes.ok) {
        const tripsData = (await tripsRes.json()) as { trips?: TripRecord[] };
        setTrips(tripsData.trips ?? []);
      } else {
        setTripsError('Could not load saved trips.');
      }

      if (favsRes.ok) {
        const favsData = (await favsRes.json()) as {
          favorites?: FavoritePlaceRecord[];
        };
        setFavorites(favsData.favorites ?? []);
      } else {
        setFavoritesError('Could not load favorite places.');
      }
    } catch (err) {
      console.error('Failed to sync account data:', err);
      setTripsError('Unable to reach the server to load your saved data.');
    } finally {
      setTripsLoading(false);
      setFavoritesLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void loadAccountData();
      } else {
        setTrips([]);
        setFavorites([]);
        setActiveTripId(null);
      }
    });
    return () => unsubscribe();
  }, [loadAccountData]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google.');
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast('Sign-in was cancelled or failed.', 'error');
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    setAuthMenuOpen(false);
    await logOut();
    showToast('Signed out.');
  }, [showToast]);

  const liveMapsEnabled = hasMapsKey && !demoMode && !quotaExceeded;

  const estimatedStopTotal = useMemo(
    () =>
      waypoints.reduce(
        (sum, stop) => sum + (Number.isFinite(stop.estimatedCostUsd) ? stop.estimatedCostUsd : 0),
        0,
      ),
    [waypoints],
  );

  const groupedWaypoints = useMemo(() => {
    const groups: Record<number, TripWaypoint[]> = {};
    for (const wp of waypoints) {
      const dayKey = wp.day || 1;
      if (!groups[dayKey]) groups[dayKey] = [];
      groups[dayKey].push(wp);
    }
    return Object.keys(groups)
      .map(Number)
      .sort((a, b) => a - b)
      .map((day) => ({ day, items: groups[day] }));
  }, [waypoints]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported in this browser.', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
        showToast('Current location enabled for nearby recommendations.');
      },
      () => {
        setLocating(false);
        showToast('Location permission was declined.', 'error');
      },
      { timeout: 8000 },
    );
  };

  const handleLoadDemoTemplate = (template: DemoRouteTemplate) => {
    setActiveTripId(null);
    setTripTitle(template.title);
    setOrigin(template.origin);
    setDestination(template.destination);
    setDurationDays(template.durationDays);
    setBudgetUsd(template.budgetUsd);
    setTravelMode(template.travelMode);
    setSummaryMarkdown(template.summaryMarkdown);
    setGroundedPlaces(template.groundedPlaces);
    setWaypoints(template.waypoints);
    setSelectedWaypointId(template.waypoints[0]?.id ?? null);
    setIsDemoTrip(true);
    setShowShowcase(false);
    setDemoMode(true);
    setPlannerTab('itinerary');
    setAgentError(null);
    setMessages([
      {
        id: createLocalId('msg'),
        role: 'assistant',
        content: template.summaryMarkdown,
        groundedPlaces: template.groundedPlaces,
        createdAt: new Date().toISOString(),
      },
    ]);
    setView('planner');
    showToast(`Loaded Demo Mode sample: ${template.title}`);
  };

  const handleResetPlanner = () => {
    setActiveTripId(null);
    setTripTitle('Untitled Road Trip');
    setOrigin('');
    setDestination('');
    setDurationDays(3);
    setBudgetUsd(900);
    setTravelMode('DRIVING');
    setIsDemoTrip(false);
    setSummaryMarkdown('');
    setGroundedPlaces([]);
    setWaypoints([]);
    setSelectedWaypointId(null);
    setMessages([]);
    setAgentError(null);
    setPromptInput('');
    setShowShowcase(true);
  };

  const handleRunAgent = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? promptInput).trim();
    if (!text) return;

    if (demoMode) {
      showToast(
        'Switch to Live Maps to generate real-time itineraries with Gemini and Google Maps grounding.',
      );
      return;
    }

    setAgentError(null);
    setAgentLoading(true);
    setShowShowcase(false);
    setPlannerTab('chat');
    if (!overridePrompt) setPromptInput('');

    const userMessage: ChatMessage = {
      id: createLocalId('user'),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMessage].slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMessage]);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authUser) {
        const token = await authUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/agent/plan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: text,
          origin: origin.trim() || undefined,
          destination: destination.trim() || undefined,
          durationDays,
          budgetUsd,
          latitude: userCoords?.lat,
          longitude: userCoords?.lng,
          conversationHistory: nextHistory,
          preferences,
          tripId: activeTripId ?? undefined,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        markdown?: string;
        groundedPlaces?: GroundedPlace[];
        structured?: StructuredPlanResponse | null;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Unable to generate itinerary right now.');
      }

      const markdown = data.markdown ?? '';
      const places = data.groundedPlaces ?? [];

      const assistantMessage: ChatMessage = {
        id: createLocalId('assistant'),
        role: 'assistant',
        content: markdown,
        groundedPlaces: places,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (markdown) setSummaryMarkdown(markdown);
      if (places.length > 0) setGroundedPlaces(places);
      setIsDemoTrip(false);

      if (data.structured) {
        const st = data.structured;
        if (st.title) setTripTitle(st.title);
        if (!origin.trim() && st.origin) setOrigin(st.origin);
        if (!destination.trim() && st.destination) {
          setDestination(st.destination);
        }
        if (st.durationDays) setDurationDays(st.durationDays);
        if (st.estimatedBudgetUsd) setBudgetUsd(st.estimatedBudgetUsd);

        if (Array.isArray(st.stops) && st.stops.length > 0) {
          const nextWaypoints: TripWaypoint[] = st.stops.map((stop, idx) => ({
            id: createLocalId(`wp-${idx}`),
            name: stop.name,
            day: Math.max(1, stop.day || 1),
            timeWindow: stop.timeWindow || 'Morning',
            category: stop.category || 'landmark',
            estimatedCostUsd: Number(stop.estimatedCostUsd) || 0,
            notes: stop.notes || '',
          }));
          setWaypoints(nextWaypoints);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to contact the travel planning agent.';
      setAgentError(msg);
    } finally {
      setAgentLoading(false);
    }
  };

  const handleSaveTrip = async () => {
    if (!authUser) {
      showToast('Please sign in with Google to save trips.');
      void handleSignIn();
      return;
    }

    const effectiveOrigin = origin.trim() || waypoints[0]?.name || '';
    const effectiveDest =
      destination.trim() ||
      waypoints[waypoints.length - 1]?.name ||
      effectiveOrigin;

    if (!effectiveOrigin || !effectiveDest) {
      showToast('Add an origin and destination before saving.', 'error');
      return;
    }

    setSavingTrip(true);
    try {
      const payload = {
        title: tripTitle.trim() || `${effectiveOrigin} to ${effectiveDest}`,
        origin: effectiveOrigin,
        destination: effectiveDest,
        durationDays,
        budgetUsd,
        travelMode,
        summaryMarkdown,
        groundedPlacesJson: groundedPlaces,
        waypointsJson: waypoints,
        isDemo: demoMode || isDemoTrip,
      };

      const res = activeTripId
        ? await authFetch(`/api/trips/${activeTripId}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await authFetch('/api/trips', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      const data = (await res.json()) as { trip?: TripRecord; error?: string };
      if (!res.ok || !data.trip) {
        throw new Error(data.error || 'Failed to save trip.');
      }

      setActiveTripId(data.trip.id);
      setTrips((prev) => {
        const exists = prev.some((t) => t.id === data.trip!.id);
        return exists
          ? prev.map((t) => (t.id === data.trip!.id ? data.trip! : t))
          : [data.trip!, ...prev];
      });
      showToast(activeTripId ? 'Trip updated.' : 'Trip saved to your account.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save trip.',
        'error',
      );
    } finally {
      setSavingTrip(false);
    }
  };

  const handleOpenSavedTrip = async (trip: TripRecord) => {
    setActiveTripId(trip.id);
    setTripTitle(trip.title);
    setOrigin(trip.origin);
    setDestination(trip.destination);
    setDurationDays(trip.durationDays);
    setBudgetUsd(trip.budgetUsd);
    setTravelMode(trip.travelMode === 'WALKING' ? 'WALKING' : 'DRIVING');
    setSummaryMarkdown(trip.summaryMarkdown);
    setGroundedPlaces(trip.groundedPlacesJson ?? []);
    setWaypoints(trip.waypointsJson ?? []);
    setIsDemoTrip(trip.isDemo);
    setDemoMode(trip.isDemo || !hasMapsKey);
    setShowShowcase(false);
    setPlannerTab('itinerary');
    setView('planner');

    if (authUser) {
      try {
        const res = await authFetch(`/api/trips/${trip.id}`);
        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{
              id: number;
              role: 'user' | 'assistant';
              content: string;
              groundedPlacesJson: GroundedPlace[];
              createdAt: string;
            }>;
          };
          if (data.messages && data.messages.length > 0) {
            setMessages(
              data.messages.map((m) => ({
                id: String(m.id),
                role: m.role,
                content: m.content,
                groundedPlaces: m.groundedPlacesJson,
                createdAt: m.createdAt,
              })),
            );
          } else if (trip.summaryMarkdown) {
            setMessages([
              {
                id: createLocalId('summary'),
                role: 'assistant',
                content: trip.summaryMarkdown,
                groundedPlaces: trip.groundedPlacesJson,
                createdAt: trip.updatedAt,
              },
            ]);
          }
        }
      } catch {
        // Keep trip summary visible
      }
    }
  };

  const handleDuplicateTrip = async (trip: TripRecord) => {
    if (!authUser) return;
    try {
      const res = await authFetch('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          title: `${trip.title} (Copy)`,
          origin: trip.origin,
          destination: trip.destination,
          durationDays: trip.durationDays,
          budgetUsd: trip.budgetUsd,
          travelMode:
            trip.travelMode === 'WALKING' ? 'WALKING' : 'DRIVING',
          summaryMarkdown: trip.summaryMarkdown,
          groundedPlacesJson: trip.groundedPlacesJson ?? [],
          waypointsJson: trip.waypointsJson ?? [],
          isDemo: trip.isDemo,
        }),
      });
      const data = (await res.json()) as { trip?: TripRecord; error?: string };
      if (!res.ok || !data.trip) throw new Error(data.error);
      setTrips((prev) => [data.trip!, ...prev]);
      showToast('Trip duplicated.');
    } catch {
      showToast('Failed to duplicate trip.', 'error');
    }
  };

  const handleDeleteTrip = async (tripId: number) => {
    if (!authUser) return;
    try {
      const res = await authFetch(`/api/trips/${tripId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      if (activeTripId === tripId) {
        setActiveTripId(null);
      }
      showToast('Trip deleted.');
    } catch {
      showToast('Could not delete trip.', 'error');
    }
  };

  const handleAddFavorite = useCallback(
    async (payload: {
      placeId: string;
      name: string;
      googleMapsUri: string;
      address: string;
      category: StopCategory;
      notes: string;
    }) => {
      if (!authUser) {
        showToast('Sign in with Google to save favorite places.');
        void handleSignIn();
        return;
      }
      try {
        const res = await authFetch('/api/favorites', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          favorite?: FavoritePlaceRecord;
          error?: string;
        };
        if (!res.ok || !data.favorite) throw new Error(data.error);
        setFavorites((prev) => [data.favorite!, ...prev]);
        showToast(`Saved ${payload.name} to Favorites.`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to save favorite.',
          'error',
        );
      }
    },
    [authUser, handleSignIn, showToast],
  );

  const handleDeleteFavorite = async (id: number) => {
    try {
      const res = await authFetch(`/api/favorites/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Remove failed');
      setFavorites((prev) => prev.filter((f) => f.id !== id));
      showToast('Removed from Favorites.');
    } catch {
      showToast('Could not remove favorite place.', 'error');
    }
  };

  const handleSavePreferences = async (next: UserPreferences) => {
    setPreferences(next);
    setPrefError(null);
    if (!authUser) {
      showToast('Preferences applied for this session.');
      return;
    }
    setPrefSaving(true);
    try {
      const res = await authFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error('Failed to save preferences.');
      showToast('Preferences saved.');
    } catch (err) {
      setPrefError(
        err instanceof Error ? err.message : 'Could not save preferences.',
      );
    } finally {
      setPrefSaving(false);
    }
  };

  const handleAddCustomStop = () => {
    const name = customStopPlace?.name || customStopName.trim();
    if (!name) return;

    const newStop: TripWaypoint = {
      id: createLocalId('stop'),
      name,
      day: Math.max(1, Math.min(durationDays, customStopDay)),
      timeWindow: 'Flexible',
      category: 'landmark',
      estimatedCostUsd: 0,
      notes: customStopPlace?.address || '',
      placeId: customStopPlace?.placeId,
      address: customStopPlace?.address,
      lat: customStopPlace?.lat,
      lng: customStopPlace?.lng,
      googleMapsUri: customStopPlace?.googleMapsUri,
    };

    setWaypoints((prev) => [...prev, newStop]);
    setCustomStopName('');
    setCustomStopPlace(null);
    setSelectedWaypointId(newStop.id);
    showToast(`Added ${name} to Day ${newStop.day}.`);
  };

  const moveWaypoint = (id: string, delta: -1 | 1) => {
    setWaypoints((prev) => {
      const idx = prev.findIndex((w) => w.id === id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeWaypoint = (id: string) => {
    setWaypoints((prev) => prev.filter((w) => w.id !== id));
    if (selectedWaypointId === id) setSelectedWaypointId(null);
  };

  const SearchInputComponent = liveMapsEnabled
    ? LivePlaceSearchInput
    : PlainPlaceInput;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Required Case A Demo Key Quota Notice */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
          <a
            href="#planner"
            onClick={(e) => {
              e.preventDefault();
              setView('planner');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Google Maps AI
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {(
              [
                ['planner', 'Planner'],
                ['trips', 'Saved Trips'],
                ['favorites', 'Favorites'],
                ['preferences', 'Preferences'],
              ] as Array<[AppView, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  view === key
                    ? 'text-slate-900 border-blue-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0" ref={authMenuRef}>
            {!authReady ? (
              <div className="h-9 w-20 rounded-lg bg-slate-100 animate-pulse" />
            ) : authUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAuthMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[180px]"
                >
                  <span className="truncate">
                    {authUser.displayName || authUser.email}
                  </span>
                </button>
                {authMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <div className="text-xs font-medium text-slate-900 truncate">
                        {authUser.displayName || 'Traveler'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {authUser.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden flex items-center gap-4 px-5 pb-2.5 overflow-x-auto text-xs font-medium border-t border-slate-100 pt-2">
          {(
            [
              ['planner', 'Planner'],
              ['trips', 'Saved Trips'],
              ['favorites', 'Favorites'],
              ['preferences', 'Preferences'],
            ] as Array<[AppView, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                view === key
                  ? 'text-slate-900 border-blue-700'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'planner' && (
          <div className="max-w-[1440px] mx-auto px-5 py-6 space-y-5">
            {showShowcase && (
              <DemoShowcase
                onSelectTemplate={handleLoadDemoTemplate}
                onFocusPlanner={() => {
                  setShowShowcase(false);
                  window.setTimeout(() => promptRef.current?.focus(), 60);
                }}
              />
            )}

            {/* Workspace Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="text"
                    value={tripTitle}
                    onChange={(e) => setTripTitle(e.target.value)}
                    aria-label="Trip title"
                    className="text-base font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none rounded-md px-2 py-1 min-w-0 max-w-sm truncate"
                  />
                  {activeTripId && (
                    <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                      Saved
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setDemoMode(false)}
                      disabled={!hasMapsKey || quotaExceeded}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        !demoMode && hasMapsKey && !quotaExceeded
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Live Maps
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoMode(true)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        demoMode || !hasMapsKey || quotaExceeded
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Demo Mode
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowShowcase((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    {showShowcase ? 'Hide samples' : 'Samples'}
                  </button>

                  <button
                    type="button"
                    onClick={handleResetPlanner}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSaveTrip()}
                    disabled={savingTrip}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {savingTrip
                      ? 'Saving...'
                      : activeTripId
                        ? 'Update trip'
                        : 'Save trip'}
                  </button>
                </div>
              </div>

              {(demoMode || !hasMapsKey) && (
                <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Demo Mode active:</strong> Displaying sample road
                    trip templates and a schematic route preview rather than
                    live Google Maps API data.
                  </span>
                  {hasMapsKey && !quotaExceeded && (
                    <button
                      type="button"
                      onClick={() => setDemoMode(false)}
                      className="font-semibold underline hover:text-amber-950 whitespace-nowrap"
                    >
                      Enable Live Maps
                    </button>
                  )}
                </div>
              )}

              {/* Trip Parameters Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-4">
                  <SearchInputComponent
                    id="origin-input"
                    label="Origin"
                    value={origin}
                    onChange={setOrigin}
                    onPlaceSelect={(place) => setOrigin(place.name)}
                    placeholder="Starting city or address"
                  />
                </div>
                <div className="lg:col-span-4">
                  <SearchInputComponent
                    id="destination-input"
                    label="Destination"
                    value={destination}
                    onChange={setDestination}
                    onPlaceSelect={(place) => setDestination(place.name)}
                    placeholder="Destination city or landmark"
                  />
                </div>
                <div className="lg:col-span-1">
                  <label
                    htmlFor="days-input"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Days
                  </label>
                  <input
                    id="days-input"
                    type="number"
                    min={1}
                    max={21}
                    value={durationDays}
                    onChange={(e) =>
                      setDurationDays(
                        Math.max(1, Math.min(21, Number(e.target.value) || 1)),
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label
                    htmlFor="budget-input"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Budget (USD)
                  </label>
                  <input
                    id="budget-input"
                    type="number"
                    min={0}
                    step={50}
                    value={budgetUsd}
                    onChange={(e) =>
                      setBudgetUsd(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div className="lg:col-span-1">
                  <button
                    type="button"
                    onClick={handleUseLocation}
                    disabled={locating}
                    title="Share current location for nearby Maps recommendations"
                    aria-label="Use my location"
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap ${
                      userCoords
                        ? 'bg-teal-50 border-teal-300 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LocateFixed className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span className="lg:hidden">Location</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Split-Pane Planner Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Pane: Agent Chat & Structured Itinerary */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[580px] lg:h-[calc(100vh-210px)] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPlannerTab('chat')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        plannerTab === 'chat'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Agent Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlannerTab('itinerary')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                        plannerTab === 'itinerary'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Itinerary ({waypoints.length})
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-500 font-mono tabular-nums whitespace-nowrap">
                    Est. ${estimatedStopTotal.toLocaleString()}
                  </div>
                </div>

                {plannerTab === 'chat' ? (
                  <>
                    <div
                      ref={chatScrollRef}
                      className="flex-1 overflow-y-auto p-4 space-y-4"
                    >
                      {messages.length === 0 ? (
                        <div className="h-full flex flex-col justify-center items-center text-center px-4 py-8">
                          <h3 className="text-base font-semibold text-slate-900 mb-1">
                            Describe your road trip
                          </h3>
                          <p className="text-xs text-slate-600 max-w-sm leading-relaxed mb-5">
                            Ask for scenic stops, restaurants, day-by-day plans,
                            or budget adjustments. Responses in Live Mode are
                            grounded directly in Google Maps.
                          </p>
                          <div className="flex flex-wrap justify-center gap-2 max-w-sm">
                            {[
                              'Plan a 3-day scenic road trip from Bengaluru to Coorg on a moderate budget',
                              'Plan a 2-day coastal drive from San Francisco to Big Sur with great cafes',
                            ].map((starter) => (
                              <button
                                key={starter}
                                type="button"
                                onClick={() => setPromptInput(starter)}
                                className="text-left text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 transition-colors"
                              >
                                {starter}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={
                              msg.role === 'user'
                                ? 'ml-8 bg-blue-700 text-white rounded-xl px-4 py-2.5 text-sm leading-relaxed'
                                : 'mr-2 bg-white border border-slate-200 rounded-xl p-4'
                            }
                          >
                            {msg.role === 'user' ? (
                              <p>{msg.content}</p>
                            ) : (
                              <MarkdownItinerary
                                markdown={msg.content}
                                groundedPlaces={msg.groundedPlaces}
                                onQuickSavePlace={(place) =>
                                  void handleAddFavorite({
                                    placeId: '',
                                    name: place.name,
                                    googleMapsUri: place.url,
                                    address: '',
                                    category: 'landmark',
                                    notes:
                                      place.reviewSnippets?.[0]?.slice(0, 200) ??
                                      '',
                                  })
                                }
                              />
                            )}
                          </div>
                        ))
                      )}

                      {agentLoading && (
                        <div className="flex items-center gap-2 text-xs text-slate-600 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg w-fit">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                          Searching Google Maps &amp; building itinerary...
                        </div>
                      )}

                      {agentError && (
                        <div className="px-3.5 py-2.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                          {agentError}
                        </div>
                      )}
                    </div>

                    {/* Quick Refinement Prompts */}
                    {messages.length > 0 && !demoMode && (
                      <div className="px-4 py-2 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto bg-slate-50/50">
                        {QUICK_REFINEMENTS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={agentLoading}
                            onClick={() => void handleRunAgent(chip)}
                            className="text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Composer */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleRunAgent();
                      }}
                      className="p-3 border-t border-slate-200 bg-white flex items-end gap-2"
                    >
                      <textarea
                        ref={promptRef}
                        rows={2}
                        value={promptInput}
                        onChange={(e) => setPromptInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleRunAgent();
                          }
                        }}
                        placeholder={
                          demoMode
                            ? 'Switch to Live Maps to ask the travel agent...'
                            : 'Ask to plan a route or refine a day...'
                        }
                        className="flex-1 resize-none text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <button
                        type="submit"
                        disabled={agentLoading || !promptInput.trim() || demoMode}
                        aria-label="Send travel request"
                        className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 overflow-y-auto p-4 space-y-5">
                    {/* Add Stop Control */}
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                      <div className="text-xs font-medium text-slate-700">
                        Add custom stop
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <SearchInputComponent
                            id="custom-stop-input"
                            value={customStopName}
                            onChange={(val) => {
                              setCustomStopName(val);
                              if (!val) setCustomStopPlace(null);
                            }}
                            onPlaceSelect={(place) => {
                              setCustomStopPlace(place);
                              setCustomStopName(place.name);
                            }}
                            placeholder="Search a stop to add..."
                          />
                        </div>
                        <select
                          aria-label="Day number"
                          value={customStopDay}
                          onChange={(e) =>
                            setCustomStopDay(Number(e.target.value))
                          }
                          className="px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900"
                        >
                          {Array.from(
                            { length: durationDays },
                            (_, i) => i + 1,
                          ).map((day) => (
                            <option key={day} value={day}>
                              Day {day}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleAddCustomStop}
                          disabled={!customStopName.trim()}
                          aria-label="Add stop"
                          className="p-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors shrink-0"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {groupedWaypoints.length === 0 ? (
                      <div className="text-center py-10 px-4">
                        <p className="text-sm font-medium text-slate-900 mb-1">
                          No stops added yet
                        </p>
                        <p className="text-xs text-slate-500">
                          Generate a plan in Agent Chat, load a sample trip, or
                          add stops manually above.
                        </p>
                      </div>
                    ) : (
                      groupedWaypoints.map(({ day, items }) => (
                        <div key={day} className="space-y-2">
                          <h3 className="text-xs font-semibold text-slate-600 pb-1 border-b border-slate-100 tabular-nums">
                            Day {day} · {items.length} stops
                          </h3>
                          <ul className="space-y-2">
                            {items.map((wp) => {
                              const globalIndex = waypoints.findIndex(
                                (item) => item.id === wp.id,
                              );
                              const active = selectedWaypointId === wp.id;
                              return (
                                <li
                                  key={wp.id}
                                  className={`rounded-lg border p-3 transition-colors ${
                                    active
                                      ? 'border-blue-300 bg-blue-50/40'
                                      : 'border-slate-200 bg-white hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedWaypointId(
                                          active ? null : wp.id,
                                        )
                                      }
                                      className="text-left flex-1 min-w-0"
                                    >
                                      <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                                        <span className="font-mono font-medium text-blue-700">
                                          #{globalIndex + 1}
                                        </span>
                                        <span>{wp.timeWindow}</span>
                                        <span aria-hidden="true">·</span>
                                        <span className="capitalize">
                                          {wp.category}
                                        </span>
                                      </div>
                                      <div className="text-sm font-medium text-slate-900 mt-0.5 truncate">
                                        {wp.name}
                                      </div>
                                      {wp.notes && (
                                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                          {wp.notes}
                                        </p>
                                      )}
                                    </button>

                                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                                      <span className="text-xs font-mono tabular-nums text-slate-700">
                                        ${wp.estimatedCostUsd}
                                      </span>
                                      <div className="flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          onClick={() => moveWaypoint(wp.id, -1)}
                                          disabled={globalIndex === 0}
                                          aria-label="Move stop up"
                                          className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30"
                                        >
                                          <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => moveWaypoint(wp.id, 1)}
                                          disabled={
                                            globalIndex === waypoints.length - 1
                                          }
                                          aria-label="Move stop down"
                                          className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30"
                                        >
                                          <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleAddFavorite({
                                              placeId: wp.placeId ?? '',
                                              name: wp.name,
                                              googleMapsUri:
                                                wp.googleMapsUri ?? '',
                                              address: wp.address ?? '',
                                              category: wp.category,
                                              notes: wp.notes ?? '',
                                            })
                                          }
                                          aria-label="Save stop to favorites"
                                          className="p-1 text-slate-400 hover:text-blue-700"
                                        >
                                          <Heart className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => removeWaypoint(wp.id)}
                                          aria-label="Remove stop"
                                          className="p-1 text-slate-400 hover:text-rose-700"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))
                    )}

                    {groundedPlaces.length > 0 && (
                      <div className="pt-3 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-600 mb-2">
                          Grounded Google Maps links
                        </div>
                        <ul className="space-y-1.5">
                          {groundedPlaces.map((place) => (
                            <li key={place.url}>
                              <a
                                href={place.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-700 hover:underline"
                              >
                                {place.name}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Pane: Interactive Google Map / Demo Schematic */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[500px] lg:h-[calc(100vh-210px)]">
                <RouteMapView
                  demoMode={demoMode || quotaExceeded}
                  hasMapsKey={hasMapsKey}
                  origin={origin}
                  destination={destination}
                  travelMode={travelMode}
                  distanceUnit={preferences.distanceUnit}
                  waypoints={waypoints}
                  selectedWaypointId={selectedWaypointId}
                  onSelectWaypoint={setSelectedWaypointId}
                  onTravelModeChange={setTravelMode}
                  onSaveFavorite={(wp) =>
                    void handleAddFavorite({
                      placeId: wp.placeId ?? '',
                      name: wp.name,
                      googleMapsUri: wp.googleMapsUri ?? '',
                      address: wp.address ?? '',
                      category: wp.category,
                      notes: wp.notes ?? '',
                    })
                  }
                  onSwitchToLive={() => {
                    if (hasMapsKey && !quotaExceeded) setDemoMode(false);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {view === 'trips' && (
          <TripsView
            trips={trips}
            loading={tripsLoading}
            error={tripsError}
            isSignedIn={Boolean(authUser)}
            distanceUnit={preferences.distanceUnit}
            onSignIn={() => void handleSignIn()}
            onOpenTrip={(trip) => void handleOpenSavedTrip(trip)}
            onDuplicateTrip={(trip) => void handleDuplicateTrip(trip)}
            onDeleteTrip={(id) => void handleDeleteTrip(id)}
            onStartNewTrip={() => setView('planner')}
          />
        )}

        {view === 'favorites' && (
          <FavoritesView
            favorites={favorites}
            loading={favoritesLoading}
            error={favoritesError}
            isSignedIn={Boolean(authUser)}
            liveMapsEnabled={liveMapsEnabled}
            onSignIn={() => void handleSignIn()}
            onAddFavorite={handleAddFavorite}
            onDeleteFavorite={(id) => void handleDeleteFavorite(id)}
          />
        )}

        {view === 'preferences' && (
          <PreferencesView
            preferences={preferences}
            isSignedIn={Boolean(authUser)}
            saving={prefSaving}
            error={prefError}
            onSignIn={() => void handleSignIn()}
            onSave={handleSavePreferences}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium border ${
            toast.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Minimal Footer with Google Maps Legal Links */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>Google Maps AI · Intelligent Road Trip Planner</span>
          <div className="flex items-center gap-4">
            <a
              href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Maps Terms
            </a>
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  if (!MAPS_API_KEY) {
    return <WorkspaceShell hasMapsKey={false} />;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'routes', 'marker']}
    >
      <WorkspaceShell hasMapsKey={true} />
    </APIProvider>
  );
}
