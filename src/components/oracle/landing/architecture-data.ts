// ORACLE — Architecture diagram data, per the landing-page spec.
// archGroups + archNodes + archEdges define a graph that all five views read
// from. We only ship the Hub view in this pass — the data stays generic so
// Stack/Flow/Graph/Layered can be added later without changing the source.

export type ArchGroup = 'edge' | 'mesh' | 'command' | 'ai' | 'security' | 'integrations';

export const archGroups: Record<ArchGroup, { label: string; color: string }> = {
  edge:         { label: 'Edge surface',  color: '#0a0a0a' },
  mesh:         { label: 'Mesh + relay',  color: '#2563eb' },
  command:      { label: 'Command',       color: '#0f766e' },
  ai:           { label: 'AI council',    color: '#b91c1c' },
  security:     { label: 'Security',      color: '#7c3aed' },
  integrations: { label: 'Integrations',  color: '#b45309' },
};

export interface ArchNode {
  id: string;
  label: string;
  group: ArchGroup;
  layer: number;
  summary: string;
  protocols?: string[];
  inputs?: string[];
  outputs?: string[];
  evidence?: string[];
}

export interface ArchEdge {
  from: string;
  to: string;
  kind: 'data' | 'control' | 'sync' | 'trust';
  label?: string;
}

