import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import {
  getLatestSignal,
  getSignalHistory,
  getTopNewsByImportance,
  getAverageSentiment,
  getLatestSocialSentiment,
  getLatestETFSummary,
  getETFFlowsByFund,
  getLatestFearGreed,
  getFearGreedHistory,
  getRecentMacroEvents,
  getLatestPriceAction,
  getLatestPrice,
  getLatestReport,
  getRecentAlerts,
} from '../database/queries.js';
import {
  formatCurrency,
  formatLargeNumber,
  formatPercent,
  getScoreClassification,
  getScoreColor,
  getSentimentColor,
  timeAgo,
  truncate,
  nowISO,
} from '../utils/helpers.js';

/**
 * Agent 9: Report Writer
 * Generates professional HTML intelligence reports (morning / evening).
 */
export class ReportWriterAgent extends BaseAgent {
  constructor() {
    super('report-writer');
  }

  // -------------------------------------------------------
  // execute
  // -------------------------------------------------------
  async execute() {
    console.log(`[${this.name}] Generating intelligence report…`);

    // Determine report type based on current UTC hour
    const utcHour = new Date().getUTCHours();
    const reportType = utcHour < 14 ? 'morning' : 'evening';
    const reportLabel = reportType === 'morning' ? 'Morning Briefing' : 'Evening Review';
    const dateStr = new Date().toISOString().substring(0, 10);

    // ---- Gather all data ----
    const signal       = this._safe(() => getLatestSignal());
    const signalHist   = this._safe(() => getSignalHistory(5), []);
    const topNews      = this._safe(() => getTopNewsByImportance(5), []);
    const sentimentAvg = this._safe(() => getAverageSentiment(24));
    const social       = this._safe(() => getLatestSocialSentiment());
    const etfSummary   = this._safe(() => getLatestETFSummary());
    const etfFunds     = this._safe(() => getETFFlowsByFund(7), []);
    const fearGreed    = this._safe(() => getLatestFearGreed());
    const fgHistory    = this._safe(() => getFearGreedHistory(7), []);
    const macroEvents  = this._safe(() => getRecentMacroEvents(5), []);
    const priceAction  = this._safe(() => getLatestPriceAction());
    const latestPrice  = this._safe(() => getLatestPrice());
    const prevReport   = this._safe(() => getLatestReport(reportType));
    const recentAlerts = this._safe(() => getRecentAlerts(5), []);

    // Derive previous score for comparison
    const prevScore = prevReport?.btc_score ?? (signalHist.length > 1 ? signalHist[1]?.btc_score : null);
    const scoreDelta = signal && prevScore != null ? signal.btc_score - prevScore : null;

    // ---- Build HTML sections ----
    const sections = [];

    // 1. Executive Summary
    sections.push(this._buildExecutiveSummary(signal, sentimentAvg, etfSummary, fearGreed, priceAction, latestPrice));

    // 2. BTC Intelligence Score
    sections.push(this._buildScoreSection(signal, scoreDelta));

    // 3. Top News
    sections.push(this._buildNewsSection(topNews));

    // 4. ETF Flow Analysis
    sections.push(this._buildETFSection(etfSummary, etfFunds));

    // 5. Social Sentiment
    sections.push(this._buildSocialSection(social));

    // 6. Fear & Greed
    sections.push(this._buildFearGreedSection(fearGreed, fgHistory));

    // 7. Macro Environment
    sections.push(this._buildMacroSection(macroEvents));

    // 8. Technical / Price Action
    sections.push(this._buildPriceSection(priceAction, latestPrice));

    // 9. Risks & Opportunities
    sections.push(this._buildRisksOpportunities(signal, sentimentAvg, etfSummary, fearGreed, macroEvents, priceAction));

    const title = `BTC Intelligence ${reportLabel} — ${dateStr}`;
    const html = this._wrapHTML(title, sections.join('\n'));

    console.log(`[${this.name}] Report generated: ${title} (${html.length} bytes)`);

    return {
      report_type: reportType,
      title,
      content: html,
      btc_score: signal?.btc_score ?? null,
    };
  }

