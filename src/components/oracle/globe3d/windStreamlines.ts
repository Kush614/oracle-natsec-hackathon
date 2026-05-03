// ORACLE — Wind streamlines (procedural Hadley/Ferrel/jet model).
//
// Adapted from the Sentinel mission3d.js pattern (E:/argus/sentinel) — 800
// particles, each a fading polyline that marches along the local wind vector
// then respawns. Visually similar to earth.nullschool.net.

type CesiumNamespace = typeof import('cesium');
type Viewer = import('cesium').Viewer;
type Entity = import('cesium').Entity;

interface Particle {
  lat: number;
  lon: number;
  alt: number;
  age: number;
  life: number;
  positions: import('cesium').Cartesian3[];
  entity: Entity | null;
}

const PARTICLE_COUNT = 800;
const TRAIL_LENGTH = 12;
const STEP_DEG = 0.6;

/** Procedural global wind vector at (lat, lon) — returns east/north m/s. */
function windUV(lat: number, lon: number): { u: number; v: number } {
  const phi = (lat * Math.PI) / 180;
  let u = -8 * Math.cos(phi); // tropical easterlies
  let v = 0;
  const absLat = Math.abs(lat);
  if (absLat > 30 && absLat < 70) u = 18 * Math.cos(((absLat - 50) * Math.PI) / 60); // mid-lat westerlies
  if (absLat >= 70) u = -6; // polar easterlies
  if (lat > 40 && lat < 60) {
    u += 15 * Math.exp(-Math.pow((lat - 50) / 5, 2)); // N hem jet
    v += 4 * Math.sin((lon * Math.PI) / 90);
  }
  if (lat < -40 && lat > -60) {
    u += 18 * Math.exp(-Math.pow((lat + 50) / 5, 2)); // S hem jet
  }
  // Indian Ocean monsoon perturbation
  if (lat > -10 && lat < 25 && lon > 60 && lon < 110) {
    u += 4 * Math.sin((lat * Math.PI) / 30);
    v += 6 * Math.cos((lon * Math.PI) / 90);
  }
  return { u, v };
}

function spawn(Cesium: CesiumNamespace): Particle {
  const lat = (Math.random() - 0.5) * 170;
  const lon = (Math.random() - 0.5) * 360;
  const alt = 6000 + Math.random() * 4000;
  return {
    lat, lon, alt,
    age: 0,
    life: 60 + Math.random() * 80,
    positions: [Cesium.Cartesian3.fromDegrees(lon, lat, alt)],
    entity: null,
  };
}

export class WindStreamlines {
  private particles: Particle[] = [];
  private tickRemove: (() => void) | null = null;
  private active = false;

  constructor(private Cesium: CesiumNamespace, private viewer: Viewer) {}

  isOn(): boolean { return this.active; }

  start(): void {
    if (this.active) return;
    this.active = true;
    const Cesium = this.Cesium;
    const viewer = this.viewer;
    for (let i = 0; i < PARTICLE_COUNT; i++) this.particles.push(spawn(Cesium));

    for (const p of this.particles) {
      p.entity = viewer.entities.add({
        polyline: {
          // CallbackProperty self-updates each frame from p.positions
          positions: new Cesium.CallbackProperty(() => p.positions, false),
          width: 1.5,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.3,
            color: Cesium.Color.fromCssColorString('#9ec5ff').withAlpha(0.85),
          }),
        },
      });
    }

    this.tickRemove = viewer.clock.onTick.addEventListener(() => {
      for (const p of this.particles) {
        const { u, v } = windUV(p.lat, p.lon);
        p.lon += u * STEP_DEG * 0.05;
        p.lat += v * STEP_DEG * 0.05;
        p.age += 1;
        p.positions.push(Cesium.Cartesian3.fromDegrees(p.lon, p.lat, p.alt));
        if (p.positions.length > TRAIL_LENGTH) p.positions.shift();
        if (p.age > p.life || Math.abs(p.lat) > 89 || Math.abs(p.lon) > 200) {
          const fresh = spawn(Cesium);
          p.lat = fresh.lat;
          p.lon = fresh.lon;
          p.alt = fresh.alt;
          p.age = 0;
          p.life = fresh.life;
          p.positions.length = 0;
          p.positions.push(Cesium.Cartesian3.fromDegrees(p.lon, p.lat, p.alt));
        }
      }
    });

    // Cesium clock must be ticking for the handler to run.
    viewer.clock.shouldAnimate = true;
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    for (const p of this.particles) {
      if (p.entity) {
        try { this.viewer.entities.remove(p.entity); } catch { /* ignore */ }
      }
    }
    this.particles = [];
    if (this.tickRemove) {
      try { this.tickRemove(); } catch { /* ignore */ }
      this.tickRemove = null;
    }
  }
}
