# ORACLE

> **O**bjective **R**easoning **A**nd **C**ognitive **L**iability **E**ngine
> *Intelligence Failure Prevention*
> 3rd Annual NatSec Hackathon · Shack15 SF · May 2–3 2026
> Problem statements: **PS3 / PS4 / PS5**

---

## TL;DR

Every catastrophic intelligence failure since 9/11 had the same shape: **the data existed**. The warnings existed. The threat was visible. What failed was not collection — it was the **cognitive layer**: confirmation bias, groupthink, assumption staleness, and distorted transmission.

ORACLE attaches **one detector per cognitive failure mode** and renders them on a Palantir-Foundry-AIP-native ontology with full audit lineage. Powered by **Claude Opus 4.7** with adaptive thinking. Operates on **36 free open-source data feeds**. Costs **$0/month** to run.

The hero proof: today, with a real Anthropic API key, ORACLE's **TELEPHONE module scored the actual DIA→Powell Iraq WMD pair at 92/100 distortion and blocked delivery** — citing State+DOE dissents and the Curveball source-validation chain. Same evidence the 2003 invasion turned on. ORACLE catches it in 10 seconds.

---

## The problem

| Event | What was known | What failed | Root cause |
| --- | --- | --- | --- |
| **9/11 (2001)** | Hijacker names, flight schools, wire transfers, watchlist hits | CIA could not talk to FBI | Siloed data — no shared entity graph |
| **Iraq WMD (2003)** | DIA flagged weak sourcing; State + DOE formally dissented; Curveball unverified | Powell brief stripped 12 caveats, invented 4 assertions | **Distortion in transmission.** Nobody audited the diff |
| **Afghanistan (2021)** | CIA Kabul Station issued collapse warnings July–Aug 2021 | Warning never confirmed received by decision-makers | **No warning accountability.** It was written. It disappeared. |
| **Oct 7 (2023)** | Hamas full attack plan held since 2022; **four** written warnings to Netanyahu; Devil's Advocate Unit dissented in Sept | Plan called "aspirational"; warnings formally ignored; W-OCT7-004 issued at 23:47 was **never received** before the 06:30 attack | **Assumption staleness** + no forced challenge mechanism |
| **Teixeira / Rahman (2023–24)** | Abnormal document access for months before leaks | No behavioral baseline monitoring | Same insider pattern twice in 18 months |

> **Key insight:** The IARPA Good Judgment Project (2011–2015) proved superforecasters with **zero classified access** outperform CIA analysts by **30%**. The CIA funded the research. They never shipped the software. **ORACLE is that finding, shipped.**

---

## The solution — five cognitive failure modes, one detector each

| # | Failure mode | Real case | Detector |
| --- | --- | --- | --- |
| **01** | **Threat invisible in open data** | RAIDER vessel — visible AIS blackouts, visible flag changes, visible OFAC links. Interdicted with 13.5 tons of cocaine. Nobody ran the math. | **PHANTOM** — 5-dimension behavioral score, auto-warns at >70 |
| **02** | **Warning issued but buried** | Oct 6 2023, 23:47 UTC. W-OCT7-004 from Border Surveillance Unit. *Never received.* 7 hours later: Oct 7 | **CASSANDRA** — 4-state lifecycle, 48hr timer, immutable rejection, convergence detection (cosine > 0.85 → mandatory C-level ack) |
| **03** | **Assumption never challenged** | IDF "Hamas focused on governance" assumption, last validated 2021. By Oct 6 2023: 14 contradictions, paraglider footage, tunnel acceleration | **DEAD STAR** — Bayesian decay graded by Claude (`L = 0.2 + (1-strength)·0.3`), RED status blocks operational decisions |
| **04** | **Distortion in transmission** | DIA Jan 2003: *"It is POSSIBLE the tubes are intended for centrifuge components."* Powell Feb 5 2003: *"There can be no doubt."* | **TELEPHONE** — Claude Opus 4.7 adaptive-thinking diff. 5 change classes. Score >60 flags, >80 blocks delivery. **Real measurement on the actual pair: 92/100.** |
| **05** | **Analyst overconfidence** | IARPA superforecasters beat CIA analysts by 30%. Brier scores never tracked inside the IC | **ORACLE Core** — Brier-ranked leaderboard, 5-dim cognitive bias fingerprint, internal anonymous prediction market with crowd–vs–IC divergence alerts |

Plus a sixth module — **VISION** — for visual ground truth (live image / video / camera / satellite → TF.js + Qwen3-VL).

---

## Architecture — Palantir Foundry AIP-native

