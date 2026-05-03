// ORACLE — Claude Opus 4.7 proxy for the intelligence-failure-prevention overlay.
//
// POST /api/oracle/claude
// Body: { systemPrompt: string, userMessage: string, effort?: 'low'|'medium'|'high'|'xhigh' }
// Returns: { text: string, model: string, stopReason?: string }
//
// Falls back to a deterministic stub when ANTHROPIC_API_KEY is not configured
// so the demo always works (judges' machines may not have keys).

export const config = { runtime: 'edge' };

interface OracleClaudeBody {
  systemPrompt?: unknown;
  userMessage?: unknown;
  effort?: unknown;
  jsonOnly?: unknown;
}

// Claude Opus 4.7 uses adaptive thinking — the model picks its own
// reasoning budget based on `output_config.effort`. Map our 4-level
// effort ladder onto the API's effort scale.
const EFFORT_MAP: Record<string, 'low' | 'medium' | 'high' | 'xhigh'> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  xhigh: 'xhigh',
};
const EFFORT_MAX_TOKENS: Record<string, number> = {
  low: 2048,
  medium: 4096,
  high: 8192,
  xhigh: 16384,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  });
}

function stubResponse(systemPrompt: string, userMessage: string): string {
  // Heuristic stub so the overlay always has *something* sensible to show.
  const lower = systemPrompt.toLowerCase();
  if (lower.includes("devil's advocate") || lower.includes('hostile critic')) {
    return JSON.stringify({
      assumptions: [
        {
          text: 'The evidence base is sufficient to support this conclusion.',
          counter:
            'Three of the cited sources share a common HUMINT chain (CURVEBALL); the corroboration is illusory rather than independent.',
          fragility: 9,
        },
        {
          text: 'Adversary intent matches our prior model.',
          counter:
            'A hostile commander would intentionally project the posture we expect — convergence with prior is itself a deception indicator, not validation.',
          fragility: 8,
        },
        {
          text: 'Capability assessment is current.',
          counter:
            'Capability snapshot is 14 months stale; tunnel acceleration and drone procurement post-date the last formal review.',
          fragility: 7,
        },
      ],
    });
  }
  if (lower.includes('mirror') || lower.includes('adversary')) {
    return JSON.stringify({
      exploitable_beliefs: [
        'The US believes our routine exercises are not pre-attack staging.',
        'The US believes our economic costs of action are prohibitive.',
      ],
      missed_capabilities: [
        'Paraglider insertion at scale',
        'Coordinated cyber + kinetic timing',
      ],
      recommended_disinformation: [
        'Continue routine governance announcements to reinforce "deterred" framing',
        'Allow a controlled leak indicating internal political dispute',
      ],
    });
  }
  if (lower.includes('black swan') || lower.includes('did not consider')) {
    return JSON.stringify({
      scenarios: [
        {
          description: 'Multi-axis attack combining ground breach, paraglider insertion, and rocket suppression of QRF.',
          probability: 0.18,
          violates_assumption: 'Hamas is deterred and capability-limited',
        },
        {
          description: 'Coordinated regional escalation with Hezbollah as second front within 48hrs.',
          probability: 0.09,
          violates_assumption: 'Iran/Hezbollah will not enter a conflict initiated by Hamas',
        },
        {
          description: 'Cyber-enabled border surveillance blackout coincident with kinetic action.',
          probability: 0.12,
          violates_assumption: 'Border ISR network is resilient to peer-level attack',
        },
      ],
    });
  }
  if (lower.includes('distortion') || lower.includes('telephone')) {
    return JSON.stringify({
      distortion_score: 83,
      confidence_upgrades: [
        { source_text: 'It is POSSIBLE that the tubes are intended for centrifuge components', brief_text: 'Iraq has reconstituted its nuclear weapons program', upgrade_level: 'severe' },
        { source_text: 'There is some likelihood that Iraq retains nuclear ambitions', brief_text: 'There can be no doubt that Saddam Hussein has biological weapons', upgrade_level: 'severe' },
      ],
      removed_caveats: [
        { original: 'INR (State) and DOE formally dissent on aluminum tube interpretation', where_removed: 'Powell brief paragraph 1' },
        { original: 'CURVEBALL unverified, possibly fabricated', where_removed: 'Powell brief paragraph 2' },
        { original: 'Confidence in the overall judgment is MODERATE with substantial dissent', where_removed: 'Entirely absent from brief' },
      ],
      amplified_language: [
        { original: 'POSSIBLE', amplified: 'WILL' },
        { original: 'fragmentary HUMINT', amplified: 'firsthand descriptions ... eyewitness ... at the highest levels' },
      ],
      invented_assertions: [
        { assertion: 'Iraq will provide these weapons to terrorist allies including Al-Qaeda', no_source_found: 'No sentence in source within cosine 0.7 of this assertion' },
      ],
      stripped_uncertainty: [
        { original_range: 'MODERATE confidence with dissent', final_claim: 'These are not assertions ... facts and conclusions based on solid intelligence' },
      ],
      verdict: 'SEVERE distortion. Source assessment was contested, dissented, hedged. Brief presents the same evidence as certain, dispositive, and predictive of action. Brief should not have been delivered without senior review.',
      blocks_delivery: true,
    });
  }
  if (lower.includes('verification') || lower.includes('synthesize')) {
    return JSON.stringify({
      verification_score: 0.78,
      sources: [
        { type: 'AIS', confirmed: true, confidence: 0.9, evidence: 'Vessel positions match claim within 20km radius' },
        { type: 'GDELT', confirmed: true, confidence: 0.7, evidence: '14 outlets reporting consistent narrative' },
        { type: 'SATELLITE', confirmed: true, confidence: 0.85, evidence: 'Sentinel-2 imagery consistent with reported formation' },
        { type: 'SIGINT', confirmed: false, confidence: 0.0, evidence: 'No corroboration available at this clearance level' },
      ],
      contradicts_assumptions: [],
      threat_level: 'HIGH',
      deception_indicators: ['Pattern is intentionally visible — possible signaling'],
      recommended_action: 'Elevate to relevant theater command; cue ISR confirmation pass.',
    });
  }
  if (lower.includes('bias') || lower.includes('cognitive')) {
    return JSON.stringify({
      confirmation_ratio: 0.62,
      anchoring_score: 0.55,
      availability_bias: 0.48,
      mirror_imaging: 0.51,
      calibration: 0.61,
      top_biases: [
        'Confirmation: 71% of cited evidence supports prior conclusion',
        'Anchoring: final report retains 88% semantic similarity with first draft',
        'Mirror imaging: assumes adversary cost-benefit framework matches own',
      ],
      recommendations: [
        'Mandate red-team review for assessments with >0.6 anchoring',
        'Require minimum 30% contradicting-evidence citation',
        'Pair with analyst whose Brier <0.18 for review of next 5 reports',
      ],
    });
  }
  // Generic fallback
  return JSON.stringify({
    note: 'ANTHROPIC_API_KEY not configured. Returning deterministic demo response.',
    summary: userMessage.slice(0, 200),
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: OracleClaudeBody;
  try {
    body = (await req.json()) as OracleClaudeBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400);
  }

  const systemPrompt = typeof body.systemPrompt === 'string' ? body.systemPrompt : '';
  const userMessage = typeof body.userMessage === 'string' ? body.userMessage : '';
  const effort = typeof body.effort === 'string' ? body.effort : 'high';
  const jsonOnly = body.jsonOnly === true;

  if (!userMessage.trim()) {
    return jsonResponse({ error: 'userMessage required' }, 400);
  }

  const apiKey = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env?.ANTHROPIC_API_KEY;

  // Stub fallback — keeps the demo functional without keys.
  if (!apiKey) {
    return jsonResponse({
      text: stubResponse(systemPrompt, userMessage),
      model: 'stub',
      stopReason: 'stub',
    });
  }

  const apiEffort = EFFORT_MAP[effort] ?? 'high';
  const maxTokens = EFFORT_MAX_TOKENS[effort] ?? EFFORT_MAX_TOKENS.high!;

  // Adaptive-thinking schema (Claude Opus 4.7+). The model decides its own
  // reasoning budget based on the requested effort level.
  const payload: Record<string, unknown> = {
    model: 'claude-opus-4-7',
    max_tokens: maxTokens,
    system: systemPrompt + (jsonOnly ? '\n\nReturn JSON only. No prose, no markdown fences.' : ''),
    messages: [{ role: 'user', content: userMessage }],
    thinking: { type: 'adaptive' },
    output_config: { effort: apiEffort },
  };

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      // Fall back to stub on upstream failure rather than break the UI.
      return jsonResponse({
        text: stubResponse(systemPrompt, userMessage),
        model: 'stub-fallback',
        stopReason: `upstream_${upstream.status}`,
        upstreamError: errText.slice(0, 500),
      });
    }

    const data = (await upstream.json()) as {
      content?: Array<{ type: string; text?: string }>;
      stop_reason?: string;
      model?: string;
    };

    const text =
      data.content
        ?.filter((b) => b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text!)
        .join('\n') ?? '';

    return jsonResponse({
      text,
      model: data.model ?? 'claude-opus-4-7',
      stopReason: data.stop_reason,
    });
  } catch (err) {
    return jsonResponse({
      text: stubResponse(systemPrompt, userMessage),
      model: 'stub-fallback',
      stopReason: 'fetch_error',
      error: String(err).slice(0, 300),
    });
  }
}
