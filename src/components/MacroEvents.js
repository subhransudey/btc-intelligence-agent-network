'use client';

function getRiskColor(score) {
  if (score >= 8) return 'var(--red)';
  if (score >= 6) return 'var(--orange)';
  if (score >= 4) return 'var(--yellow)';
  return 'var(--green)';
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const now = new Date();
  const date = new Date(dateStr.includes('T') ? dateStr : dateStr + 'Z');
  const seconds = Math.floor((now - date) / 1000);
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function MacroEvents({ events = [] }) {
  if (!events || events.length === 0) {
    return (
      <div className="glass-card">
        <div className="card-title">Macro Events</div>
        <div className="empty-state">
          <div className="empty-state-icon">🏛️</div>
          <div className="empty-state-text">No macro events yet</div>
          <div className="empty-state-sub">Macro agent runs hourly</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title">Macro Events</div>
      <div className="scroll-container" style={{ maxHeight: 340 }}>
        {events.map((event, i) => (
          <div key={event.id || i} className="macro-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {event.event_name}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 3 }}>
                  <span className="badge badge-info">{event.event_type}</span>
                  {event.value && (
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {event.value}
                    </span>
                  )}
                </div>
              </div>
              <span style={{ fontSize: '0.6rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                {timeAgo(event.recorded_at)}
              </span>
            </div>
            {event.summary && (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.4 }}>
                {event.summary}
              </div>
            )}
            <div className="risk-bar">
              <div
                className="risk-bar-fill"
                style={{
                  width: `${((event.risk_score || 5) / 10) * 100}%`,
                  background: getRiskColor(event.risk_score || 5),
                }}
              />
            </div>
            <div style={{ fontSize: '0.6rem', color: 'var(--text-dim)', marginTop: 2 }}>
              Risk: {(event.risk_score || 5).toFixed(1)}/10
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
