'use client';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid } from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <div className="tooltip-label">{label}</div>
      <div className="tooltip-value" style={{ color: payload[0].value >= 0 ? '#22c55e' : '#ef4444' }}>
        {payload[0].value?.toFixed(1)} impact
      </div>
      {payload[0].payload?.count != null && (
        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 2 }}>
          {payload[0].payload.count} articles
        </div>
      )}
    </div>
  );
}

export default function SentimentChart({ timeline = [] }) {
  const data = [...(timeline || [])].reverse().map(d => ({
    ...d,
    hour: d.hour ? d.hour.split(' ')[1] || d.hour.slice(-5) : '',
    avg_impact: parseFloat(d.avg_impact) || 0,
  }));

  if (data.length === 0) {
    return (
      <div className="glass-card">
        <div className="card-title">Sentiment Timeline</div>
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <div className="empty-state-text">No sentiment data yet</div>
          <div className="empty-state-sub">Chart will populate after analysis</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title">Sentiment Timeline (72h)</div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
          <defs>
            <linearGradient id="sentimentGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="hour" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 9 }} domain={[-50, 50]} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />
          <Area
            type="monotone"
            dataKey="avg_impact"
            stroke="#8b5cf6"
            fill="url(#sentimentGrad)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
