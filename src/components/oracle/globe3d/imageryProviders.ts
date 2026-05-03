// ORACLE — Cesium imagery provider catalog.
// Google Maps Satellite is the default — exactly what you see in maps.google.com,
// no Ion token required, CORS-clean.
//
// Each entry returns a Promise of an ImageryProvider so we lazy-build only the
// one the user picks.

type CesiumNamespace = typeof import('cesium');

export type BasemapId =
  | 'google-satellite'
  | 'google-hybrid'
  | 'google-roads'
  | 'esri-world-imagery'
  | 'bing-aerial-labels'
  | 'bing-aerial'
  | 'osm-standard'
  | 'sentinel2-cloudless';

export interface BasemapPreset {
  id: BasemapId;
  label: string;
  description: string;
  icon: string;
  build: (Cesium: CesiumNamespace) => Promise<unknown>;
}

// Google Maps tile endpoint — same servers maps.google.com uses.
// lyrs codes: s=satellite, y=hybrid (sat+labels), m=roads, p=terrain, h=labels-only
function googleTileProvider(Cesium: CesiumNamespace, lyrs: string, label: string): unknown {
  return new Cesium.UrlTemplateImageryProvider({
    url: `https://mt{s}.google.com/vt/lyrs=${lyrs}&hl=en&x={x}&y={y}&z={z}`,
    subdomains: ['0', '1', '2', '3'],
    maximumLevel: 20,
    credit: `Google Maps · ${label}`,
  });
}

export const BASEMAPS: BasemapPreset[] = [
  // === Google (default; identical to maps.google.com) ===
  {
    id: 'google-satellite',
    label: 'Google Satellite',
    description: 'Pure aerial imagery from Google Maps',
    icon: '🌐',
    build: async (Cesium) => googleTileProvider(Cesium, 's', 'Satellite'),
  },
  {
    id: 'google-hybrid',
    label: 'Google Hybrid',
    description: 'Satellite + roads + labels',
    icon: '🗺',
    build: async (Cesium) => googleTileProvider(Cesium, 'y', 'Hybrid'),
  },
  {
    id: 'google-roads',
    label: 'Google Roads',
    description: 'Standard street map',
    icon: '🛣',
    build: async (Cesium) => googleTileProvider(Cesium, 'm', 'Roads'),
  },

  // === Free, no-auth alternatives ===
  {
    id: 'esri-world-imagery',
    label: 'ESRI World Imagery',
    description: 'High-res aerial mosaic (no auth)',
    icon: '🛰',
    build: async (Cesium) =>
      new Cesium.UrlTemplateImageryProvider({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maximumLevel: 19,
        credit: 'ESRI World Imagery',
      }),
  },
  {
    id: 'osm-standard',
    label: 'OpenStreetMap',
    description: 'Standard OSM raster street tiles',
    icon: '🗺',
    build: async (Cesium) =>
      new Cesium.UrlTemplateImageryProvider({
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        credit: '© OpenStreetMap contributors',
        maximumLevel: 19,
      }),
  },

  // === Cesium Ion options (require valid Ion token + asset access) ===
  {
    id: 'bing-aerial-labels',
    label: 'Bing Aerial + Labels',
    description: 'Microsoft photoreal w/ labels (Ion)',
    icon: '📷',
    build: (Cesium) => Cesium.IonImageryProvider.fromAssetId(3),
  },
  {
    id: 'bing-aerial',
    label: 'Bing Aerial',
    description: 'Microsoft photoreal — no labels (Ion)',
    icon: '📷',
    build: (Cesium) => Cesium.IonImageryProvider.fromAssetId(2),
  },
  {
    id: 'sentinel2-cloudless',
    label: 'Sentinel-2 Cloudless',
    description: 'ESA Sentinel-2 cloud-free mosaic (Ion)',
    icon: '🛰',
    build: (Cesium) => Cesium.IonImageryProvider.fromAssetId(3954),
  },
];

export const DEFAULT_BASEMAP: BasemapId = 'google-satellite';

/** Google Photorealistic 3D Tiles — real "immersive view" data.
 * Ion asset 2275207. Requires terms acceptance on the Ion dashboard. */
export async function loadGoogle3DTiles(Cesium: CesiumNamespace): Promise<unknown> {
  return Cesium.Cesium3DTileset.fromIonAssetId(2275207, {
    showCreditsOnScreen: true,
  });
}
