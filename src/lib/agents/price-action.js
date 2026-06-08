import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import { binanceFetch } from '../utils/api-client.js';
import { nowISO, clamp } from '../utils/helpers.js';
import { RSI, MACD, BollingerBands, ATR, SMA } from 'technicalindicators';

/**
 * Agent 7: Price Action
 * Fetches OHLCV data from Binance, computes technical indicators
 * (RSI, MACD, Bollinger Bands, ATR, SMA 50/200), classifies market
 * trend/momentum/volatility, identifies support/resistance levels,
 * and stores results in price_action and price_cache tables.
 */
export class PriceActionAgent extends BaseAgent {
  constructor() {
    super('price-action');
    this.symbol = 'BTCUSDT';
  }

  /**
   * Execute: fetch Binance market data, compute technical indicators, classify conditions.
   */
  async execute() {
    console.log(`[${this.name}] Fetching ${this.symbol} market data from Binance...`);

    // Fetch all data sources concurrently
    let hourlyKlines, dailyKlines, ticker24h;

    try {
      [hourlyKlines, dailyKlines, ticker24h] = await Promise.all([
        binanceFetch('/api/v3/klines', { symbol: this.symbol, interval: '1h', limit: '200' }),
        binanceFetch('/api/v3/klines', { symbol: this.symbol, interval: '1d', limit: '100' }),
        binanceFetch('/api/v3/ticker/24hr', { symbol: this.symbol }),
      ]);
    } catch (error) {
      console.error(`[${this.name}] Failed to fetch Binance data: ${error.message}`);
      throw error;
    }

    console.log(`[${this.name}] Received ${hourlyKlines.length} hourly candles, ${dailyKlines.length} daily candles`);

    // Parse kline data into OHLCV arrays
    const hourlyOHLCV = this.parseKlines(hourlyKlines);
    const dailyOHLCV = this.parseKlines(dailyKlines);

    // Current price from ticker
    const currentPrice = parseFloat(ticker24h.lastPrice);
    const priceChange24h = parseFloat(ticker24h.priceChangePercent);
    const volume24h = parseFloat(ticker24h.volume) * currentPrice; // Convert to USD
    const marketCap = 0; // Not available from Binance

    console.log(`[${this.name}] Current price: $${currentPrice.toLocaleString()}, 24h change: ${priceChange24h}%`);

    // Calculate technical indicators
    const indicators = this.calculateIndicators(hourlyOHLCV, dailyOHLCV);

    // Classify market conditions
    const trend = this.classifyTrend(currentPrice, indicators);
    const momentum = this.classifyMomentum(indicators);
    const { volatility, volatilityValue } = this.classifyVolatility(currentPrice, indicators);

    // Find support and resistance levels
    const supportLevels = this.findSupportLevels(hourlyOHLCV, currentPrice);
    const resistanceLevels = this.findResistanceLevels(hourlyOHLCV, currentPrice);

    console.log(`[${this.name}] Trend: ${trend}, Momentum: ${momentum}, Volatility: ${volatility}`);
    console.log(`[${this.name}] Support: ${supportLevels.join(', ')}, Resistance: ${resistanceLevels.join(', ')}`);

    return {
      priceAction: {
        current_price: currentPrice,
        price_24h_change: priceChange24h,
        trend,
        momentum,
        volatility,
        volatility_value: volatilityValue,
        support_levels: JSON.stringify(supportLevels),
        resistance_levels: JSON.stringify(resistanceLevels),
        indicators: JSON.stringify(indicators),
        recorded_at: nowISO(),
      },
      priceCache: {
        price: currentPrice,
        volume_24h: Math.round(volume24h),
        market_cap: marketCap,
        change_24h: priceChange24h,
        recorded_at: nowISO(),
      },
    };
  }

  /**
   * Parse Binance kline array format into structured OHLCV objects.
   * Binance kline: [openTime, open, high, low, close, volume, closeTime, ...]
   */
  parseKlines(klines) {
    return klines.map(k => ({
      time: k[0],
      open: parseFloat(k[1]),
      high: parseFloat(k[2]),
      low: parseFloat(k[3]),
      close: parseFloat(k[4]),
      volume: parseFloat(k[5]),
    }));
  }

