# Google Maps AI

An intelligent, agent-based travel planning and road trip recommendation web application powered by conversational AI, real-time Google Maps grounding, interactive routing, and PostgreSQL persistence.

## Live Frontend URL

- **Shared App URL (live after publishing):** [https://ais-pre-myyrcq27ivpsqtbv7ycqzo-286007117719.asia-east1.run.app](https://ais-pre-myyrcq27ivpsqtbv7ycqzo-286007117719.asia-east1.run.app)
- **Development Preview URL (active during development):** [https://ais-dev-myyrcq27ivpsqtbv7ycqzo-286007117719.asia-east1.run.app](https://ais-dev-myyrcq27ivpsqtbv7ycqzo-286007117719.asia-east1.run.app)

> **Note:** The `ais-pre-*` link returns HTTP 404 until the app is published from the Publish panel. Once published, update or share the live URL provided by the Publish panel.

---

## Overview

Traditional road trip planning forces travelers to juggle separate apps for destination research, restaurant discovery, route navigation, budget tracking, and day-by-day itineraries. **Google Maps AI** brings everything into one workspace:

- **Conversational Travel Agent:** Generates and iteratively refines day-by-day road trip plans using the **Gemini Interactions API** with **Google Maps Grounding** (`google_maps` tool), surfacing clickable verified Google Maps links and review snippets.
- **Interactive Maps & Routing:** Built with `@vis.gl/react-google-maps`, featuring **Places API (New)** autocomplete with session tokens, **Routes API** (`Route.computeRoutes`) polylines with live distance and duration, and numbered `AdvancedMarker` pins with anchored `InfoWindow` popups.
- **Persistent User Workspace:** Authenticated with **Google Sign-In (Firebase Auth)** and backed by **PostgreSQL (Cloud SQL)** using **Drizzle ORM**, storing user profiles, saved trips, conversational trip history, favorite places, and travel preferences with server-side ownership checks.
- **Transparent Demo Mode:** Clearly labeled Demo Mode with curated sample road trip templates and an interactive schematic route diagram when live map credentials are toggled off or unavailable.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Maps & Geo** | `@vis.gl/react-google-maps`, Maps JavaScript API, Places API (New), Routes API |
| **AI Agent** | `@google/genai` (Interactions API with `gemini-helium` & Google Maps Grounding) |
| **Backend API** | Node.js, Express (`server.ts`), Zod request validation |
| **Auth** | Firebase Authentication (Google Sign-In) & Firebase Admin token verification |
| **Database** | PostgreSQL (Cloud SQL) with Drizzle ORM (`pg` connection pool) |

---

## Course Curriculum Objectives Covered

1. **Intelligent Travel Planning Architecture:** Full-stack separation between React SPA, Express API server, PostgreSQL database, Gemini grounding service, and interactive map layers.
2. **AI Agent & Maps Integration:** Server-side Gemini agent using Google Maps grounding and structured itinerary extraction paired with client-side Places API (New) and Routes API rendering.
3. **Backend Data Management:** RESTful CRUD endpoints, Firebase ID token authentication, atomic user upsert, Zod payload validation, and strict server-side ownership enforcement on every database record.
4. **Interactive Travel Planning Application:** Split-pane conversational chat and structured itinerary builder, drag/reorder controls, budget rollups, Saved Trips management, Favorite Places library, and persistent Travel Preferences.
5. **Performance, Reliability & Demo Mode:** Two-tier Google Maps quota handling, safe Markdown rendering without raw HTML injection, loading/empty/error states, and clear Demo Mode fallback behavior.

---

## Database Schema (PostgreSQL)

Defined in `src/db/schema.ts` and managed with Drizzle Kit (`src/db/drizzle.config.ts`):

- `users` — Firebase UID, email, display name, timestamps
- `user_preferences` — Default origin, budget tier, travel style, pace, distance unit (`km`/`mi`), toll/highway avoidance flags
- `trips` — Saved trip metadata, origin, destination, duration, budget, travel mode, grounded places JSON, structured waypoints JSON, demo flag
- `trip_messages` — Per-trip conversational refinement history and grounded place citations
- `favorite_places` — Bookmarked places with optional Google Maps URI, address, category, and notes

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health and Gemini configuration status |
| `POST` | `/api/agent/plan` | Optional | Runs grounded Gemini travel agent and extracts structured stops |
| `GET` | `/api/me` | Required | Syncs user profile and loads saved preferences |
| `GET` / `PUT` | `/api/preferences` | Required | Reads or updates traveler preferences |
| `GET` / `POST` | `/api/trips` | Required | Lists or creates saved trips |
| `GET` / `PATCH` / `DELETE` | `/api/trips/:id` | Required | Reads, updates, or deletes an owned trip |
| `GET` / `POST` | `/api/favorites` | Required | Lists or creates saved favorite places |
| `DELETE` | `/api/favorites/:id` | Required | Removes an owned favorite place |

---

## Environment Variables

Configure these variables in your runtime environment (see `.env.example` for placeholders—never commit real secrets):

- `GEMINI_API_KEY` — Server-side Gemini API key
- `APP_URL` — Hosted application URL
- `VITE_GOOGLE_MAPS_API_KEY` — Browser-restricted Google Maps Platform API key
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — PostgreSQL runtime connection parameters
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` — PostgreSQL schema migration credentials (development/CI only)

---

## Local Development

```bash
# Install dependencies
npm install

# Run full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# Type-check
npm run lint

# Build production bundle
npm run build
```

Push schema updates to PostgreSQL with:

```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts
```

---

## Terms & Attribution

- Usage of Google Maps Platform features is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio) and [Google Privacy Policy](https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio).
- Restrict your Google Maps API key to HTTP referrers and required APIs via [Google Cloud API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_mcp_codeassist_v1_aistudio).
