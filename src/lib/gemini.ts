import { GoogleGenAI } from '@google/genai';
import type { GroundedPlaceRecord } from '../db/schema.ts';

let sharedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error(
      'Gemini API key is not configured. Please check Settings > Secrets.',
    );
  }
  if (!sharedClient) {
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedClient;
}

interface ReviewSnippetLike {
  text?: string;
  snippet?: string;
}

function normalizeReviewSnippets(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      out.push(item.trim());
    } else if (item && typeof item === 'object') {
      const obj = item as ReviewSnippetLike;
      const text = obj.text ?? obj.snippet;
      if (typeof text === 'string' && text.trim()) {
        out.push(text.trim());
      }
    }
    if (out.length >= 2) break;
  }
  return out;
}

export function extractGroundedPlaces(interaction: {
  steps?: unknown[];
}): GroundedPlaceRecord[] {
  const placesByUrl = new Map<string, GroundedPlaceRecord>();

  for (const rawStep of interaction.steps ?? []) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;

    if (step['type'] === 'google_maps_result') {
      const results = Array.isArray(step['result']) ? step['result'] : [];
      for (const res of results) {
        if (!res || typeof res !== 'object') continue;
        const places = Array.isArray((res as Record<string, unknown>)['places'])
          ? ((res as Record<string, unknown>)['places'] as unknown[])
          : [];
        for (const rawPlace of places) {
          if (!rawPlace || typeof rawPlace !== 'object') continue;
          const place = rawPlace as Record<string, unknown>;
          const url = typeof place['url'] === 'string' ? place['url'] : '';
          if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
            continue;
          }
          const name =
            typeof place['name'] === 'string' && place['name'].trim()
              ? place['name'].trim()
              : 'Google Maps Place';
          const reviewSnippets = normalizeReviewSnippets(place['review_snippets']);
          placesByUrl.set(url, { name, url, reviewSnippets });
        }
      }
    } else if (step['type'] === 'model_output') {
      const blocks = Array.isArray(step['content']) ? step['content'] : [];
      for (const rawBlock of blocks) {
        if (!rawBlock || typeof rawBlock !== 'object') continue;
        const block = rawBlock as Record<string, unknown>;
        if (block['type'] !== 'text') continue;
        const annotations = Array.isArray(block['annotations'])
          ? block['annotations']
          : [];
        for (const rawAnn of annotations) {
          if (!rawAnn || typeof rawAnn !== 'object') continue;
          const ann = rawAnn as Record<string, unknown>;
          const url = typeof ann['url'] === 'string' ? ann['url'] : '';
          if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
            continue;
          }
          if (placesByUrl.has(url)) continue;

          if (ann['type'] === 'place_citation') {
            const name =
              typeof ann['name'] === 'string' && ann['name'].trim()
                ? ann['name'].trim()
                : 'Google Maps Place';
            placesByUrl.set(url, {
              name,
              url,
              reviewSnippets: normalizeReviewSnippets(ann['review_snippets']),
            });
          } else if (ann['type'] === 'url_citation') {
            const name =
              typeof ann['title'] === 'string' && ann['title'].trim()
                ? ann['title'].trim()
                : 'Source Link';
            placesByUrl.set(url, { name, url });
          }
        }
      }
    }
  }

  return Array.from(placesByUrl.values()).slice(0, 24);
}

export interface AgentPlanInput {
  prompt: string;
  origin?: string;
  destination?: string;
  durationDays?: number;
  budgetUsd?: number;
  latitude?: number;
  longitude?: number;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
  preferences?: {
    homeLocation?: string;
    budgetTier?: string;
    travelStyle?: string;
    pace?: string;
    distanceUnit?: string;
    avoidTolls?: boolean;
    avoidHighways?: boolean;
  };
}

