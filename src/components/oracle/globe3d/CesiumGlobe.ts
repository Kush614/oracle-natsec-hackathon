// ORACLE — 3D Cesium Globe.
// Lazy-loads cesium when first activated. Subscribes to the same ontology store
// as the 2D maplibre globe — every entity is rendered in both modes from the
// same source of truth.

import 'cesium/Build/Cesium/Widgets/widgets.css';
import './styles.css';
import { getState, subscribe } from '../lib/store';
import { selectObject } from '../lib/actions';
import { NARCO_CORRIDORS, UNDERSEA_CABLES } from '../seed/geo';
import { BASEMAPS, DEFAULT_BASEMAP, loadGoogle3DTiles, type BasemapId } from './imageryProviders';
import { WindStreamlines } from './windStreamlines';
import { PRESETS, presetForType, flyToPreset, type PresetId } from './viewPresets';
import { VesselMovie } from './vesselMovie';

// Type-only imports keep the bundle slim — actual Cesium ESM is lazy-loaded.
type CesiumNamespace = typeof import('cesium');
type Viewer = import('cesium').Viewer;
type Entity = import('cesium').Entity;
type ImageryLayer = import('cesium').ImageryLayer;
type Cesium3DTileset = import('cesium').Cesium3DTileset;

const ION_TOKEN = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_CESIUM_ION_TOKEN ?? '';

/** Color presets aligned with the 2D globe so toggling stays consistent. */
const COL = {
  vesselClean: '#4488ff',
  vesselWarn:  '#ffb347',
  vesselCrit:  '#ff4455',
  warningOpen: '#ff4455',
  warningRej:  '#666666',
  warningAct:  '#00ff88',
  claimHigh:   '#00ff88',
  claimMed:    '#ffb347',
  claimLow:    '#ff4455',
  flightMil:   '#ff4455',
  flightCiv:   '#9966ff',
  earthquake:  '#ffb347',
  natural:     '#ff7733',
  news:        '#4488ff',
  conflict:    '#ff4455',
  corridor:    '#ff4455',
  cable:       '#00d9ff',
};

export class CesiumGlobe {
  public readonly container: HTMLElement;
  private cesium: CesiumNamespace | null = null;
  private viewer: Viewer | null = null;
  private unsub: (() => void) | null = null;
  private entityIndex = new Map<string, Entity>();
  private mounted = false;

  private infoCard: HTMLElement;
  private controlsBox: HTMLElement;
  private currentBasemap: BasemapId = DEFAULT_BASEMAP;
  private currentImageryLayer: ImageryLayer | null = null;
  private googleTileset: Cesium3DTileset | null = null;
  private orbitTimer: number | null = null;
  private wind: WindStreamlines | null = null;
  private vesselMovie: VesselMovie | null = null;
  private currentPreset: PresetId = 'helo';

  constructor() {
    this.container = document.createElement('div');
    this.container.className = 'orcl-globe3d';
    this.infoCard = document.createElement('div');
    this.infoCard.className = 'orcl-3d-info';
    this.infoCard.style.display = 'none';
    this.controlsBox = document.createElement('div');
    this.controlsBox.className = 'orcl-3d-controls';
    this.container.appendChild(this.infoCard);
    this.container.appendChild(this.controlsBox);
    this.buildControls();
  }

