import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  appendTripMessage,
  createFavoriteForUser,
  createTripForUser,
  deleteFavoriteForUser,
  deleteTripForUser,
  getOrCreateUser,
  getPreferencesForUser,
  getTripByIdForUser,
  listFavoritesForUser,
  listTripsForUser,
  updateTripForUser,
  upsertPreferencesForUser,
} from './src/db/repository.ts';
import {
  extractStructuredItinerary,
  runGroundedTravelAgent,
} from './src/lib/gemini.ts';
import {
  agentPlanSchema,
  createFavoriteSchema,
  createTripSchema,
  parseIdParam,
  preferencesSchema,
  updateTripSchema,
} from './src/lib/validation.ts';
import {
  optionalAuth,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Health check (does not eagerly probe DB on startup)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env['GEMINI_API_KEY']),
  });
});

// Sync authenticated user profile & preferences
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const displayName = (req.user!['name'] as string | undefined) ?? '';
    const user = await getOrCreateUser(uid, email, displayName);
    const preferences = await getPreferencesForUser(user.id);
    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      },
      preferences,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load profile.';
    res.status(500).json({ error: message });
  }
});

// Preferences endpoints
app.get('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const preferences = await getPreferencesForUser(user.id);
    res.json({ preferences });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load preferences.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid preferences payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const preferences = await upsertPreferencesForUser(user.id, parsed.data);
    res.json({ preferences });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to save preferences.';
    res.status(500).json({ error: message });
  }
});

// Trips CRUD (strict server-side ownership checks)
app.get('/api/trips', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const rows = await listTripsForUser(user.id);
    res.json({ trips: rows });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch saved trips.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
  const tripId = parseIdParam(String(req.params['id']));
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const result = await getTripByIdForUser(tripId, user.id);
    if (!result) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load trip.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/trips', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createTripSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid trip payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const trip = await createTripForUser(user.id, parsed.data);
    res.status(201).json({ trip });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to save trip.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
  const tripId = parseIdParam(String(req.params['id']));
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }

  const parsed = updateTripSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid update payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const trip = await updateTripForUser(tripId, user.id, parsed.data);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ trip });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update trip.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
  const tripId = parseIdParam(String(req.params['id']));
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const ok = await deleteTripForUser(tripId, user.id);
    if (!ok) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete trip.';
    res.status(500).json({ error: message });
  }
});

// Favorites CRUD
app.get('/api/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const favorites = await listFavoritesForUser(user.id);
    res.json({ favorites });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch favorites.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/favorites', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createFavoriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid favorite place payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const favorite = await createFavoriteForUser(user.id, parsed.data);
    res.status(201).json({ favorite });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to save favorite place.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/favorites/:id', requireAuth, async (req: AuthRequest, res) => {
  const favId = parseIdParam(String(req.params['id']));
  if (!favId) {
    res.status(400).json({ error: 'Invalid favorite ID.' });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      (req.user!['name'] as string | undefined) ?? '',
    );
    const ok = await deleteFavoriteForUser(favId, user.id);
    if (!ok) {
      res.status(404).json({ error: 'Favorite place not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to remove favorite place.';
    res.status(500).json({ error: message });
  }
});

// Conversational AI Travel Planning Agent (Google Maps Grounding + Structured Extraction)
app.post('/api/agent/plan', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = agentPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a valid travel planning prompt (at least 3 characters).',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    let effectivePreferences = parsed.data.preferences;
    let dbUserId: number | null = null;

    if (req.user) {
      const user = await getOrCreateUser(
        req.user.uid,
        req.user.email ?? '',
        (req.user['name'] as string | undefined) ?? '',
      );
      dbUserId = user.id;
      const savedPrefs = await getPreferencesForUser(user.id);
      if (savedPrefs) {
        effectivePreferences = {
          homeLocation: savedPrefs.homeLocation,
          budgetTier: savedPrefs.budgetTier as 'budget' | 'moderate' | 'luxury',
          travelStyle: savedPrefs.travelStyle as
            | 'scenic'
            | 'foodie'
            | 'adventure'
            | 'cultural'
            | 'family',
          pace: savedPrefs.pace as 'relaxed' | 'balanced' | 'packed',
          distanceUnit: savedPrefs.distanceUnit as 'km' | 'mi',
          avoidTolls: savedPrefs.avoidTolls,
          avoidHighways: savedPrefs.avoidHighways,
          ...parsed.data.preferences,
        };
      }
    }

    const grounded = await runGroundedTravelAgent({
      prompt: parsed.data.prompt,
      origin: parsed.data.origin,
      destination: parsed.data.destination,
      durationDays: parsed.data.durationDays,
      budgetUsd: parsed.data.budgetUsd,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      conversationHistory: parsed.data.conversationHistory,
      preferences: effectivePreferences,
    });

    let structured = null;
    if (grounded.markdown) {
      try {
        structured = await extractStructuredItinerary(
          parsed.data.prompt,
          grounded.markdown,
          parsed.data.origin,
          parsed.data.destination,
          parsed.data.durationDays,
        );
      } catch (extractErr) {
        console.warn('Structured stop extraction skipped:', extractErr);
      }
    }

    if (dbUserId && parsed.data.tripId) {
      const existing = await getTripByIdForUser(parsed.data.tripId, dbUserId);
      if (existing) {
        await appendTripMessage(
          parsed.data.tripId,
          dbUserId,
          'user',
          parsed.data.prompt,
        );
        await appendTripMessage(
          parsed.data.tripId,
          dbUserId,
          'assistant',
          grounded.markdown,
          grounded.groundedPlaces,
        );
      }
    }

    res.json({
      markdown: grounded.markdown,
      groundedPlaces: grounded.groundedPlaces,
      structured,
    });
  } catch (error) {
    console.error('Travel agent error:', error);
    const message =
      error instanceof Error ? error.message : 'Unable to generate travel plan.';
    res.status(500).json({ error: message });
  }
});

// Serve frontend (Vite dev middleware in dev, dist static in production)
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Google Maps AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
