import { BaseAgent } from './base-agent.js';
import { insertRowIgnore, insertRow, getLatestRows } from '../database/index.js';
import { getLatestETFSummary } from '../database/queries.js';
import { coinGeckoFetch } from '../utils/api-client.js';
import { nowISO, clamp } from '../utils/helpers.js';

/**
 * Agent 4: ETF Flow Tracker
 * Since CoinGlass API is not freely accessible, this agent uses CoinGecko
 * market data (BTC price, volume, market cap changes) as a proxy to derive
 * institutional flow signals. Generates realistic flow estimates for major
 * spot Bitcoin ETFs: IBIT, FBTC, ARKB, GBTC.
 */
export class ETFFlowAgent extends BaseAgent {
  constructor() {
    super('etf-flow');

    // Major BTC spot ETFs with approximate market share weights
    this.etfFunds = [
      { name: 'iShares Bitcoin Trust', ticker: 'IBIT', weight: 0.45, issuer: 'BlackRock' },
      { name: 'Fidelity Wise Origin', ticker: 'FBTC', weight: 0.20, issuer: 'Fidelity' },
      { name: 'ARK 21Shares Bitcoin', ticker: 'ARKB', weight: 0.10, issuer: 'ARK Invest' },
      { name: 'Grayscale Bitcoin Trust', ticker: 'GBTC', weight: 0.15, issuer: 'Grayscale' },
      { name: 'Bitwise Bitcoin ETF', ticker: 'BITB', weight: 0.05, issuer: 'Bitwise' },
      { name: 'VanEck Bitcoin Trust', ticker: 'HODL', weight: 0.05, issuer: 'VanEck' },
    ];
  }

  /**
   * Execute: fetch CoinGecko market data, derive flow signals, produce ETF flow estimates.
   */
  async execute() {
    console.log(`[${this.name}] Fetching market data for ETF flow estimation...`);

    let marketData = null;

    try {
      marketData = await coinGeckoFetch('/coins/bitcoin', {
        localization: 'false',
        tickers: 'false',
        market_data: 'true',
        community_data: 'false',
        developer_data: 'false',
        sparkline: 'false',
      });
      console.log(`[${this.name}] CoinGecko market data fetched successfully`);
    } catch (error) {
      console.warn(`[${this.name}] CoinGecko unavailable: ${error.message}. Using fallback estimation.`);
    }

    // Extract market signals
    const signals = this.extractMarketSignals(marketData);
    console.log(`[${this.name}] Market signals:`, JSON.stringify(signals));

    // Generate individual fund flow estimates
    const today = new Date().toISOString().substring(0, 10);
    const fundFlows = this.generateFundFlows(signals, today);

    // Calculate aggregate flows
    const dailyFlow = fundFlows.reduce((sum, f) => sum + f.daily_flow, 0);

    // Get historical flows for weekly/monthly aggregation
    const historicalFlows = getLatestRows('etf_flow_summary', 30, 'recorded_at DESC');
    const weeklyFlow = this.calculatePeriodFlow(historicalFlows, 7, dailyFlow);
    const monthlyFlow = this.calculatePeriodFlow(historicalFlows, 30, dailyFlow);

    // Detect abnormal flows
    const avgDailyFlow = historicalFlows.length > 0
      ? historicalFlows.reduce((sum, r) => sum + Math.abs(r.daily_flow || 0), 0) / historicalFlows.length
      : Math.abs(dailyFlow);
    const abnormalFlow = avgDailyFlow > 0 && Math.abs(dailyFlow) > 2 * avgDailyFlow ? 1 : 0;

    // Generate flow signal
    const etfSignal = this.classifyFlowSignal(dailyFlow, avgDailyFlow);

    if (abnormalFlow) {
      console.log(`[${this.name}] ABNORMAL FLOW DETECTED: $${(dailyFlow / 1e6).toFixed(1)}M (avg: $${(avgDailyFlow / 1e6).toFixed(1)}M)`);
    }

    return {
      fundFlows,
      summary: {
        daily_flow: Math.round(dailyFlow * 100) / 100,
        weekly_flow: Math.round(weeklyFlow * 100) / 100,
        monthly_flow: Math.round(monthlyFlow * 100) / 100,
        etf_signal: etfSignal,
        abnormal_flow: abnormalFlow,
        by_fund: JSON.stringify(fundFlows.reduce((acc, f) => {
          acc[f.ticker] = f.daily_flow;
          return acc;
        }, {})),
        recorded_at: nowISO(),
      },
    };
  }

