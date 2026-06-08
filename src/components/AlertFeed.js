'use client';

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const now = new Date();
  const date = new Date(dateStr.includes('T') ? dateStr : dateStr + 'Z');
  const seconds = Math.floor((now - date) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function AlertFeed({ alerts = [] }) {
  if (!alerts || alerts.length === 0) {
    return (
      <div className="glass-card">
        <div className="card-title">Alerts</div>
        <div className="empty-state">
          <div className="empty-state-icon">🔔</div>
          <div className="empty-state-text">No alerts triggered</div>
          <div className="empty-state-sub">Alerts fire on extreme conditions</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title">Alerts</div>
      <div className="scroll-container" style={{ maxHeight: 340 }}>
        {alerts.map((alert, i) => (
          <div key={alert.id || i} className={`alert-item ${alert.severity}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div className="alert-title">{alert.title}</div>
              <span className={`badge badge-${alert.severity}`}>{alert.severity}</span>
            </div>
            <div className="alert-message">{alert.message}</div>
            <div className="alert-meta">
              <span>{timeAgo(alert.created_at)}</span>
              <span>•</span>
              <span className="badge badge-info" style={{ fontSize: '0.55rem', padding: '1px 5px' }}>
                {alert.alert_type?.replace(/_/g, ' ')}
              </span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                {alert.delivered_telegram === 1 && <span title="Telegram">📱</span>}
                {alert.delivered_email === 1 && <span title="Email">📧</span>}
                {alert.delivered_push === 1 && <span title="Push">🔔</span>}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