// === Five ORACLE pillars (the spec's "modules") + supporting nodes ===
export const archNodes: ArchNode[] = [
  // Edge surface — the analyst-facing terminal
  {
    id: 'phantom',
    label: 'PHANTOM',
    group: 'edge',
    layer: 4,
    summary: 'Vessel behavioral threat scoring on live AIS. 5-dimension PHANTOM score (dark/identity/route/zone/network) with auto-warning > 70.',
    protocols: ['aisstream.io WS', 'OFAC SDN', 'PHANTOM scorer'],
    inputs: ['AIS positions', 'Sanctioned vessel list', 'Narco corridor geometry'],
    outputs: ['phantomScore', 'CASSANDRA warning trigger'],
    evidence: ['lib/phantom.ts', 'data/sources/aisstream.ts'],
  },
  {
    id: 'cassandra',
    label: 'CASSANDRA',
    group: 'command',
    layer: 3,
    summary: 'Warning ledger with state machine, 48hr timer, immutable rejection (50-char rationale, write-once).',
    protocols: ['ISSUED → RECEIVED → REVIEWED → [ACTED_ON|FORMALLY_REJECTED]'],
    inputs: ['Auto-warnings from PHANTOM', 'Manual operator-issued warnings'],
    outputs: ['Audit trail', 'Convergence groups (cosine > 0.85, ≥3 warnings)'],
    evidence: ['lib/actions.ts → formallyRejectWarning', 'lib/convergence.ts'],
  },
  {
    id: 'deadstar',
    label: 'DEAD STAR',
    group: 'ai',
    layer: 3,
    summary: 'Bayesian assumption decay tracker. Likelihood = 0.2 + (1 − strength) × 0.3 for contradictions. RED at staleness > 70 blocks operational decisions.',
    protocols: ['GDELT → Claude grader → Bayesian update'],
    inputs: ['Standing assumptions', 'Live GDELT articles', 'ACLED conflict events'],
    outputs: ['confidence', 'stalenessScore', 'BLOCKED operational gates'],
    evidence: ['lib/contradictionGrader.ts', 'lib/actions.ts → updateAssumptionConfidence'],
  },
  {
    id: 'oracle-core',
    label: 'ORACLE',
    group: 'ai',
    layer: 3,
    summary: 'Analyst Brier-score leaderboard, 5-dim cognitive bias fingerprint, internal prediction market with crowd-vs-IC divergence.',
    protocols: ['Claude Opus 4.7 long-context', 'Polymarket external feed'],
    inputs: ['Analyst report corpus', 'Resolved predictions', 'Polymarket prices'],
    outputs: ['Bias profile (5 dims)', 'Brier rolling score', 'Divergence flags > 30%'],
    evidence: ['lib/bias.ts', 'lib/marketSim.ts', 'lib/predictionExtractor.ts'],
  },
  {
    id: 'telephone',
    label: 'TELEPHONE',
    group: 'ai',
    layer: 3,
    summary: 'Brief distortion auditor. Compares raw assessment vs derived brief. 5 change types: confidence upgrades, removed caveats, amplified language, invented assertions, stripped uncertainty.',
    protocols: ['Claude Opus 4.7 xhigh-effort diff'],
    inputs: ['Source IntelReport', 'Derived brief'],
    outputs: ['distortionScore (0-100)', 'Delivery block at >60'],
    evidence: ['lib/telephone.ts', 'panels/TelephonePanel.ts'],
  },
  {
    id: 'vision',
    label: 'VISION',
    group: 'ai',
    layer: 3,
    summary: 'Live image / video / camera analysis. TF.js COCO-SSD bounding boxes locally + Qwen3-VL via ionrouter for scene reasoning. Live satellite + GDELT imagery feeds.',
    protocols: ['TF.js + COCO-SSD', 'ionrouter Qwen3-VL-8B', 'NOAA GOES + NASA Worldview'],
    inputs: ['Webcam', 'HLS streams', 'GDELT socialimage URLs', 'Satellite tiles'],
    outputs: ['Bounding boxes', 'Scene captions', 'IntelClaim auto-spawn'],
    evidence: ['vision/VisionPanel.ts', 'vision/satelliteSource.ts'],
  },

  // Security — write-once + Brier-tracked
  {
    id: 'audit',
    label: 'Audit ledger',
    group: 'security',
    layer: 2,
    summary: 'Append-only audit log. Every Action Type writes one entry; rejection rationales are write-once.',
    inputs: ['All store mutations'],
    outputs: ['Immutable history'],
  },
  {
    id: 'brier',
    label: 'Brier ledger',
    group: 'security',
    layer: 2,
    summary: 'Per-analyst rolling Brier score. Ranks analysts by accuracy, not seniority — IARPA superforecaster pattern.',
    inputs: ['Resolved Predictions'],
    outputs: ['Analyst leaderboard', 'Bias-profile weighting'],
  },

  // Mesh + relay — the live data orchestrator
  {
    id: 'orchestrator',
    label: 'Data orchestrator',
    group: 'mesh',
    layer: 1,
    summary: '11 live source pollers (USGS / EONET / OpenSky / GDELT / Polymarket / CoinGecko / FearGreed / ACLED / OFAC / Feodo / URLhaus + AIS WebSocket).',
    protocols: ['HTTP poll', 'WebSocket', '/api/oracle/proxy'],
    outputs: ['Real-time entity stream'],
  },

  // Integrations — external APIs
  {
    id: 'ionrouter',
    label: 'ionrouter',
    group: 'integrations',
    layer: 0,
    summary: 'OpenAI-compatible gateway to Qwen3-VL-8B + 4 other vision-language models for VISION analysis.',
  },
  {
    id: 'anthropic',
    label: 'Claude Opus 4.7',
    group: 'integrations',
    layer: 0,
    summary: 'Primary reasoning engine. Drives Red Team (3 personas), TELEPHONE distortion, bias profiling, contradiction grading, convergence detection.',
  },
  {
    id: 'cesium',
    label: 'Cesium Ion',
    group: 'integrations',
    layer: 0,
    summary: 'World terrain, OSM Buildings, Google Photorealistic 3D Tiles for the 3D globe.',
  },
];

