/**
 * Rate-limited API client for external data sources.
 * Prevents hitting rate limits across all agents.
 */

const rateLimitState = {};

export async function rateLimitedFetch(key, url, options = {}, minIntervalMs = 1000) {
  const now = Date.now();
  const lastCall = rateLimitState[key] || 0;
  const elapsed = now - lastCall;

  if (elapsed < minIntervalMs) {
    await new Promise(resolve => setTimeout(resolve, minIntervalMs - elapsed));
  }

  rateLimitState[key] = Date.now();

  const response = await fetch(url, {
    ...options,
    headers: {
      'User-Agent': 'BTCIntelligenceAgent/1.0',
      'Accept': 'application/json',
      ...options.headers,
    },
    signal: AbortSignal.timeout(30000),
  });

  return response;
}

/**
 * CoinGecko API client.
 */
export async function coinGeckoFetch(endpoint, params = {}) {
  const apiKey = process.env.COINGECKO_API_KEY;
  const baseUrl = 'https://api.coingecko.com/api/v3';
  const queryString = new URLSearchParams(params).toString();
  const url = `${baseUrl}${endpoint}${queryString ? '?' + queryString : ''}`;

  const response = await rateLimitedFetch('coingecko', url, {
    headers: apiKey ? { 'x-cg-demo-api-key': apiKey } : {},
  }, 2000); // 30 req/min → ~2s between requests

  if (!response.ok) {
    throw new Error(`CoinGecko API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Binance public API client (no auth needed).
 */
export async function binanceFetch(endpoint, params = {}) {
  const baseUrl = 'https://api.binance.com';
  const queryString = new URLSearchParams(params).toString();
  const url = `${baseUrl}${endpoint}${queryString ? '?' + queryString : ''}`;

  const response = await rateLimitedFetch('binance', url, {}, 200);

  if (!response.ok) {
    throw new Error(`Binance API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Alternative.me Fear & Greed API client (no auth needed).
 */
export async function fearGreedFetch(params = {}) {
  const baseUrl = 'https://api.alternative.me/fng/';
  const queryString = new URLSearchParams({ format: 'json', ...params }).toString();
  const url = `${baseUrl}?${queryString}`;

  const response = await rateLimitedFetch('feargreed', url, {}, 5000);

  if (!response.ok) {
    throw new Error(`Fear & Greed API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * FRED API client.
 */
export async function fredFetch(seriesId, params = {}) {
  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) {
    console.warn('[FRED] No API key configured. Returning empty data.');
    return { observations: [] };
  }

  const baseUrl = 'https://api.stlouisfed.org/fred/series/observations';
  const queryString = new URLSearchParams({
    series_id: seriesId,
    api_key: apiKey,
    file_type: 'json',
    sort_order: 'desc',
    limit: '10',
    ...params,
  }).toString();
  const url = `${baseUrl}?${queryString}`;

  const response = await rateLimitedFetch('fred', url, {}, 1000);

  if (!response.ok) {
    throw new Error(`FRED API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}
