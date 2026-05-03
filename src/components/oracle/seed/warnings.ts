// Pre-loaded historical warnings — Oct 7 timeline.
// All four warnings are from public reporting (Knesset inquiry, NYT, Haaretz).
// W-OCT7-004 was actually never received — the most damning of them all.

import type { Warning } from '../lib/types';

export const SEED_WARNINGS: Warning[] = [
  // March 2023 — Hamas exercises noted, dismissed as routine
  {
    id: 'W-OCT7-001',
    state: 'FORMALLY_REJECTED',
    issuedBy: 'AMAN Field Analyst (Gaza Desk)',
    issuedAt: '2023-03-15T08:00:00Z',
    escalationDeadline: '2023-03-17T08:00:00Z',
    threatDescription:
      'Hamas conducting large-scale military exercises near Gaza border. Training patterns inconsistent with defensive posture. Paraglider components and breach drill structures observed. Recommend immediate reassessment of "Hamas is deterred" assumption.',
    entityRefs: ['A-001'],
    rejectionRationale:
      'Assessment reviewed. Hamas exercises consistent with annual training cycle. Deterrence posture assessed as holding. No change to threat level recommended at this time.',
    rejectedAt: '2023-03-18T14:22:00Z',
    rejectedBy: 'AMAN Senior Analyst',
    lat: 31.35,
    lon: 34.32,
    verificationScore: 0.75,
    sources: [
      { type: 'SATELLITE', confirmed: true, confidence: 0.85, evidence: 'IDF imagery shows new training compounds' },
      { type: 'OSINT', confirmed: true, confidence: 0.7, evidence: 'Telegram channels share training footage' },
    ],
  },

  // June 2023 — Comm spike caught by Unit 8200
  {
    id: 'W-OCT7-002',
    state: 'FORMALLY_REJECTED',
    issuedBy: 'Unit 8200 Signals',
    issuedAt: '2023-06-01T11:30:00Z',
    escalationDeadline: '2023-06-03T11:30:00Z',
    threatDescription:
      'Significant increase in encrypted Hamas comms volume. 47 SIM cards activated in coordinated sequence matching pre-operation pattern observed in 2014 cycle. Recommend correlation with field activity.',
    entityRefs: ['A-001'],
    rejectionRationale:
      'Similar activation pattern observed same period 2022. Assessed as routine OPSEC rotation. No correlation with ground signatures detected.',
    rejectedAt: '2023-06-04T09:15:00Z',
    rejectedBy: 'AMAN Senior Analyst',
    lat: 31.5,
    lon: 34.45,
    verificationScore: 0.65,
    sources: [
      { type: 'SIGINT', confirmed: true, confidence: 0.8, evidence: 'Encrypted volume +340% baseline' },
    ],
  },

  // September 19, 2023 — Devil's Advocate Unit final warning
  {
    id: 'W-OCT7-003',
    state: 'FORMALLY_REJECTED',
    issuedBy: "AMAN Devil's Advocate Unit",
    issuedAt: '2023-09-19T07:45:00Z',
    escalationDeadline: '2023-09-21T07:45:00Z',
    threatDescription:
      'URGENT: Hamas will soon launch large-scale confrontation. Paraglider training footage publicly distributed, tunnel construction acceleration confirmed by seismic, weapons stockpiling visible in satellite. ALL evidence is inconsistent with deterrence model. Standing assumption MUST be re-evaluated immediately. Convergence with W-OCT7-001 and W-OCT7-002 noted.',
    entityRefs: ['A-001'],
    rejectionRationale:
      "Devil's Advocate position noted. Core deterrence assessment maintained. Hamas continues to be assessed as preferring governance over military confrontation. No change to operational posture recommended.",
    rejectedAt: '2023-09-21T16:30:00Z',
    rejectedBy: 'AMAN Director',
    convergenceGroupId: 'OCT7-CONVERGENCE',
    lat: 31.4,
    lon: 34.38,
    verificationScore: 0.85,
    sources: [
      { type: 'GDELT', confirmed: true, confidence: 0.9, evidence: '47 articles across 14 outlets re: Hamas training' },
      { type: 'SATELLITE', confirmed: true, confidence: 0.85, evidence: 'Tunnel acceleration confirmed' },
      { type: 'SIGINT', confirmed: true, confidence: 0.8, evidence: 'Comm volume sustained above baseline' },
    ],
  },

  // October 6, 2023 — 23:47 — The warning that disappeared.
  {
    id: 'W-OCT7-004',
    state: 'ISSUED',
    issuedBy: 'Border Surveillance Unit, Re\'im Sector',
    issuedAt: '2023-10-06T23:47:00Z',
    escalationDeadline: '2023-10-07T03:47:00Z',
    threatDescription:
      'Anomalous activity at multiple Gaza border points: vehicle and personnel movement inconsistent with normal patterns. Concentration near Erez crossing. Multiple paraglider readiness signatures. Request IMMEDIATE review at command level. THIS IS URGENT.',
    entityRefs: [],
    lat: 31.25,
    lon: 34.27,
    verificationScore: 0.9,
    neverReceived: true,
    sources: [
      { type: 'OSINT', confirmed: true, confidence: 0.9, evidence: 'Multiple field-level observations' },
    ],
  },

  // Afghanistan 2021 — CIA's pre-collapse warning
  {
    id: 'W-AFG-001',
    state: 'FORMALLY_REJECTED',
    issuedBy: 'CIA Kabul Station',
    issuedAt: '2021-07-12T09:00:00Z',
    escalationDeadline: '2021-07-14T09:00:00Z',
    threatDescription:
      'ANSF disintegrating along Highway 1 corridor. Provincial capitals falling without firefights — pattern indicates negotiated handovers, not military defeat. Kabul timeline collapsing from "6-12 months" assessment to "weeks." Recommend evacuation protocol activation.',
    entityRefs: ['A-002'],
    rejectionRationale:
      'Provincial losses noted but assessed as tactical, not strategic. ANSF retains capability to hold Kabul through fall. No change to NEO timeline recommended at this time.',
    rejectedAt: '2021-07-15T14:00:00Z',
    rejectedBy: 'White House NSC',
    lat: 34.52,
    lon: 69.18,
    verificationScore: 0.95,
    sources: [
      { type: 'OSINT', confirmed: true, confidence: 0.95, evidence: 'Provincial capitals falling' },
    ],
  },
];
