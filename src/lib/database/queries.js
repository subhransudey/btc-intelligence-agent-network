import { getDatabase, getLatestRows, getLatestRow, runQuery } from './index.js';

// =============================================
// News Queries
// =============================================

export function getRecentNews(limit = 20) {
  return getLatestRows('news_articles', limit, 'fetched_at DESC');
}

export function getNewsSince(since) {
  const db = getDatabase();
  return db.prepare(
    `SELECT * FROM news_articles WHERE fetched_at >= ? ORDER BY importance_score DESC, fetched_at DESC`
  ).all(since);
}

export function getUnanalyzedNews() {
  const db = getDatabase();
  return db.prepare(`
    SELECT n.* FROM news_articles n
    LEFT JOIN sentiment_scores s ON s.article_id = n.id
    WHERE s.id IS NULL
    ORDER BY n.fetched_at DESC
    LIMIT 50
  `).all();
}

export function getTopNewsByImportance(limit = 5) {
  const db = getDatabase();
  return db.prepare(`
    SELECT n.*, s.sentiment, s.impact_score, s.confidence
    FROM news_articles n
    LEFT JOIN sentiment_scores s ON s.article_id = n.id
    ORDER BY n.importance_score DESC, n.fetched_at DESC
    LIMIT ?
  `).all(limit);
}

// =============================================
// Sentiment Queries
// =============================================

export function getRecentSentiment(limit = 20) {
  return getLatestRows('sentiment_scores', limit, 'analyzed_at DESC');
}

export function getAverageSentiment(hours = 24) {
  const db = getDatabase();
  return db.prepare(`
    SELECT 
      AVG(impact_score) as avg_impact,
      AVG(confidence) as avg_confidence,
      COUNT(*) as count,
      SUM(CASE WHEN sentiment = 'bullish' THEN 1 ELSE 0 END) as bullish_count,
      SUM(CASE WHEN sentiment = 'bearish' THEN 1 ELSE 0 END) as bearish_count,
      SUM(CASE WHEN sentiment = 'neutral' THEN 1 ELSE 0 END) as neutral_count
    FROM sentiment_scores
    WHERE analyzed_at >= datetime('now', '-' || ? || ' hours')
  `).get(hours);
}

export function getSentimentTimeline(hours = 72) {
  const db = getDatabase();
  return db.prepare(`
    SELECT 
      strftime('%Y-%m-%d %H:00', analyzed_at) as hour,
      AVG(impact_score) as avg_impact,
      COUNT(*) as count
    FROM sentiment_scores
    WHERE analyzed_at >= datetime('now', '-' || ? || ' hours')
    GROUP BY hour
    ORDER BY hour ASC
  `).all(hours);
}

// =============================================
// Social Sentiment Queries
// =============================================

export function getLatestSocialSentiment() {
  return getLatestRow('social_sentiment', 'recorded_at DESC');
}

export function getSocialSentimentHistory(limit = 48) {
  return getLatestRows('social_sentiment', limit, 'recorded_at DESC');
}

// =============================================
// ETF Flow Queries
// =============================================

export function getLatestETFSummary() {
  return getLatestRow('etf_flow_summary', 'recorded_at DESC');
}

export function getETFFlowHistory(limit = 30) {
  return getLatestRows('etf_flow_summary', limit, 'recorded_at DESC');
}

export function getETFFlowsByFund(days = 7) {
  const db = getDatabase();
  return db.prepare(`
    SELECT * FROM etf_flows
    WHERE date >= date('now', '-' || ? || ' days')
    ORDER BY date DESC, fund_name ASC
  `).all(days);
}

// =============================================
// Fear & Greed Queries
// =============================================

export function getLatestFearGreed() {
  return getLatestRow('fear_greed', 'recorded_at DESC');
}

export function getFearGreedHistory(limit = 30) {
  return getLatestRows('fear_greed', limit, 'recorded_at DESC');
}

// =============================================
// Macro Queries
// =============================================

export function getRecentMacroEvents(limit = 10) {
  return getLatestRows('macro_events', limit, 'recorded_at DESC');
}

export function getMacroEventsByType(type) {
  const db = getDatabase();
  return db.prepare(
    `SELECT * FROM macro_events WHERE event_type = ? ORDER BY recorded_at DESC LIMIT 10`
  ).all(type);
}

// =============================================
// Price Action Queries
// =============================================

export function getLatestPriceAction() {
  return getLatestRow('price_action', 'recorded_at DESC');
}

export function getPriceActionHistory(limit = 48) {
  return getLatestRows('price_action', limit, 'recorded_at DESC');
}

export function getLatestPrice() {
  return getLatestRow('price_cache', 'recorded_at DESC');
}

export function getPriceHistory(limit = 168) {
  return getLatestRows('price_cache', limit, 'recorded_at DESC');
}

