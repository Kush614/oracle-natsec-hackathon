// ORACLE — Live satellite imagery URL builders.
//
// Sources (all CORS-clean, no auth):
//   * NOAA GOES-16 GEOCOLOR  — geostationary full-disk + regional sectors,
//     refreshed every 10 minutes. https://www.star.nesdis.noaa.gov/GOES/
//   * NASA EPIC (DSCOVR L1) — full-disk Earth from L1 lagrange point, daily.
//     https://epic.gsfc.nasa.gov/
//   * NASA Worldview Snapshot (GIBS) — parameterized snapshot of any region
//     and date for any GIBS layer. https://wvs.earthdata.nasa.gov/
//
// Tied to ORACLE: per-assumption lat/lon, top-PHANTOM vessel positions,
// top-fatality ACLED events. Each tile auto-renders the latest available
// imagery for that location.

import { getState } from '../lib/store';

export interface SatelliteTile {
  id: string;
  label: string;
  caption: string;
  imageUrl: string;
  source: string;
  capturedAt: string;
  lat?: number;
  lon?: number;
  refreshUrl: () => string; // returns a fresh URL with cache-buster
}

// ---- NOAA GOES-16 -----------------------------------------------

const GOES_BASE = 'https://cdn.star.nesdis.noaa.gov/GOES16/ABI';

interface GoesView {
  id: string;
  label: string;
  path: string;            // sector path under GOES_BASE
  productSize: string;     // e.g. "1808x1808"
}

const GOES_VIEWS: GoesView[] = [
  { id: 'GOES16-FD', label: 'GOES-16 Full Disk (Western Hemisphere)', path: 'FD/GEOCOLOR/latest.jpg', productSize: '1808x1808' },
  { id: 'GOES16-CONUS', label: 'GOES-16 CONUS', path: 'CONUS/GEOCOLOR/latest.jpg', productSize: '1250x750' },
  { id: 'GOES16-CAR', label: 'GOES-16 Caribbean', path: 'SECTOR/car/GEOCOLOR/latest.jpg', productSize: '1200x1200' },
  { id: 'GOES16-NA', label: 'GOES-16 North Atlantic', path: 'SECTOR/na/GEOCOLOR/latest.jpg', productSize: '1200x1200' },
  { id: 'GOES16-EUS', label: 'GOES-16 Eastern US', path: 'SECTOR/eus/GEOCOLOR/latest.jpg', productSize: '1200x1200' },
];

function goesTile(view: GoesView): SatelliteTile {
  const build = (): string => `${GOES_BASE}/${view.path}?t=${Date.now()}`;
  return {
    id: view.id,
    label: view.label,
    caption: 'NOAA GOES-16 · GEOCOLOR · refreshed every 10 minutes',
    imageUrl: build(),
    source: 'NOAA GOES-16',
    capturedAt: new Date().toISOString(),
    refreshUrl: build,
  };
}

// ---- NASA Worldview Snapshot (GIBS) -----------------------------

const WV_BASE = 'https://wvs.earthdata.nasa.gov/api/v1/snapshot';
const DEFAULT_LAYER = 'MODIS_Terra_CorrectedReflectance_TrueColor';
const FIRES_LAYER = 'VIIRS_SNPP_Thermal_Anomalies_375m_Day';

function todayUtc(): string {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10); // yesterday — today's pass may not be processed yet
}

function bbox(lat: number, lon: number, span = 4): { south: number; west: number; north: number; east: number } {
  return {
    south: Math.max(-90, lat - span),
    west: Math.max(-180, lon - span),
    north: Math.min(90, lat + span),
    east: Math.min(180, lon + span),
  };
}

interface WorldviewOpts {
  lat: number;
  lon: number;
  span?: number;     // half-side of bbox in degrees
  layer?: string;
  date?: string;
  width?: number;
  height?: number;
}

function worldviewUrl(opts: WorldviewOpts): string {
  const { lat, lon, span = 4, layer = DEFAULT_LAYER, date = todayUtc(), width = 720, height = 540 } = opts;
  const b = bbox(lat, lon, span);
  const params = new URLSearchParams({
    REQUEST: 'GetSnapshot',
    BBOX: `${b.south},${b.west},${b.north},${b.east}`,
    CRS: 'EPSG:4326',
    LAYERS: layer,
    FORMAT: 'image/jpeg',
    WIDTH: String(width),
    HEIGHT: String(height),
    TIME: date,
  });
  return `${WV_BASE}?${params.toString()}`;
}