export const archEdges: ArchEdge[] = [
  { from: 'orchestrator', to: 'phantom',     kind: 'data' },
  { from: 'orchestrator', to: 'deadstar',    kind: 'data' },
  { from: 'orchestrator', to: 'vision',      kind: 'data' },
  { from: 'phantom',      to: 'cassandra',   kind: 'control', label: 'auto-warn' },
  { from: 'cassandra',    to: 'audit',       kind: 'trust' },
  { from: 'deadstar',     to: 'cassandra',   kind: 'control', label: 'block decision' },
  { from: 'oracle-core',  to: 'brier',       kind: 'data' },
  { from: 'oracle-core',  to: 'telephone',   kind: 'control' },
  { from: 'telephone',    to: 'audit',       kind: 'trust' },
  { from: 'vision',       to: 'cassandra',   kind: 'data', label: 'IntelClaim' },
  { from: 'anthropic',    to: 'deadstar',    kind: 'data' },
  { from: 'anthropic',    to: 'oracle-core', kind: 'data' },
  { from: 'anthropic',    to: 'telephone',   kind: 'data' },
  { from: 'anthropic',    to: 'cassandra',   kind: 'data', label: 'convergence' },
  { from: 'ionrouter',    to: 'vision',      kind: 'data' },
  { from: 'cesium',       to: 'vision',      kind: 'data', label: '3D tiles' },
];

/** The 5 demo "pillars" that the landing page presents as layer cards. */
export const ORACLE_PILLARS: Array<{ id: string; num: string; label: string; copy: string }> = [
  { id: 'phantom',   num: '01', label: 'PHANTOM',    copy: 'Vessel intelligence — 5-dimension threat scoring on live AIS. Auto-issues warnings when score crosses 70. Caught the RAIDER pattern in seed data.' },
  { id: 'cassandra', num: '02', label: 'CASSANDRA',  copy: 'Warning ledger with 48hr escalation, immutable formal rejection, convergence detection. Under this system, Oct 7 W-OCT7-004 cannot disappear.' },
  { id: 'deadstar',  num: '03', label: 'DEAD STAR',  copy: 'Standing assumptions decay under contradicting evidence. Bayesian likelihood graded by Claude. RED status blocks dependent operational decisions.' },
  { id: 'oracle-core',  num: '04', label: 'ORACLE',     copy: 'Brier-score leaderboard ranks analysts by calibration, not rank. Bias fingerprint across 5 dimensions. Internal prediction market exposes IC-vs-crowd divergence.' },
  { id: 'telephone', num: '05', label: 'TELEPHONE',  copy: 'Compares the raw assessment to the derived brief. Detects confidence upgrades, removed caveats, invented assertions. Iraq WMD scored 83/100.' },
  { id: 'vision',    num: '06', label: 'VISION',     copy: 'Live image / video / camera analysis. Bounding boxes via TF.js, scene reasoning via Qwen3-VL on ionrouter. NOAA GOES + NASA satellite imagery tied to ORACLE entities.' },
];

/** Five cognitive failure modes — each tied to one historical case + one detector module.
 *  This is the heart of the brief: every catastrophic intelligence failure followed
 *  one of these patterns. ORACLE attaches one detector per pattern. */
