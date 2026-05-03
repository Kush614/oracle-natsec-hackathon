// CoinGecko — crypto prices (CORS-friendly).
// Used as a sanctions-evasion / capital-flight indicator.
import type { CryptoTick } from '../types';
import { setCrypto, markSource } from '../store-extras';

const URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,monero,zcash,tether&vs_currencies=usd&include_24hr_change=true';

export async function fetchCoinGecko(): Promise<CryptoTick[]> {
  try {
    const r = await fetch(URL);
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = (await r.json()) as Record<string, { usd: number; usd_24h_change?: number }>;
    const symbols: Array<[string, string]> = [
      ['bitcoin', 'BTC'], ['ethereum', 'ETH'], ['monero', 'XMR'],
      ['zcash', 'ZEC'], ['tether', 'USDT'],
    ];
    const out: CryptoTick[] = symbols
      .filter(([id]) => data[id])
      .map(([id, sym]) => ({
        id, symbol: sym,
        price: data[id]!.usd,
        change24h: data[id]!.usd_24h_change ?? 0,
      }));
    setCrypto(out);
    markSource('CoinGecko', true, out.length);
    return out;
  } catch (err) {
    markSource('CoinGecko', false, 0, String(err).slice(0, 100));
    return [];
  }
}
