// Polymarket — geopolitics prediction markets (CORS-friendly).
import type { PredictionMarket } from '../types';
import { setPredictionMarkets, markSource } from '../store-extras';

const URL = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=50&order=volume&ascending=false';

export async function fetchPolymarket(): Promise<PredictionMarket[]> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const arr = (await r.json()) as Array<{
      id: string;
      question: string;
      slug?: string;
      outcomePrices?: string;
      volume?: number;
      endDate?: string;
      category?: string;
    }>;

    const out: PredictionMarket[] = [];
    for (const m of arr) {
      let yesPrice = 0;
      try {
        const prices = m.outcomePrices ? JSON.parse(m.outcomePrices) as string[] : ['0', '0'];
        yesPrice = Number(prices[0] ?? '0');
      } catch { /* skip malformed */ }
      out.push({
        id: m.id,
        question: m.question,
        url: m.slug ? `https://polymarket.com/event/${m.slug}` : undefined,
        yesPrice,
        volume: m.volume,
        endDate: m.endDate,
        category: m.category,
      });
    }
    setPredictionMarkets(out);
    markSource('Polymarket', true, out.length);
    return out;
  } catch (err) {
    markSource('Polymarket', false, 0, String(err).slice(0, 100));
    return [];
  }
}
