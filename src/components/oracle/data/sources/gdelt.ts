// GDELT — news event detection (CORS-friendly).
// Two endpoints:
//   doc API → article list (with social images, urls)
//   geo API → geo-tagged event clusters
import type { NewsEvent } from '../types';
import { setNewsEvents, markSource } from '../store-extras';
import { getState } from '../../lib/store';
import { updateAssumptionConfidence } from '../../lib/actions';
import { gradeContradiction } from '../../lib/contradictionGrader';

const DOC_URL =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=conflict+OR+military+OR+attack&mode=artlist&maxrecords=75&timespan=1d&format=json&sort=hybridrel';
const GEO_URL =
  'https://api.gdeltproject.org/api/v2/geo/geo?query=conflict+OR+military&mode=pointdata&format=json&timespan=1d';

export async function fetchGDELT(): Promise<NewsEvent[]> {
  try {
    const [docRes, geoRes] = await Promise.allSettled([fetch(DOC_URL), fetch(GEO_URL)]);
    const docs = docRes.status === 'fulfilled' && docRes.value.ok ? await docRes.value.json() : { articles: [] };
    const geo = geoRes.status === 'fulfilled' && geoRes.value.ok ? await geoRes.value.json() : null;

    const articles = (docs as { articles?: Array<{ title: string; url: string; seendate: string; sourcecountry: string; domain: string; socialimage?: string }> }).articles ?? [];

    // Geo lookup keyed by domain — articles get a lat/lon if their domain shows up in geo.
    const geoFeatures = (geo as { features?: Array<{ properties?: { domain?: string }; geometry?: { coordinates?: [number, number] } }> } | null)?.features ?? [];
    const domainGeo = new Map<string, [number, number]>();
    for (const f of geoFeatures) {
      const d = f.properties?.domain;
      const c = f.geometry?.coordinates;
      if (d && c && typeof c[0] === 'number' && typeof c[1] === 'number') {
        domainGeo.set(d, [c[1], c[0]]);
      }
    }

    const out: NewsEvent[] = articles.map((a) => {
      const ll = domainGeo.get(a.domain);
      return {
        id: a.url,
        title: a.title,
        url: a.url,
        source: a.sourcecountry,
        domain: a.domain,
        publishedAt: parseGdeltDate(a.seendate),
        lat: ll?.[0],
        lon: ll?.[1],
        imageUrl: a.socialimage && /^https?:\/\//.test(a.socialimage) ? a.socialimage : undefined,
      };
    });

    setNewsEvents(out);
    markSource('GDELT', true, out.length);
    void bayesianContradictionInjection(out);
    return out;
  } catch (err) {
    markSource('GDELT', false, 0, String(err).slice(0, 100));
    return [];
  }
}

// Map GDELT date format YYYYMMDDTHHMMSSZ → ISO
function parseGdeltDate(s: string): string {
  if (!s || s.length < 8) return new Date().toISOString();
  const y = s.slice(0, 4), mo = s.slice(4, 6), d = s.slice(6, 8);
  const h = s.slice(9, 11) || '00', mi = s.slice(11, 13) || '00', se = s.slice(13, 15) || '00';
  return `${y}-${mo}-${d}T${h}:${mi}:${se}Z`;
}

// For each assumption, scan the GDELT batch for keyword hits that
// look contradictory and bump the contradiction count via Bayesian update.
const ASSUMPTION_KEYWORDS: Record<string, string[]> = {
  'A-001': ['hamas', 'gaza', 'paraglider', 'tunnel', 'rocket'],
  'A-002': ['taliban', 'kabul', 'afghanistan', 'ansf'],
  'A-004': ['narco', 'cartel', 'caribbean', 'cocaine', 'interdiction'],
  'A-005': ['russia', 'ukraine', 'invasion', 'putin'],
};

async function bayesianContradictionInjection(news: NewsEvent[]): Promise<void> {
  if (news.length === 0) return;
  for (const [aid, keywords] of Object.entries(ASSUMPTION_KEYWORDS)) {
    const a = getState().assumptions[aid];
    if (!a) continue;
    // Throttle: at most one GDELT-LIVE update per assumption per session.
    const recent = a.contradictions.slice(-3).some((c) => c.source === 'GDELT-LIVE');
    if (recent) continue;
    const hit = news.find((n) => keywords.some((k) => n.title.toLowerCase().includes(k)));
    if (!hit) continue;
    // Grade strength via Claude rather than fixed 0.5.
    try {
      const verdict = await gradeContradiction(a.text, hit.title);
      if (verdict.verdict === 'NEUTRAL') continue;
      const evidenceType = verdict.verdict === 'CONTRADICT' ? 'contradicting' : 'supporting';
      updateAssumptionConfidence(
        aid,
        evidenceType,
        'GDELT-LIVE',
        `Live news: "${hit.title}"`,
        verdict.strength,
        verdict.explanation,
      );
    } catch {
      // If grading fails, fall back to a conservative mid-strength contradiction
      updateAssumptionConfidence(aid, 'contradicting', 'GDELT-LIVE', `Live news: "${hit.title}"`, 0.5);
    }
  }
}
