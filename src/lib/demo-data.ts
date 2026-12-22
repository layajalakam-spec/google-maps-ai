import type { GroundedPlaceRecord, TripWaypointRecord } from '../db/schema.ts';

export interface DemoRouteTemplate {
  id: string;
  title: string;
  regionLabel: string;
  origin: string;
  destination: string;
  durationDays: number;
  budgetUsd: number;
  distanceKm: number;
  driveHours: string;
  travelMode: 'DRIVING';
  imageUrl: string;
  summary: string;
  summaryMarkdown: string;
  waypoints: TripWaypointRecord[];
  groundedPlaces: GroundedPlaceRecord[];
}

export const HERO_BANNER_IMAGE =
  '/src/assets/images/hero_roadtrip_banner_1797961972862.jpg';

export const DEMO_ROUTE_TEMPLATES: DemoRouteTemplate[] = [
  {
    id: 'demo-pacific-coast',
    title: 'Pacific Coast Scenic Loop',
    regionLabel: 'California Coast · Demo Sample',
    origin: 'San Francisco, CA',
    destination: 'Santa Barbara, CA',
    durationDays: 3,
    budgetUsd: 950,
    distanceKm: 560,
    driveHours: '8h 30m',
    travelMode: 'DRIVING',
    imageUrl: '/src/assets/images/route_coastal_highway_1797961973701.jpg',
    summary:
      'Three days tracing ocean bluffs, coastal redwoods, and harbor towns from San Francisco south to Santa Barbara.',
    summaryMarkdown: `> **Demo Mode Sample Itinerary** — Switch to **Live Mode** to generate real-time itineraries grounded directly in Google Maps.

## Day 1: San Francisco to Monterey Bay
- **Morning**: Start south along Highway 1 past coastal headlands and stop for coffee in Half Moon Bay.
- **Afternoon**: Visit coastal viewpoints near Pigeon Point and arrive in Monterey for the harbor walk.
- **Evening**: Sunset loop along 17-Mile Drive and dinner near Cannery Row. Estimated day cost: ~$280.

## Day 2: Big Sur Cliffs to Cambria
- **Morning**: Cross Bixby Creek Bridge early before coastal fog clears and hike short redwood trails.
- **Afternoon**: Lunch with cliffside views and photo stops at McWay Falls overlook.
- **Evening**: Continue south past elephant seal vistas into Cambria for a relaxed coastal stay. Estimated day cost: ~$340.

## Day 3: San Luis Obispo to Santa Barbara
- **Morning**: Explore downtown San Luis Obispo and local bakery stops.
- **Afternoon**: Detour through coastal vineyards or Solvang before curving back to the shoreline.
- **Evening**: Finish at Stearns Wharf and Santa Barbara waterfront promenade. Estimated day cost: ~$330.`,
    waypoints: [
      {
        id: 'pc-1',
        name: 'San Francisco Embarcadero',
        day: 1,
        timeWindow: '08:30 AM',
        category: 'landmark',
        estimatedCostUsd: 25,
        notes: 'Departure point & fuel top-up',
      },
      {
        id: 'pc-2',
        name: 'Half Moon Bay Coastside',
        day: 1,
        timeWindow: '10:00 AM',
        category: 'scenic',
        estimatedCostUsd: 35,
        notes: 'Morning coastal bluff walk and coffee',
      },
      {
        id: 'pc-3',
        name: 'Monterey Bay & Cannery Row',
        day: 1,
        timeWindow: '05:30 PM',
        category: 'stay',
        estimatedCostUsd: 220,
        notes: 'Overnight coastal lodging and harbor dinner',
      },
      {
        id: 'pc-4',
        name: 'Bixby Creek Bridge Overlook',
        day: 2,
        timeWindow: '09:30 AM',
        category: 'scenic',
        estimatedCostUsd: 0,
        notes: 'Sample photo stop along the ridge',
      },
      {
        id: 'pc-5',
        name: 'Cambria Village',
        day: 2,
        timeWindow: '06:00 PM',
        category: 'stay',
        estimatedCostUsd: 240,
        notes: 'Quiet overnight stop with local dining',
      },
      {
        id: 'pc-6',
        name: 'Santa Barbara Waterfront',
        day: 3,
        timeWindow: '04:30 PM',
        category: 'landmark',
        estimatedCostUsd: 110,
        notes: 'Final evening stroll & dinner',
      },
    ],
    groundedPlaces: [],
  },
  {
    id: 'demo-alpine-pass',
    title: 'High Mountain Pass Explorer',
    regionLabel: 'Alpine Valley · Demo Sample',
    origin: 'Zurich, Switzerland',
    destination: 'Zermatt, Switzerland',
    durationDays: 4,
    budgetUsd: 1450,
    distanceKm: 390,
    driveHours: '6h 15m',
    travelMode: 'DRIVING',
    imageUrl: '/src/assets/images/route_mountain_pass_1797961974632.jpg',
    summary:
      'Lakeside drives, dramatic alpine switchbacks, glacier viewpoints, and quiet mountain village stays.',
    summaryMarkdown: `> **Demo Mode Sample Itinerary** — Switch to **Live Mode** to generate real-time itineraries grounded directly in Google Maps.

## Day 1: Zurich to Lucerne
- **Morning**: Easy lakeside highway drive with a stop along Lake Lucerne promenades.
- **Afternoon**: Walk Chapel Bridge and historic waterfront squares.
- **Evening**: Lakeside dinner and overnight stay. Estimated day cost: ~$360.

## Day 2: Lucerne to Interlaken & Lauterbrunnen
- **Morning**: Scenic pass drive over Brünig Pass toward emerald alpine lakes.
- **Afternoon**: Explore waterfall valley viewpoints and local lunch.
- **Evening**: Settle into Interlaken valley stay. Estimated day cost: ~$380.

## Day 3: Grimsel & Furka High Passes
- **Morning**: Ascend dramatic switchbacks past alpine reservoirs and glacial ridges.
- **Afternoon**: Stop at high-altitude cafés and scenic pullouts.
- **Evening**: Descend toward Valais valley for overnight rest. Estimated day cost: ~$360.

## Day 4: Valais Valley to Täsch & Zermatt
- **Morning**: Drive to Täsch terminal and continue by shuttle rail into Zermatt village.
- **Afternoon**: Alpine promenade, museum visit, and panoramic terrace lunch.
- **Evening**: Farewell alpine dinner. Estimated day cost: ~$350.`,
    waypoints: [
      {
        id: 'ap-1',
        name: 'Zurich Lakefront',
        day: 1,
        timeWindow: '09:00 AM',
        category: 'landmark',
        estimatedCostUsd: 30,
        notes: 'Departure & route check',
      },
      {
        id: 'ap-2',
        name: 'Lucerne Old Town',
        day: 1,
        timeWindow: '01:00 PM',
        category: 'activity',
        estimatedCostUsd: 330,
        notes: 'Lakeside bridge walk & overnight stay',
      },
      {
        id: 'ap-3',
        name: 'Lauterbrunnen Valley',
        day: 2,
        timeWindow: '11:30 AM',
        category: 'scenic',
        estimatedCostUsd: 65,
        notes: 'Waterfall viewpoints and lunch',
      },
      {
        id: 'ap-4',
        name: 'Furka Pass Overlook',
        day: 3,
        timeWindow: '12:00 PM',
        category: 'scenic',
        estimatedCostUsd: 40,
        notes: 'Check seasonal pass closures before departure',
      },
      {
        id: 'ap-5',
        name: 'Zermatt Village',
        day: 4,
        timeWindow: '03:00 PM',
        category: 'landmark',
        estimatedCostUsd: 350,
        notes: 'Park in Täsch and transfer to car-free village',
      },
    ],
    groundedPlaces: [],
  },
  {
    id: 'demo-desert-canyons',
    title: 'Red Rock Canyon Corridor',
    regionLabel: 'Southwest Desert · Demo Sample',
    origin: 'Las Vegas, NV',
    destination: 'Moab, UT',
    durationDays: 4,
    budgetUsd: 1100,
    distanceKm: 740,
    driveHours: '9h 45m',
    travelMode: 'DRIVING',
    imageUrl: '/src/assets/images/route_heritage_desert_1797961974042.jpg',
    summary:
      'Open desert highways linking sandstone canyons, scenic mesa overlooks, and national park gateways.',
    summaryMarkdown: `> **Demo Mode Sample Itinerary** — Switch to **Live Mode** to generate real-time itineraries grounded directly in Google Maps.

## Day 1: Las Vegas to Zion Gateway
- **Morning**: Head northeast across Virgin River Gorge into Utah desert mesas.
- **Afternoon**: Scenic canyon overlook stops and visitor orientation.
- **Evening**: Sunset dinner near Springdale canyon entrance. Estimated day cost: ~$275.

## Day 2: Bryce Canyon Scenic Byway
- **Morning**: Climb through Red Canyon arches onto the high plateau.
- **Afternoon**: Loop major amphitheater viewpoints before late afternoon shadows.
- **Evening**: Stargazing under dark desert skies. Estimated day cost: ~$260.

## Day 3: Scenic Byway 12 to Capitol Reef
- **Morning**: Drive ridge-line desert roads with sweeping sandstone panoramas.
- **Afternoon**: Picnic stop and orchard overlook in Capitol Reef corridor.
- **Evening**: Overnight in Torrey or Hanksville region. Estimated day cost: ~$270.

## Day 4: Goblin Valley Corridor to Moab
- **Morning**: Cross wide high-desert plains toward Colorado River canyon walls.
- **Afternoon**: Arrive in Moab and explore local overlooks and riverfront trail.
- **Evening**: Relaxed dinner in town. Estimated day cost: ~$295.`,
    waypoints: [
      {
        id: 'dc-1',
        name: 'Las Vegas Departure Hub',
        day: 1,
        timeWindow: '08:00 AM',
        category: 'fuel',
        estimatedCostUsd: 60,
        notes: 'Stock water and fuel up before desert stretch',
      },
      {
        id: 'dc-2',
        name: 'Zion Canyon Gateway',
        day: 1,
        timeWindow: '02:00 PM',
        category: 'scenic',
        estimatedCostUsd: 215,
        notes: 'Afternoon canyon drive & lodging',
      },
      {
        id: 'dc-3',
        name: 'Bryce Amphitheater Rim',
        day: 2,
        timeWindow: '01:30 PM',
        category: 'scenic',
        estimatedCostUsd: 260,
        notes: 'Rim viewpoints & stargazing stay',
      },
      {
        id: 'dc-4',
        name: 'Scenic Byway 12 Overlook',
        day: 3,
        timeWindow: '11:00 AM',
        category: 'scenic',
        estimatedCostUsd: 55,
        notes: 'Midday rest and panorama stop',
      },
      {
        id: 'dc-5',
        name: 'Moab Riverfront',
        day: 4,
        timeWindow: '04:00 PM',
        category: 'landmark',
        estimatedCostUsd: 240,
        notes: 'Final evening dinner & red rock overlook',
      },
    ],
    groundedPlaces: [],
  },
];