  // -------------------------------------------------------
  // store
  // -------------------------------------------------------
  async store(data) {
    if (!data) return 0;
    try {
      insertRow('reports', {
        report_type: data.report_type,
        title: data.title,
        content: data.content,
        btc_score: data.btc_score,
      });
      console.log(`[${this.name}] Stored report: ${data.title}`);
      return 1;
    } catch (err) {
      console.error(`[${this.name}] Failed to store report:`, err.message);
      return 0;
    }
  }

  // -------------------------------------------------------
  // HTML Section builders
  // -------------------------------------------------------

  _buildExecutiveSummary(signal, sentimentAvg, etfSummary, fearGreed, priceAction, latestPrice) {
    const price = latestPrice ? formatCurrency(latestPrice.price) : 'N/A';
    const change = latestPrice ? formatPercent(latestPrice.change_24h) : '';
    const scoreText = signal ? `${signal.btc_score} (${signal.classification})` : 'N/A';
    const fgText = fearGreed ? `${fearGreed.value} (${fearGreed.classification})` : 'N/A';
    const etfText = etfSummary ? etfSummary.etf_signal.replace('_', ' ') : 'N/A';

    let mood = 'mixed';
    if (signal) {
      if (signal.btc_score >= 71) mood = 'bullish';
      else if (signal.btc_score <= 50) mood = 'bearish';
    }

    const para1 = `Bitcoin is currently trading at <strong>${price}</strong> ${change ? `(${change} 24h)` : ''}. `
      + `The BTC Intelligence Score stands at <strong>${scoreText}</strong>, `
      + `with the Fear & Greed Index at <strong>${fgText}</strong>. `
      + `ETF flows signal <strong>${etfText}</strong>.`;

    const sentBull = sentimentAvg?.bullish_count ?? 0;
    const sentBear = sentimentAvg?.bearish_count ?? 0;
    const sentNeutral = sentimentAvg?.neutral_count ?? 0;
    const para2 = `News sentiment over the last 24 hours is ${mood}: `
      + `${sentBull} bullish, ${sentBear} bearish, ${sentNeutral} neutral analyses recorded. `
      + (priceAction ? `Price trend is <strong>${priceAction.trend}</strong> with <strong>${priceAction.momentum}</strong> momentum and <strong>${priceAction.volatility}</strong> volatility.` : '');

    return this._section('Executive Summary', `<p>${para1}</p><p>${para2}</p>`);
  }

  _buildScoreSection(signal, scoreDelta) {
    if (!signal) return this._section('BTC Intelligence Score', '<p>No signal data available.</p>');

    const color = getScoreColor(signal.btc_score);
    const deltaHtml = scoreDelta != null
      ? `<span style="color:${scoreDelta >= 0 ? '#22c55e' : '#ef4444'}">${scoreDelta >= 0 ? '▲' : '▼'} ${Math.abs(scoreDelta).toFixed(1)} from last report</span>`
      : '';

    let componentHtml = '';
    try {
      const comps = typeof signal.component_scores === 'string' ? JSON.parse(signal.component_scores) : signal.component_scores;
      if (comps && typeof comps === 'object') {
        const rows = Object.entries(comps).map(([key, val]) => {
          const score = typeof val === 'object' ? val.score : val;
          return `<tr><td style="padding:4px 12px;text-transform:capitalize;">${key}</td><td style="padding:4px 12px;text-align:right;">${score != null ? Number(score).toFixed(0) : '–'}</td></tr>`;
        }).join('');
        componentHtml = `<table style="width:100%;margin-top:12px;border-collapse:collapse;"><thead><tr><th style="text-align:left;padding:4px 12px;border-bottom:1px solid #374151;">Component</th><th style="text-align:right;padding:4px 12px;border-bottom:1px solid #374151;">Score</th></tr></thead><tbody>${rows}</tbody></table>`;
      }
    } catch (_) { /* ignore */ }

    return this._section('BTC Intelligence Score',
      `<div style="text-align:center;margin:20px 0;">
        <div style="font-size:48px;font-weight:bold;color:${color};">${signal.btc_score}</div>
        <div style="font-size:18px;color:${color};margin-top:4px;">${signal.classification}</div>
        <div style="margin-top:8px;font-size:14px;color:#9ca3af;">Confidence: ${signal.confidence}% ${deltaHtml}</div>
      </div>
      ${componentHtml}`
    );
  }

