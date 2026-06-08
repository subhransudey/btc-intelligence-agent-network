import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import { getRecentMacroEvents } from '../database/queries.js';
import { fredFetch } from '../utils/api-client.js';
import { nowISO, clamp } from '../utils/helpers.js';

/**
 * Agent 6: Macro Agent
 * Monitors macroeconomic indicators that influence Bitcoin's price.
 * Fetches data from FRED API for CPI, Fed Funds Rate, GDP, Unemployment,
 * and 10-Year Treasury yield. Tracks upcoming FOMC meetings and calculates
 * a macro risk score. Falls back to reasonable defaults when API key is unavailable.
 */
export class MacroAgent extends BaseAgent {
  constructor() {
    super('macro-agent');

    // FRED series to monitor
    this.fredSeries = [
      { id: 'CPIAUCSL', name: 'CPI (Consumer Price Index)', type: 'inflation', unit: 'index' },
      { id: 'FEDFUNDS', name: 'Federal Funds Rate', type: 'interest_rate', unit: 'percent' },
      { id: 'GDP', name: 'Gross Domestic Product', type: 'growth', unit: 'billions' },
      { id: 'UNRATE', name: 'Unemployment Rate', type: 'employment', unit: 'percent' },
      { id: 'DGS10', name: '10-Year Treasury Yield', type: 'yield', unit: 'percent' },
    ];

    // Hardcoded FOMC meeting dates for 2025-2026
    this.fomcDates = [
      // 2025
      '2025-01-29', '2025-03-19', '2025-05-07', '2025-06-18',
      '2025-07-30', '2025-09-17', '2025-10-29', '2025-12-17',
      // 2026
      '2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17',
      '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-16',
    ];
  }

  /**
   * Execute: fetch FRED data for all series, detect changes and upcoming events.
   */
  async execute() {
    console.log(`[${this.name}] Gathering macroeconomic data...`);

    const hasFredKey = !!process.env.FRED_API_KEY;
    const events = [];

    if (hasFredKey) {
      console.log(`[${this.name}] FRED API key found — fetching live data`);
      // Fetch each FRED series
      for (const series of this.fredSeries) {
        try {
          const data = await fredFetch(series.id);
          const event = this.processFredSeries(series, data);
          if (event) {
            events.push(event);
          }
          // Small delay to be respectful to the API
          await this.sleep(500);
        } catch (error) {
          console.error(`[${this.name}] Failed to fetch ${series.id}: ${error.message}`);
          // Push a placeholder for this series
          events.push(this.generatePlaceholderEvent(series));
        }
      }
    } else {
      console.warn(`[${this.name}] No FRED_API_KEY set — generating placeholder macro events`);
      for (const series of this.fredSeries) {
        events.push(this.generatePlaceholderEvent(series));
      }
    }

    // Check for upcoming FOMC meetings
    const fomcEvent = this.checkUpcomingFOMC();
    if (fomcEvent) {
      events.push(fomcEvent);
    }

    // Calculate overall macro risk score
    const riskScore = this.calculateRiskScore(events);

    // Generate macro summary
    const summary = this.generateSummary(events, riskScore);
    events.push({
      event_name: 'Macro Environment Summary',
      event_type: 'summary',
      impact: riskScore > 7 ? 'high' : riskScore > 4 ? 'medium' : 'low',
      value: riskScore.toString(),
      previous_value: null,
      risk_score: riskScore,
      summary,
      event_date: new Date().toISOString().substring(0, 10),
      recorded_at: nowISO(),
    });

    console.log(`[${this.name}] Generated ${events.length} macro events, risk score: ${riskScore}/10`);
    return events;
  }

  /**
   * Process a FRED series response into a macro event.
   */
  processFredSeries(series, data) {
    const observations = data.observations || [];

    if (observations.length === 0) {
      console.warn(`[${this.name}] No observations for ${series.id}`);
      return this.generatePlaceholderEvent(series);
    }

    // Filter out invalid/missing values
    const validObs = observations.filter(o => o.value && o.value !== '.');

    if (validObs.length === 0) {
      return this.generatePlaceholderEvent(series);
    }

    const latest = validObs[0];
    const previous = validObs.length > 1 ? validObs[1] : null;

    const latestValue = parseFloat(latest.value);
    const previousValue = previous ? parseFloat(previous.value) : null;

    // Determine impact based on change
    let impact = 'low';
    if (previousValue !== null) {
      const changePct = Math.abs((latestValue - previousValue) / previousValue) * 100;
      if (changePct > 5) impact = 'high';
      else if (changePct > 1) impact = 'medium';
    }

    // Risk contribution based on the series type
    const riskScore = this.calculateSeriesRisk(series, latestValue, previousValue);

    console.log(`[${this.name}] ${series.name}: ${latestValue} (previous: ${previousValue || 'N/A'}), impact: ${impact}`);

    return {
      event_name: series.name,
      event_type: series.type,
      impact,
      value: latestValue.toString(),
      previous_value: previousValue !== null ? previousValue.toString() : null,
      risk_score: riskScore,
      summary: this.generateSeriesSummary(series, latestValue, previousValue),
      event_date: latest.date || new Date().toISOString().substring(0, 10),
      recorded_at: nowISO(),
    };
  }