  private buildControls(): void {
    this.controlsBox.innerHTML = '';
    const heading = document.createElement('div');
    heading.className = 'orcl-3d-controls-head';
    heading.textContent = 'Basemap';
    this.controlsBox.appendChild(heading);

    for (const preset of BASEMAPS) {
      const row = document.createElement('button');
      row.className = 'orcl-3d-basemap' + (preset.id === this.currentBasemap ? ' active' : '');
      row.dataset.id = preset.id;
      row.innerHTML =
        `<span class="orcl-3d-basemap-icon">${preset.icon}</span>` +
        `<span class="orcl-3d-basemap-meta"><span class="orcl-3d-basemap-label">${preset.label}</span><span class="orcl-3d-basemap-desc">${preset.description}</span></span>`;
      row.addEventListener('click', () => void this.setBasemap(preset.id));
      this.controlsBox.appendChild(row);
    }

    // Google Photorealistic 3D Tiles toggle (separate — it's a 3D tileset, not imagery)
    const sep = document.createElement('div');
    sep.className = 'orcl-3d-controls-head';
    sep.style.marginTop = '8px';
    sep.textContent = 'Photoreal 3D';
    this.controlsBox.appendChild(sep);

    const googleBtn = document.createElement('button');
    googleBtn.className = 'orcl-3d-basemap';
    googleBtn.id = 'orcl-3d-google-toggle';
    googleBtn.innerHTML =
      '<span class="orcl-3d-basemap-icon">🏙</span>' +
      '<span class="orcl-3d-basemap-meta"><span class="orcl-3d-basemap-label">Google 3D Tiles</span><span class="orcl-3d-basemap-desc">Photoreal city geometry · accept Google terms in Ion</span></span>';
    googleBtn.addEventListener('click', () => void this.toggleGoogleTileset());
    this.controlsBox.appendChild(googleBtn);

    // ---- View presets (Sentinel pattern) ----
    const presetHead = document.createElement('div');
    presetHead.className = 'orcl-3d-controls-head';
    presetHead.style.marginTop = '8px';
    presetHead.textContent = 'View Preset';
    this.controlsBox.appendChild(presetHead);

    const presetGrid = document.createElement('div');
    presetGrid.className = 'orcl-3d-presets';
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.className = 'orcl-3d-preset' + (p.id === this.currentPreset ? ' active' : '');
      b.dataset.id = p.id;
      b.textContent = p.label;
      b.title = p.description;
      b.addEventListener('click', () => {
        this.currentPreset = p.id;
        this.controlsBox.querySelectorAll<HTMLButtonElement>('.orcl-3d-preset').forEach((x) => {
          x.classList.toggle('active', x.dataset.id === p.id);
        });
        // Apply preset to current camera target if there is a recent selection.
        const target = getState().cameraTarget;
        if (target && this.viewer && this.cesium) {
          flyToPreset(this.cesium, this.viewer, target.lat, target.lon, p.id);
        }
      });
      presetGrid.appendChild(b);
    }
    this.controlsBox.appendChild(presetGrid);

    // ---- Wind streamlines ----
    const windHead = document.createElement('div');
    windHead.className = 'orcl-3d-controls-head';
    windHead.style.marginTop = '8px';
    windHead.textContent = 'Atmospheric';
    this.controlsBox.appendChild(windHead);

    const windBtn = document.createElement('button');
    windBtn.className = 'orcl-3d-basemap';
    windBtn.id = 'orcl-3d-wind-toggle';
    windBtn.innerHTML =
      '<span class="orcl-3d-basemap-icon">💨</span>' +
      '<span class="orcl-3d-basemap-meta"><span class="orcl-3d-basemap-label">Wind Streamlines</span><span class="orcl-3d-basemap-desc">800 procedural particles · Hadley/jet model</span></span>';
    windBtn.addEventListener('click', () => this.toggleWind());
    this.controlsBox.appendChild(windBtn);

    // ---- Vessel movie ----
    const movieHead = document.createElement('div');
    movieHead.className = 'orcl-3d-controls-head';
    movieHead.style.marginTop = '8px';
    movieHead.textContent = 'Time';
    this.controlsBox.appendChild(movieHead);