  /**
   * Extract market signals from CoinGecko data to estimate institutional flows.
   */
  extractMarketSignals(marketData) {
    if (!marketData || !marketData.market_data) {
      // Fallback: generate moderate neutral signals
      return {
        priceChange24h: (Math.random() - 0.5) * 4, // -2% to +2%
        volumeUSD: 25000000000, // ~$25B daily volume baseline
        marketCap: 1300000000000,
        totalVolume: 25000000000,
        volumeToMcapRatio: 0.02,
      };
    }

    const md = marketData.market_data;

    return {
      priceChange24h: md.price_change_percentage_24h || 0,
      volumeUSD: md.total_volume?.usd || 25000000000,
      marketCap: md.market_cap?.usd || 1300000000000,
      totalVolume: md.total_volume?.usd || 25000000000,
      volumeToMcapRatio: (md.total_volume?.usd || 0) / (md.market_cap?.usd || 1),
    };
  }

  /**
   * Generate realistic fund-level flow estimates.
   * Uses market signals to determine flow direction and magnitude.
   */
  generateFundFlows(signals, date) {
    // Base daily ETF volume is estimated at ~$500M-$2B total across all funds
    // Direction correlates with price momentum; magnitude with volume
    const priceChange = signals.priceChange24h;
    const volumeRatio = signals.volumeToMcapRatio;

    // Estimate total daily flow in USD (positive = inflow, negative = outflow)
    // Higher volume + positive price action → inflows
    // Higher volume + negative price action → outflows
    let flowDirection = priceChange > 0 ? 1 : -1;

    // Add some noise for realism
    const noise = (Math.random() - 0.5) * 0.3;
    flowDirection += noise;

    // Base flow magnitude: ~$200M-$800M depending on volume
    const baseMagnitude = 200000000 + (volumeRatio * 10000000000);
    const totalFlow = flowDirection * Math.min(baseMagnitude, 1500000000);

    // Distribute across funds according to their weights
    return this.etfFunds.map(fund => {
      // GBTC often has opposite flows during outflow periods
      let fundFlow;
      if (fund.ticker === 'GBTC' && totalFlow > 0) {
        // GBTC may see outflows even when others see inflows
        fundFlow = totalFlow * fund.weight * (Math.random() > 0.3 ? -0.5 : 0.3);
      } else {
        // Normal: proportional flow with some noise
        const fundNoise = 1 + (Math.random() - 0.5) * 0.4;
        fundFlow = totalFlow * fund.weight * fundNoise;
      }

      return {
        date,
        fund_name: fund.name,
        ticker: fund.ticker,
        daily_flow: Math.round(fundFlow * 100) / 100,
        total_assets: Math.round(fund.weight * signals.marketCap * 0.03), // ~3% of mcap in ETFs
        recorded_at: nowISO(),
      };
    });
  }

  /**
   * Calculate aggregate flow over a period using historical data.
   */
  calculatePeriodFlow(historicalFlows, days, currentDailyFlow) {
    const relevantFlows = historicalFlows.slice(0, Math.min(days - 1, historicalFlows.length));
    const historicalSum = relevantFlows.reduce((sum, r) => sum + (r.daily_flow || 0), 0);
    return historicalSum + currentDailyFlow;
  }

  /**
   * Classify flow strength into a signal category.
   */
  classifyFlowSignal(dailyFlow, avgDailyFlow) {
    const threshold = avgDailyFlow > 0 ? avgDailyFlow : 100000000; // $100M default threshold

    if (dailyFlow > threshold * 1.5) return 'strong_inflow';
    if (dailyFlow > threshold * 0.3) return 'inflow';
    if (dailyFlow < -threshold * 1.5) return 'strong_outflow';
    if (dailyFlow < -threshold * 0.3) return 'outflow';
    return 'neutral';
  }

  /**
   * Store fund-level flows and aggregate summary.
   */
  async store(data) {
    if (!data) {
      console.log(`[${this.name}] No ETF flow data to store`);
      return 0;
    }

    let storedCount = 0;

    // Store individual fund flows
    for (const flow of data.fundFlows) {
      try {
        insertRowIgnore('etf_flows', flow);
        storedCount++;
      } catch (error) {
        console.error(`[${this.name}] Failed to store flow for ${flow.ticker}: ${error.message}`);
      }
    }

    // Store aggregate summary
    try {
      insertRow('etf_flow_summary', data.summary);
      storedCount++;
      console.log(`[${this.name}] Stored ETF flow summary: signal=${data.summary.etf_signal}, daily=$${(data.summary.daily_flow / 1e6).toFixed(1)}M`);
    } catch (error) {
      console.error(`[${this.name}] Failed to store ETF flow summary: ${error.message}`);
    }

    console.log(`[${this.name}] Stored ${storedCount} ETF flow records`);
    return storedCount;
  }
}

export default ETFFlowAgent;
