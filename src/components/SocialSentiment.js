'use client';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useMemo } from 'react';

const COLORS = ['#22c55e', '#ef4444', '#64748b'];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <div className="tooltip-label">{payload[0].name}</div>
      <div className="tooltip-value">{payload[0].value.toFixed(1)}%</div>
    </div>
  );
}

export default function SocialSentiment({ data }) {
  const chartData = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Positive', value: data.positive_pct || 0 },
      { name: 'Negative', value: data.negative_pct || 0 },
      { name: 'Neutral', value: data.neutral_pct || 0 },
    ];
  }, [data]);

  const keywords = useMemo(() => {
    try {
      if (!data?.trending_keywords) return [];
      return typeof data.trending_keywords === 'string'
        ? JSON.parse(data.trending_keywords)
        : data.trending_keywords;
    } catch { return []; }
  }, [data?.trending_keywords]);

  const score = data?.sentiment_score ?? 0;
  const scoreColor = score > 0 ? 'var(--green)' : score < 0 ? 'var(--red)' : 'var(--text-muted)';

  if (!data) {
    return (
      <div className="glass-card">
        <div className="card-title">Social Sentiment</div>
        <div className="empty-state">
          <div className="empty-state-icon">💬</div>
          <div className="empty-state-text">No social data yet</div>
          <div className="empty-state-sub">Social agent runs every 15 minutes</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 3, height: 14, background: 'var(--accent-gradient)', borderRadius: 999 }}></span>
          Social Sentiment
        </span>
        {data.unusual_activity === 1 && <span className="badge badge-warning">⚡ Unusual Activity</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xl)' }}>
        {/* Donut Chart */}
        <div style={{ width: 130, height: 130, flexShrink: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={38}
                outerRadius={55}
                paddingAngle={3}
                dataKey="value"
                strokeWidth={0}
              >
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={COLORS[index]} fillOpacity={0.85} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Stats */}
        <div style={{ flex: 1 }}>
          <div style={{ marginBottom: 'var(--space-md)' }}>
            <div className="metric-label">Sentiment Score</div>
            <div className="metric-value" style={{ color: scoreColor }}>
              {score > 0 ? '+' : ''}{score.toFixed(1)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-lg)', fontSize: '0.72rem' }}>
            <div>
              <span style={{ color: 'var(--green)' }}>● </span>
              <span style={{ color: 'var(--text-secondary)' }}>Bullish {(data.positive_pct || 0).toFixed(1)}%</span>
            </div>
            <div>
              <span style={{ color: 'var(--red)' }}>● </span>
              <span style={{ color: 'var(--text-secondary)' }}>Bearish {(data.negative_pct || 0).toFixed(1)}%</span>
            </div>
            <div>
              <span style={{ color: 'var(--text-dim)' }}>● </span>
              <span style={{ color: 'var(--text-secondary)' }}>Neutral {(data.neutral_pct || 0).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Trending Keywords */}
      {keywords.length > 0 && (
        <div style={{ marginTop: 'var(--space-lg)' }}>
          <div className="metric-label" style={{ marginBottom: 'var(--space-sm)' }}>Trending Keywords</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {keywords.slice(0, 12).map((kw, i) => (
              <span key={i} className="keyword-tag">
                {typeof kw === 'string' ? kw : kw.word || kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
