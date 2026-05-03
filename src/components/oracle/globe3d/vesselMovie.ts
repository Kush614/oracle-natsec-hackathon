// ORACLE — Time-animated vessel tracks (Sentinel CUAS movie pattern).
//
// Replaces static vessel points with SampledPositionProperty entities that
// animate along their seeded trackHistory under the Cesium clock. Each vessel
// gets a glowing trail polyline; labels fade with distance.

import type { Vessel } from '../lib/types';

type CesiumNamespace = typeof import('cesium');
type Viewer = import('cesium').Viewer;
type Entity = import('cesium').Entity;

interface MovieEntity {
  vesselId: string;
  point: Entity;
  trail: Entity;
}

export class VesselMovie {
  private active = false;
  private entities: MovieEntity[] = [];
  private clockRestoreState: { multiplier: number; shouldAnimate: boolean } | null = null;

  constructor(private Cesium: CesiumNamespace, private viewer: Viewer) {}

  isOn(): boolean { return this.active; }

  /** Start movie mode for the top-N highest-PHANTOM vessels. */
  start(vessels: Vessel[], topN = 5): void {
    if (this.active) return;
    this.active = true;
    const Cesium = this.Cesium;
    const viewer = this.viewer;

    // Save clock state so we can restore on stop()
    this.clockRestoreState = {
      multiplier: viewer.clock.multiplier,
      shouldAnimate: viewer.clock.shouldAnimate,
    };

    // Pick the most demoable vessels.
    const candidates = vessels
      .filter((v) => v.trackHistory.length >= 2)
      .sort((a, b) => b.phantomScore - a.phantomScore)
      .slice(0, topN);

    if (candidates.length === 0) return;

    // Universal clock window — span all tracks.
    const allTimes = candidates.flatMap((v) => v.trackHistory.map((p) => new Date(p.ts).getTime()));
    const minTs = Math.min(...allTimes);
    const maxTs = Math.max(...allTimes);
    const start = Cesium.JulianDate.fromDate(new Date(minTs));
    const stop = Cesium.JulianDate.fromDate(new Date(maxTs));

    viewer.clock.startTime = start.clone();
    viewer.clock.currentTime = start.clone();
    viewer.clock.stopTime = stop.clone();
    viewer.clock.clockRange = Cesium.ClockRange.LOOP_STOP;
    // Speed up to make the demo digestible — 1 day of track in ~6s.
    const totalSeconds = (maxTs - minTs) / 1000;
    viewer.clock.multiplier = Math.max(60, totalSeconds / 6);
    viewer.clock.shouldAnimate = true;

    for (const v of candidates) {
      const sampled = new Cesium.SampledPositionProperty();
      for (const p of v.trackHistory) {
        sampled.addSample(
          Cesium.JulianDate.fromDate(new Date(p.ts)),
          Cesium.Cartesian3.fromDegrees(p.lon, p.lat, 0),
        );
      }

      const color = v.phantomScore > 70 ? '#ff4455' : v.phantomScore > 40 ? '#ffb347' : '#4488ff';

      const point = viewer.entities.add({
        id: `movie-${v.id}`,
        name: v.name,
        position: sampled,
        point: {
          pixelSize: v.phantomScore > 70 ? 14 : 10,
          color: Cesium.Color.fromCssColorString(color).withAlpha(0.95),
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 1.5,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scaleByDistance: new Cesium.NearFarScalar(1e4, 2.0, 1e7, 0.4),
        },
        label: {
          text: `${v.name} · PHANTOM ${v.phantomScore}`,
          font: '11px IBM Plex Mono',
          fillColor: Cesium.Color.fromCssColorString(color),
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(12, -10),
          // Sentinel pattern — labels fade out when zoomed out
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5_000_000),
        },
        // Trail: persistent path that traces the entity over time.
        path: {
          show: true,
          width: 2.5,
          leadTime: 0,
          trailTime: totalSeconds,
          resolution: 60,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: Cesium.Color.fromCssColorString(color).withAlpha(0.7),
          }),
        },
      });

      // Static reference outline of the whole track so users see the full path
      // even before time-current reaches the end.
      const trail = viewer.entities.add({
        id: `movie-trail-${v.id}`,
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray(v.trackHistory.flatMap((p) => [p.lon, p.lat])),
          width: 1,
          material: Cesium.Color.fromCssColorString(color).withAlpha(0.18),
          clampToGround: true,
        },
      });

      this.entities.push({ vesselId: v.id, point, trail });
    }
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    for (const e of this.entities) {
      try { this.viewer.entities.remove(e.point); } catch { /* ignore */ }
      try { this.viewer.entities.remove(e.trail); } catch { /* ignore */ }
    }
    this.entities = [];
    if (this.clockRestoreState) {
      this.viewer.clock.multiplier = this.clockRestoreState.multiplier;
      this.viewer.clock.shouldAnimate = this.clockRestoreState.shouldAnimate;
      this.clockRestoreState = null;
    }
  }
}