export async function runGroundedTravelAgent(input: AgentPlanInput) {
  const ai = getGeminiClient();

  const prefLines: string[] = [];
  if (input.preferences?.budgetTier) {
    prefLines.push(`Budget tier: ${input.preferences.budgetTier}`);
  }
  if (input.preferences?.travelStyle) {
    prefLines.push(`Travel style: ${input.preferences.travelStyle}`);
  }
  if (input.preferences?.pace) {
    prefLines.push(`Daily pace: ${input.preferences.pace}`);
  }
  if (input.preferences?.distanceUnit) {
    prefLines.push(`Preferred distance unit: ${input.preferences.distanceUnit}`);
  }
  if (input.preferences?.avoidTolls) {
    prefLines.push('Avoid toll roads where practical');
  }
  if (input.preferences?.avoidHighways) {
    prefLines.push('Prefer scenic backroads over major highways where practical');
  }

  const tripContextLines: string[] = [];
  if (input.origin) tripContextLines.push(`Origin: ${input.origin}`);
  if (input.destination) tripContextLines.push(`Destination: ${input.destination}`);
  if (input.durationDays) tripContextLines.push(`Duration: ${input.durationDays} days`);
  if (typeof input.budgetUsd === 'number') {
    tripContextLines.push(`Estimated total budget: $${input.budgetUsd} USD`);
  }

  const systemInstruction = [
    'You are Google Maps AI, an expert road trip planning agent.',
    'Use the Google Maps grounding tool to find real, verified landmarks, scenic stops, restaurants, cafes, and accommodations along the route.',
    'Organize itineraries cleanly by Day (e.g., ## Day 1: ...), separating Morning, Afternoon, and Evening stops with realistic drive notes and budget estimates.',
    'Do not fabricate ratings, exact opening hours, street addresses, or coordinates that are not returned by Google Maps grounding.',
    'Keep recommendations practical, concise, and tailored to the traveler preferences below.',
    tripContextLines.length > 0 ? `Trip Context:\n${tripContextLines.join('\n')}` : '',
    prefLines.length > 0 ? `Traveler Preferences:\n${prefLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const historyText = (input.conversationHistory ?? [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Traveler' : 'Agent'}: ${m.content}`)
    .join('\n\n');

  const compositeInput = historyText
    ? `Previous conversation context:\n${historyText}\n\nLatest traveler request:\n${input.prompt}`
    : input.prompt;

  const mapsTool: {
    type: 'google_maps';
    latitude?: number;
    longitude?: number;
  } = { type: 'google_maps' };

  if (
    typeof input.latitude === 'number' &&
    typeof input.longitude === 'number'
  ) {
    mapsTool.latitude = input.latitude;
    mapsTool.longitude = input.longitude;
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: compositeInput,
    system_instruction: systemInstruction,
    tools: [mapsTool],
    store: false,
  });

  const markdown = (interaction.output_text ?? '').trim();
  const groundedPlaces = extractGroundedPlaces(
    interaction as { steps?: unknown[] },
  );

  return {
    markdown,
    groundedPlaces,
  };
}

export interface ExtractedStop {
  title: string;
  origin: string;
  destination: string;
  durationDays: number;
  estimatedBudgetUsd: number;
  stops: Array<{
    name: string;
    day: number;
    timeWindow: string;
    category: 'scenic' | 'dining' | 'stay' | 'activity' | 'fuel' | 'landmark';
    estimatedCostUsd: number;
    notes: string;
  }>;
}

export async function extractStructuredItinerary(
  userPrompt: string,
  groundedMarkdown: string,
  fallbackOrigin?: string,
  fallbackDestination?: string,
  fallbackDays?: number,
): Promise<ExtractedStop> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'Extract a concise structured road trip plan from the itinerary text provided. Only include place names that are actually mentioned in the itinerary text. Do not invent coordinates, addresses, or ratings.',
    input: `Original request: ${userPrompt}\nDefault origin: ${fallbackOrigin || ''}\nDefault destination: ${fallbackDestination || ''}\nDefault days: ${fallbackDays || 3}\n\nItinerary markdown:\n${groundedMarkdown.slice(0, 12000)}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          origin: { type: 'string' },
          destination: { type: 'string' },
          durationDays: { type: 'integer' },
          estimatedBudgetUsd: { type: 'integer' },
          stops: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                day: { type: 'integer' },
                timeWindow: { type: 'string' },
                category: {
                  type: 'string',
                  enum: ['scenic', 'dining', 'stay', 'activity', 'fuel', 'landmark'],
                },
                estimatedCostUsd: { type: 'number' },
                notes: { type: 'string' },
              },
              required: ['name', 'day', 'timeWindow', 'category', 'estimatedCostUsd', 'notes'],
            },
          },
        },
        required: ['title', 'origin', 'destination', 'durationDays', 'estimatedBudgetUsd', 'stops'],
      },
    },
  });

  const rawJson = (interaction.output_text ?? '{}').trim();
  const parsed = JSON.parse(rawJson) as ExtractedStop;

  return {
    title: parsed.title || 'Custom Road Trip',
    origin: parsed.origin || fallbackOrigin || '',
    destination: parsed.destination || fallbackDestination || '',
    durationDays: Math.max(1, Math.min(21, Math.round(parsed.durationDays || fallbackDays || 3))),
    estimatedBudgetUsd: Math.max(0, Math.round(parsed.estimatedBudgetUsd || 600)),
    stops: Array.isArray(parsed.stops) ? parsed.stops.slice(0, 20) : [],
  };
}
