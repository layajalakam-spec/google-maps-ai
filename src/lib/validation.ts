import { z } from 'zod';

export const safeUrlSchema = z
  .string()
  .max(2048)
  .refine(
    (val) => {
      if (val === '') return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http or https protocol.' },
  );

export const groundedPlaceSchema = z.object({
  name: z.string().trim().min(1).max(200),
  url: safeUrlSchema,
  reviewSnippets: z.array(z.string().max(600)).max(5).optional(),
});

export const waypointSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  day: z.number().int().min(1).max(30),
  timeWindow: z.string().trim().max(80).default('Morning'),
  category: z
    .enum(['scenic', 'dining', 'stay', 'activity', 'fuel', 'landmark'])
    .default('landmark'),
  estimatedCostUsd: z.number().finite().min(0).max(100000).default(0),
  notes: z.string().max(1000).optional(),
  placeId: z.string().max(300).optional(),
  address: z.string().max(500).optional(),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  googleMapsUri: safeUrlSchema.optional(),
});

export const preferencesSchema = z.object({
  homeLocation: z.string().trim().max(200).default(''),
  budgetTier: z.enum(['budget', 'moderate', 'luxury']).default('moderate'),
  travelStyle: z
    .enum(['scenic', 'foodie', 'adventure', 'cultural', 'family'])
    .default('scenic'),
  pace: z.enum(['relaxed', 'balanced', 'packed']).default('balanced'),
  distanceUnit: z.enum(['km', 'mi']).default('km'),
  avoidTolls: z.boolean().default(false),
  avoidHighways: z.boolean().default(false),
});

export const createTripSchema = z.object({
  title: z.string().trim().min(1).max(160),
  origin: z.string().trim().min(1).max(200),
  destination: z.string().trim().min(1).max(200),
  durationDays: z.number().int().min(1).max(30).default(3),
  budgetUsd: z.number().int().min(0).max(1000000).default(800),
  travelMode: z.enum(['DRIVING', 'WALKING', 'TRANSIT']).default('DRIVING'),
  summaryMarkdown: z.string().max(25000).default(''),
  groundedPlacesJson: z.array(groundedPlaceSchema).max(60).default([]),
  waypointsJson: z.array(waypointSchema).max(60).default([]),
  isDemo: z.boolean().default(false),
});

export const updateTripSchema = createTripSchema.partial();

export const createFavoriteSchema = z.object({
  placeId: z.string().trim().max(300).default(''),
  name: z.string().trim().min(1).max(200),
  googleMapsUri: safeUrlSchema.default(''),
  address: z.string().trim().max(500).default(''),
  category: z
    .enum(['scenic', 'dining', 'stay', 'activity', 'fuel', 'landmark'])
    .default('landmark'),
  notes: z.string().trim().max(1000).default(''),
});

export const agentPlanSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
  origin: z.string().trim().max(200).optional(),
  destination: z.string().trim().max(200).optional(),
  durationDays: z.number().int().min(1).max(21).optional(),
  budgetUsd: z.number().int().min(0).max(500000).optional(),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(8000),
      }),
    )
    .max(12)
    .optional(),
  preferences: preferencesSchema.partial().optional(),
  tripId: z.number().int().positive().optional(),
});

export const parseIdParam = (raw: string): number | null => {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};