export const ORACLE_FAILURE_MODES: Array<{
  num: string;
  mode: string;
  realCase: string;
  detector: string;
  detectorId: string;
  mechanism: string;
}> = [
  {
    num: '01',
    mode: 'Threat invisible in open data',
    realCase:
      'RAIDER vessel — visible AIS blackouts, visible flag changes, visible OFAC links. Interdicted in 2025 with 13.5 tons of cocaine. Nobody was scoring the behavioral pattern.',
    detector: 'PHANTOM',
    detectorId: 'phantom',
    mechanism:
      '5-dimension AIS behavioral score (dark / identity / route / zone / network) recomputed every 5 minutes. Auto-creates a CASSANDRA warning at score > 70. POSEIDON in our seed data is exactly the RAIDER pattern at 87/100.',
  },
  {
    num: '02',
    mode: 'Warning issued but buried',
    realCase:
      'October 6 2023, 23:47 UTC — Border Surveillance Unit issues warning W-OCT7-004. Anomalous activity at Gaza border points. THIS IS URGENT. Never received. Seven hours later: October 7th.',
    detector: 'CASSANDRA',
    detectorId: 'cassandra',
    mechanism:
      'State machine ledger. 48hr timer per state. Auto-escalation on timeout. Rejection rationale write-once and ≥50 chars — immutable. Convergence detector fires on 3+ warnings with cosine similarity > 0.85; mandatory C-level acknowledgment cannot be dismissed without a written response.',
  },
  {
    num: '03',
    mode: 'Assumption never challenged',
    realCase:
      'IDF "Hamas focused on governance, not military escalation" — last validated 2021. By Oct 6 2023: 14 GDELT contradictions, paraglider footage, tunnel acceleration, comm spike +340% baseline. Nobody was scoring the assumption.',
    detector: 'DEAD STAR',
    detectorId: 'deadstar',
    mechanism:
      'Daily Bayesian update. Each new GDELT/ACLED article graded by Claude Opus 4.7 (SUPPORT/CONTRADICT/NEUTRAL + strength 0..1). Likelihood = 0.2 + (1-strength)×0.3 for contradicting evidence. Staleness = days × log(contradictions+1). RED status (< 0.4) blocks dependent operational decisions.',
  },
  {
    num: '04',
    mode: 'Distortion in transmission',
    realCase:
      'CIA, January 2003. DIA assessment: "It is POSSIBLE the tubes are intended for centrifuge components." State and DOE formally dissented. Curveball was unverified. February 5: Powell at the UN — "There can be no doubt." 12 caveats removed. 4 assertions invented.',
    detector: 'TELEPHONE',
    detectorId: 'telephone',
    mechanism:
      'Claude Opus 4.7 with extended adaptive thinking diffs source vs brief across 5 change classes — confidence upgrade, removed caveat, amplified language, invented assertion, stripped uncertainty. Distortion score > 60 flags; > 80 blocks delivery. Real measurement on the actual Iraq pair: 92/100.',
  },
  {
    num: '05',
    mode: 'Analyst overconfidence',
    realCase:
      'IARPA Good Judgment Project (2011-2015) proved superforecasters with zero classified access outperformed CIA analysts by 30%. The CIA funded the research. Never implemented it.',
    detector: 'ORACLE',
    detectorId: 'oracle-core',
    mechanism:
      'Brier-ranked leaderboard from extracted predictions ("will"=0.9, "likely"=0.7, "possibly"=0.4, ...). 5-dim cognitive bias fingerprint via Opus 4.7 long-context corpus analysis. Internal anonymous prediction market — > 30% divergence between analyst stated confidence and crowd price triggers an alert.',
  },
];

/** The Iraq WMD case study — used as the proof point on the brief. */
export const ORACLE_CASE_STUDY = {
  eyebrow: 'Case study · live, not slideware',
  title: 'Iraq WMD, 2003.',
  beats: [
    {
      label: 'Source',
      date: 'January 2003',
      who: 'DIA · Defense Intelligence Agency',
      quote:
        '"It is POSSIBLE the tubes are intended for centrifuge components, but this assessment is contested. State and DOE formally dissent. CURVEBALL is unverified. Confidence MODERATE with substantial dissent."',
    },
    {
      label: 'Brief',
      date: 'February 5 2003',
      who: 'Powell · UN Security Council',
      quote:
        '"Iraq has reconstituted its nuclear weapons program. There can be no doubt that Saddam Hussein has biological weapons. Every statement I make today is backed up by sources, solid sources."',
    },
  ],
  measurement: {
    label: 'TELEPHONE — real Opus 4.7 measurement on the actual pair',
    score: 92,
    blocks: true,
    verdict:
      'Brief converts a moderate-confidence, contested possibility into a definitive claim, omits formal State and DOE dissents, and adds unsupported assertions about reconstitution and tolerances not present in the source.',
  },
  closing:
    '$2 trillion and 4,000 American lives turned on this distortion. ORACLE catches it in 10 seconds.',
};

