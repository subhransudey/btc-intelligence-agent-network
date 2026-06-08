-- BTC Intelligence Agent Network — Database Schema
-- SQLite with WAL mode for concurrent read/write

-- =============================================
-- NEWS ARTICLES (Agent 1: News Scout)
-- =============================================
CREATE TABLE IF NOT EXISTS news_articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url_hash TEXT UNIQUE NOT NULL,
    headline TEXT NOT NULL,
    url TEXT NOT NULL,
    source TEXT NOT NULL,
    summary TEXT,
    category TEXT DEFAULT 'general',
    entities TEXT DEFAULT '[]',
    importance_score REAL DEFAULT 5.0,
    published_at TEXT,
    fetched_at TEXT DEFAULT (datetime('now')),
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_news_fetched ON news_articles(fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_source ON news_articles(source);
CREATE INDEX IF NOT EXISTS idx_news_category ON news_articles(category);
CREATE INDEX IF NOT EXISTS idx_news_importance ON news_articles(importance_score DESC);

-- =============================================
-- SENTIMENT SCORES (Agent 2: Sentiment Analyst)
-- =============================================
CREATE TABLE IF NOT EXISTS sentiment_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER,
    sentiment TEXT NOT NULL,
    confidence REAL NOT NULL,
    impact_score REAL NOT NULL,
    reasoning TEXT,
    analyzed_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (article_id) REFERENCES news_articles(id)
);

CREATE INDEX IF NOT EXISTS idx_sentiment_analyzed ON sentiment_scores(analyzed_at DESC);
CREATE INDEX IF NOT EXISTS idx_sentiment_article ON sentiment_scores(article_id);

-- =============================================
-- SOCIAL SENTIMENT (Agent 3: Social Sentiment)
-- =============================================
CREATE TABLE IF NOT EXISTS social_sentiment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    positive_pct REAL NOT NULL,
    negative_pct REAL NOT NULL,
    neutral_pct REAL NOT NULL,
    trending_keywords TEXT DEFAULT '[]',
    sentiment_score REAL NOT NULL,
    data_source TEXT DEFAULT 'aggregated',
    unusual_activity INTEGER DEFAULT 0,
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_social_recorded ON social_sentiment(recorded_at DESC);

-- =============================================
-- ETF FLOWS (Agent 4: ETF Flow)
-- =============================================
CREATE TABLE IF NOT EXISTS etf_flows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    fund_name TEXT NOT NULL,
    ticker TEXT NOT NULL,
    daily_flow REAL DEFAULT 0,
    total_assets REAL DEFAULT 0,
    recorded_at TEXT DEFAULT (datetime('now')),
    UNIQUE(date, ticker)
);

CREATE TABLE IF NOT EXISTS etf_flow_summary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    daily_flow REAL NOT NULL,
    weekly_flow REAL NOT NULL,
    monthly_flow REAL NOT NULL,
    etf_signal TEXT NOT NULL,
    abnormal_flow INTEGER DEFAULT 0,
    by_fund TEXT DEFAULT '{}',
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_etf_flows_date ON etf_flows(date DESC);
CREATE INDEX IF NOT EXISTS idx_etf_summary_recorded ON etf_flow_summary(recorded_at DESC);

-- =============================================
-- FEAR & GREED (Agent 5: Fear Greed)
-- =============================================
CREATE TABLE IF NOT EXISTS fear_greed (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    value INTEGER NOT NULL,
    classification TEXT NOT NULL,
    trend TEXT DEFAULT 'stable',
    market_mood TEXT,
    regime_change INTEGER DEFAULT 0,
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fg_recorded ON fear_greed(recorded_at DESC);

-- =============================================
-- MACRO EVENTS (Agent 6: Macro Agent)
-- =============================================
CREATE TABLE IF NOT EXISTS macro_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_name TEXT NOT NULL,
    event_type TEXT NOT NULL,
    impact TEXT,
    value TEXT,
    previous_value TEXT,
    risk_score REAL DEFAULT 5.0,
    summary TEXT,
    event_date TEXT,
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_macro_recorded ON macro_events(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_macro_type ON macro_events(event_type);

-- =============================================
-- PRICE ACTION (Agent 7: Price Action)
-- =============================================
CREATE TABLE IF NOT EXISTS price_action (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    current_price REAL NOT NULL,
    price_24h_change REAL DEFAULT 0,
    trend TEXT NOT NULL,
    momentum TEXT NOT NULL,
    volatility TEXT NOT NULL,
    volatility_value REAL DEFAULT 0,
    support_levels TEXT DEFAULT '[]',
    resistance_levels TEXT DEFAULT '[]',
    indicators TEXT DEFAULT '{}',
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_price_recorded ON price_action(recorded_at DESC);

-- =============================================
-- BTC SIGNALS (Agent 8: Signal Generator)
-- =============================================
CREATE TABLE IF NOT EXISTS btc_signals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    btc_score REAL NOT NULL,
    classification TEXT NOT NULL,
    confidence REAL NOT NULL,
    reasoning TEXT,
    component_scores TEXT DEFAULT '{}',
    generated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_signals_generated ON btc_signals(generated_at DESC);

-- =============================================
-- REPORTS (Agent 9: Report Writer)
-- =============================================
CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    btc_score REAL,
    generated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_reports_generated ON reports(generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_type ON reports(report_type);

-- =============================================
-- ALERTS (Agent 10: Alert Agent)
-- =============================================
CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    data TEXT DEFAULT '{}',
    delivered_telegram INTEGER DEFAULT 0,
    delivered_email INTEGER DEFAULT 0,
    delivered_push INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_alerts_created ON alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_type ON alerts(alert_type);

-- =============================================
-- AGENT RUNS (Execution Log)
-- =============================================
CREATE TABLE IF NOT EXISTS agent_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    records_processed INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TEXT DEFAULT (datetime('now')),
    completed_at TEXT,
    duration_ms INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_runs_agent ON agent_runs(agent_name, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_status ON agent_runs(status);

-- =============================================
-- BTC PRICE CACHE (for charts & reference)
-- =============================================
CREATE TABLE IF NOT EXISTS price_cache (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    price REAL NOT NULL,
    volume_24h REAL DEFAULT 0,
    market_cap REAL DEFAULT 0,
    change_24h REAL DEFAULT 0,
    recorded_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_price_cache_recorded ON price_cache(recorded_at DESC);
