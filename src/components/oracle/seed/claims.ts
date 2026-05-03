// Pre-loaded intel claims that appear as pins on the globe.
// Each one has a verification score and contradicting assumptions.

import type { IntelClaim } from '../lib/types';

export const SEED_CLAIMS: IntelClaim[] = [
  {
    id: 'C-GOTLAND-001',
    description: 'Russian naval formation transit through Baltic — 4 destroyers + auxiliary, course consistent with Gotland approach.',
    keywords: ['russia', 'naval', 'baltic', 'gotland', 'formation'],
    lat: 57.5,
    lon: 18.5,
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    verificationScore: 0.78,
    sources: [
      { type: 'AIS', confirmed: true, confidence: 0.9, evidence: '4 vessels matched MMSI to Russian Baltic Fleet roster' },
      { type: 'GDELT', confirmed: true, confidence: 0.7, evidence: '14 outlets reporting (Reuters, BBC, Aftonbladet)' },
      { type: 'SATELLITE', confirmed: true, confidence: 0.85, evidence: 'Sentinel-2 confirms formation at 57.4N 18.6E' },
      { type: 'SIGINT', confirmed: false, confidence: 0.0, evidence: 'No corroboration available at unclassified level' },
    ],
    contradicts: [],
    threatLevel: 'HIGH',
    deceptionIndicators: ['AIS spoofing pattern not detected — likely intentional visibility'],
    recommendedAction: 'Elevate Baltic deterrence posture; flag for SACEUR review.',
  },
  {
    id: 'C-HORMUZ-001',
    description: 'IRGC fast attack craft deploying near Hormuz Strait, formation consistent with harassment posture.',
    keywords: ['iran', 'hormuz', 'irgc', 'fast attack'],
    lat: 26.5,
    lon: 56.6,
    timestamp: new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString(),
    verificationScore: 0.62,
    sources: [
      { type: 'AIS', confirmed: false, confidence: 0.2, evidence: 'IRGC craft routinely operate dark' },
      { type: 'OSINT', confirmed: true, confidence: 0.75, evidence: 'Multiple Twitter accounts geolocated craft' },
      { type: 'SATELLITE', confirmed: true, confidence: 0.7, evidence: 'Bandar Abbas activity consistent' },
    ],
    contradicts: [],
    threatLevel: 'MEDIUM',
    recommendedAction: 'Brief CENTCOM, increase ISR coverage Hormuz transit lanes.',
  },
  {
    id: 'C-DONBASS-001',
    description: 'Battalion-size Russian armored movement east of Pokrovsk — convergence with prior week reports.',
    keywords: ['russia', 'ukraine', 'pokrovsk', 'donbass', 'armor'],
    lat: 48.28,
    lon: 37.18,
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    verificationScore: 0.91,
    sources: [
      { type: 'OSINT', confirmed: true, confidence: 0.95, evidence: 'Geolocated Telegram videos x 22' },
      { type: 'SATELLITE', confirmed: true, confidence: 0.9, evidence: 'Planet Labs confirms thermal signature' },
      { type: 'GDELT', confirmed: true, confidence: 0.85, evidence: '47 outlets reporting' },
      { type: 'ACLED', confirmed: true, confidence: 0.95, evidence: 'Coordinated artillery uptick same sector' },
    ],
    contradicts: [],
    threatLevel: 'CRITICAL',
  },
  {
    id: 'C-CARIB-001',
    description: 'Vessel POSEIDON went dark 18hrs in narco corridor — phantom score 87/100.',
    keywords: ['caribbean', 'narco', 'poseidon', 'maritime'],
    lat: 13.5,
    lon: -76.2,
    timestamp: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
    verificationScore: 0.85,
    sources: [
      { type: 'AIS', confirmed: true, confidence: 0.95, evidence: 'AIS blackout confirmed by aisstream.io' },
      { type: 'OSINT', confirmed: true, confidence: 0.7, evidence: 'OFAC link via shared port history' },
      { type: 'SATELLITE', confirmed: false, confidence: 0.3, evidence: 'No Sentinel-2 pass in last 48hrs (cloud cover)' },
    ],
    contradicts: ['A-004'],
    threatLevel: 'HIGH',
    deceptionIndicators: [
      'Flag changed Panama→Tanzania→Panama in 2024',
      'MMSI changed twice in last 18 months',
      'Speed-over-ground inconsistent with declared waypoint',
    ],
    recommendedAction: 'Cue Coast Guard cutter; request Sentinel-1 SAR pass through cloud.',
  },
];