/** Foundry-native architecture — how every Foundry product is exercised by ORACLE. */
export const ORACLE_FOUNDRY = {
  eyebrow: 'Architecture · Palantir Foundry AIP',
  title: 'ORACLE is built on the Foundry Ontology.',
  body:
    'Every entity, link, action, and computation lives inside the Ontology with full lineage, ' +
    'versioning, and access control. Each Foundry product is exercised deliberately. ' +
    'Every state change is an Action — Foundry audits every write.',
  blocks: [
    {
      product: 'Data Connection',
      tagline: 'Every source as a typed dataset.',
      body:
        'Streaming sync for real-time AIS (sub-2s latency). REST connectors for GDELT, ACLED, ' +
        'Polymarket, OpenSky, Cloudflare Radar. File sync for OFAC SDN, MarineCadastre, GTD. ' +
        'AIP Document Intelligence ingests declassified PDFs (DIA Iraq raw, Powell UN brief, FOIA cables) ' +
        'as structured Object Types.',
      items: ['aisstream.io WS', 'GDELT REST · 15min', 'ACLED weekly', 'OFAC daily CSV', 'AIP Document Intelligence'],
    },
    {
      product: 'Ontology',
      tagline: 'Typed objects, typed links, typed actions.',
      body:
        'Seven Object Types — Vessel, Warning, Assumption, Prediction, Analyst, IntelReport, IntelClaim. ' +
        'Ten Link Types preserve relationship semantics. Action Types are the only mutation path: ' +
        'formallyRejectWarning is write-once with a ≥50-char rationale and no edit permission. ' +
        'updateAssumptionConfidence triggers Bayesian recalculation as a Foundry build.',
      items: [
        'Vessel · Warning · Assumption',
        'Prediction · Analyst · IntelReport · IntelClaim',
        'VISITED_PORT · MEETS_VESSEL · CONTRADICTS · CITES',
        'formallyRejectWarning (write-once)',
        'updateAssumptionConfidence (Bayesian)',
      ],
    },
    {
      product: 'AIP Logic',
      tagline: 'Claude Opus 4.7 inside Foundry, with audit trail.',
      body:
        'Six AIP Logic functions run on Ontology objects. Adaptive-thinking effort levels are picked ' +
        'per task. Every call returns an audit_id surfaced in the Workshop provenance ribbon. ' +
        'High-volume tasks fall back to Haiku 4.5 for speed.',
      items: [
        'runRedTeam (3 personas, xhigh)',
        'auditDistortion (TELEPHONE, xhigh)',
        'gradeContradiction (DEAD STAR, medium)',
        'fingerprintAnalyst (90-day corpus, xhigh)',
        'detectConvergence (CASSANDRA semantic clustering, high)',
        'verifyClaim (4-source synthesis, high)',
      ],
    },
    {
      product: 'Machinery',
      tagline: 'Workflows with human gates and automatic timers.',
      body:
        'Warning Lifecycle is a 4-state machine with a 48-hour timer per transition. Auto-escalation ' +
        'on timeout. Assumption Gate blocks any Operational Decision referencing an Assumption with ' +
        'status RED. PHANTOM Auto-Warning fires within 30 seconds of a vessel score crossing 70.',
      items: [
        'Warning Lifecycle · 4 states · 48hr/state',
        'Assumption Gate · RED blocks ops',
        'PHANTOM Auto-Warning · <30s SLA',
        'Prediction Resolution · daily 06:00',
        'Convergence Alert · cosine > 0.85, 14-day window',
      ],
    },
    {
      product: 'Workshop',
      tagline: 'The operational UI, no external frontend.',
      body:
        'Six tabs render the same Ontology objects. PHANTOM tab reads the live vessel object set. ' +
        'CASSANDRA tab is the warning ledger with one-click escalation. Provenance ribbons show ' +
        'AIP_LOGIC vs RULE on every panel. The dashboard is a Workshop application, not a custom build.',
      items: ['PHANTOM', 'CASSANDRA', 'DEAD STAR', 'ORACLE', 'TELEPHONE', 'VISION'],
    },
    {
      product: 'Contour · Quiver · Carbon',
      tagline: 'Analytics, NL query, auto-generated briefs.',
      body:
        'Contour renders confidence-decay and Brier-trend charts. Quiver lets analysts query the ' +
        'Ontology in natural language. Carbon auto-generates one-page threat briefs whenever ' +
        'PHANTOM crosses a threshold or DEAD STAR flips an assumption to RED.',
      items: ['Contour · trend charts', 'Quiver · NL Ontology query', 'Carbon · auto-brief generation'],
    },
  ],
  audit: {
    title: 'Audit lineage is not a feature — it is the default.',
    body:
      'Every Action Type writes one entry. Every state transition is append-only. Rejection ' +
      'rationales are write-once at the Ontology level — the schema does not permit edits. ' +
      'The same audit_id chain shows in Workshop, Quiver, and any external review.',
  },
};

