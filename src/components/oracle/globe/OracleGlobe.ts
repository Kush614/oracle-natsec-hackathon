// ORACLE — Maplibre-gl globe canvas.
// Renders vessels, warnings, claims, conflicts, corridors, cables.
// Subscribes to the ontology store and re-renders entity layers on change.

import maplibregl from 'maplibre-gl';
import type { Map as MlMap, GeoJSONSource } from 'maplibre-gl';
import { getState, subscribe } from '../lib/store';
import { selectObject, flyTo as actFlyTo } from '../lib/actions';
import { NARCO_CORRIDORS, UNDERSEA_CABLES } from '../seed/geo';
import '../data/store-extras';

const DARK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '',
      maxzoom: 18,
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#080b0f' } },
    {
      id: 'osm-dark',
      type: 'raster',
      source: 'osm',
      paint: { 'raster-opacity': 0.55, 'raster-saturation': -0.5, 'raster-contrast': 0.2 },
    },
  ],
};

export class OracleGlobe {
  public readonly container: HTMLElement;
  private map: MlMap | null = null;
  private unsub: (() => void) | null = null;

  constructor() {
    this.container = document.createElement('div');
    this.container.className = 'orcl-globe';
  }

  public init(): void {
    if (this.map) return;
    try {
      this.map = new maplibregl.Map({
        container: this.container,
        style: DARK_STYLE,
        center: [34.8, 32.0],
        zoom: 2.4,
        renderWorldCopies: true,
        attributionControl: false,
        interactive: true,
      });

      this.map.on('load', () => this.installLayers());

      // Try globe projection (maplibre-gl 5+). Catch on older versions.
      this.map.on('style.load', () => {
        try {
          const m = this.map as unknown as { setProjection?: (p: { type: string }) => void };
          m.setProjection?.({ type: 'globe' });
        } catch { /* not supported on this version — flat is fine */ }
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Oracle] Globe init failed', err);
    }

    this.unsub = subscribe((s) => {
      this.refresh();
      if (s.cameraTarget && this.map) {
        this.map.flyTo({
          center: [s.cameraTarget.lon, s.cameraTarget.lat],
          zoom: s.cameraTarget.zoom ?? 5,
          speed: 1.2,
          essential: true,
        });
      }
    });
  }

  public destroy(): void {
    this.unsub?.();
    this.unsub = null;
    this.map?.remove();
    this.map = null;
  }

  public flyTo(lat: number, lon: number, zoom = 5): void {
    actFlyTo(lat, lon, zoom);
  }

  // ---- Layer construction ---------------------------------------

  private installLayers(): void {
    const map = this.map;
    if (!map) return;

    // === Static layers (corridors, cables, conflicts) ===
    map.addSource('orcl-corridors', { type: 'geojson', data: this.corridorsGeoJSON() });
    map.addLayer({
      id: 'orcl-corridors-fill',
      type: 'fill',
      source: 'orcl-corridors',
      paint: {
        'fill-color': ['match', ['get', 'threat'], 'narco', '#ff4455', 'shadow', '#ffb347', 'sanctioned', '#9966ff', '#666'],
        'fill-opacity': 0.08,
      },
    });
    map.addLayer({
      id: 'orcl-corridors-line',
      type: 'line',
      source: 'orcl-corridors',
      paint: {
        'line-color': ['match', ['get', 'threat'], 'narco', '#ff4455', 'shadow', '#ffb347', '#666'],
        'line-opacity': 0.4,
        'line-width': 1.5,
        'line-dasharray': [2, 2],
      },
    });

    map.addSource('orcl-cables', { type: 'geojson', data: this.cablesGeoJSON() });
    map.addLayer({
      id: 'orcl-cables-line',
      type: 'line',
      source: 'orcl-cables',
      paint: {
        'line-color': '#00d9ff',
        'line-opacity': 0.35,
        'line-width': 1.2,
      },
    });

    // Conflict events — live from ACLED (replaces the static CONFLICT_HOTSPOTS)
    map.addSource('orcl-conflicts', { type: 'geojson', data: this.conflictsGeoJSON() });
    map.addLayer({
      id: 'orcl-conflicts-circle',
      type: 'circle',
      source: 'orcl-conflicts',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'fatalities'], 0, 6, 50, 28],
        'circle-color': '#ff4455',
        'circle-opacity': 0.25,
        'circle-blur': 0.6,
      },
    });

    // Aircraft (OpenSky)
    map.addSource('orcl-flights', { type: 'geojson', data: this.flightsGeoJSON() });
    map.addLayer({
      id: 'orcl-flights-circle',
      type: 'circle',
      source: 'orcl-flights',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'isMilitary'], true], 5, 2.5],
        'circle-color': ['case', ['==', ['get', 'isMilitary'], true], '#ff4455', '#9966ff'],
        'circle-opacity': 0.7,
        'circle-stroke-width': ['case', ['==', ['get', 'isMilitary'], true], 1, 0],
        'circle-stroke-color': '#000',
      },
    });

    // Earthquakes (USGS)
    map.addSource('orcl-earthquakes', { type: 'geojson', data: this.earthquakesGeoJSON() });
    map.addLayer({
      id: 'orcl-earthquakes-circle',
      type: 'circle',
      source: 'orcl-earthquakes',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 0, 4, 8, 24],
        'circle-color': '#ffb347',
        'circle-opacity': 0.35,
        'circle-blur': 0.4,
        'circle-stroke-color': '#ffb347',
        'circle-stroke-width': 1,
        'circle-stroke-opacity': 0.8,
      },
    });

    // Natural events (NASA EONET)
    map.addSource('orcl-natural', { type: 'geojson', data: this.naturalGeoJSON() });
    map.addLayer({
      id: 'orcl-natural-circle',
      type: 'circle',
      source: 'orcl-natural',
      paint: {
        'circle-radius': 5,
        'circle-color': ['match', ['get', 'category'],
          'Wildfires', '#ff7733',
          'Severe Storms', '#00d9ff',
          'Volcanoes', '#ff4455',
          'Sea and Lake Ice', '#88ccff',
          '#9966ff'],
        'circle-opacity': 0.7,
        'circle-stroke-width': 1,
        'circle-stroke-color': '#000',
      },
    });

    // News events (GDELT)
    map.addSource('orcl-news', { type: 'geojson', data: this.newsGeoJSON() });
    map.addLayer({
      id: 'orcl-news-circle',
      type: 'circle',
      source: 'orcl-news',
      paint: {
        'circle-radius': 4,
        'circle-color': '#4488ff',
        'circle-opacity': 0.55,
        'circle-stroke-width': 0,
      },
    });

    // === Dynamic layers (vessels / warnings / claims / tracks) ===
    map.addSource('orcl-vessel-tracks', { type: 'geojson', data: this.vesselTracksGeoJSON() });
    map.addLayer({
      id: 'orcl-vessel-tracks-line',
      type: 'line',
      source: 'orcl-vessel-tracks',
      paint: {
        'line-color': ['match', ['get', 'threat'], 'high', '#ff4455', 'med', '#ffb347', '#4488ff'],
        'line-opacity': 0.35,
        'line-width': 1.0,
      },
    });

    map.addSource('orcl-vessels', { type: 'geojson', data: this.vesselsGeoJSON() });
    map.addLayer({
      id: 'orcl-vessels-circle',
      type: 'circle',
      source: 'orcl-vessels',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'phantomScore'], 0, 4, 100, 12],
        'circle-color': [
          'case',
          ['>', ['get', 'phantomScore'], 70], '#ff4455',
          ['>', ['get', 'phantomScore'], 40], '#ffb347',
          '#4488ff',
        ],
        'circle-opacity': 0.85,
        'circle-stroke-width': 1,
        'circle-stroke-color': '#000',
      },
    });

    map.addSource('orcl-warnings', { type: 'geojson', data: this.warningsGeoJSON() });
    map.addLayer({
      id: 'orcl-warnings-ring',
      type: 'circle',
      source: 'orcl-warnings',
      paint: {
        'circle-radius': 28,
        'circle-color': 'transparent',
        'circle-stroke-color': [
          'case',
          ['==', ['get', 'state'], 'FORMALLY_REJECTED'], '#666',
          ['==', ['get', 'state'], 'ACTED_ON'], '#00ff88',
          '#ff4455',
        ],
        'circle-stroke-width': 2,
        'circle-stroke-opacity': 0.7,
      },
    });

    map.addSource('orcl-claims', { type: 'geojson', data: this.claimsGeoJSON() });
    map.addLayer({
      id: 'orcl-claims-circle',
      type: 'circle',
      source: 'orcl-claims',
      paint: {
        'circle-radius': 8,
        'circle-color': [
          'case',
          ['>=', ['get', 'verificationScore'], 0.7], '#00ff88',
          ['>=', ['get', 'verificationScore'], 0.4], '#ffb347',
          '#ff4455',
        ],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#000',
        'circle-opacity': 0.9,
      },
    });

    // === Click handlers ===
    map.on('click', 'orcl-vessels-circle', (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === 'string') selectObject('Vessel', id);
    });
    map.on('click', 'orcl-warnings-ring', (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === 'string') selectObject('Warning', id);
    });
    map.on('click', 'orcl-claims-circle', (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === 'string') selectObject('IntelClaim', id);
    });

    map.on('mouseenter', 'orcl-vessels-circle', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'orcl-vessels-circle', () => { map.getCanvas().style.cursor = ''; });

    this.refresh();
  }

  public refresh(): void {
    const map = this.map;
    if (!map || !map.isStyleLoaded()) return;
    const state = getState();
    const layers = state.activeLayers;

    setSourceData(map, 'orcl-vessels', layers.includes('vessels') ? this.vesselsGeoJSON() : empty());
    setSourceData(map, 'orcl-vessel-tracks', layers.includes('vessels') ? this.vesselTracksGeoJSON() : empty());
    setSourceData(map, 'orcl-warnings', layers.includes('warnings') ? this.warningsGeoJSON() : empty());
    setSourceData(map, 'orcl-claims', layers.includes('claims') ? this.claimsGeoJSON() : empty());
    setSourceData(map, 'orcl-conflicts', layers.includes('conflicts') ? this.conflictsGeoJSON() : empty());
    setSourceData(map, 'orcl-flights', layers.includes('flights') ? this.flightsGeoJSON() : empty());
    setSourceData(map, 'orcl-earthquakes', layers.includes('earthquakes') ? this.earthquakesGeoJSON() : empty());
    setSourceData(map, 'orcl-natural', layers.includes('natural') ? this.naturalGeoJSON() : empty());
    setSourceData(map, 'orcl-news', layers.includes('news') ? this.newsGeoJSON() : empty());
    setLayerVisible(map, 'orcl-corridors-fill', layers.includes('corridors'));
    setLayerVisible(map, 'orcl-corridors-line', layers.includes('corridors'));
    setLayerVisible(map, 'orcl-cables-line', layers.includes('cables'));
  }

  // ---- GeoJSON builders -----------------------------------------

  private vesselsGeoJSON(): GeoJSON.FeatureCollection {
    const vessels = Object.values(getState().vessels);
    return {
      type: 'FeatureCollection',
      features: vessels.map((v) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [v.lon, v.lat] },
        properties: {
          id: v.id,
          name: v.name,
          phantomScore: v.phantomScore,
          flag: v.flag,
        },
      })),
    };
  }

  private vesselTracksGeoJSON(): GeoJSON.FeatureCollection {
    const vessels = Object.values(getState().vessels);
    return {
      type: 'FeatureCollection',
      features: vessels
        .filter((v) => v.trackHistory.length > 1)
        .map((v) => ({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: v.trackHistory.map((p) => [p.lon, p.lat]),
          },
          properties: {
            id: v.id,
            threat: v.phantomScore > 70 ? 'high' : v.phantomScore > 40 ? 'med' : 'low',
          },
        })),
    };
  }

  private warningsGeoJSON(): GeoJSON.FeatureCollection {
    const warnings = Object.values(getState().warnings).filter(
      (w) => w.lat !== undefined && w.lon !== undefined,
    );
    return {
      type: 'FeatureCollection',
      features: warnings.map((w) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [w.lon!, w.lat!] },
        properties: { id: w.id, state: w.state },
      })),
    };
  }

  private claimsGeoJSON(): GeoJSON.FeatureCollection {
    const claims = Object.values(getState().claims);
    return {
      type: 'FeatureCollection',
      features: claims.map((c) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [c.lon, c.lat] },
        properties: {
          id: c.id,
          verificationScore: c.verificationScore,
        },
      })),
    };
  }

  private corridorsGeoJSON(): GeoJSON.FeatureCollection {
    return {
      type: 'FeatureCollection',
      features: NARCO_CORRIDORS.map((c) => ({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [c.coordinates] },
        properties: { id: c.id, name: c.name, threat: c.threat },
      })),
    };
  }

  private cablesGeoJSON(): GeoJSON.FeatureCollection {
    return {
      type: 'FeatureCollection',
      features: UNDERSEA_CABLES.map((c) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: c.coords },
        properties: { id: c.id, name: c.name },
      })),
    };
  }

  private conflictsGeoJSON(): GeoJSON.FeatureCollection {
    const events = getState().conflictEvents ?? [];
    return {
      type: 'FeatureCollection',
      features: events.map((e) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
        properties: { id: e.id, fatalities: e.fatalities, type: e.type, country: e.country },
      })),
    };
  }

  private flightsGeoJSON(): GeoJSON.FeatureCollection {
    const aircraft = Object.values(getState().aircraft ?? {});
    return {
      type: 'FeatureCollection',
      features: aircraft.map((a) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
        properties: { id: a.icao24, callsign: a.callsign ?? '', isMilitary: a.isMilitary === true },
      })),
    };
  }

  private earthquakesGeoJSON(): GeoJSON.FeatureCollection {
    const eq = Object.values(getState().earthquakes ?? {});
    return {
      type: 'FeatureCollection',
      features: eq.map((e) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
        properties: { id: e.id, mag: e.mag, place: e.place },
      })),
    };
  }

  private naturalGeoJSON(): GeoJSON.FeatureCollection {
    const ev = Object.values(getState().naturalEvents ?? {});
    return {
      type: 'FeatureCollection',
      features: ev.map((e) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
        properties: { id: e.id, category: e.category, title: e.title },
      })),
    };
  }

  private newsGeoJSON(): GeoJSON.FeatureCollection {
    const news = (getState().newsEvents ?? []).filter((n) => typeof n.lat === 'number' && typeof n.lon === 'number');
    return {
      type: 'FeatureCollection',
      features: news.map((n) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [n.lon!, n.lat!] },
        properties: { id: n.id, title: n.title, domain: n.domain },
      })),
    };
  }
}

function setSourceData(map: MlMap, sourceId: string, data: GeoJSON.FeatureCollection): void {
  const src = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (src && typeof src.setData === 'function') src.setData(data);
}

function setLayerVisible(map: MlMap, layerId: string, visible: boolean): void {
  if (!map.getLayer(layerId)) return;
  map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
}

function empty(): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}
