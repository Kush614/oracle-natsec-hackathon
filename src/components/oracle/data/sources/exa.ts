// Exa.ai OSINT search — used by the Verification panel for live cross-reference.
// All calls go through /api/oracle/exa which guards the API key.
import type { OsintResult } from '../types';
import { setOsintResults, markSource } from '../store-extras';

export async function searchOsint(query: string, numResults = 8): Promise<OsintResult[]> {
  try {
    const r = await fetch('/api/oracle/exa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, numResults }),
    });
    if (!r.ok) throw new Error('proxy ' + r.status);
    const data = (await r.json()) as { results?: Array<{ title: string; url: string; text?: string; publishedDate?: string }> };
    const out: OsintResult[] = (data.results ?? []).map((r) => ({
      title: r.title,
      url: r.url,
      text: r.text,
      publishedDate: r.publishedDate,
    }));
    setOsintResults(out);
    markSource('Exa', true, out.length);
    return out;
  } catch (err) {
    markSource('Exa', false, 0, String(err).slice(0, 100));
    return [];
  }
}