  /**
   * Calculate all technical indicators from OHLCV data.
   */
  calculateIndicators(hourlyOHLCV, dailyOHLCV) {
    const hourlyCloses = hourlyOHLCV.map(c => c.close);
    const dailyCloses = dailyOHLCV.map(c => c.close);
    const hourlyHighs = hourlyOHLCV.map(c => c.high);
    const hourlyLows = hourlyOHLCV.map(c => c.low);

    const result = {};

    // RSI (14 period on hourly data)
    try {
      const rsiValues = RSI.calculate({ values: hourlyCloses, period: 14 });
      result.rsi = rsiValues.length > 0 ? Math.round(rsiValues[rsiValues.length - 1] * 100) / 100 : null;
    } catch (error) {
      console.warn(`[${this.name}] RSI calculation failed: ${error.message}`);
      result.rsi = null;
    }

    // MACD (12, 26, 9 on hourly data)
    try {
      const macdValues = MACD.calculate({
        values: hourlyCloses,
        fastPeriod: 12,
        slowPeriod: 26,
        signalPeriod: 9,
        SimpleMAOscillator: false,
        SimpleMASignal: false,
      });
      if (macdValues.length > 0) {
        const latest = macdValues[macdValues.length - 1];
        result.macd = {
          MACD: latest.MACD ? Math.round(latest.MACD * 100) / 100 : 0,
          signal: latest.signal ? Math.round(latest.signal * 100) / 100 : 0,
          histogram: latest.histogram ? Math.round(latest.histogram * 100) / 100 : 0,
        };
      } else {
        result.macd = { MACD: 0, signal: 0, histogram: 0 };
      }
    } catch (error) {
      console.warn(`[${this.name}] MACD calculation failed: ${error.message}`);
      result.macd = { MACD: 0, signal: 0, histogram: 0 };
    }

    // Bollinger Bands (20, 2 on hourly data)
    try {
      const bbValues = BollingerBands.calculate({
        values: hourlyCloses,
        period: 20,
        stdDev: 2,
      });
      if (bbValues.length > 0) {
        const latest = bbValues[bbValues.length - 1];
        result.bollingerBands = {
          upper: Math.round(latest.upper * 100) / 100,
          middle: Math.round(latest.middle * 100) / 100,
          lower: Math.round(latest.lower * 100) / 100,
        };
      } else {
        result.bollingerBands = { upper: 0, middle: 0, lower: 0 };
      }
    } catch (error) {
      console.warn(`[${this.name}] Bollinger Bands calculation failed: ${error.message}`);
      result.bollingerBands = { upper: 0, middle: 0, lower: 0 };
    }

    // ATR (14 period on hourly data)
    try {
      const atrValues = ATR.calculate({
        high: hourlyHighs,
        low: hourlyLows,
        close: hourlyCloses,
        period: 14,
      });
      result.atr = atrValues.length > 0 ? Math.round(atrValues[atrValues.length - 1] * 100) / 100 : null;
    } catch (error) {
      console.warn(`[${this.name}] ATR calculation failed: ${error.message}`);
      result.atr = null;
    }

    // SMA 50 (on daily closes)
    try {
      const sma50Values = SMA.calculate({ values: dailyCloses, period: 50 });
      result.sma50 = sma50Values.length > 0 ? Math.round(sma50Values[sma50Values.length - 1] * 100) / 100 : null;
    } catch (error) {
      console.warn(`[${this.name}] SMA50 calculation failed: ${error.message}`);
      result.sma50 = null;
    }

    // SMA 200 (on daily closes — needs 200 candles, fallback if not enough data)
    try {
      if (dailyCloses.length >= 200) {
        const sma200Values = SMA.calculate({ values: dailyCloses, period: 200 });
        result.sma200 = sma200Values.length > 0 ? Math.round(sma200Values[sma200Values.length - 1] * 100) / 100 : null;
      } else {
        // Use available data with a shorter period as approximation
        console.log(`[${this.name}] Only ${dailyCloses.length} daily candles available — SMA200 may be imprecise`);
        if (dailyCloses.length >= 100) {
          const sma100Values = SMA.calculate({ values: dailyCloses, period: dailyCloses.length });
          result.sma200 = sma100Values.length > 0 ? Math.round(sma100Values[sma100Values.length - 1] * 100) / 100 : null;
        } else {
          result.sma200 = null;
        }
      }
    } catch (error) {
      console.warn(`[${this.name}] SMA200 calculation failed: ${error.message}`);
      result.sma200 = null;
    }

    return result;
  }

  /**
   * Classify the overall trend based on SMA crossovers and price position.
   */
  classifyTrend(currentPrice, indicators) {
    const { sma50, sma200 } = indicators;

    if (sma50 && sma200) {
      // Golden Cross (SMA50 > SMA200) and price above both
      if (sma50 > sma200 && currentPrice > sma50) return 'strong_uptrend';
      // SMA50 > SMA200 but price below SMA50
      if (sma50 > sma200 && currentPrice < sma50) return 'uptrend';
      // Death Cross (SMA50 < SMA200) and price below both
      if (sma50 < sma200 && currentPrice < sma50) return 'strong_downtrend';
      // SMA50 < SMA200 but price above SMA50
      if (sma50 < sma200 && currentPrice > sma50) return 'downtrend';
    }

    // Fallback: use SMA50 if SMA200 is unavailable
    if (sma50) {
      if (currentPrice > sma50 * 1.02) return 'uptrend';
      if (currentPrice < sma50 * 0.98) return 'downtrend';
    }

    return 'sideways';
  }

