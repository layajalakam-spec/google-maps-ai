export type TravelModeType = 'DRIVING' | 'WALKING';

export type BudgetTier = 'budget' | 'moderate' | 'luxury';
export type TravelStyle =
  | 'scenic'
  | 'foodie'
  | 'adventure'
  | 'cultural'
  | 'family';
export type TravelPace = 'relaxed' | 'balanced' | 'packed';
export type DistanceUnit = 'km' | 'mi';
export type StopCategory =
  | 'scenic'
  | 'dining'
  | 'stay'
  | 'activity'
  | 'fuel'
  | 'landmark';

export interface GroundedPlace {
  name: string;
  url: string;
  reviewSnippets?: string[];
}

export interface TripWaypoint {
  id: string;
  name: string;
  day: number;
  timeWindow: string;
  category: StopCategory;
  estimatedCostUsd: number;
  notes?: string;
  placeId?: string;
  address?: string;
  lat?: number;
  lng?: number;
  googleMapsUri?: string;
}

export interface UserPreferences {
  homeLocation: string;
  budgetTier: BudgetTier;
  travelStyle: TravelStyle;
  pace: TravelPace;
  distanceUnit: DistanceUnit;
  avoidTolls: boolean;
  avoidHighways: boolean;
}

export interface TripRecord {
  id: number;
  userId: number;
  title: string;
  origin: string;
  destination: string;
  durationDays: number;
  budgetUsd: number;
  travelMode: string;
  summaryMarkdown: string;
  groundedPlacesJson: GroundedPlace[];
  waypointsJson: TripWaypoint[];
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FavoritePlaceRecord {
  id: number;
  userId: number;
  placeId: string;
  name: string;
  googleMapsUri: string;
  address: string;
  category: string;
  notes: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  groundedPlaces?: GroundedPlace[];
  createdAt: string;
}

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

export interface SelectedPlacePayload {
  placeId: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  googleMapsUri?: string;
}

export interface StructuredPlanResponse {
  title: string;
  origin: string;
  destination: string;
  durationDays: number;
  estimatedBudgetUsd: number;
  stops: Array<{
    name: string;
    day: number;
    timeWindow: string;
    category: StopCategory;
    estimatedCostUsd: number;
    notes: string;
  }>;
}

export type AppView = 'planner' | 'trips' | 'favorites' | 'preferences';
