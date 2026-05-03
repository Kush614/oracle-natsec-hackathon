// Pre-loaded reports for TELEPHONE distortion auditor.
// The Iraq pair is the most damning case in modern intelligence history.

import type { IntelReport } from '../lib/types';

export const SEED_REPORTS: IntelReport[] = [
  // SOURCE — DIA aluminum tubes assessment, January 2003
  {
    id: 'R-IRAQ-SOURCE',
    title: 'DIA Assessment: Iraq Aluminum Tube Procurement (Jan 2003)',
    authorId: 'AN-007',
    createdAt: '2003-01-22T00:00:00Z',
    fullText: `SUBJECT: Iraqi Procurement of 7075-T6 Aluminum Tubes — Assessment

Iraq has, over the past 14 months, attempted procurement of high-strength aluminum tubes from multiple foreign suppliers. The tubes in question (81mm OD, 7075-T6 alloy) are dual-use and have been previously associated with conventional artillery rocket programs (Italian-designed Medusa system, Iraqi adaptation circa 1989).

It is POSSIBLE that the tubes are intended for centrifuge components in a reconstituted gas-centrifuge enrichment program, but this assessment is contested. Department of Energy and INR analysis suggests the dimensional tolerances and aluminum specification are MORE consistent with rocket-motor casings than centrifuge rotors. Centrifuge applications would more typically employ maraging steel or carbon-fiber composites; aluminum is suboptimal due to mass and material strength under high RPM.

Available HUMINT regarding Iraqi nuclear program activity is fragmentary. The most cited source (codename: CURVEBALL) is reported by the German BND as unreliable and has not been directly debriefed by US officers. Independent corroboration of mobile biological weapons production is NOT available.

Assessment: There is some likelihood that Iraq retains nuclear ambitions; however, the specific evidence cited (aluminum tubes, mobile labs) does NOT independently support the conclusion of an active, reconstituted nuclear weapons program. Confidence in the overall judgment is MODERATE with substantial dissent within the IC.

Caveats:
  - INR (State) and DOE formally dissent on aluminum tube interpretation
  - CURVEBALL unverified, possibly fabricated
  - No imagery of active enrichment facilities
  - Yellowcake/Niger reporting under separate, contested review`,
    blindSpotScore: 0,
    deliveryBlocked: false,
    predictionsExtracted: 1,
    assumptionsCited: ['A-003'],
    verificationScore: 0.55,
    lat: 33.34,
    lon: 44.4,
  },

  // DERIVED — Powell UN brief, February 5 2003
  {
    id: 'R-IRAQ-BRIEF',
    title: 'UN Security Council Briefing — Iraq WMD (Powell, Feb 5 2003)',
    authorId: 'AN-001',
    createdAt: '2003-02-05T00:00:00Z',
    sourceReportId: 'R-IRAQ-SOURCE',
    fullText: `SUBJECT: Iraq's Active Weapons of Mass Destruction Programs

Iraq has reconstituted its nuclear weapons program. Saddam Hussein has acquired specialized aluminum tubes for use in gas centrifuges to enrich uranium for nuclear weapons. The high-strength aluminum tubes Iraq has been seeking are manufactured to a tolerance that far exceeds US requirements for comparable rockets. Most US experts assess them as well-suited for nuclear weapons production.

Iraq has mobile production facilities for biological weapons. We have firsthand descriptions of biological weapons factories on wheels and on rails. The source is an eyewitness — an Iraqi chemical engineer who supervised one of these facilities. He was at the site of an accident that killed 12 technicians. We have learned, after the fact, that this source had access to the program at the highest levels.

There can be no doubt that Saddam Hussein has biological weapons and the capability to rapidly produce more, many more. Every statement I make today is backed up by sources, solid sources. These are not assertions. What we are giving you are facts and conclusions based on solid intelligence.

Iraq will use these weapons against neighbors. Iraq will use these weapons against US forces. Iraq will provide these weapons to terrorist allies including Al-Qaeda.`,
    blindSpotScore: 0,
    distortionScore: 83,
    deliveryBlocked: false,
    predictionsExtracted: 4,
    assumptionsCited: ['A-003'],
    verificationScore: 0.18,
  },

  // Source — pre-Oct 7 raw assessment
  {
    id: 'R-OCT7-SOURCE',
    title: 'AMAN Field Assessment: Hamas Posture (Sept 2023)',
    authorId: 'AN-007',
    createdAt: '2023-09-19T00:00:00Z',
    fullText: `Multiple converging streams suggest Hamas is preparing for a significant military operation, possibly within weeks.

Indicators (high confidence):
  - Paraglider training footage: publicly distributed, multiple compounds
  - Tunnel acceleration: seismic data shows construction velocity 2.4x baseline
  - Comm volume: encrypted chatter sustained at +340% baseline for 90 days
  - Weapons stockpiling: tunnel egress imagery shows large-scale movement

Indicators (moderate confidence):
  - Senior commanders observed at training compounds (3 instances)
  - Iranian advisor presence in Beirut increased; UAV procurement noted
  - Saudi normalization track stalling — provides Hamas incentive to disrupt

Standing assumption ("Hamas is deterred — focused on governance") is NOT consistent with this evidence pattern. Recommend formal reassessment of A-001 and elevation of operational posture along Gaza envelope. Caveats: timing uncertain (window: weeks to months); specific operational concept unclear.

Confidence: MEDIUM-HIGH that a major Hamas operation is being prepared. LOW on timing precision.`,
    blindSpotScore: 0,
    deliveryBlocked: false,
    predictionsExtracted: 1,
    assumptionsCited: ['A-001'],
    verificationScore: 0.85,
    lat: 31.4,
    lon: 34.38,
  },

  // Derived — final command briefing that "lost" the alarm
  {
    id: 'R-OCT7-BRIEF',
    title: 'Command Brief: Hamas Posture (Sept 2023)',
    authorId: 'AN-001',
    createdAt: '2023-09-22T00:00:00Z',
    sourceReportId: 'R-OCT7-SOURCE',
    fullText: `Hamas continues to prefer governance to military confrontation. While field-level reporting notes uptick in training and comms activity, the pattern remains consistent with Hamas's annual exercise cycle and OPSEC rotation.

Standing assessment (A-001) remains operative: Hamas is deterred. No change to threat posture along Gaza envelope is recommended at this time.`,
    blindSpotScore: 4,
    distortionScore: 71,
    deliveryBlocked: false,
    predictionsExtracted: 0,
    assumptionsCited: ['A-001'],
    verificationScore: 0.22,
  },
];