// =============================================
// Signal Queries
// =============================================

export function getLatestSignal() {
  return getLatestRow('btc_signals', 'generated_at DESC');
}

export function getSignalHistory(limit = 48) {
  return getLatestRows('btc_signals', limit, 'generated_at DESC');
}

// =============================================
// Report Queries
// =============================================

export function getLatestReport(type = null) {
  const db = getDatabase();
  if (type) {
    return db.prepare(
      `SELECT * FROM reports WHERE report_type = ? ORDER BY generated_at DESC LIMIT 1`
    ).get(type);
  }
  return getLatestRow('reports', 'generated_at DESC');
}

export function getReportHistory(limit = 10) {
  return getLatestRows('reports', limit, 'generated_at DESC');
}

// =============================================
// Alert Queries
// =============================================

export function getRecentAlerts(limit = 20) {
  return getLatestRows('alerts', limit, 'created_at DESC');
}

export function getAlertsSince(since) {
  const db = getDatabase();
  return db.prepare(
    `SELECT * FROM alerts WHERE created_at >= ? ORDER BY created_at DESC`
  ).all(since);
}

export function hasRecentAlert(alertType, hours = 1) {
  const db = getDatabase();
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM alerts
    WHERE alert_type = ? AND created_at >= datetime('now', '-' || ? || ' hours')
  `).get(alertType, hours);
  return result.count > 0;
}

// =============================================
// Agent Run Queries
// =============================================

export function getAgentRunHistory(limit = 50) {
  return getLatestRows('agent_runs', limit, 'started_at DESC');
}

export function getLatestAgentRuns() {
  const db = getDatabase();
  return db.prepare(`
    SELECT ar.* FROM agent_runs ar
    INNER JOIN (
      SELECT agent_name, MAX(started_at) as max_started
      FROM agent_runs
      GROUP BY agent_name
    ) latest ON ar.agent_name = latest.agent_name AND ar.started_at = latest.max_started
    ORDER BY ar.started_at DESC
  `).all();
}

export function startAgentRun(agentName) {
  const db = getDatabase();
  const result = db.prepare(
    `INSERT INTO agent_runs (agent_name, status) VALUES (?, 'running')`
  ).run(agentName);
  return result.lastInsertRowid;
}

export function completeAgentRun(runId, recordsProcessed = 0) {
  const db = getDatabase();
  db.prepare(`
    UPDATE agent_runs SET 
      status = 'completed',
      records_processed = ?,
      completed_at = datetime('now'),
      duration_ms = CAST((julianday('now') - julianday(started_at)) * 86400000 AS INTEGER)
    WHERE id = ?
  `).run(recordsProcessed, runId);
}

export function failAgentRun(runId, errorMessage) {
  const db = getDatabase();
  db.prepare(`
    UPDATE agent_runs SET 
      status = 'failed',
      error_message = ?,
      completed_at = datetime('now'),
      duration_ms = CAST((julianday('now') - julianday(started_at)) * 86400000 AS INTEGER)
    WHERE id = ?
  `).run(errorMessage, runId);
}

// =============================================
// Dashboard Summary
// =============================================

export function getNewsWithSentiment(limit = 50) {
  const db = getDatabase();
  return db.prepare(`
    SELECT n.*, s.sentiment, s.impact_score as sentiment_impact, s.confidence as sentiment_confidence
    FROM news_articles n
    LEFT JOIN sentiment_scores s ON s.article_id = n.id
    ORDER BY n.fetched_at DESC
    LIMIT ?
  `).all(limit);
}

export function getDashboardSummary() {
  const db = getDatabase();
  return {
    latestSignal: getLatestSignal(),
    latestPrice: getLatestPrice(),
    latestFearGreed: getLatestFearGreed(),
    latestETF: getLatestETFSummary(),
    latestSocial: getLatestSocialSentiment(),
    latestPriceAction: getLatestPriceAction(),
    recentNews: getNewsWithSentiment(20),
    recentAlerts: getRecentAlerts(10),
    agentRuns: getLatestAgentRuns(),
    sentimentAvg: getAverageSentiment(24),
    priceHistory: getPriceHistory(100),
    sentimentTimeline: getSentimentTimeline(72),
    recentMacro: getRecentMacroEvents(10),
    signalHistory: getSignalHistory(48),
    etfHistory: getETFFlowHistory(14),
    fearGreedHistory: getFearGreedHistory(30),
    recentSentiment: getRecentSentiment(20),
    newsCount: db.prepare(`SELECT COUNT(*) as count FROM news_articles WHERE fetched_at >= datetime('now', '-24 hours')`).get().count,
    alertCount: db.prepare(`SELECT COUNT(*) as count FROM alerts WHERE created_at >= datetime('now', '-24 hours')`).get().count,
  };
}
