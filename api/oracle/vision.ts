// ORACLE — Vision analysis proxy.
// Routes image-with-prompt requests to ionrouter.io (Cumulus), an OpenAI-compatible
// gateway that exposes vision-language models (Qwen2.5-VL-7B, Qwen3-VL-8B, etc.).
//
// POST /api/oracle/vision
// Body: {
//   imageDataUrl?: string,   // data:image/...;base64,...
//   imageUrl?: string,       // public URL
//   prompt?: string,
//   model?: string,
//   maxTokens?: number
// }
// Returns: { text, model, source, usage? }
//
// Falls back to a deterministic stub when IONROUTER_API_KEY is not configured
// so the demo still works without a key.

export const config = { runtime: 'edge' };

const IONROUTER_BASE = 'https://api.ionrouter.io/v1/chat/completions';
// Verified IDs from ionrouter.io's GET /v1/models — use exactly as returned.
// qwen3-vl-8b is the most reliable vision model on this provider as of 2026-05;
// qwen2.5-vl-7b and internvl3.5-8b have shown sporadic 522 timeouts.
const DEFAULT_MODEL = 'qwen3-vl-8b';
const ALLOWED_MODELS = new Set([
  'qwen3-vl-8b',
  'qwen3-vl-30b-a3b',
  'qwen2.5-vl-7b',
  'internvl3.5-8b',
  'molmo2-8b',
]);

interface VisionBody {
  imageDataUrl?: unknown;
  imageUrl?: unknown;
  prompt?: unknown;
  model?: unknown;
  maxTokens?: unknown;
}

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

function stubResponse(prompt: string): string {
  // Deterministic, demo-friendly stub when no key is configured.
  const lower = (prompt || '').toLowerCase();
  if (lower.includes('vessel') || lower.includes('boat') || lower.includes('ship') || lower.includes('maritime')) {
    return [
      'OBSERVATION (stub — IONROUTER_API_KEY not configured):',
      '• Single hull cargo vessel, mid-sized, dark hull and white deck — consistent with a 70-100m commercial freighter.',
      '• AIS receiver mast visible — vessel is broadcast-capable; absence of recent track suggests deliberate dark window.',
      '• No flag visible from this angle. Two crew on deck, one near foredeck winch.',
      'THREAT READ: medium. Behavioral signature consistent with shadow-fleet pattern but ID inconclusive without registration.',
      'RECOMMENDED ACTION: cue Sentinel-1 SAR pass; cross-reference last known port departure manifest.',
    ].join('\n');
  }
  if (lower.includes('aircraft') || lower.includes('plane') || lower.includes('jet')) {
    return [
      'OBSERVATION (stub — IONROUTER_API_KEY not configured):',
      '• Twin-engine wide-body airframe, military gray livery — consistent with C-17 or C-130 family.',
      '• Refueling probe visible. No civilian markings.',
      'THREAT READ: low intrinsic, high signal value (logistics surge indicator).',
      'RECOMMENDED ACTION: correlate with OpenSky callsign log for the source coordinates.',
    ].join('\n');
  }
  return [
    'OBSERVATION (stub — IONROUTER_API_KEY not configured):',
    '• Frame contains visible entities. Set IONROUTER_API_KEY in .env.local to enable real Qwen2.5-VL analysis.',
    'PROMPT echoed: ' + prompt.slice(0, 240),
  ].join('\n');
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
  if (req.method !== 'POST') return jsonResponse({ error: 'method not allowed' }, 405);

  let body: VisionBody;
  try {
    body = (await req.json()) as VisionBody;
  } catch {
    return jsonResponse({ error: 'invalid JSON' }, 400);
  }

  const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl : '';
  const prompt = typeof body.prompt === 'string' ? body.prompt : 'Describe what you see. Identify any military, maritime, or geopolitically relevant entities. Note threats and recommended action in one sentence.';
  const model = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model) ? body.model : DEFAULT_MODEL;
  const maxTokens = typeof body.maxTokens === 'number' && Number.isFinite(body.maxTokens)
    ? Math.max(64, Math.min(2048, Math.floor(body.maxTokens)))
    : 600;

  if (!imageDataUrl && !imageUrl) {
    return jsonResponse({ error: 'imageDataUrl or imageUrl required' }, 400);
  }

  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const apiKey = env.IONROUTER_API_KEY;

  if (!apiKey) {
    return jsonResponse({
      text: stubResponse(prompt),
      model: 'stub',
      source: 'fallback (set IONROUTER_API_KEY)',
    });
  }

  // ionrouter times out (522) when asked to fetch external image URLs.
  // Resolve to a base64 data URL on the server so the image bytes travel
  // in the request body — same trick OpenAI's API expects.
  let resolvedDataUrl = imageDataUrl;
  if (!resolvedDataUrl && imageUrl) {
    try {
      const imgRes = await fetch(imageUrl, { redirect: 'follow' });
      if (!imgRes.ok) {
        return jsonResponse({
          text: stubResponse(prompt),
          model: 'stub-fallback',
          source: `image_fetch_${imgRes.status}`,
        });
      }
      const ct = imgRes.headers.get('content-type') ?? 'image/jpeg';
      const buf = await imgRes.arrayBuffer();
      // Edge-runtime btoa works on binary strings; convert via Uint8Array.
      const bytes = new Uint8Array(buf);
      let bin = '';
      const CHUNK = 0x8000;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
      }
      resolvedDataUrl = `data:${ct};base64,${btoa(bin)}`;
    } catch (err) {
      return jsonResponse({
        text: stubResponse(prompt),
        model: 'stub-fallback',
        source: 'image_fetch_error',
        error: String(err).slice(0, 300),
      });
    }
  }

  const imageBlock = { type: 'image_url', image_url: { url: resolvedDataUrl ?? imageUrl } };

  const payload = {
    model,
    max_tokens: maxTokens,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          imageBlock,
        ],
      },
    ],
  };

  try {
    const upstream = await fetch(IONROUTER_BASE, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!upstream.ok) {
      const errText = await upstream.text();
      return jsonResponse({
        text: stubResponse(prompt),
        model: 'stub-fallback',
        source: `upstream_${upstream.status}`,
        upstreamError: errText.slice(0, 500),
      });
    }
    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
      usage?: unknown;
    };
    const text = data.choices?.[0]?.message?.content ?? '';
    return jsonResponse({
      text,
      model: data.model ?? model,
      source: 'ionrouter.io',
      usage: data.usage,
    });
  } catch (err) {
    return jsonResponse({
      text: stubResponse(prompt),
      model: 'stub-fallback',
      source: 'fetch_error',
      error: String(err).slice(0, 300),
    });
  }
}
