// ORACLE — Frontend wrapper around /api/oracle/claude.
// All AI calls go through here. JSON-only responses are auto-parsed.

export type Effort = 'low' | 'medium' | 'high' | 'xhigh';

export interface ClaudeResult<T = unknown> {
  text: string;
  parsed?: T;
  model: string;
  stopReason?: string;
}

function extractJson(text: string): unknown {
  // Try direct parse first
  try {
    return JSON.parse(text);
  } catch {
    // Strip ```json fences
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1]);
      } catch {
        /* fall through */
      }
    }
    // Find first balanced brace
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    return null;
  }
}

export async function callClaude<T = unknown>(
  systemPrompt: string,
  userMessage: string,
  opts: { effort?: Effort; jsonOnly?: boolean } = {},
): Promise<ClaudeResult<T>> {
  const res = await fetch('/api/oracle/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemPrompt,
      userMessage,
      effort: opts.effort ?? 'high',
      jsonOnly: opts.jsonOnly ?? false,
    }),
  });

  if (!res.ok) {
    throw new Error(`Claude proxy returned ${res.status}`);
  }

  const data = (await res.json()) as { text: string; model: string; stopReason?: string };
  const parsed = opts.jsonOnly ? (extractJson(data.text) as T | null) : undefined;

  return {
    text: data.text,
    parsed: parsed ?? undefined,
    model: data.model,
    stopReason: data.stopReason,
  };
}
