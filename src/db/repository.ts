import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  favoritePlaces,
  tripMessages,
  trips,
  userPreferences,
  users,
  type GroundedPlaceRecord,
  type TripWaypointRecord,
} from './schema.ts';

const DB_ERROR_MESSAGE = 'Database operation failed. Please try again later.';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName = '',
) {
  try {
    const [user] = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getPreferencesForUser(userId: number) {
  try {
    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    if (prefs) return prefs;

    const [created] = await db
      .insert(userPreferences)
      .values({ userId })
      .onConflictDoNothing({ target: userPreferences.userId })
      .returning();

    if (created) return created;

    const [existing] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    return existing;
  } catch (error) {
    console.error('Failed to fetch preferences:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function upsertPreferencesForUser(
  userId: number,
  input: {
    homeLocation: string;
    budgetTier: string;
    travelStyle: string;
    pace: string;
    distanceUnit: string;
    avoidTolls: boolean;
    avoidHighways: boolean;
  },
) {
  try {
    const [row] = await db
      .insert(userPreferences)
      .values({
        userId,
        ...input,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          ...input,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to update preferences:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function listTripsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId))
      .orderBy(desc(trips.updatedAt));
  } catch (error) {
    console.error('Failed to list trips:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getTripByIdForUser(tripId: number, userId: number) {
  try {
    const [trip] = await db
      .select()
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)));
    if (!trip) return null;

    const messages = await db
      .select()
      .from(tripMessages)
      .where(and(eq(tripMessages.tripId, tripId), eq(tripMessages.userId, userId)))
      .orderBy(tripMessages.createdAt);

    return { trip, messages };
  } catch (error) {
    console.error('Failed to fetch trip details:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createTripForUser(
  userId: number,
  input: {
    title: string;
    origin: string;
    destination: string;
    durationDays: number;
    budgetUsd: number;
    travelMode: string;
    summaryMarkdown: string;
    groundedPlacesJson: GroundedPlaceRecord[];
    waypointsJson: TripWaypointRecord[];
    isDemo: boolean;
  },
) {
  try {
    const [created] = await db
      .insert(trips)
      .values({
        userId,
        title: input.title,
        origin: input.origin,
        destination: input.destination,
        durationDays: input.durationDays,
        budgetUsd: input.budgetUsd,
        travelMode: input.travelMode,
        summaryMarkdown: input.summaryMarkdown,
        groundedPlacesJson: input.groundedPlacesJson,
        waypointsJson: input.waypointsJson,
        isDemo: input.isDemo,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create trip:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function updateTripForUser(
  tripId: number,
  userId: number,
  input: Partial<{
    title: string;
    origin: string;
    destination: string;
    durationDays: number;
    budgetUsd: number;
    travelMode: string;
    summaryMarkdown: string;
    groundedPlacesJson: GroundedPlaceRecord[];
    waypointsJson: TripWaypointRecord[];
  }>,
) {
  try {
    const [updated] = await db
      .update(trips)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update trip:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteTripForUser(tripId: number, userId: number) {
  try {
    const [deleted] = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning({ id: trips.id });
    return Boolean(deleted);
  } catch (error) {
    console.error('Failed to delete trip:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function appendTripMessage(
  tripId: number,
  userId: number,
  role: 'user' | 'assistant',
  content: string,
  groundedPlacesJson: GroundedPlaceRecord[] = [],
) {
  try {
    const [msg] = await db
      .insert(tripMessages)
      .values({
        tripId,
        userId,
        role,
        content,
        groundedPlacesJson,
      })
      .returning();
    return msg;
  } catch (error) {
    console.error('Failed to append trip message:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function listFavoritesForUser(userId: number) {
  try {
    return await db
      .select()
      .from(favoritePlaces)
      .where(eq(favoritePlaces.userId, userId))
      .orderBy(desc(favoritePlaces.createdAt));
  } catch (error) {
    console.error('Failed to list favorites:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createFavoriteForUser(
  userId: number,
  input: {
    placeId: string;
    name: string;
    googleMapsUri: string;
    address: string;
    category: string;
    notes: string;
  },
) {
  try {
    const [created] = await db
      .insert(favoritePlaces)
      .values({
        userId,
        ...input,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create favorite place:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteFavoriteForUser(favoriteId: number, userId: number) {
  try {
    const [deleted] = await db
      .delete(favoritePlaces)
      .where(and(eq(favoritePlaces.id, favoriteId), eq(favoritePlaces.userId, userId)))
      .returning({ id: favoritePlaces.id });
    return Boolean(deleted);
  } catch (error) {
    console.error('Failed to delete favorite place:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}