  _buildNewsSection(topNews) {
    if (!topNews || topNews.length === 0) return this._section('Top News', '<p>No recent news articles.</p>');

    const rows = topNews.map(n => {
      const sentColor = getSentimentColor(n.sentiment);
      const sentLabel = n.sentiment || 'unanalyzed';
      return `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #1f2937;">
          <a href="${n.url}" style="color:#60a5fa;text-decoration:none;" target="_blank">${truncate(n.headline, 80)}</a>
          <div style="font-size:12px;color:#6b7280;margin-top:2px;">${n.source} · ${timeAgo(n.fetched_at || n.created_at)} · Importance: ${n.importance_score}/10</div>
        </td>
        <td style="padding:8px 12px;border-bottom:1px solid #1f2937;text-align:center;color:${sentColor};">${sentLabel}</td>
      </tr>`;
    }).join('');

    return this._section('Top News',
      `<table style="width:100%;border-collapse:collapse;">
        <thead><tr><th style="text-align:left;padding:8px 12px;border-bottom:1px solid #374151;">Headline</th><th style="text-align:center;padding:8px 12px;border-bottom:1px solid #374151;">Sentiment</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
    );
  }

  _buildETFSection(summary, funds) {
    if (!summary) return this._section('ETF Flow Analysis', '<p>No ETF flow data available.</p>');

    const overview = `<div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:16px;">
      <div><strong>Daily Flow:</strong> ${formatLargeNumber(summary.daily_flow)}</div>
      <div><strong>Weekly Flow:</strong> ${formatLargeNumber(summary.weekly_flow)}</div>
      <div><strong>Monthly Flow:</strong> ${formatLargeNumber(summary.monthly_flow)}</div>
      <div><strong>Signal:</strong> ${summary.etf_signal?.replace('_', ' ') || 'N/A'}</div>
      ${summary.abnormal_flow ? '<div style="color:#f59e0b;">⚠️ Abnormal flow detected</div>' : ''}
    </div>`;

    let fundTable = '';
    if (funds.length > 0) {
      const rows = funds.slice(0, 10).map(f =>
        `<tr><td style="padding:4px 8px;">${f.fund_name}</td><td style="padding:4px 8px;">${f.ticker}</td><td style="padding:4px 8px;text-align:right;">${formatLargeNumber(f.daily_flow)}</td><td style="padding:4px 8px;">${f.date}</td></tr>`
      ).join('');
      fundTable = `<table style="width:100%;border-collapse:collapse;font-size:14px;"><thead><tr><th style="text-align:left;padding:4px 8px;border-bottom:1px solid #374151;">Fund</th><th style="text-align:left;padding:4px 8px;border-bottom:1px solid #374151;">Ticker</th><th style="text-align:right;padding:4px 8px;border-bottom:1px solid #374151;">Daily Flow</th><th style="padding:4px 8px;border-bottom:1px solid #374151;">Date</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    return this._section('ETF Flow Analysis', overview + fundTable);
  }

  _buildSocialSection(social) {
    if (!social) return this._section('Social Sentiment', '<p>No social sentiment data available.</p>');

    let keywords = '';
    try {
      const kw = typeof social.trending_keywords === 'string' ? JSON.parse(social.trending_keywords) : social.trending_keywords;
      if (Array.isArray(kw) && kw.length > 0) {
        keywords = `<p style="margin-top:8px;"><strong>Trending:</strong> ${kw.map(k => `<span style="background:#1f2937;padding:2px 8px;border-radius:4px;margin:2px;display:inline-block;">${k}</span>`).join(' ')}</p>`;
      }
    } catch (_) { /* ignore */ }

    return this._section('Social Sentiment',
      `<div style="display:flex;gap:24px;flex-wrap:wrap;">
        <div>🟢 Positive: <strong>${social.positive_pct}%</strong></div>
        <div>🔴 Negative: <strong>${social.negative_pct}%</strong></div>
        <div>⚪ Neutral: <strong>${social.neutral_pct}%</strong></div>
        <div>📊 Score: <strong>${social.sentiment_score}</strong></div>
        ${social.unusual_activity ? '<div style="color:#f59e0b;">⚠️ Unusual activity detected</div>' : ''}
      </div>
      ${keywords}`
    );
  }

  _buildFearGreedSection(fg, history) {
    if (!fg) return this._section('Fear & Greed Index', '<p>No Fear & Greed data available.</p>');

    const color = getScoreColor(fg.value);
    let trendHtml = '';
    if (history.length > 1) {
      const vals = history.slice(0, 7).reverse().map(h => h.value);
      trendHtml = `<p style="font-size:13px;color:#9ca3af;margin-top:8px;">7-day values: ${vals.join(' → ')}</p>`;
    }

    return this._section('Fear & Greed Index',
      `<div style="text-align:center;margin:12px 0;">
        <span style="font-size:36px;font-weight:bold;color:${color};">${fg.value}</span>
        <span style="font-size:18px;color:${color};margin-left:8px;">${fg.classification}</span>
      </div>
      <p>Trend: <strong>${fg.trend || 'stable'}</strong> ${fg.regime_change ? ' · <span style="color:#f59e0b;">Regime change detected</span>' : ''}</p>
      ${trendHtml}`
    );
  }

  _buildMacroSection(events) {
    if (!events || events.length === 0) return this._section('Macro Environment', '<p>No recent macro events.</p>');

    const rows = events.map(e =>
      `<tr>
        <td style="padding:6px 8px;border-bottom:1px solid #1f2937;">${e.event_name}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #1f2937;">${e.event_type}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #1f2937;text-align:center;">${e.risk_score}/10</td>
        <td style="padding:6px 8px;border-bottom:1px solid #1f2937;">${truncate(e.summary || '', 60)}</td>
      </tr>`
    ).join('');

    return this._section('Macro Environment',
      `<table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead><tr><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #374151;">Event</th><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #374151;">Type</th><th style="text-align:center;padding:6px 8px;border-bottom:1px solid #374151;">Risk</th><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #374151;">Summary</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
    );
  }

  _buildPriceSection(pa, latestPrice) {
    if (!pa) return this._section('Technical Analysis', '<p>No price action data available.</p>');

    let supportRes = '';
    try {
      const supports = typeof pa.support_levels === 'string' ? JSON.parse(pa.support_levels) : pa.support_levels;
      const resists  = typeof pa.resistance_levels === 'string' ? JSON.parse(pa.resistance_levels) : pa.resistance_levels;
      if (Array.isArray(supports) && supports.length) supportRes += `<p><strong>Support:</strong> ${supports.map(s => formatCurrency(s)).join(', ')}</p>`;
      if (Array.isArray(resists) && resists.length) supportRes += `<p><strong>Resistance:</strong> ${resists.map(r => formatCurrency(r)).join(', ')}</p>`;
    } catch (_) { /* ignore */ }

    return this._section('Technical Analysis',
      `<div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:12px;">
        <div>Price: <strong>${formatCurrency(pa.current_price)}</strong></div>
        <div>24h: <strong>${formatPercent(pa.price_24h_change)}</strong></div>
        <div>Trend: <strong>${pa.trend}</strong></div>
        <div>Momentum: <strong>${pa.momentum}</strong></div>
        <div>Volatility: <strong>${pa.volatility}</strong> (${pa.volatility_value?.toFixed(2) || '0'}%)</div>
      </div>
      ${supportRes}`
    );
  }

  _buildRisksOpportunities(signal, sentimentAvg, etf, fg, macroEvents, pa) {
    const risks = [];
    const opps = [];

    if (signal && signal.btc_score < 30) risks.push('BTC Intelligence Score in Strong Bearish territory');
    if (signal && signal.btc_score > 85) opps.push('BTC Intelligence Score in Strong Bullish territory');

    if (fg && fg.value <= 20) risks.push(`Extreme Fear (${fg.value}) — potential capitulation zone`);
    if (fg && fg.value >= 80) risks.push(`Extreme Greed (${fg.value}) — potential overheated market`);
    if (fg && fg.value >= 20 && fg.value <= 35) opps.push('Fear zone may present buying opportunities');

    if (etf && etf.abnormal_flow) risks.push('Abnormal ETF flows detected — watch for volatility');
    if (etf && etf.etf_signal === 'strong_inflow') opps.push('Strong institutional ETF inflows');
    if (etf && etf.etf_signal === 'strong_outflow') risks.push('Strong ETF outflows signal institutional retreat');

    if (macroEvents && macroEvents.some(e => e.risk_score >= 8)) risks.push('High-risk macro event(s) detected');

    if (pa && pa.volatility === 'high') risks.push('High price volatility — elevated risk of sharp moves');
    if (pa && pa.momentum === 'strong_bullish') opps.push('Strong bullish momentum detected');
    if (pa && pa.momentum === 'strong_bearish') risks.push('Strong bearish momentum');

    if (sentimentAvg) {
      const total = (sentimentAvg.bullish_count || 0) + (sentimentAvg.bearish_count || 0) + (sentimentAvg.neutral_count || 0);
      if (total > 0 && (sentimentAvg.bearish_count / total) > 0.6) risks.push('Predominantly bearish news sentiment');
      if (total > 0 && (sentimentAvg.bullish_count / total) > 0.6) opps.push('Predominantly bullish news sentiment');
    }

    if (risks.length === 0) risks.push('No significant risks identified');
    if (opps.length === 0) opps.push('No specific opportunities identified');

    const riskList = risks.map(r => `<li style="margin:4px 0;color:#f87171;">⚠️ ${r}</li>`).join('');
    const oppList  = opps.map(o => `<li style="margin:4px 0;color:#34d399;">✅ ${o}</li>`).join('');

    return this._section('Risks & Opportunities',
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
        <div><h4 style="color:#f87171;margin-bottom:8px;">Risks</h4><ul style="list-style:none;padding:0;">${riskList}</ul></div>
        <div><h4 style="color:#34d399;margin-bottom:8px;">Opportunities</h4><ul style="list-style:none;padding:0;">${oppList}</ul></div>
      </div>`
    );
  }

  // -------------------------------------------------------
  // Helpers
  // -------------------------------------------------------

  _safe(fn, fallback = null) {
    try {
      return fn() ?? fallback;
    } catch (err) {
      console.warn(`[${this.name}] Data fetch warning:`, err.message);
      return fallback;
    }
  }

  _section(title, bodyHtml) {
    return `<div style="background:#111827;border:1px solid #1f2937;border-radius:12px;padding:20px;margin-bottom:16px;">
      <h3 style="color:#f9fafb;margin:0 0 12px 0;font-size:18px;border-bottom:1px solid #374151;padding-bottom:8px;">${title}</h3>
      ${bodyHtml}
    </div>`;
  }

  _wrapHTML(title, bodyContent) {
    const now = new Date().toISOString();
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;color:#e5e7eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;">
  <div style="max-width:800px;margin:0 auto;padding:24px;">
    <div style="text-align:center;margin-bottom:24px;">
      <h1 style="color:#f9fafb;margin:0;font-size:24px;">₿ ${title}</h1>
      <p style="color:#6b7280;margin:4px 0 0 0;font-size:13px;">Generated ${now}</p>
    </div>
    ${bodyContent}
    <div style="text-align:center;margin-top:24px;padding-top:16px;border-top:1px solid #1f2937;color:#4b5563;font-size:12px;">
      BTC Intelligence Dashboard — Automated Report · Not Financial Advice
    </div>
  </div>
</body>
</html>`;
  }
}

export default ReportWriterAgent;