| Foundry product | Where it shows up |
| --- | --- |
| **Data Connection** | REST/streaming/file/batch ingest of every external source |
| **Pipeline Builder** | 5-min PHANTOM scoring transform, 15-min GDELT entity extraction, daily DEAD STAR Bayesian update, weekly ACLED |
| **Ontology** | 7 Object Types, 10 Link Types, 8 Action Types — every mutation typed and audited |
| **AIP Logic** | 6 functions on Claude Opus 4.7 (Red Team, TELEPHONE, contradiction grader, bias fingerprint, convergence, claim verification) |
| **Machinery** | Warning Lifecycle (4 states · 48hr/state), Assumption Gate (RED blocks ops), PHANTOM Auto-Warning (<30s SLA), Prediction Resolution |
| **Workshop** | The dashboard you see — 6 tabs, all reading the same Ontology |
| **AIP Document Intelligence** | Ingests declassified PDFs (DIA Iraq raw, Powell UN brief, FOIA cables) as structured Object Types |
| **Contour · Quiver · Carbon** | Confidence-decay curves, NL Ontology query, auto-generated 1-page threat briefs |
| **Model Catalog** | Claude Opus 4.7 (reasoning), Haiku 4.5 (high-volume tasks) |

### Object Types

```typescript
Vessel        — MMSI, name, flag, phantomScore + 5 sub-scores, ofacSanctioned, trackHistory[]
Warning       — id, state[ISSUED|RECEIVED|REVIEWED|ACTED_ON|FORMALLY_REJECTED],
                 escalationDeadline, rejectionRationale (write-once, ≥50 chars)
Assumption    — text, currentConfidence, contradictionCount, stalenessScore,
                 status[GREEN|AMBER|RED], blocksDecisions
Prediction    — claim, probability, resolutionDate, brierContribution
Analyst       — brierScore (90d), bias_profile{confirmation, anchoring,
                 availability, mirror_imaging, calibration}
IntelReport   — fullText, blindSpotScore, distortionScore, deliveryBlocked
IntelClaim    — description, lat, lon, verificationScore, sources[], contradicts[]
```

### Action Types (validated, audit-logged)

```typescript
formallyRejectWarning(warning_id, rationale)
  // guard: rationale.length ≥ 50, immutable write — cannot be edited

updateAssumptionConfidence(assumption_id, evidenceType, source, text, strength)
  // L = 0.2 + (1-strength)·0.3 for contradicting · Bayesian + staleness recalc

escalateWarning(warning_id, next_recipient)        // 48hr timer trigger
revalidateAssumption(assumption_id, new_evidence)  // resets staleness
submitPrediction(claim, probability, resolutionDate)
resolvePrediction(prediction_id, outcome)          // Brier recompute
```

### AIP Logic functions (Claude Opus 4.7 · adaptive thinking)

