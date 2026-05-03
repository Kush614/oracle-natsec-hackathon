// ORACLE — Cesium camera presets (Sentinel mission3d pattern).
// Each preset positions the camera at an offset NE of the target, with a
// matching look-back heading + pitch + altitude.

type CesiumNamespace = typeof import('cesium');
type Viewer = import('cesium').Viewer;

export type PresetId = 'topdown' | 'helo' | 'ground' | 'iso' | 'wide';

export interface Preset {
  id: PresetId;
  label: string;
  description: string;
  hd: number; // heading degrees of approach axis
  pi: number; // pitch degrees (negative = looking down)
  off: number; // offset altitude in metres
}

export const PRESETS: Preset[] = [
  { id: 'topdown', label: 'Top-down',  description: '250m straight down',     hd: 0,   pi: -89, off: 250 },
  { id: 'helo',    label: 'Helo',      description: '350m NE @ −25°',          hd: 225, pi: -25, off: 350 },
  { id: 'ground',  label: 'Ground',    description: '60m almost level',        hd: 0,   pi: -8,  off: 60  },
  { id: 'iso',     label: 'Isometric', description: '250m @ −35°',             hd: 45,  pi: -35, off: 250 },
  { id: 'wide',    label: 'Wide',      description: '800m global navigation',  hd: 45,  pi: -35, off: 800 },
];

/** Best-fit preset for an entity type — what the cinematic dive should default to. */
export function presetForType(type: string | undefined): PresetId {
  switch (type) {
    case 'Vessel':       return 'helo';
    case 'Aircraft':     return 'iso';
    case 'Warning':      return 'iso';
    case 'IntelClaim':   return 'helo';
    case 'NewsEvent':    return 'wide';
    case 'Earthquake':   return 'iso';
    case 'NaturalEvent': return 'iso';
    case 'ConflictEvent':return 'iso';
    default:             return 'iso';
  }
}

export function flyToPreset(
  Cesium: CesiumNamespace,
  viewer: Viewer,
  lat: number,
  lon: number,
  preset: PresetId,
  baseAltMetres = 0,
  duration = 3.5,
  onComplete?: () => void,
): void {
  const p = PRESETS.find((x) => x.id === preset) ?? PRESETS[3]!;
  const headingRad = Cesium.Math.toRadians(p.hd);
  const cosLat = Math.cos(Cesium.Math.toRadians(lat));
  // Offset destination NE-ish based on the preset's heading.
  const ne_lat = lat + (p.off / 111000) * Math.cos(headingRad);
  const ne_lon = lon + (p.off / (111000 * Math.max(0.001, cosLat))) * Math.sin(headingRad);
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(ne_lon, ne_lat, baseAltMetres + p.off),
    orientation: {
      heading: Cesium.Math.toRadians((p.hd + 180) % 360),
      pitch: Cesium.Math.toRadians(p.pi),
      roll: 0,
    },
    duration,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
    complete: onComplete,
  });
}
