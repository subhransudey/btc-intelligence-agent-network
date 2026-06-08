'use client';
import AlertFeed from '@/components/AlertFeed';

export default function AlertsPage({ data }) {
  return (
    <>
      <div className="page-header">
        <div className="page-title">🔔 Alerts</div>
        <div className="page-subtitle">Triggered when BTC Score &gt; 80 or &lt; 20, major ETF flows, breaking news, sentiment spikes</div>
      </div>
      <div className="page-body animate-in">
        <div className="metric-grid metric-grid-3 mb-md">
          <div className="metric-card">
            <div className="metric-label">Alerts (24h)</div>
            <div className="metric-value">{data?.alertCount || 0}</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">BTC Score</div>
            <div className="metric-value">{Math.round(data?.latestSignal?.btc_score || 50)}</div>
            <div className="metric-sub">Alert if &gt;80 or &lt;20</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Status</div>
            <div className="metric-value" style={{fontSize:'1.1rem', color:'var(--green)'}}>
              {data?.alertCount > 0 ? '⚠️ Active' : '✅ Clear'}
            </div>
          </div>
        </div>
        <AlertFeed alerts={data?.recentAlerts || []} />
      </div>
    </>
  );
}
