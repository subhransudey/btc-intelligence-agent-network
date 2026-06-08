import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import { getLatestFearGreed, getFearGreedHistory } from '../database/queries.js';
import { fearGreedFetch } from '../utils/api-client.js';
import { nowISO } from '../utils/helpers.js';

/**
 * Agent 5: Fear & Greed Index
 * Fetches the Bitcoin Fear & Greed Index from Alternative.me,
 * classifies the current market mood, detects trends and regime changes,
 * and stores results in the fear_greed table.
 */
export class FearGreedAgent extends BaseAgent {
  constructor() {
    super('fear-greed');

    // Classification boundaries
    this.zones = [
      { min: 0, max: 25, label: 'extreme_fear', mood: 'Extreme Fear — Investors are very worried. Historically a good buying opportunity.' },
      { min: 26, max: 45, label: 'fear', mood: 'Fear — Market is nervous. Caution prevails but opportunities may emerge.' },
      { min: 46, max: 55, label: 'neutral', mood: 'Neutral — Market is balanced. No strong directional conviction.' },
      { min: 56, max: 75, label: 'greed', mood: 'Greed — Optimism is growing. Market may be getting overheated.' },
      { min: 76, max: 100, label: 'extreme_greed', mood: 'Extreme Greed — Market euphoria. Historically a signal to be cautious.' },
    ];
  }

  /**
   * Execute: fetch Fear & Greed data, analyze trend and regime changes.
   */
  async execute() {
    console.log(`[${this.name}] Fetching Fear & Greed Index...`);

    let apiData = null;
    try {
      apiData = await fearGreedFetch({ limit: '30' });
      console.log(`[${this.name}] API response received with ${apiData.data?.length || 0} data points`);
    } catch (error) {
      console.error(`[${this.name}] Failed to fetch Fear & Greed data: ${error.message}`);
      throw error;
    }

    if (!apiData || !apiData.data || apiData.data.length === 0) {
      throw new Error('No Fear & Greed data returned from API');
    }

    // Parse the data points
    const dataPoints = apiData.data.map(d => ({
      value: parseInt(d.value, 10),
      classification: d.value_classification,
      timestamp: parseInt(d.timestamp, 10) * 1000, // Convert to milliseconds
    }));

    // Current value (most recent)
    const current = dataPoints[0];
    console.log(`[${this.name}] Current Fear & Greed: ${current.value} (${current.classification})`);

    // Classify using our granular zones
    const classification = this.classify(current.value);
    const marketMood = this.getMarketMood(current.value);

    // Calculate trend from last 7 data points
    const trend = this.calculateTrend(dataPoints.slice(0, 7));

    // Detect regime change (crossing between fear/greed zones)
    const previousRecord = getLatestFearGreed();
    const regimeChange = this.detectRegimeChange(classification, previousRecord);

    if (regimeChange) {
      console.log(`[${this.name}] REGIME CHANGE: ${previousRecord?.classification || 'unknown'} → ${classification}`);
    }

    return {
      value: current.value,
      classification,
      trend,
      market_mood: marketMood,
      regime_change: regimeChange ? 1 : 0,
      recorded_at: nowISO(),
    };
  }

  /**
   * Classify a value into granular fear/greed zones.
   */
  classify(value) {
    for (const zone of this.zones) {
      if (value >= zone.min && value <= zone.max) {
        return zone.label;
      }
    }
    return 'neutral';
  }

  /**
   * Get descriptive market mood text.
   */
  getMarketMood(value) {
    for (const zone of this.zones) {
      if (value >= zone.min && value <= zone.max) {
        return zone.mood;
      }
    }
    return 'Unknown market condition.';
  }

  /**
   * Calculate trend direction from recent data points.
   * Compares average of recent 3 values vs. older 4 values.
   * Returns: 'rising', 'falling', or 'stable'
   */
  calculateTrend(dataPoints) {
    if (dataPoints.length < 3) return 'stable';

    // Recent values (last 3 days)
    const recentValues = dataPoints.slice(0, 3).map(d => d.value);
    const recentAvg = recentValues.reduce((s, v) => s + v, 0) / recentValues.length;

    // Older values (days 4-7)
    const olderValues = dataPoints.slice(3, 7).map(d => d.value);
    if (olderValues.length === 0) return 'stable';
    const olderAvg = olderValues.reduce((s, v) => s + v, 0) / olderValues.length;

    const diff = recentAvg - olderAvg;

    if (diff > 5) {
      console.log(`[${this.name}] Trend: rising (recent avg ${recentAvg.toFixed(1)} vs older avg ${olderAvg.toFixed(1)})`);
      return 'rising';
    }
    if (diff < -5) {
      console.log(`[${this.name}] Trend: falling (recent avg ${recentAvg.toFixed(1)} vs older avg ${olderAvg.toFixed(1)})`);
      return 'falling';
    }

    return 'stable';
  }

  /**
   * Detect if there's been a regime change (crossing between major zones).
   * A regime change occurs when the classification moves from one zone group to another.
   */
  detectRegimeChange(currentClassification, previousRecord) {
    if (!previousRecord) return false;

    const previousClassification = previousRecord.classification;
    if (!previousClassification) return false;
    if (previousClassification === currentClassification) return false;

    // Group zones into macro regions
    const getRegion = (cls) => {
      if (cls === 'extreme_fear' || cls === 'fear') return 'fear';
      if (cls === 'extreme_greed' || cls === 'greed') return 'greed';
      return 'neutral';
    };

    const prevRegion = getRegion(previousClassification);
    const currRegion = getRegion(currentClassification);

    // Regime change = crossing between different macro regions
    return prevRegion !== currRegion;
  }

  /**
   * Store Fear & Greed record.
   */
  async store(data) {
    if (!data) {
      console.log(`[${this.name}] No Fear & Greed data to store`);
      return 0;
    }

    try {
      insertRow('fear_greed', data);
      console.log(`[${this.name}] Stored Fear & Greed: ${data.value} (${data.classification}), trend: ${data.trend}`);
      return 1;
    } catch (error) {
      console.error(`[${this.name}] Failed to store Fear & Greed data: ${error.message}`);
      return 0;
    }
  }
}

export default FearGreedAgent;
