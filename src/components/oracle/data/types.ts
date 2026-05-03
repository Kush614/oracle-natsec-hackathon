// Live-data types that don't belong in the core ontology.

export interface Aircraft {
  icao24: string;
  callsign?: string;
  originCountry?: string;
  lat: number;
  lon: number;
  altitude?: number;
  velocity?: number;
  heading?: number;
  isMilitary?: boolean;
  lastSeen: string;
}

export interface Earthquake {
  id: string;
  mag: number;
  place: string;
  lat: number;
  lon: number;
  depth: number;
  time: string;
  url?: string;
}

export interface NaturalEvent {
  id: string;
  title: string;
  category: string;
  lat: number;
  lon: number;
  date: string;
  url?: string;
}

export interface NewsEvent {
  id: string;
  title: string;
  url: string;
  source: string;
  domain: string;
  publishedAt: string;
  lat?: number;
  lon?: number;
  tone?: number;
  themes?: string[];
  imageUrl?: string;       // GDELT socialimage — fed to VISION intel-imagery mode
}

export interface PredictionMarket {
  id: string;
  question: string;
  url?: string;
  yesPrice: number;       // 0..1
  volume?: number;
  endDate?: string;
  category?: string;
}

export interface CryptoTick {
  id: string;
  symbol: string;
  price: number;
  change24h: number;
}

export interface FearGreedReading {
  value: number;          // 0..100
  classification: string; // Extreme Fear / Fear / Neutral / Greed / Extreme Greed
  timestamp: string;
}

export interface ConflictEvent {
  id: string;
  type: string;
  subType: string;
  actor1: string;
  actor2: string;
  country: string;
  location: string;
  lat: number;
  lon: number;
  fatalities: number;
  date: string;
  notes: string;
}

export interface SanctionedVessel {
  id: string;     // MMSI/IMO
  name: string;
  flag?: string;
  programs: string[];
}

export interface OsintResult {
  title: string;
  url: string;
  text?: string;
  publishedDate?: string;
}