  /**
   * Classify momentum based on RSI zones.
   */
  classifyMomentum(indicators) {
    const rsi = indicators.rsi;

    if (rsi === null || rsi === undefined) return 'neutral';

    if (rsi >= 80) return 'extremely_overbought';
    if (rsi >= 70) return 'overbought';
    if (rsi >= 55) return 'bullish';
    if (rsi >= 45) return 'neutral';
    if (rsi >= 30) return 'bearish';
    if (rsi >= 20) return 'oversold';
    return 'extremely_oversold';
  }

  /**
   * Classify volatility from ATR relative to price.
   */
  classifyVolatility(currentPrice, indicators) {
    const atr = indicators.atr;

    if (atr === null || atr === undefined || currentPrice === 0) {
      return { volatility: 'normal', volatilityValue: 0 };
    }

    // ATR as percentage of price
    const atrPct = (atr / currentPrice) * 100;
    const volatilityValue = Math.round(atrPct * 100) / 100;

    let volatility;
    if (atrPct > 4) volatility = 'extreme';
    else if (atrPct > 2.5) volatility = 'high';
    else if (atrPct > 1.5) volatility = 'elevated';
    else if (atrPct > 0.8) volatility = 'normal';
    else volatility = 'low';

    return { volatility, volatilityValue };
  }

  /**
   * Find support levels from recent swing lows.
   */
  findSupportLevels(ohlcv, currentPrice) {
    if (ohlcv.length < 10) return [];

    const swingLows = [];

    // Look for local minima (swing lows) — point lower than its neighbors
    for (let i = 2; i < ohlcv.length - 2; i++) {
      const low = ohlcv[i].low;
      if (
        low < ohlcv[i - 1].low &&
        low < ohlcv[i - 2].low &&
        low < ohlcv[i + 1].low &&
        low < ohlcv[i + 2].low &&
        low < currentPrice // Only consider levels below current price
      ) {
        swingLows.push(low);
      }
    }

    // Deduplicate nearby levels (within 0.5% of each other)
    const uniqueLevels = this.deduplicateLevels(swingLows);

    // Sort descending (closest support first) and take top 3
    return uniqueLevels
      .sort((a, b) => b - a)
      .slice(0, 3)
      .map(l => Math.round(l * 100) / 100);
  }

  /**
   * Find resistance levels from recent swing highs.
   */
  findResistanceLevels(ohlcv, currentPrice) {
    if (ohlcv.length < 10) return [];

    const swingHighs = [];

    // Look for local maxima (swing highs) — point higher than its neighbors
    for (let i = 2; i < ohlcv.length - 2; i++) {
      const high = ohlcv[i].high;
      if (
        high > ohlcv[i - 1].high &&
        high > ohlcv[i - 2].high &&
        high > ohlcv[i + 1].high &&
        high > ohlcv[i + 2].high &&
        high > currentPrice // Only consider levels above current price
      ) {
        swingHighs.push(high);
      }
    }

    // Deduplicate nearby levels
    const uniqueLevels = this.deduplicateLevels(swingHighs);

    // Sort ascending (closest resistance first) and take top 3
    return uniqueLevels
      .sort((a, b) => a - b)
      .slice(0, 3)
      .map(l => Math.round(l * 100) / 100);
  }

  /**
   * Merge price levels that are within 0.5% of each other.
   */
  deduplicateLevels(levels) {
    if (levels.length === 0) return [];

    const sorted = [...levels].sort((a, b) => a - b);
    const merged = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const lastMerged = merged[merged.length - 1];
      const pctDiff = Math.abs(sorted[i] - lastMerged) / lastMerged * 100;

      if (pctDiff > 0.5) {
        merged.push(sorted[i]);
      } else {
        // Average the nearby levels
        merged[merged.length - 1] = (lastMerged + sorted[i]) / 2;
      }
    }

    return merged;
  }

  /**
   * Store price action analysis and price cache.
   */
  async store(data) {
    if (!data) {
      console.log(`[${this.name}] No price action data to store`);
      return 0;
    }

    let storedCount = 0;

    // Store price action analysis
    try {
      insertRow('price_action', data.priceAction);
      storedCount++;
      console.log(`[${this.name}] Stored price action: $${data.priceAction.current_price.toLocaleString()} | ${data.priceAction.trend} | ${data.priceAction.momentum}`);
    } catch (error) {
      console.error(`[${this.name}] Failed to store price action: ${error.message}`);
    }

    // Store price cache
    try {
      insertRow('price_cache', data.priceCache);
      storedCount++;
      console.log(`[${this.name}] Stored price cache: $${data.priceCache.price.toLocaleString()}`);
    } catch (error) {
      console.error(`[${this.name}] Failed to store price cache: ${error.message}`);
    }

    return storedCount;
  }
}

export default PriceActionAgent;
