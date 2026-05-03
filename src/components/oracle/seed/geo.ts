// Geometries for the globe — narco corridors, undersea cables, conflict zones.
// All public, all illustrative.

export interface Corridor {
  id: string;
  name: string;
  coordinates: [number, number][]; // [lon, lat]
  threat: 'narco' | 'shadow' | 'sanctioned';
}

export const NARCO_CORRIDORS: Corridor[] = [
  {
    id: 'caribbean-southwest',
    name: 'Caribbean SW Narco Corridor',
    threat: 'narco',
    coordinates: [
      [-79.0, 12.0],
      [-72.0, 12.0],
      [-72.0, 16.5],
      [-79.0, 16.5],
      [-79.0, 12.0],
    ],
  },
  {
    id: 'eastern-pacific',
    name: 'Eastern Pacific Narco Corridor',
    threat: 'narco',
    coordinates: [
      [-92.0, 4.0],
      [-78.0, 4.0],
      [-78.0, 14.0],
      [-92.0, 14.0],
      [-92.0, 4.0],
    ],
  },
  {
    id: 'med-shadow',
    name: 'Eastern Mediterranean Shadow Fleet',
    threat: 'shadow',
    coordinates: [
      [22.0, 34.0],
      [29.0, 34.0],
      [29.0, 38.0],
      [22.0, 38.0],
      [22.0, 34.0],
    ],
  },
  {
    id: 'somali-basin',
    name: 'Somali Basin Loitering Zone',
    threat: 'shadow',
    coordinates: [
      [46.0, -5.0],
      [55.0, -5.0],
      [55.0, 4.0],
      [46.0, 4.0],
      [46.0, -5.0],
    ],
  },
];

export interface Cable {
  id: string;
  name: string;
  coords: [number, number][]; // alternating lon, lat (flat)
}

export const UNDERSEA_CABLES: Cable[] = [
  {
    id: 'TAT-14',
    name: 'TAT-14 Atlantic',
    coords: [
      [-74.0, 40.7],
      [-60, 42],
      [-40, 48],
      [-20, 52],
      [-5, 50.5],
      [4.4, 51.9],
    ],
  },
  {
    id: 'SEA-ME-WE-3',
    name: 'SEA-ME-WE 3',
    coords: [
      [4.4, 51.9],
      [-9, 36],
      [25, 31],
      [43, 12],
      [55, 25],
      [72, 18],
      [80, 13],
      [103, 1],
      [118, 22],
      [121, 31],
    ],
  },
  {
    id: 'AAE-1',
    name: 'AAE-1',
    coords: [
      [2, 41],
      [13, 38],
      [32, 30],
      [50, 25],
      [55, 25],
      [72, 18],
      [89, 12],
      [103, 1],
    ],
  },
];

export const CONFLICT_HOTSPOTS = [
  { id: 'gaza', lat: 31.5, lon: 34.45, intensity: 0.95, label: 'Gaza' },
  { id: 'donbass', lat: 48.0, lon: 37.5, intensity: 0.9, label: 'Donbas' },
  { id: 'sudan', lat: 15.5, lon: 32.5, intensity: 0.85, label: 'Sudan' },
  { id: 'sahel', lat: 13.5, lon: 2.0, intensity: 0.7, label: 'Sahel' },
  { id: 'myanmar', lat: 22.0, lon: 96.0, intensity: 0.65, label: 'Myanmar' },
  { id: 'haiti', lat: 18.5, lon: -72.3, intensity: 0.75, label: 'Haiti' },
  { id: 'lebanon', lat: 33.85, lon: 35.5, intensity: 0.6, label: 'Lebanon' },
  { id: 'kashmir', lat: 34.1, lon: 74.8, intensity: 0.55, label: 'Kashmir' },
];
