'use client';

export default function FearGreedGauge({ data }) {
  const value = data?.value ?? 50;
  const classification = data?.classification || 'neutral';
  const trend = data?.trend || 'stable';
  const mood = data?.market_mood || '';

  // SVG semi-circle gauge
  const size = 200;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius;

  // Needle angle: 0 = far left (fear), 180 = far right (greed)
  const needleAngle = (value / 100) * 180;
  const needleRad = ((180 - needleAngle) * Math.PI) / 180;
  const needleLength = radius - 20;
  const cx = size / 2;
  const cy = size / 2;
  const needleX = cx + needleLength * Math.cos(needleRad);
  const needleY = cy - needleLength * Math.sin(needleRad);

  const trendIcon = trend === 'rising' ? '▲' : trend === 'falling' ? '▼' : '●';
  const trendColor = trend === 'rising' ? 'var(--green)' : trend === 'falling' ? 'var(--red)' : 'var(--text-muted)';

  function getColor(v) {
    if (v <= 25) return '#ef4444';
    if (v <= 45) return '#f97316';
    if (v <= 55) return '#eab308';
    if (v <= 75) return '#22c55e';
    return '#06b6d4';
  }

  return (
    <div className="glass-card" style={{ textAlign: 'center' }}>
      <div className="card-title">Fear & Greed Index</div>

      <svg width={size} height={size / 2 + 40} viewBox={`0 0 ${size} ${size / 2 + 40}`} style={{ display: 'block', margin: '0 auto' }}>
        <defs>
          <linearGradient id="fgGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="25%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="75%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>

        {/* Background arc */}
        <path
          d={`M ${strokeWidth / 2} ${cy} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${cy}`}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Gradient arc */}
        <path
          d={`M ${strokeWidth / 2} ${cy} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${cy}`}
          fill="none"
          stroke="url(#fgGradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={0.8}
        />

        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleX}
          y2={needleY}
          stroke={getColor(value)}
          strokeWidth={2.5}
          strokeLinecap="round"
          style={{ transition: 'all 0.8s ease-out' }}
        />
        <circle cx={cx} cy={cy} r={5} fill={getColor(value)} />

        {/* Value */}
        <text x={cx} y={cy + 28} textAnchor="middle" fill={getColor(value)} fontSize="28" fontWeight="800" fontFamily="var(--font-mono)">
          {value}
        </text>

        {/* Labels */}
        <text x={strokeWidth} y={cy + 18} textAnchor="start" fill="var(--text-dim)" fontSize="8">Fear</text>
        <text x={size - strokeWidth} y={cy + 18} textAnchor="end" fill="var(--text-dim)" fontSize="8">Greed</text>
      </svg>

      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: getColor(value), textTransform: 'capitalize' }}>
        {classification.replace(/_/g, ' ')}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 'var(--space-sm)', fontSize: '0.72rem' }}>
        <span style={{ color: trendColor }}>{trendIcon}</span>
        <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{trend}</span>
        {data?.regime_change === 1 && <span className="badge badge-warning">Regime Change</span>}
      </div>

      {mood && (
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 'var(--space-xs)' }}>
          {mood}
        </div>
      )}
    </div>
  );
}
