'use client';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';
import { useMemo } from 'react';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="custom-tooltip">
      <div className="tooltip-label">{d.time}</div>
      <div className="tooltip-value">${d.price?.toLocaleString()}</div>
    </div>
  );
}

export default function PriceChart({ priceHistory = [], priceAction, currentPrice }) {
  const data = useMemo(() => {
    return [...(priceHistory || [])].reverse().map((p, i) => ({
      time: p.recorded_at ? p.recorded_at.split(' ')[1]?.slice(0, 5) || `${i}` : `${i}`,
      price: p.price || 0,
    }));
  }, [priceHistory]);

  const trend = priceAction?.trend || 'N/A';
  const momentum = priceAction?.momentum || 'N/A';
  const change24h = currentPrice?.change_24h || 0;
  const price = currentPrice?.price || 0;
  const isPositive = change24h >= 0;

  const supports = useMemo(() => {
    try {
      const s = typeof priceAction?.support_levels === 'string'
        ? JSON.parse(priceAction.support_levels) : priceAction?.support_levels || [];
      return s.slice(0, 2);
    } catch { return []; }
  }, [priceAction?.support_levels]);

  const resistances = useMemo(() => {
    try {
      const r = typeof priceAction?.resistance_levels === 'string'
        ? JSON.parse(priceAction.resistance_levels) : priceAction?.resistance_levels || [];
      return r.slice(0, 2);
    } catch { return []; }
  }, [priceAction?.resistance_levels]);

  const trendBadge = trend.includes('up') ? 'badge-bullish' : trend.includes('down') ? 'badge-bearish' : 'badge-neutral';

  return (
    <div className="glass-card">
      <div className="card-title" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 3, height: 14, background: 'var(--accent-gradient)', borderRadius: 999 }}></span>
          BTC Price Action
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <span className={`badge ${trendBadge}`}>{trend.replace(/_/g, ' ')}</span>
          <span className={`badge ${momentum === 'overbought' || momentum === 'bullish' ? 'badge-bullish' : momentum === 'oversold' || momentum === 'bearish' ? 'badge-bearish' : 'badge-neutral'}`}>
            {momentum}
          </span>
        </div>
      </div>

      {/* Price header */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 'var(--space-lg)' }}>
        <span style={{ fontSize: '1.8rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
          ${price.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </span>
        <span style={{ fontSize: '0.9rem', fontWeight: 600, fontFamily: 'var(--font-mono)', color: isPositive ? 'var(--green)' : 'var(--red)' }}>
          {isPositive ? '+' : ''}{change24h.toFixed(2)}%
        </span>
      </div>

      {/* Chart */}
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -10 }}>
            <defs>
              <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isPositive ? '#22c55e' : '#ef4444'} stopOpacity={0.25} />
                <stop offset="100%" stopColor={isPositive ? '#22c55e' : '#ef4444'} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 9 }} domain={['auto', 'auto']} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip content={<CustomTooltip />} />

            {supports.map((s, i) => (
              <ReferenceLine key={`s${i}`} y={s} stroke="#22c55e" strokeDasharray="4 4" strokeOpacity={0.5} />
            ))}
            {resistances.map((r, i) => (
              <ReferenceLine key={`r${i}`} y={r} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.5} />
            ))}

            <Area
              type="monotone"
              dataKey="price"
              stroke={isPositive ? '#22c55e' : '#ef4444'}
              fill="url(#priceGrad)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="empty-state">
          <div className="empty-state-icon">📈</div>
          <div className="empty-state-text">Waiting for price data...</div>
        </div>
      )}

      {/* Support / Resistance */}
      {(supports.length > 0 || resistances.length > 0) && (
        <div style={{ display: 'flex', gap: 'var(--space-xl)', marginTop: 'var(--space-md)', fontSize: '0.7rem' }}>
          {supports.length > 0 && (
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Support: </span>
              <span style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>
                {supports.map(s => `$${s.toLocaleString()}`).join(' / ')}
              </span>
            </div>
          )}
          {resistances.length > 0 && (
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Resistance: </span>
              <span style={{ color: 'var(--red)', fontFamily: 'var(--font-mono)' }}>
                {resistances.map(r => `$${r.toLocaleString()}`).join(' / ')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
