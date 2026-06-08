'use client';
import ScoreGauge from '@/components/ScoreGauge';
import PriceChart from '@/components/PriceChart';
import FearGreedGauge from '@/components/FearGreedGauge';

export default function OverviewPage({ data }) {
  const { latestSignal, latestPrice, latestPriceAction, latestFearGreed, latestETF, latestSocial,
    sentimentAvg, newsCount, alertCount, agentRuns, priceHistory, recentNews } = data;

  const isUp = (latestPrice?.change_24h || 0) >= 0;
  const agentsOk = (agentRuns || []).filter(a => a.status === 'completed').length;
  const score = latestSignal?.btc_score ?? 50;

  return (
    <>
      <div className="page-header">
        <div className="page-title">Dashboard Overview</div>
        <div className="page-subtitle">Real-time Bitcoin market intelligence • Updated every 5 seconds</div>
      </div>
      <div className="page-body animate-in">
        {/* Metric cards */}
        <div className="metric-grid metric-grid-4 mb-md">
          <div className="metric-card">
            <div className="metric-label">💰 BTC Price</div>
            <div className="metric-value" style={{color: isUp ? 'var(--green)' : 'var(--red)'}}>
              ${(latestPrice?.price || 0).toLocaleString('en-US', {maximumFractionDigits: 0})}
            </div>
            <div className="metric-sub" style={{color: isUp ? 'var(--green)' : 'var(--red)'}}>
              {isUp ? '▲' : '▼'} {Math.abs(latestPrice?.change_24h || 0).toFixed(2)}% (24h)
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">⚡ BTC Score</div>
            <div className="metric-value">{Math.round(score)}</div>
            <div className="metric-sub">{latestSignal?.classification || 'N/A'}</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">😰 Fear & Greed</div>
            <div className="metric-value">{latestFearGreed?.value ?? 'N/A'}</div>
            <div className="metric-sub" style={{textTransform:'capitalize'}}>{latestFearGreed?.classification?.replace(/_/g,' ') || 'N/A'}</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">📰 News (24h)</div>
            <div className="metric-value">{newsCount}</div>
            <div className="metric-sub">{agentsOk} agents active</div>
          </div>
        </div>

        {/* Score + Price */}
        <div className="grid-1-2 mb-md">
          <ScoreGauge signal={latestSignal} />
          <PriceChart priceHistory={priceHistory || []} priceAction={latestPriceAction} currentPrice={latestPrice} />
        </div>

        {/* Fear/Greed + ETF + Sentiment summary */}
        <div className="grid-3 mb-md">
          <FearGreedGauge data={latestFearGreed} />
          <div className="glass-card">
            <div className="card-title">ETF Flow Signal</div>
            {latestETF ? (
              <div style={{textAlign:'center'}}>
                <div className="metric-value" style={{fontSize:'1.8rem', color: (latestETF.daily_flow||0)>=0 ? 'var(--green)' : 'var(--red)'}}>
                  {(latestETF.daily_flow||0)>=0 ? '+' : ''}{(latestETF.daily_flow||0).toFixed(1)}M
                </div>
                <div className="metric-sub">Daily Net Flow</div>
                <div style={{marginTop:16, display:'flex', justifyContent:'center', gap:20}}>
                  <div><div className="metric-label">Weekly</div><div style={{fontFamily:'var(--font-mono)', fontWeight:600, color:(latestETF.weekly_flow||0)>=0?'var(--green)':'var(--red)'}}>{(latestETF.weekly_flow||0)>=0?'+':''}{(latestETF.weekly_flow||0).toFixed(0)}M</div></div>
                  <div><div className="metric-label">Monthly</div><div style={{fontFamily:'var(--font-mono)', fontWeight:600, color:(latestETF.monthly_flow||0)>=0?'var(--green)':'var(--red)'}}>{(latestETF.monthly_flow||0)>=0?'+':''}{(latestETF.monthly_flow||0).toFixed(0)}M</div></div>
                </div>
                <div style={{marginTop:12}}><span className={`badge ${latestETF.etf_signal?.includes('inflow')?'badge-bullish':latestETF.etf_signal?.includes('outflow')?'badge-bearish':'badge-neutral'}`}>{(latestETF.etf_signal||'neutral').replace(/_/g,' ')}</span></div>
              </div>
            ) : <div className="empty-state"><div className="empty-state-icon">🏦</div><div className="empty-state-text">No ETF data yet</div></div>}
          </div>
          <div className="glass-card">
            <div className="card-title">Social Sentiment</div>
            {latestSocial ? (
              <div style={{textAlign:'center'}}>
                <div className="metric-value" style={{fontSize:'1.8rem', color: (latestSocial.sentiment_score||0)>0?'var(--green)':'var(--red)'}}>
                  {(latestSocial.sentiment_score||0)>0?'+':''}{(latestSocial.sentiment_score||0).toFixed(1)}
                </div>
                <div className="metric-sub">Sentiment Score</div>
                <div style={{marginTop:16, display:'flex', justifyContent:'center', gap:12, fontSize:'0.75rem'}}>
                  <span><span className="text-green">●</span> {(latestSocial.positive_pct||0).toFixed(0)}% Bull</span>
                  <span><span className="text-red">●</span> {(latestSocial.negative_pct||0).toFixed(0)}% Bear</span>
                  <span><span className="text-muted">●</span> {(latestSocial.neutral_pct||0).toFixed(0)}% Neutral</span>
                </div>
                {latestSocial.unusual_activity===1 && <div style={{marginTop:8}}><span className="badge badge-warning">⚡ Unusual Activity</span></div>}
              </div>
            ) : <div className="empty-state"><div className="empty-state-icon">💬</div><div className="empty-state-text">No social data yet</div></div>}
          </div>
        </div>

        {/* Latest news preview */}
        <div className="glass-card">
          <div className="card-title">Top Headlines</div>
          <div style={{display:'grid', gap: 4}}>
            {(recentNews || []).slice(0, 6).map((n, i) => (
              <div key={n.id||i} className="news-item" style={{padding: '10px 14px'}}>
                <div className="news-headline" style={{fontSize:'0.82rem'}}>{n.headline}</div>
                <div className="news-meta">
                  <span className="badge badge-source">{n.source}</span>
                  {n.sentiment && <span className={`badge ${n.sentiment==='bullish'?'badge-bullish':n.sentiment==='bearish'?'badge-bearish':'badge-neutral'}`}>{n.sentiment}</span>}
                  {n.category && <span className="badge badge-info">{n.category}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