    const movieBtn = document.createElement('button');
    movieBtn.className = 'orcl-3d-basemap';
    movieBtn.id = 'orcl-3d-movie-toggle';
    movieBtn.innerHTML =
      '<span class="orcl-3d-basemap-icon">🎬</span>' +
      '<span class="orcl-3d-basemap-meta"><span class="orcl-3d-basemap-label">Vessel Movie</span><span class="orcl-3d-basemap-desc">Top vessels animate along their tracks</span></span>';
    movieBtn.addEventListener('click', () => this.toggleVesselMovie());
    this.controlsBox.appendChild(movieBtn);
  }

  private toggleVesselMovie(): void {
    if (!this.viewer || !this.cesium) return;
    if (!this.vesselMovie) this.vesselMovie = new VesselMovie(this.cesium, this.viewer);
    if (this.vesselMovie.isOn()) {
      this.vesselMovie.stop();
    } else {
      this.vesselMovie.start(Object.values(getState().vessels));
    }
    const btn = this.controlsBox.querySelector<HTMLButtonElement>('#orcl-3d-movie-toggle');
    if (btn) btn.classList.toggle('active', this.vesselMovie.isOn());
  }

  private toggleWind(): void {
    if (!this.viewer || !this.cesium) return;
    if (!this.wind) this.wind = new WindStreamlines(this.cesium, this.viewer);
    if (this.wind.isOn()) {
      this.wind.stop();
    } else {
      this.wind.start();
    }
    const btn = this.controlsBox.querySelector<HTMLButtonElement>('#orcl-3d-wind-toggle');
    if (btn) btn.classList.toggle('active', this.wind.isOn());
  }

  private updateGoogleButton(active: boolean, error?: string): void {
    const btn = this.controlsBox.querySelector<HTMLButtonElement>('#orcl-3d-google-toggle');
    if (!btn) return;
    btn.classList.toggle('active', active);
    const desc = btn.querySelector<HTMLElement>('.orcl-3d-basemap-desc');
    if (desc) {
      desc.textContent = error
        ? error.slice(0, 80)
        : active
        ? 'On — fly to a city for the wow'
        : 'Photoreal city geometry · accept Google terms in Ion';
    }
  }

  private showInfoCard(html: string): void {
    this.infoCard.innerHTML = html;
    this.infoCard.style.display = 'block';
  }

  private hideInfoCard(): void {
    this.infoCard.style.display = 'none';
  }

  private escape(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  }

  public async init(): Promise<void> {
    if (this.mounted) return;
    this.mounted = true;
    try {
      // Lazy-load Cesium itself — biggest dep in the project.
      const Cesium = (await import('cesium')) as CesiumNamespace;
      this.cesium = Cesium;
      Cesium.Ion.defaultAccessToken = ION_TOKEN;

      // World Terrain — 3D elevation everywhere on Earth.
      // Wrapped: if Ion is unreachable / token bad / asset not provisioned,
      // fall back to a flat ellipsoid so the rest of the viewer still works.
      let terrainProvider: import('cesium').TerrainProvider | undefined;
      try {
        terrainProvider = await Cesium.createWorldTerrainAsync({
          requestVertexNormals: true,
          requestWaterMask: true,
        });
      } catch (terrainErr) {
        // eslint-disable-next-line no-console
        console.warn('[Oracle3D] World Terrain unavailable, using flat ellipsoid:', terrainErr);
      }

      // Default basemap — Google Maps Satellite (no auth required).
      const defaultPreset = BASEMAPS.find((b) => b.id === DEFAULT_BASEMAP)!;
      const imageryProvider = await defaultPreset.build(Cesium);

      this.viewer = new Cesium.Viewer(this.container, {
        terrainProvider,
        baseLayerPicker: false,
        timeline: false,
        animation: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        geocoder: false,
        fullscreenButton: false,
        // infoBox + selectionIndicator use Knockout which requires unsafe-eval.
        // We render our own dark-themed info card instead.
        infoBox: false,
        selectionIndicator: false,
        skyBox: undefined,
        skyAtmosphere: undefined,
        contextOptions: { webgl: { alpha: false, preserveDrawingBuffer: false } },
      });

      // Replace the default imagery layer with our chosen basemap.
      this.viewer.imageryLayers.removeAll();
      this.currentImageryLayer = this.viewer.imageryLayers.addImageryProvider(
        imageryProvider as import('cesium').ImageryProvider,
      );

      // Atmosphere + sun shading + dynamic lighting.
      const scene = this.viewer.scene;
      scene.globe.enableLighting = true;
      if (scene.skyAtmosphere) {
        scene.skyAtmosphere.show = true;
        scene.skyAtmosphere.brightnessShift = 0.2;
        scene.skyAtmosphere.saturationShift = -0.1;
      }
      scene.fog.enabled = true;
      scene.fog.density = 1.5e-4;
      scene.globe.depthTestAgainstTerrain = true;
      scene.globe.showGroundAtmosphere = true;
      scene.backgroundColor = Cesium.Color.BLACK;

      // 3D buildings everywhere (Ion OSM Buildings).
      try {
        const buildings = await Cesium.createOsmBuildingsAsync();
        this.viewer.scene.primitives.add(buildings);
      } catch { /* Ion may have rate-limited the buildings asset — skip silently */ }

      // Initial camera — Middle East view per spec.
      this.viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(34.8, 32.0, 8_000_000),
        duration: 0,
      });

      // Click → select object + show custom info card + cinematic dive with
      // entity-type-aware preset (vessels → helo, infrastructure → iso, etc.)
      const handler = new Cesium.ScreenSpaceEventHandler(this.viewer.scene.canvas);
      handler.setInputAction((e: { position: import('cesium').Cartesian2 }) => {
        const picked = this.viewer!.scene.pick(e.position);
        if (Cesium.defined(picked) && picked?.id?.id) {
          const ent = picked.id as Entity;
          const meta = (ent.properties?.getValue?.(Cesium.JulianDate.now()) ?? {}) as { type?: string };
          const desc = ent.description?.getValue?.(Cesium.JulianDate.now()) ?? '';
          this.showInfoCard(
            `<div class="orcl-3d-info-head">${meta.type ?? 'Entity'} · ${this.escape(String(ent.id))}</div>${typeof desc === 'string' ? desc : ''}`,
          );
          const type = meta.type;
          const id = String(ent.id).replace(/^(?:vessel|warning|claim|track|flight|eq|nat|news|conflict|corridor|cable)-/, '');
          if (type === 'Vessel') selectObject('Vessel', id);
          else if (type === 'Warning') selectObject('Warning', id);
          else if (type === 'IntelClaim') selectObject('IntelClaim', id);

          // Cinematic dive with the preset best suited to this entity type.
          const pos = ent.position?.getValue?.(Cesium.JulianDate.now());
          if (pos) {
            const carto = Cesium.Cartographic.fromCartesian(pos);
            const lat = Cesium.Math.toDegrees(carto.latitude);
            const lon = Cesium.Math.toDegrees(carto.longitude);
            const preset = presetForType(type);
            this.flyTo(lat, lon, 0, 3.5, true, preset);
          }
        } else {
          this.hideInfoCard();
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      // Initial render + subscribe
      this.refresh();
      this.unsub = subscribe(() => this.refresh());
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Oracle3D] Cesium init failed', err);
      this.renderInitError(err);
    }
  }

  private renderInitError(err: unknown): void {
    this.container.innerHTML = '';
    const msg = err instanceof Error ? err.message : String(err);
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#ff4455;font-family:IBM Plex Mono,monospace;font-size:13px;text-align:center;padding:24px';
    div.innerHTML = `<div><div style="font-weight:700;letter-spacing:0.08em;margin-bottom:8px">3D GLOBE FAILED TO LOAD</div><div style="color:#7a9baf">${msg.slice(0, 240)}</div><div style="color:#3a5a6f;margin-top:12px;font-size:11px">Check VITE_CESIUM_ION_TOKEN in .env.local</div></div>`;
    this.container.appendChild(div);
  }

  public destroy(): void {
    this.stopOrbit();
    this.wind?.stop();
    this.wind = null;
    this.vesselMovie?.stop();
    this.vesselMovie = null;
    this.unsub?.();
    this.unsub = null;
    this.viewer?.destroy();
    this.viewer = null;
    this.googleTileset = null;
    this.currentImageryLayer = null;
    this.entityIndex.clear();
    this.mounted = false;
  }

  /** Cinematic dive — uses one of the named view presets (topdown/helo/ground/iso/wide).
   *  Defaults to `currentPreset`. After landing, auto-orbits for 8 seconds for that
   *  Google-immersive-view feel. */
  public flyTo(lat: number, lon: number, _heightLegacy = 300, duration = 3.5, cinematic = true, presetOverride?: PresetId): void {
    if (!this.viewer || !this.cesium) return;
    void _heightLegacy; // height is now baked into the preset.off — kept for sig compat
    this.stopOrbit();
    const preset = presetOverride ?? this.currentPreset;
    flyToPreset(this.cesium, this.viewer, lat, lon, preset, 0, duration, () => {
      if (cinematic && preset !== 'wide') this.startOrbit(lat, lon);
    });
  }

  /** Slow orbit around a point — ~360° over 30 seconds. Stops itself after 8s. */
  private startOrbit(lat: number, lon: number): void {
    if (!this.viewer || !this.cesium) return;
    const Cesium = this.cesium;
    this.stopOrbit();
    const center = Cesium.Cartesian3.fromDegrees(lon, lat, 0);
    const startAt = performance.now();
    const ROTATIONS_PER_SEC = (Math.PI * 2) / 30;
    const STOP_AFTER_MS = 8000;

    const tick = (): void => {
      if (!this.viewer) return;
      const elapsed = performance.now() - startAt;
      if (elapsed > STOP_AFTER_MS) { this.stopOrbit(); return; }
      // Rotate camera around the target point — keeps the dive cinematic.
      this.viewer.camera.lookAtTransform(
        Cesium.Transforms.eastNorthUpToFixedFrame(center),
        new Cesium.HeadingPitchRange(
          ROTATIONS_PER_SEC * (elapsed / 1000),
          Cesium.Math.toRadians(-25),
          1500,
        ),
      );
      this.orbitTimer = requestAnimationFrame(tick);
    };
    this.orbitTimer = requestAnimationFrame(tick);
  }

  private stopOrbit(): void {
    if (this.orbitTimer != null) {
      cancelAnimationFrame(this.orbitTimer);
      this.orbitTimer = null;
    }
    if (this.viewer && this.cesium) {
      // Release the lookAt transform so the user can free-navigate again.
      this.viewer.camera.lookAtTransform(this.cesium.Matrix4.IDENTITY);
    }
  }

  /** Switch the basemap imagery layer. Smooth fade — old layer kept until new
   *  one is ready, then removed. */
  public async setBasemap(id: BasemapId): Promise<void> {
    if (!this.viewer || !this.cesium) return;
    if (id === this.currentBasemap) return;
    const preset = BASEMAPS.find((b) => b.id === id);
    if (!preset) return;
    try {
      const provider = await preset.build(this.cesium);
      const layers = this.viewer.imageryLayers;
      const newLayer = layers.addImageryProvider(provider as import('cesium').ImageryProvider);
      // Fade in: keep old layer alive until new is ready (Cesium handles tile load).
      if (this.currentImageryLayer) layers.remove(this.currentImageryLayer);
      this.currentImageryLayer = newLayer;
      this.currentBasemap = id;
      // Update buttons
      this.controlsBox.querySelectorAll<HTMLButtonElement>('.orcl-3d-basemap').forEach((b) => {
        b.classList.toggle('active', b.dataset.id === id);
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[Oracle3D] setBasemap failed', id, err);
    }
  }

  /** Toggle Google Photorealistic 3D Tiles tileset. Real "immersive view" data. */
  public async toggleGoogleTileset(): Promise<void> {
    if (!this.viewer || !this.cesium) return;
    if (this.googleTileset) {
      this.viewer.scene.primitives.remove(this.googleTileset);
      this.googleTileset = null;
      this.updateGoogleButton(false);
      return;
    }
    try {
      this.updateGoogleButton(false, 'Loading Google 3D Tiles…');
      const tileset = (await loadGoogle3DTiles(this.cesium)) as Cesium3DTileset;
      this.viewer.scene.primitives.add(tileset);
      this.googleTileset = tileset;
      this.updateGoogleButton(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.updateGoogleButton(false, msg.includes('terms') || msg.includes('not authorized')
        ? 'Accept Google 3D Tiles terms in Ion dashboard first'
        : 'Failed: ' + msg);
    }
  }

  /** Sync ontology state → Cesium entities. Diff-aware: removes stale entities. */
  private refresh(): void {
    if (!this.viewer || !this.cesium) return;
    const Cesium = this.cesium;
    const state = getState();
    const layers = state.activeLayers;
    const seen = new Set<string>();

    // ---- VESSELS ----
    if (layers.includes('vessels')) {
      for (const v of Object.values(state.vessels)) {
        const id = `vessel-${v.id}`;
        seen.add(id);
        const color = v.phantomScore > 70 ? COL.vesselCrit : v.phantomScore > 40 ? COL.vesselWarn : COL.vesselClean;
        let ent = this.entityIndex.get(id);
        if (!ent) {
          ent = this.viewer.entities.add({
            id,
            position: Cesium.Cartesian3.fromDegrees(v.lon, v.lat),
            point: {
              pixelSize: v.phantomScore > 70 ? 14 : 10,
              color: Cesium.Color.fromCssColorString(color).withAlpha(0.95),
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 1.5,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              scaleByDistance: new Cesium.NearFarScalar(1e4, 2.0, 1e7, 0.4),
            },
            label: {
              text: v.name,
              font: '10px IBM Plex Mono',
              fillColor: Cesium.Color.fromCssColorString(color),
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -16),
              showBackground: false,
              translucencyByDistance: new Cesium.NearFarScalar(1e5, 1.0, 1e7, 0.0),
              // Hide labels when zoomed all the way out — Sentinel pattern
              distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5_000_000),
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            },
            description: `<div style="padding:8px"><b>PHANTOM ${v.phantomScore}/100</b><br/>Flag: ${v.flag}<br/>OFAC: ${v.ofacSanctioned ? 'SANCTIONED' : 'Clear'}<br/>Last seen: ${new Date(v.lastSeen).toLocaleString()}</div>`,
            properties: { type: 'Vessel', mmsi: v.id },
          });
          this.entityIndex.set(id, ent);
        } else {
          ent.position = Cesium.Cartesian3.fromDegrees(v.lon, v.lat) as unknown as typeof ent.position;
          if (ent.point) ent.point.color = Cesium.Color.fromCssColorString(color).withAlpha(0.95) as unknown as typeof ent.point.color;
        }

        // Track polyline
        if (v.trackHistory.length > 1) {
          const tid = `track-${v.id}`;
          seen.add(tid);
          if (!this.entityIndex.has(tid)) {
            this.entityIndex.set(
              tid,
              this.viewer.entities.add({
                id: tid,
                polyline: {
                  positions: Cesium.Cartesian3.fromDegreesArray(v.trackHistory.flatMap((p) => [p.lon, p.lat])),
                  width: 1.5,
                  material: new Cesium.PolylineGlowMaterialProperty({
                    glowPower: 0.15,
                    color: Cesium.Color.fromCssColorString(color).withAlpha(0.5),
                  }),
                  clampToGround: true,
                },
              }),
            );
          }
        }
      }
    }

    // ---- WARNINGS ----
    if (layers.includes('warnings')) {
      for (const w of Object.values(state.warnings)) {
        if (w.lat === undefined || w.lon === undefined) continue;
        const id = `warning-${w.id}`;
        seen.add(id);
        const color = w.state === 'FORMALLY_REJECTED' ? COL.warningRej : w.state === 'ACTED_ON' ? COL.warningAct : COL.warningOpen;
        if (!this.entityIndex.has(id)) {
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(w.lon, w.lat),
              ellipse: {
                semiMinorAxis: 60_000,
                semiMajorAxis: 60_000,
                material: Cesium.Color.fromCssColorString(color).withAlpha(0.12),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(color).withAlpha(0.85),
                outlineWidth: 2,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              },
              description: `<div style="padding:8px"><b>${w.id}</b> · ${w.state.replace('_', ' ')}<br/><br/>${w.threatDescription}<br/><br/>Issued by ${w.issuedBy}</div>`,
              properties: { type: 'Warning' },
            }),
          );
        }
      }
    }

    // ---- INTEL CLAIMS ----
    if (layers.includes('claims')) {
      for (const c of Object.values(state.claims)) {
        const id = `claim-${c.id}`;
        seen.add(id);
        const color = c.verificationScore >= 0.7 ? COL.claimHigh : c.verificationScore >= 0.4 ? COL.claimMed : COL.claimLow;
        if (!this.entityIndex.has(id)) {
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(c.lon, c.lat),
              point: {
                pixelSize: 10,
                color: Cesium.Color.fromCssColorString(color).withAlpha(0.95),
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 1.5,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              },
              billboard: undefined,
              description: `<div style="padding:8px"><b>${c.id}</b><br/>${c.description}<br/><br/>Verification ${(c.verificationScore * 100).toFixed(0)}%${c.threatLevel ? ' · ' + c.threatLevel : ''}</div>`,
              properties: { type: 'IntelClaim' },
            }),
          );
        }
      }
    }

    // ---- AIRCRAFT (OpenSky) ----
    if (layers.includes('flights')) {
      for (const a of Object.values(state.aircraft)) {
        const id = `flight-${a.icao24}`;
        seen.add(id);
        let ent = this.entityIndex.get(id);
        const color = a.isMilitary ? COL.flightMil : COL.flightCiv;
        if (!ent) {
          ent = this.viewer.entities.add({
            id,
            position: Cesium.Cartesian3.fromDegrees(a.lon, a.lat, a.altitude ?? 10_000),
            point: {
              pixelSize: a.isMilitary ? 7 : 4,
              color: Cesium.Color.fromCssColorString(color).withAlpha(0.85),
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: a.isMilitary ? 1 : 0,
            },
            label: a.isMilitary && a.callsign ? {
              text: a.callsign,
              font: '9px IBM Plex Mono',
              fillColor: Cesium.Color.fromCssColorString(color),
              pixelOffset: new Cesium.Cartesian2(0, -12),
              translucencyByDistance: new Cesium.NearFarScalar(1e5, 1.0, 1e7, 0.0),
              distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 2_000_000),
            } : undefined,
            properties: { type: 'Aircraft' },
          });
          this.entityIndex.set(id, ent);
        } else {
          ent.position = Cesium.Cartesian3.fromDegrees(a.lon, a.lat, a.altitude ?? 10_000) as unknown as typeof ent.position;
        }
      }
    }

    // ---- EARTHQUAKES (USGS) ----
    if (layers.includes('earthquakes')) {
      for (const e of Object.values(state.earthquakes)) {
        const id = `eq-${e.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(e.lon, e.lat),
              ellipse: {
                semiMinorAxis: Math.max(20_000, e.mag * 25_000),
                semiMajorAxis: Math.max(20_000, e.mag * 25_000),
                material: Cesium.Color.fromCssColorString(COL.earthquake).withAlpha(0.18),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(COL.earthquake).withAlpha(0.7),
              },
              description: `<div style="padding:8px"><b>M${e.mag} ${e.place}</b><br/>Depth: ${e.depth.toFixed(1)}km<br/>${new Date(e.time).toLocaleString()}</div>`,
              properties: { type: 'Earthquake' },
            }),
          );
        }
      }
    }

    // ---- NATURAL EVENTS (NASA EONET) ----
    if (layers.includes('natural')) {
      for (const ev of Object.values(state.naturalEvents)) {
        const id = `nat-${ev.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(ev.lon, ev.lat),
              point: {
                pixelSize: 6,
                color: Cesium.Color.fromCssColorString(COL.natural).withAlpha(0.85),
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 1,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              },
              description: `<div style="padding:8px"><b>${ev.title}</b><br/>${ev.category} · ${new Date(ev.date).toLocaleDateString()}</div>`,
              properties: { type: 'NaturalEvent' },
            }),
          );
        }
      }
    }

    // ---- NEWS (GDELT geo points) ----
    if (layers.includes('news')) {
      for (const n of state.newsEvents.slice(0, 60)) {
        if (typeof n.lat !== 'number' || typeof n.lon !== 'number') continue;
        const id = `news-${n.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(n.lon, n.lat),
              point: {
                pixelSize: 4,
                color: Cesium.Color.fromCssColorString(COL.news).withAlpha(0.6),
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              },
              description: `<div style="padding:8px"><a href="${n.url}" target="_blank" style="color:#4488ff">${n.title}</a><br/>${n.domain}</div>`,
              properties: { type: 'NewsEvent' },
            }),
          );
        }
      }
    }

    // ---- ACLED CONFLICTS ----
    if (layers.includes('conflicts')) {
      for (const ev of state.conflictEvents) {
        const id = `conflict-${ev.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          const radius = Math.max(15_000, ev.fatalities * 4_000);
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              position: Cesium.Cartesian3.fromDegrees(ev.lon, ev.lat),
              ellipse: {
                semiMinorAxis: radius,
                semiMajorAxis: radius,
                material: Cesium.Color.fromCssColorString(COL.conflict).withAlpha(0.18),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(COL.conflict).withAlpha(0.6),
              },
              description: `<div style="padding:8px"><b>${ev.country} · ${ev.location}</b><br/>${ev.type} — ${ev.subType}<br/>Fatalities: ${ev.fatalities}<br/>${ev.date}<br/><br/>${ev.notes}</div>`,
              properties: { type: 'ConflictEvent' },
            }),
          );
        }
      }
    }

    // ---- TRAFFICKING CORRIDORS ----
    if (layers.includes('corridors')) {
      for (const c of NARCO_CORRIDORS) {
        const id = `corridor-${c.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          const flat = c.coordinates.flatMap(([lon, lat]) => [lon, lat]);
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              polygon: {
                hierarchy: Cesium.Cartesian3.fromDegreesArray(flat),
                material: Cesium.Color.fromCssColorString(COL.corridor).withAlpha(0.08),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(COL.corridor).withAlpha(0.45),
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              },
              description: `<div style="padding:8px"><b>${c.name}</b><br/>Threat: ${c.threat}</div>`,
              properties: { type: 'Corridor' },
            }),
          );
        }
      }
    }

    // ---- UNDERSEA CABLES ----
    if (layers.includes('cables')) {
      for (const cable of UNDERSEA_CABLES) {
        const id = `cable-${cable.id}`;
        seen.add(id);
        if (!this.entityIndex.has(id)) {
          const flat = cable.coords.flatMap(([lon, lat]) => [lon, lat]);
          this.entityIndex.set(
            id,
            this.viewer.entities.add({
              id,
              polyline: {
                positions: Cesium.Cartesian3.fromDegreesArray(flat),
                width: 1.4,
                material: new Cesium.PolylineGlowMaterialProperty({
                  glowPower: 0.1,
                  color: Cesium.Color.fromCssColorString(COL.cable).withAlpha(0.5),
                }),
                clampToGround: true,
              },
              description: `<div style="padding:8px"><b>Undersea cable: ${cable.name}</b></div>`,
              properties: { type: 'Cable' },
            }),
          );
        }
      }
    }

    // ---- Diff: remove entities that are no longer present ----
    for (const [id, ent] of this.entityIndex) {
      if (!seen.has(id)) {
        this.viewer.entities.remove(ent);
        this.entityIndex.delete(id);
      }
    }

    // Camera target from store
    const target = state.cameraTarget;
    if (target) {
      this.flyTo(target.lat, target.lon, target.zoom ? 200_000 / Math.max(1, target.zoom / 5) : 200_000);
    }
  }
}
