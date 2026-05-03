// alternative.me Fear & Greed Index — crypto market sentiment.
// Acts as a market-stress indicator for ORACLE's macro context.
import type { FearGreedReading } from '../types';
import { setFearGreed, markSource } from '../store-extras';

const URL = 'https://api.alternative.me/fng/?limit=1';

export async function fetchFearGreed(): Promise<FearGreedReading | null> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = (await r.json()) as { data?: Array<{ value: string; value_classification: string; timestamp: string }> };
    const item = data.data?.[0];
    if (!item) {
      markSource('FearGreed', true, 0);
      return null;
    }
    const reading: FearGreedReading = {
      value: Number(item.value),
      classification: item.value_classification,
      timestamp: new Date(Number(item.timestamp) * 1000).toISOString(),
    };
    setFearGreed(reading);
    markSource('FearGreed', true, 1);
    return reading;
  } catch (err) {
    markSource('FearGreed', false, 0, String(err).slice(0, 100));
    return null;
  }
}
