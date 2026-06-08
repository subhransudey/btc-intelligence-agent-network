import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import {
  getRecentNews,
  getAverageSentiment,
  getLatestSocialSentiment,
  getLatestETFSummary,
  getLatestFearGreed,
  getRecentMacroEvents,
  getLatestPriceAction,
  getLatestSignal,
} from '../database/queries.js';
import { clamp, normalize, getScoreClassification, nowISO, hoursAgoISO } from '../utils/helpers.js';

/**
 * Agent 8: Signal Generator
 * Combines outputs from all 7 data-collecting agents into a single
 * weighted BTC Intelligence Score (0–100).
 *
 * Weight allocation:
 *   News          30%
 *   Sentiment     20%
 *   ETF Flows     15%
 *   Social        10%
 *   Fear & Greed  10%
 *   Macro          5%
 *   Price Action  10%
 */
export class SignalGeneratorAgent extends BaseAgent {
  constructor() {
    super('signal-generator');

    this.weights = {
      news: 0.30,
      sentiment: 0.20,
      etf: 0.15,
      social: 0.10,
      fearGreed: 0.10,
      macro: 0.05,
      priceAction: 0.10,
    };
  }

  // -------------------------------------------------------
  // execute
  // -------------------------------------------------------
  async execute() {
    console.log(`[${this.name}] Querying all agent outputs…`);

    const twoHoursAgo = hoursAgoISO(2);
    const components = {};
    let reasoning = [];
    let sourcesWithData = 0;

    // ---- 1. News Score (30%) ----
    try {
      const news = getRecentNews(30);
      if (news && news.length > 0) {
        const avgImportance = news.reduce((s, n) => s + (n.importance_score || 5), 0) / news.length;
        // Normalize importance (1-10) → 0-100
        const newsScore = normalize(avgImportance, 1, 10, 0, 100);
        components.news = { score: Math.round(newsScore * 10) / 10, articles: news.length };
        reasoning.push(`News: ${news.length} articles, avg importance ${avgImportance.toFixed(1)}/10 → score ${components.news.score.toFixed(0)}`);
        if (news.some(n => new Date(n.fetched_at || n.created_at) >= new Date(twoHoursAgo))) sourcesWithData++;
      } else {
        components.news = { score: 50, articles: 0 };
        reasoning.push('News: No recent articles — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] News scoring error:`, err.message);
      components.news = { score: 50, articles: 0 };
      reasoning.push(`News: Error fetching — defaulting to neutral (50)`);
    }

    // ---- 2. Sentiment Score (20%) ----
    try {
      const sentAvg = getAverageSentiment(24);
      if (sentAvg && sentAvg.count > 0) {
        // impact_score is [-100, 100]; map to [0, 100]
        const sentScore = normalize(sentAvg.avg_impact || 0, -100, 100, 0, 100);
        components.sentiment = {
          score: Math.round(sentScore * 10) / 10,
          avg_impact: sentAvg.avg_impact,
          bullish: sentAvg.bullish_count,
          bearish: sentAvg.bearish_count,
          neutral: sentAvg.neutral_count,
        };
        reasoning.push(`Sentiment: avg impact ${(sentAvg.avg_impact || 0).toFixed(1)}, ${sentAvg.bullish_count}B/${sentAvg.bearish_count}Bear/${sentAvg.neutral_count}N → score ${sentScore.toFixed(0)}`);
        sourcesWithData++;
      } else {
        components.sentiment = { score: 50 };
        reasoning.push('Sentiment: No data in last 24h — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] Sentiment scoring error:`, err.message);
      components.sentiment = { score: 50 };
      reasoning.push('Sentiment: Error — defaulting to neutral (50)');
    }

    // ---- 3. ETF Flows Score (15%) ----
    try {
      const etf = getLatestETFSummary();
      if (etf) {
        const etfSignalMap = {
          strong_inflow: 90,
          inflow: 70,
          neutral: 50,
          outflow: 30,
          strong_outflow: 10,
        };
        const etfScore = etfSignalMap[etf.etf_signal] ?? 50;
        components.etf = {
          score: etfScore,
          signal: etf.etf_signal,
          daily_flow: etf.daily_flow,
          weekly_flow: etf.weekly_flow,
          abnormal: etf.abnormal_flow,
        };
        reasoning.push(`ETF: signal="${etf.etf_signal}", daily flow $${(etf.daily_flow || 0).toFixed(0)}M → score ${etfScore}`);
        if (etf.recorded_at && new Date(etf.recorded_at) >= new Date(twoHoursAgo)) sourcesWithData++;
      } else {
        components.etf = { score: 50 };
        reasoning.push('ETF: No data — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] ETF scoring error:`, err.message);
      components.etf = { score: 50 };
      reasoning.push('ETF: Error — defaulting to neutral (50)');
    }

    // ---- 4. Social Sentiment Score (10%) ----
    try {
      const social = getLatestSocialSentiment();
      if (social) {
        // sentiment_score is already 0–100
        const socialScore = clamp(social.sentiment_score, 0, 100);
        components.social = {
          score: socialScore,
          positive_pct: social.positive_pct,
          negative_pct: social.negative_pct,
          unusual: social.unusual_activity,
        };
        reasoning.push(`Social: sentiment ${socialScore.toFixed(0)}, pos ${social.positive_pct}% neg ${social.negative_pct}% → score ${socialScore.toFixed(0)}`);
        if (social.recorded_at && new Date(social.recorded_at) >= new Date(twoHoursAgo)) sourcesWithData++;
      } else {
        components.social = { score: 50 };
        reasoning.push('Social: No data — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] Social scoring error:`, err.message);
      components.social = { score: 50 };
      reasoning.push('Social: Error — defaulting to neutral (50)');
    }

    // ---- 5. Fear & Greed Score (10%) ----
    try {
      const fg = getLatestFearGreed();
      if (fg) {
        // value is already 0–100
        const fgScore = clamp(fg.value, 0, 100);
        components.fearGreed = {
          score: fgScore,
          classification: fg.classification,
          trend: fg.trend,
        };
        reasoning.push(`Fear&Greed: ${fg.value} (${fg.classification}), trend=${fg.trend} → score ${fgScore}`);
        if (fg.recorded_at && new Date(fg.recorded_at) >= new Date(twoHoursAgo)) sourcesWithData++;
      } else {
        components.fearGreed = { score: 50 };
        reasoning.push('Fear&Greed: No data — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] Fear&Greed scoring error:`, err.message);
      components.fearGreed = { score: 50 };
      reasoning.push('Fear&Greed: Error — defaulting to neutral (50)');
    }

    // ---- 6. Macro Score (5%) ----
    try {
      const macroEvents = getRecentMacroEvents(5);
      if (macroEvents && macroEvents.length > 0) {
        const avgRisk = macroEvents.reduce((s, e) => s + (e.risk_score || 5), 0) / macroEvents.length;
        // Inverse: high risk → low score.  (10 - risk) * 10
        const macroScore = clamp((10 - avgRisk) * 10, 0, 100);
        components.macro = {
          score: macroScore,
          avg_risk: avgRisk,
          events: macroEvents.length,
        };
        reasoning.push(`Macro: ${macroEvents.length} events, avg risk ${avgRisk.toFixed(1)}/10 → score ${macroScore.toFixed(0)}`);
        if (macroEvents.some(e => new Date(e.recorded_at) >= new Date(twoHoursAgo))) sourcesWithData++;
      } else {
        components.macro = { score: 50, events: 0 };
        reasoning.push('Macro: No recent events — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] Macro scoring error:`, err.message);
      components.macro = { score: 50, events: 0 };
      reasoning.push('Macro: Error — defaulting to neutral (50)');
    }

    // ---- 7. Price Action Score (10%) ----
    try {
      const pa = getLatestPriceAction();
      if (pa) {
        const trendMap = { bullish: 75, bearish: 25, neutral: 50, sideways: 50 };
        const momentumMap = { strong_bullish: 90, bullish: 70, neutral: 50, bearish: 30, strong_bearish: 10 };
        const trendScore = trendMap[pa.trend] ?? 50;
        const momScore = momentumMap[pa.momentum] ?? 50;
        const paScore = clamp(trendScore * 0.5 + momScore * 0.5, 0, 100);
        components.priceAction = {
          score: Math.round(paScore * 10) / 10,
          trend: pa.trend,
          momentum: pa.momentum,
          price: pa.current_price,
          change_24h: pa.price_24h_change,
        };
        reasoning.push(`Price: trend=${pa.trend}, momentum=${pa.momentum}, $${pa.current_price} → score ${paScore.toFixed(0)}`);
        if (pa.recorded_at && new Date(pa.recorded_at) >= new Date(twoHoursAgo)) sourcesWithData++;
      } else {
        components.priceAction = { score: 50 };
        reasoning.push('Price: No data — defaulting to neutral (50)');
      }
    } catch (err) {
      console.error(`[${this.name}] Price scoring error:`, err.message);
      components.priceAction = { score: 50 };
      reasoning.push('Price: Error — defaulting to neutral (50)');
    }

    // ---- Calculate weighted BTC Score ----
    const btcScore = clamp(
      components.news.score       * this.weights.news +
      components.sentiment.score  * this.weights.sentiment +
      components.etf.score        * this.weights.etf +
      components.social.score     * this.weights.social +
      components.fearGreed.score  * this.weights.fearGreed +
      components.macro.score      * this.weights.macro +
      components.priceAction.score * this.weights.priceAction,
      0,
      100,
    );

    const classification = getScoreClassification(btcScore);

    // Confidence: how many of 7 agents had fresh data within the last 2 hours
    const confidence = clamp(Math.round((sourcesWithData / 7) * 100), 0, 100);

    const reasoningText = reasoning.join('\n');

    // Compare with previous signal
    let previousScore = null;
    try {
      const prev = getLatestSignal();
      if (prev) previousScore = prev.btc_score;
    } catch (_) { /* ignore */ }

    const delta = previousScore != null ? btcScore - previousScore : null;

    console.log(`[${this.name}] BTC Score: ${btcScore.toFixed(1)} (${classification}) | Confidence: ${confidence}% | Sources: ${sourcesWithData}/7`);
    if (delta != null) console.log(`[${this.name}] Change from last signal: ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`);

    return {
      btc_score: Math.round(btcScore * 10) / 10,
      classification,
      confidence,
      reasoning: reasoningText,
      component_scores: components,
      previous_score: previousScore,
      delta,
    };
  }

  // -------------------------------------------------------
  // store
  // -------------------------------------------------------
  async store(data) {
    if (!data) return 0;

    try {
      insertRow('btc_signals', {
        btc_score: data.btc_score,
        classification: data.classification,
        confidence: data.confidence,
        reasoning: data.reasoning,
        component_scores: JSON.stringify(data.component_scores),
      });
      console.log(`[${this.name}] Stored signal: ${data.btc_score} (${data.classification})`);
      return 1;
    } catch (err) {
      console.error(`[${this.name}] Failed to store signal:`, err.message);
      return 0;
    }
  }
}

export default SignalGeneratorAgent;