  /**
   * Generate a placeholder macro event with reasonable defaults.
   */
  generatePlaceholderEvent(series) {
    const defaults = {
      'CPIAUCSL': { value: '314.5', previous: '313.2', risk: 5 },
      'FEDFUNDS': { value: '4.50', previous: '4.50', risk: 6 },
      'GDP': { value: '28500', previous: '28200', risk: 4 },
      'UNRATE': { value: '4.1', previous: '4.0', risk: 5 },
      'DGS10': { value: '4.25', previous: '4.30', risk: 5 },
    };

    const d = defaults[series.id] || { value: '0', previous: '0', risk: 5 };

    return {
      event_name: series.name,
      event_type: series.type,
      impact: 'medium',
      value: d.value,
      previous_value: d.previous,
      risk_score: d.risk,
      summary: `${series.name} at ${d.value} ${series.unit} (estimated — FRED API key not configured).`,
      event_date: new Date().toISOString().substring(0, 10),
      recorded_at: nowISO(),
    };
  }

  /**
   * Check if there's an upcoming FOMC meeting within the next 7 days.
   */
  checkUpcomingFOMC() {
    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);

    for (const dateStr of this.fomcDates) {
      const fomcDate = new Date(dateStr);
      if (fomcDate >= now && fomcDate <= sevenDaysLater) {
        const daysUntil = Math.ceil((fomcDate - now) / 86400000);
        console.log(`[${this.name}] FOMC meeting in ${daysUntil} day(s): ${dateStr}`);

        return {
          event_name: 'FOMC Meeting',
          event_type: 'fomc',
          impact: 'high',
          value: `${daysUntil} days until meeting`,
          previous_value: null,
          risk_score: 8,
          summary: `FOMC meeting scheduled for ${dateStr}, ${daysUntil} day(s) away. Markets typically see increased volatility around FOMC decisions. Watch for rate decision and forward guidance.`,
          event_date: dateStr,
          recorded_at: nowISO(),
        };
      }
    }

    return null;
  }

  /**
   * Calculate risk contribution for a specific FRED series.
   */
  calculateSeriesRisk(series, currentValue, previousValue) {
    if (previousValue === null) return 5;

    const change = currentValue - previousValue;
    const changePct = (change / previousValue) * 100;

    switch (series.type) {
      case 'inflation':
        // Rising CPI → higher risk for BTC
        if (changePct > 2) return 8;
        if (changePct > 0.5) return 6;
        if (changePct < -0.5) return 3;
        return 5;

      case 'interest_rate':
        // Rising rates → higher risk
        if (change > 0.25) return 9;
        if (change > 0) return 7;
        if (change < -0.25) return 3;
        if (change < 0) return 4;
        return 5;

      case 'growth':
        // Strong GDP → mixed (stronger dollar but risk-on)
        if (changePct > 3) return 4;
        if (changePct < -1) return 7;
        return 5;

      case 'employment':
        // Rising unemployment → uncertain
        if (change > 0.3) return 7;
        if (change < -0.3) return 4;
        return 5;

      case 'yield':
        // Rising yields → risk-off
        if (change > 0.5) return 8;
        if (change > 0.1) return 6;
        if (change < -0.5) return 3;
        return 5;

      default:
        return 5;
    }
  }

  /**
   * Generate a human-readable summary for a single FRED series.
   */
  generateSeriesSummary(series, currentValue, previousValue) {
    let summary = `${series.name}: ${currentValue} ${series.unit}`;

    if (previousValue !== null) {
      const change = currentValue - previousValue;
      const direction = change > 0 ? 'increased' : change < 0 ? 'decreased' : 'unchanged';
      summary += `. ${direction} from ${previousValue} (change: ${change > 0 ? '+' : ''}${change.toFixed(2)})`;
    }

    return summary;
  }

  /**
   * Calculate overall macro risk score (1-10) from all events.
   */
  calculateRiskScore(events) {
    if (events.length === 0) return 5;

    const riskScores = events.map(e => e.risk_score || 5);
    const avgRisk = riskScores.reduce((sum, r) => sum + r, 0) / riskScores.length;
    const maxRisk = Math.max(...riskScores);

    // Weighted: 60% average + 40% max (worst case has outsized influence)
    const composite = avgRisk * 0.6 + maxRisk * 0.4;

    return Math.round(clamp(composite, 1, 10) * 10) / 10;
  }

  /**
   * Generate a summary paragraph describing the overall macro environment.
   */
  generateSummary(events, riskScore) {
    const parts = [];

    if (riskScore >= 8) {
      parts.push('Macro environment is HIGH RISK for Bitcoin.');
    } else if (riskScore >= 6) {
      parts.push('Macro environment presents ELEVATED RISK for Bitcoin.');
    } else if (riskScore >= 4) {
      parts.push('Macro environment is NEUTRAL for Bitcoin.');
    } else {
      parts.push('Macro environment is FAVORABLE for Bitcoin.');
    }

    // Add details from key events
    const inflationEvent = events.find(e => e.event_type === 'inflation');
    if (inflationEvent) {
      parts.push(`CPI at ${inflationEvent.value}.`);
    }

    const rateEvent = events.find(e => e.event_type === 'interest_rate');
    if (rateEvent) {
      parts.push(`Fed Funds Rate at ${rateEvent.value}%.`);
    }

    const fomcEvent = events.find(e => e.event_type === 'fomc');
    if (fomcEvent) {
      parts.push(`Upcoming FOMC meeting: ${fomcEvent.value}.`);
    }

    parts.push(`Overall macro risk score: ${riskScore}/10.`);

    return parts.join(' ');
  }

  /**
   * Store all macro events in the macro_events table.
   */
  async store(events) {
    if (!events || events.length === 0) {
      console.log(`[${this.name}] No macro events to store`);
      return 0;
    }

    let storedCount = 0;

    for (const event of events) {
      try {
        insertRow('macro_events', event);
        storedCount++;
      } catch (error) {
        console.error(`[${this.name}] Failed to store macro event "${event.event_name}": ${error.message}`);
      }
    }

    console.log(`[${this.name}] Stored ${storedCount} macro events`);
    return storedCount;
  }
}

export default MacroAgent;
