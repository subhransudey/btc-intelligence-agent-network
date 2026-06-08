'use client';
import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="custom-tooltip">
      <div className="tooltip-label">{d.name}</div>
      <div className="tooltip-value" style={{ color: d.flow >= 0 ? '#22c55e' : '#ef4444' }}>
        ${Math.abs(d.flow).toFixed(1)}M {d.flow >= 0 ? 'inflow' : 'outflow'}
      </div>
    </div>
  );
}

export default function ETFFlowChart({ etfSummary }) {
  const fundData = useMemo(() => {
    if (!etfSummary?.by_fund) return [];
    try {
      const funds = typeof etfSummary.by_fund === 'string'
        ? JSON.parse(etfSummary.by_fund)
        : etfSummary.by_fund;
      return Object.entries(funds).map(([name, flow]) => ({
        name,
        flow: parseFloat(flow) || 0,
      })).sort((a, b) => Math.abs(b.flow) - Math.abs(a.flow));
    } catch { return []; }
  }, [etfSummary?.by_fund]);

  const signalBadge = etfSummary?.etf_signal || 'neutral';
  const signalClass = signalBadge.includes('inflow') ? 'badge-bullish' : signalBadge.includes('outflow') ? 'badge-bearish' : 'badge-neutral';

  if (!etfSummary) {
    return (
      <div className="glass-card">
        <div className="card-title">ETF Flows</div>
        <div className="empty-state">
          <div className="empty-state-icon">🏦</div>
          <div className="empty-state-text">No ETF flow data yet</div>
          <div className="empty-state-sub">ETF agent runs hourly</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 3, height: 14, background: 'var(--accent-gradient)', borderRadius: 999 }}></span>
          ETF Flows
        </span>
        <span className={`badge ${signalClass}`}>{signalBadge.replace(/_/g, ' ')}</span>
      </div>

      {/* Summary metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-md)', marginBottom: 'var(--space-lg)' }}>
        {[
          { label: 'Daily', value: etfSummary.daily_flow },
          { label: 'Weekly', value: etfSummary.weekly_flow },
          { label: 'Monthly', value: etfSummary.monthly_flow },
        ].map(({ label, value }) => (
          <div key={label} style={{ textAlign: 'center' }}>
            <div className="metric-label">{label}</div>
            <div className="metric-value" style={{ fontSize: '1.1rem', color: (value || 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
              {(value || 0) >= 0 ? '+' : ''}{((value || 0)).toFixed(1)}M
            </div>
          </div>
        ))}
      </div>

      {/* Bar chart */}
      {fundData.length > 0 && (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={fundData} margin={{ top: 5, right: 5, bottom: 5, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="flow" radius={[4, 4, 0, 0]}>
              {fundData.map((entry, index) => (
                <Cell key={index} fill={entry.flow >= 0 ? '#22c55e' : '#ef4444'} fillOpacity={0.8} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
