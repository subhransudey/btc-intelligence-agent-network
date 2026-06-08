'use client';
import { useMemo } from 'react';

function getScoreColor(score) {
  if (score <= 30) return '#ef4444';
  if (score <= 50) return '#f97316';
  if (score <= 70) return '#eab308';
  if (score <= 85) return '#22c55e';
  return '#06b6d4';
}

function getClassification(score) {
  if (score <= 30) return 'Strong Bearish';
  if (score <= 50) return 'Bearish';
  if (score <= 70) return 'Neutral';
  if (score <= 85) return 'Bullish';
  return 'Strong Bullish';
}

export default function ScoreGauge({ signal }) {
  const score = signal?.btc_score ?? 50;
  const confidence = signal?.confidence ?? 0;
  const classification = signal?.classification || getClassification(score);
  const color = getScoreColor(score);

  const components = useMemo(() => {
    try {
      return typeof signal?.component_scores === 'string'
        ? JSON.parse(signal.component_scores)
        : signal?.component_scores || {};
    } catch { return {}; }
  }, [signal?.component_scores]);

  // SVG arc parameters
  const size = 180;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius; // semi-circle
  const progress = (score / 100) * circumference;

  return (
    <div className="glass-card" style={{ textAlign: 'center' }}>
      <div className="card-title">BTC Intelligence Score</div>

      <svg width={size} height={size / 2 + 30} viewBox={`0 0 ${size} ${size / 2 + 30}`} style={{ margin: '0 auto', display: 'block' }}>
        <defs>
          <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="25%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="75%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>

        {/* Background arc */}
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Progress arc */}
        <path
          d={`M ${strokeWidth / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2}`}
          fill="none"
          stroke="url(#scoreGradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={circumference - progress}
          style={{ transition: 'stroke-dashoffset 1s ease-out' }}
        />

        {/* Score text */}
        <text x={size / 2} y={size / 2 - 10} textAnchor="middle" fill={color} fontSize="36" fontWeight="800" fontFamily="var(--font-mono)">
          {Math.round(score)}
        </text>
        <text x={size / 2} y={size / 2 + 14} textAnchor="middle" fill="var(--text-secondary)" fontSize="11" fontWeight="600">
          {classification}
        </text>
        <text x={size / 2} y={size / 2 + 30} textAnchor="middle" fill="var(--text-muted)" fontSize="9">
          Confidence: {Math.round(confidence)}%
        </text>
      </svg>

      {/* Component scores */}
      {Object.keys(components).length > 0 && (
        <div style={{ marginTop: 'var(--space-lg)' }}>
          {Object.entries(components).map(([key, val]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.7rem' }}>
              <span style={{ width: 70, textAlign: 'right', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                {key.replace(/_/g, ' ')}
              </span>
              <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  width: `${Math.min(100, Math.max(0, typeof val === 'number' ? val : 0))}%`,
                  height: '100%',
                  background: `linear-gradient(90deg, ${color}, ${color}aa)`,
                  borderRadius: 2,
                  transition: 'width 0.8s ease',
                }} />
              </div>
              <span style={{ width: 28, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', fontSize: '0.65rem' }}>
                {typeof val === 'number' ? Math.round(val) : 0}
              </span>
            </div>
          ))}
        </div>
      )}

      {!signal && (
        <div className="empty-state" style={{ padding: '12px' }}>
          <div className="empty-state-text">Awaiting first signal...</div>
          <div className="empty-state-sub">Agents are collecting data</div>
        </div>
      )}
    </div>
  );
}
