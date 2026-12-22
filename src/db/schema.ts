import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface GroundedPlaceRecord {
  name: string;
  url: string;
  reviewSnippets?: string[];
}

export interface TripWaypointRecord {
  id: string;
  name: string;
  day: number;
  timeWindow: string;
  category: 'scenic' | 'dining' | 'stay' | 'activity' | 'fuel' | 'landmark';
  estimatedCostUsd: number;
  notes?: string;
  placeId?: string;
  address?: string;
  lat?: number;
  lng?: number;
  googleMapsUri?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  homeLocation: text('home_location').default('').notNull(),
  budgetTier: text('budget_tier').default('moderate').notNull(),
  travelStyle: text('travel_style').default('scenic').notNull(),
  pace: text('pace').default('balanced').notNull(),
  distanceUnit: text('distance_unit').default('km').notNull(),
  avoidTolls: boolean('avoid_tolls').default(false).notNull(),
  avoidHighways: boolean('avoid_highways').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const trips = pgTable('trips', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  origin: text('origin').notNull(),
  destination: text('destination').notNull(),
  durationDays: integer('duration_days').default(3).notNull(),
  budgetUsd: integer('budget_usd').default(800).notNull(),
  travelMode: text('travel_mode').default('DRIVING').notNull(),
  summaryMarkdown: text('summary_markdown').default('').notNull(),
  groundedPlacesJson: jsonb('grounded_places_json')
    .$type<GroundedPlaceRecord[]>()
    .default([])
    .notNull(),
  waypointsJson: jsonb('waypoints_json')
    .$type<TripWaypointRecord[]>()
    .default([])
    .notNull(),
  isDemo: boolean('is_demo').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tripMessages = pgTable('trip_messages', {
  id: serial('id').primaryKey(),
  tripId: integer('trip_id')
    .references(() => trips.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  groundedPlacesJson: jsonb('grounded_places_json')
    .$type<GroundedPlaceRecord[]>()
    .default([])
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const favoritePlaces = pgTable('favorite_places', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  placeId: text('place_id').default('').notNull(),
  name: text('name').notNull(),
  googleMapsUri: text('google_maps_uri').default('').notNull(),
  address: text('address').default('').notNull(),
  category: text('category').default('landmark').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  trips: many(trips),
  favoritePlaces: many(favoritePlaces),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  owner: one(users, {
    fields: [trips.userId],
    references: [users.id],
  }),
  messages: many(tripMessages),
}));

export const tripMessagesRelations = relations(tripMessages, ({ one }) => ({
  trip: one(trips, {
    fields: [tripMessages.tripId],
    references: [trips.id],
  }),
}));