function worldviewTile(opts: {
  id: string;
  label: string;
  caption: string;
  lat: number;
  lon: number;
  span?: number;
  layer?: string;
}): SatelliteTile {
  const wvOpts: WorldviewOpts = { lat: opts.lat, lon: opts.lon, span: opts.span ?? 4, layer: opts.layer };
  const build = (): string => worldviewUrl({ ...wvOpts, date: todayUtc() });
  return {
    id: opts.id,
    label: opts.label,
    caption: opts.caption,
    imageUrl: build(),
    source: 'NASA Worldview / MODIS',
    capturedAt: todayUtc(),
    lat: opts.lat,
    lon: opts.lon,
    refreshUrl: build,
  };
}

// ---- NASA EPIC (DSCOVR) -----------------------------------------
// Latest natural-color image. The metadata endpoint requires DEMO_KEY but
// the CDN serves images directly. We use the predictable date-keyed path.

const EPIC_BASE = 'https://epic.gsfc.nasa.gov';

async function fetchLatestEpic(): Promise<SatelliteTile | null> {
  try {
    const r = await fetch(`${EPIC_BASE}/api/natural`);
    if (!r.ok) return null;
    const arr = (await r.json()) as Array<{ image: string; date: string; caption?: string }>;
    const latest = arr[0];
    if (!latest) return null;
    const [date] = latest.date.split(' ');
    const y = date!.slice(0, 4), m = date!.slice(5, 7), d = date!.slice(8, 10);
    const path = `${EPIC_BASE}/archive/natural/${y}/${m}/${d}/jpg/${latest.image}.jpg`;
    return {
      id: 'EPIC-LATEST',
      label: 'NASA EPIC — full-disk Earth (DSCOVR L1)',
      caption: `NASA DSCOVR EPIC · ${latest.date} UTC${latest.caption ? ' · ' + latest.caption : ''}`,
      imageUrl: path,
      source: 'NASA EPIC',
      capturedAt: latest.date.replace(' ', 'T') + 'Z',
      refreshUrl: () => path,
    };
  } catch {
    return null;
  }
}

// ---- Public catalog ---------------------------------------------

export async function buildLiveSatelliteTiles(): Promise<SatelliteTile[]> {
  const tiles: SatelliteTile[] = [];

  // Always-on GOES-16 layers
  for (const v of GOES_VIEWS) tiles.push(goesTile(v));

  // EPIC daily
  const epic = await fetchLatestEpic();
  if (epic) tiles.push(epic);

  // ORACLE assumption locations
  const assumptions = Object.values(getState().assumptions);
  for (const a of assumptions) {
    if (a.lat === undefined || a.lon === undefined) continue;
    tiles.push(
      worldviewTile({
        id: `WV-A-${a.id}`,
        label: `Worldview · ${a.id} (${a.text.slice(0, 40)}…)`,
        caption: `MODIS true-color over assumption location · ${todayUtc()}`,
        lat: a.lat,
        lon: a.lon,
        span: a.id === 'A-003' ? 6 : 3, // wider for Iraq
      }),
    );
  }

  // Top-3 PHANTOM vessels by score
  const vessels = Object.values(getState().vessels)
    .sort((a, b) => b.phantomScore - a.phantomScore)
    .slice(0, 3);
  for (const v of vessels) {
    tiles.push(
      worldviewTile({
        id: `WV-V-${v.id}`,
        label: `Worldview · vessel ${v.name} (${v.id})`,
        caption: `MODIS true-color over last vessel position · phantom ${v.phantomScore}`,
        lat: v.lat,
        lon: v.lon,
        span: 2,
      }),
    );
  }

  // Top conflict events from ACLED if loaded
  const acled = getState().conflictEvents
    .slice()
    .sort((a, b) => b.fatalities - a.fatalities)
    .slice(0, 3);
  for (const ev of acled) {
    tiles.push(
      worldviewTile({
        id: `WV-C-${ev.id}`,
        label: `Worldview · ${ev.country} ${ev.location}`,
        caption: `${ev.type} · ${ev.fatalities} fatalities · ${ev.date}`,
        lat: ev.lat,
        lon: ev.lon,
        span: 2,
        layer: FIRES_LAYER, // active-fire overlay shows hot signatures from explosions/fires
      }),
    );
  }

  return tiles;
}

export const SATELLITE_REFRESH_MS = 10 * 60 * 1000;
