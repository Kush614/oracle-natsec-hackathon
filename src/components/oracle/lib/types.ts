// ORACLE — Simulated Palantir Ontology
// Object types + link types + verification primitives.

export type ObjectType =
  | 'Vessel'
  | 'Warning'
  | 'Assumption'
  | 'Prediction'
  | 'Analyst'
  | 'IntelReport'
  | 'IntelClaim';

export type LinkType =
  | 'VISITED_PORT'
  | 'MEETS_VESSEL'
  | 'REFERENCES'
  | 'CONTRADICTS'
  | 'MADE_BY'
  | 'RESOLVED_BY'
  | 'CITES'
  | 'AUTHORED'
  | 'LINKED_TO_WARNING'
  | 'LINKED_TO_ASSUMPTION';

export interface OntologyLink {
  id: string;
  type: LinkType;
  fromId: string;
  fromType: ObjectType;
  toId: string;
  toType: ObjectType;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface AuditEntry {
  id: string;
  action: string;
  objectId: string;
  objectType?: ObjectType;
  actor: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

export type SourceType = 'AIS' | 'GDELT' | 'SATELLITE' | 'ACLED' | 'SHODAN' | 'SOCIAL' | 'OSINT' | 'SIGINT';

export interface VerificationSource {
  type: SourceType;
  confirmed: boolean;
  confidence: number; // 0..1
  evidence: string;
  url?: string;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  ts: string;
}

export interface Vessel {
  id: string; // MMSI
  name: string;
  flag: string;
  vesselType: number;
  lat: number;
  lon: number;
  speed: number;
  heading: number;
  lastSeen: string;
  phantomScore: number; // 0..100
  darkScore: number; // 0..20
  identityScore: number; // 0..20
  routeScore: number; // 0..20
  zoneScore: number; // 0..20
  networkScore: number; // 0..20
  ofacSanctioned: boolean;
  flagChanges: number;
  mmsiChanges: number;
  trackHistory: TrackPoint[];
  verificationScore: number; // 0..1
  notes?: string;
}

export type WarningState =
  | 'ISSUED'
  | 'RECEIVED'
  | 'REVIEWED'
  | 'ACTED_ON'
  | 'FORMALLY_REJECTED';

export interface Warning {
  id: string;
  state: WarningState;
  issuedBy: string;
  issuedAt: string;
  escalationDeadline: string;
  threatDescription: string;
  entityRefs: string[];
  rejectionRationale?: string; // IMMUTABLE once set
  rejectedAt?: string;
  rejectedBy?: string;
  receivedAt?: string;
  reviewedAt?: string;
  actedOnAt?: string;
  convergenceGroupId?: string;
  verificationScore: number;
  lat?: number;
  lon?: number;
  sources: VerificationSource[];
  // For demo of "the warning that disappeared"
  neverReceived?: boolean;
}

export type AssumptionStatus = 'GREEN' | 'AMBER' | 'RED';

export interface AssumptionContradiction {
  source: string;
  text: string;
  date: string;
  strength?: number; // 0..1, Claude-graded contradiction strength
  explanation?: string;
}

export interface Assumption {
  id: string;
  text: string;
  createdAt: string;
  createdBy: string;
  lastValidatedAt: string;
  priorConfidence: number;
  currentConfidence: number;
  stalenessScore: number;
  contradictionCount: number;
  supportingCount: number;
  status: AssumptionStatus;
  blocksDecisions: boolean;
  contradictions: AssumptionContradiction[];
  lat?: number;
  lon?: number;
  // The "false GREEN" tell — never updated despite reality changing.
  neverReassessed?: boolean;
}

export interface Prediction {
  id: string;
  claim: string;
  analystId: string;
  probability: number;
  marketProbability?: number;
  resolutionDate: string;
  resolutionOutcome?: boolean;
  brierContribution?: number;
  reportId?: string;
}

export interface Analyst {
  id: string;
  name: string;
  rank: string;
  brierScore: number; // lower = better calibrated
  confirmationRatio: number; // 0..1, higher = more bias
  anchoringScore: number; // 0..1
  availabilityBias: number; // 0..1
  mirrorImagingScore: number; // 0..1
  calibrationScore: number; // 0..1, higher = better
  totalPredictions: number;
  resolvedPredictions: number;
}

export interface RedTeamAssumption {
  text: string;
  counter: string;
  fragility: number; // 1..10
}

export interface BlackSwanScenario {
  description: string;
  probability: number;
  violatesAssumption: string;
}

export interface RedTeamResult {
  devilsAdvocate: RedTeamAssumption[];
  mirrorAssessment: string;
  blackSwans: BlackSwanScenario[];
  blindSpotScore: number;
  blocksDelivery: boolean;
}

export interface IntelReport {
  id: string;
  title: string;
  authorId: string;
  createdAt: string;
  fullText: string;
  blindSpotScore: number;
  distortionScore?: number;
  sourceReportId?: string;
  deliveryBlocked: boolean;
  deliveryBlockReason?: string;
  predictionsExtracted: number;
  assumptionsCited: string[];
  redTeamResults?: RedTeamResult;
  verificationScore: number;
  lat?: number;
  lon?: number;
}

export interface IntelClaim {
  id: string;
  description: string;
  keywords: string[];
  lat: number;
  lon: number;
  timestamp: string;
  verificationScore: number;
  sources: VerificationSource[];
  contradicts: string[]; // assumption IDs
  linkedWarningId?: string;
  threatLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  recommendedAction?: string;
  deceptionIndicators?: string[];
}

export interface DistortionConfidenceUpgrade {
  sourceText: string;
  briefText: string;
  upgradeLevel: 'minor' | 'moderate' | 'severe';
}

export interface DistortionRemovedCaveat {
  original: string;
  whereRemoved: string;
}

export interface DistortionAmplification {
  original: string;
  amplified: string;
}

export interface DistortionInvented {
  assertion: string;
  noSourceFound: string;
}

export interface DistortionStrippedUncertainty {
  originalRange: string;
  finalClaim: string;
}

export interface DistortionResult {
  distortionScore: number; // 0..100
  confidenceUpgrades: DistortionConfidenceUpgrade[];
  removedCaveats: DistortionRemovedCaveat[];
  amplifiedLanguage: DistortionAmplification[];
  inventedAssertions: DistortionInvented[];
  strippedUncertainty: DistortionStrippedUncertainty[];
  verdict: string;
  blocksDelivery: boolean;
}

export interface BiasProfile {
  confirmationRatio: number;
  anchoringScore: number;
  availabilityBias: number;
  mirrorImaging: number;
  calibration: number;
  topBiases: string[];
  recommendations: string[];
}

export interface InternalMarket {
  id: string;
  predictionId: string;
  claim: string;
  resolutionDate: string;
  analystStated: number;       // analyst's stated probability 0..1
  marketPrice: number;          // current internal market price 0..1
  externalPrice?: number;       // matched Polymarket if available
  divergence: number;           // |market - analyst| 0..1
  trades: number;
  openedAt: string;
  history: Array<{ ts: string; price: number }>;
}