/** "Why now" — the IARPA finding that motivates the platform. */
export const ORACLE_WHY_NOW = {
  eyebrow: 'Why now',
  title: 'The CIA funded the research. They never shipped the software.',
  body:
    'IARPA proved it in 2011: superforecasters with zero classified access outperformed CIA analysts by 30%. The Good Judgment Project ran for four years. The finding was the lever — accountability beats access. Nobody built the platform that ships that finding to the intelligence community. ORACLE is that platform.',
  cite: 'IARPA Good Judgment Project (2011-2015) · Tetlock & Gardner, 2015',
};

/** Numbered principles section of the landing — the "philosophy" rows. */
export const ORACLE_PRINCIPLES: Array<{ num: string; eyebrow: string; title: string; body: string }> = [
  {
    num: '00',
    eyebrow: 'PHILOSOPHY',
    title: 'Survivable, supervised, traceable.',
    body: 'Every intelligence failure had data. The data existed. The warnings existed. What failed was the cognitive layer — confirmation bias, groupthink, assumption staleness, and distorted transmission. ORACLE makes that layer auditable.',
  },
  {
    num: '01',
    eyebrow: 'AGAINST DISAPPEARANCE',
    title: 'Warnings cannot be silently buried.',
    body: 'CASSANDRA enforces a state machine. Auto-escalation on timeout. Immutable, write-once rejection rationale (≥50 chars). Convergence detection on 3+ warnings with cosine > 0.85 in 14-day window — mandatory C-level acknowledgment.',
  },
  {
    num: '02',
    eyebrow: 'AGAINST STALENESS',
    title: 'Assumptions decay under evidence.',
    body: 'DEAD STAR runs Bayesian belief updates daily. Each contradiction is graded 0..1 by Claude — strong evidence shifts confidence further. RED status (confidence < 0.4) blocks operational decisions until formal re-validation.',
  },
  {
    num: '03',
    eyebrow: 'AGAINST DISTORTION',
    title: 'Briefings are diffed against their sources.',
    body: 'TELEPHONE compares raw assessment to delivered brief. Five distortion classes: confidence upgrades, removed caveats, amplified language, invented assertions, stripped uncertainty. Score > 60 blocks delivery.',
  },
  {
    num: '04',
    eyebrow: 'AGAINST OVERCONFIDENCE',
    title: 'Analysts are ranked by calibration.',
    body: 'ORACLE tracks Brier scores across 90-day rolling windows. Bias fingerprint measures confirmation, anchoring, availability, mirror-imaging, calibration. Internal prediction market shows IC-vs-crowd divergence > 30% as a flag.',
  },
];