- **`runRedTeam(assessment)`** — 3 personas (Devil's Advocate / Mirror / Black Swan) × xhigh-effort. Blocks delivery at blind-spot-score > 3.
- **`auditDistortion(source, brief)`** — TELEPHONE. 5 change classes, score 0–100. Real Iraq WMD: 92.
- **`gradeContradiction(assumption, evidence)`** — DEAD STAR. SUPPORT/CONTRADICT/NEUTRAL + strength 0..1.
- **`fingerprintAnalyst(corpus)`** — 90-day report corpus → 5-dim cognitive bias profile.
- **`detectConvergence(warnings)`** — semantic clustering. Threshold cosine > 0.85, 14-day window.
- **`verifyClaim(intel_claim)`** — 4-source synthesis (AIS + GDELT + Satellite + ACLED).

> **Audit lineage is not a feature — it is the default.** Every Action Type writes one entry. Every state transition is append-only. Rejection rationales are write-once at the Ontology level.

---

## The dashboard — 6 tabs, all clickable

1. **PHANTOM** — Live AIS vessel map. Vessel detail with score breakdown (dark/identity/route/zone/network). Click POSEIDON to see the 87-score profile.
2. **CASSANDRA** — Warning ledger with state badges + 48hr timers. Click W-OCT7-004 to see the warning that disappeared. Convergence detector live (Claude semantic similarity).
3. **DEAD STAR** — Three-column kanban (GREEN/AMBER/RED). A-001 "Hamas deterred" RED with 14 graded contradictions. A-003 Iraq WMD shown as the false-GREEN never-reassessed pattern.
4. **ORACLE** — Brier-ranked analyst leaderboard. Junior at top, branch chief at bottom. Bias radar chart populated by live Claude corpus analysis. Internal prediction market vs Polymarket external.
5. **TELEPHONE** — Side-by-side diff. Iraq WMD pair pre-loaded. Distortion score live from Claude Opus 4.7. Predictions auto-extracted from both source and brief.
6. **VISION** — Live image, video, camera, satellite. NOAA GOES + NASA Worldview tiles tied to ORACLE entities. TF.js bounding boxes locally; Qwen3-VL via ionrouter for scene reasoning.

Plus:

- **2D ⇄ 3D toggle** — switch between maplibre (fast 2D) and Cesium (3D terrain + Bing/OSM/Google satellite + 3D buildings). Cinematic dive on entity click. Wind streamlines (800 procedural particles, NullSchool-style). Vessel movie (animated tracks under Cesium clock).
- **▶ Tutorial** — under-60-second game-tutorial intro with sound effects + speech narration + chapter spotlights, anchored on the Iraq WMD case.
- **📋 BRIEF** — Palantir-minimalist landing page (`/?brief=1`) with hero, modules, failure modes, Iraq WMD case study (live distortion 92), Foundry architecture, Hub diagram with detail rail.
- **Draggable panels** — every panel is movable by its header; positions persist; ↺ Layout button resets.

---

## Open-source data — 36 sources, all free

| Source | Update | Used by |
| --- | --- | --- |
| **aisstream.io** WebSocket | real-time | PHANTOM live vessel feed |
| **GDELT** Doc + Geo APIs | 15 min | DEAD STAR contradictions, news geo-points |
| **ACLED** | weekly | Conflict events, prediction resolution |
| **OFAC SDN** | daily CSV | PHANTOM network score (1,481 vessels live) |
| **OpenSanctions** | daily | Unified 40+ sanctions lists |
| **OpenSky Network** | real-time | Aircraft tracking layer |
| **Polymarket** | real-time | External crowd predictions vs analyst |
| **Cloudflare Radar** | hourly | Internet outage as conflict indicator |
| **NOAA GOES-16** | 10 min | Geostationary satellite full-disk + sectors |
| **NASA Worldview / GIBS** | daily | MODIS true-color tied to entity coords |
| **NASA EPIC** | daily | DSCOVR L1 full-disk Earth |
| **NASA EONET** | live | Natural events (fires, storms, volcanoes) |
| **USGS** | live | Earthquakes |
| **Feodo Tracker / URLhaus** | live | C2 IPs, malicious URLs |
| **CoinGecko** | live | Sanctions-evasion crypto signal |
| **Fear & Greed Index** | daily | Market stress |
| **CIA FOIA Reading Room** | static | Bias fingerprinter training corpus |
| **MarineCadastre** | bulk | Vessel behavioral baselines |
| **GTD (Maryland)** | bulk | Terrorism event ground truth |

**Total operating cost: $0/month.**

---

## Quickstart

```bash
git clone https://github.com/Kush614/oracle-natsec-hackathon.git
cd oracle-natsec-hackathon
npm install
cp .env.example .env.local   # fill in API keys (all optional)
npm run dev
# Open http://localhost:5173/
```

Look for the **`📋 BRIEF`** and **`◉ ORACLE`** buttons in the bottom-right of the page.

### API keys (all optional — every source has a stub fallback)

| Variable | What it unlocks | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Real Opus 4.7 — Red Team, TELEPHONE, bias profile, contradiction grader, convergence | Hand-tuned stubs |
| `IONROUTER_API_KEY` | Qwen3-VL scene analysis in VISION | "Set IONROUTER_API_KEY" stub |
| `VITE_CESIUM_ION_TOKEN` | World Terrain, Bing aerial, OSM Buildings, Google Photorealistic 3D Tiles | Falls back to Google Maps Satellite (no auth) |
| `VITE_AISSTREAM_API_KEY` | Real-time AIS WebSocket | 8 seeded vessels (POSEIDON, ATLAS, KRONOS, …) |
| `ACLED_API_KEY` + `ACLED_EMAIL` | Real ACLED conflict events | 6 curated demo events |
| `EXA_API_KEY` | Exa.ai OSINT search | 2-result demo stub |

Every other source listed above is fully public, no key required.

---

## Demo flow (~3 minutes for judges)

1. Open **`📋 BRIEF`** to see the pitch deck — hero, six modules, five failure modes, the Iraq WMD live case study, Foundry architecture, Hub diagram.
2. Click *Open prototype* → dark dashboard mounts.
3. Click **`▶ Tutorial`** → under-60-second game-tutorial intro with sound + voice narration walks every module ending on Iraq WMD.
4. Click `TELEPHONE` tab → pick the Iraq pair → real Opus 4.7 distortion analysis (~10s, expect score ≈ 92).
5. Toggle `3D` in the header → globe with Google Satellite tiles. Click POSEIDON for cinematic dive + auto-orbit. Toggle wind streamlines + vessel movie.
6. `VISION` tab → `Satellite` → click any tile → "Analyze with Qwen3-VL" via ionrouter on a live NOAA GOES image.
7. Show audit trail: select any warning in CASSANDRA, hit Formal Reject → write rationale ≥50 chars → submit → confirm the field is locked.

---

## Repository layout

```
src/components/oracle/
├── OracleOverlay.ts           # Top-level overlay shell
├── lib/                       # Ontology types, store, actions, AI functions
│   ├── types.ts               # Object Types
│   ├── store.ts               # OntologyState
│   ├── actions.ts             # Typed mutations (Action Types)
│   ├── claude.ts              # Claude Opus 4.7 wrapper
│   ├── phantom.ts             # PHANTOM scoring algorithm
│   ├── telephone.ts           # TELEPHONE distortion auditor
│   ├── redteam.ts             # 3-persona Red Team Engine
│   ├── bias.ts                # Bias fingerprinter
│   ├── convergence.ts         # CASSANDRA semantic clustering
│   ├── contradictionGrader.ts # DEAD STAR strength grader
│   ├── predictionExtractor.ts # Probability mapping
│   ├── marketSim.ts           # Internal prediction market
│   └── draggable.ts           # Panel drag-by-header
├── panels/                    # 6 module panels
├── globe/                     # 2D maplibre globe
├── globe3d/                   # 3D Cesium globe + wind + vessel movie + presets
├── vision/                    # TF.js + Qwen3-VL VISION module
├── data/                      # Live data orchestrator + 11 source pollers
├── seed/                      # Pre-loaded historical cases
├── demo/                      # Tutorial — sfx, voice, spotlight, scenario
└── landing/                   # Light-theme BRIEF page

api/oracle/
├── claude.ts                  # Anthropic proxy with adaptive thinking
├── vision.ts                  # ionrouter Qwen3-VL proxy with base64 fallback
├── ofac.ts                    # OFAC SDN XML parser
├── acled.ts                   # ACLED proxy with key fallback
├── exa.ts                     # Exa.ai OSINT proxy
└── proxy.ts                   # Generic CORS proxy with allowlist
```

---

## Stack

- **Reasoning**: Claude Opus 4.7 with adaptive thinking (Anthropic API)
- **Vision**: Qwen3-VL-8B via ionrouter (OpenAI-compatible), TensorFlow.js + COCO-SSD
- **Globe (2D)**: maplibre-gl with Google Maps Satellite tiles (OpenStreetMap fallback)
- **Globe (3D)**: Cesium Ion (World Terrain, Bing Aerial, OSM Buildings, Google Photorealistic 3D Tiles)
- **Frontend**: TypeScript, Vite 6, vanilla DOM (matches host project's imperative style)
- **Backend**: Vercel Edge Functions (Web Standards `Request`/`Response`)
- **Type system**: strict TypeScript with `noUncheckedIndexedAccess`, `noUnusedLocals`

---

## Judging criteria alignment

| Criterion | Weight | How ORACLE wins |
| --- | --- | --- |
| **Technical Demo (35%)** | 35% | Live aisstream.io feed. Real Claude Opus 4.7 calls (verified — Iraq WMD distortion **92**, real Red Team output citing Curveball + Duelfer). Real Cesium 3D globe with Google Satellite, wind streamlines, vessel movies. Live OFAC sanctions list parsing 1,481 vessels. Click POSEIDON → cinematic dive with orbit. Click an Iraq brief → real-time distortion analysis. |
| **Military Impact (30%)** | 30% | Directly addresses 5 named documented IC failures: 9/11, Iraq WMD, Afghanistan, Oct 7, Teixeira/Rahman. Aligned with **IC OSINT Strategy 2024–2026** published by ODNI/CIA. Pentagon's Counter-Narcotics Task Force is hunting RAIDER-pattern vessels right now — PHANTOM scores them in real time. |
| **Solution Creativity (25%)** | 25% | No existing system audits the analyst's cognition. The combination of Brier scoring + bias fingerprinting + 3-persona Red Team + immutable warning ledger + internal prediction market is novel. The IARPA superforecaster gap is documented since 2011 — ORACLE is the first software that closes it. |
| **Presentation (10%)** | 10% | 60-second tutorial with sound + voice narration. Iraq WMD as the canonical CIA failure framing. Polished light-theme BRIEF page following Palantir-minimalist design system. Closes with the four dates: Sept 10 / Feb 4 / Aug 14 / Oct 6. |

---

## Attribution

This repository extends [WorldMonitor](https://github.com/koala73/worldmonitor) by [koala73](https://github.com/koala73), licensed under AGPL-3.0. The ORACLE module (everything in `src/components/oracle/` and `api/oracle/`) is original work for the NatSec Hackathon. The original WorldMonitor `README` is preserved as `README.worldmonitor.md`. License unchanged: **AGPL-3.0**.

---

## What ORACLE doesn't do

ORACLE doesn't replace intelligence analysts. It makes their **warnings impossible to ignore**, their **assumptions impossible to silently age**, and their **briefings impossible to distort in transmission**.

> That's what was missing on:
> **September 10, 2001**
> **February 4, 2003**
> **August 14, 2021**
> **October 6, 2023**
