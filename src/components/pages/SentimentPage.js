'use client';
import SentimentChart from '@/components/SentimentChart';
import SocialSentiment from '@/components/SocialSentiment';

export default function SentimentPage({ data }) {
  const { sentimentAvg, sentimentTimeline, latestSocial, recentSentiment } = data;
  const avgImpact = parseFloat(sentimentAvg?.avg_impact || 0);

  return (
    <>
      <div className="page-header">
        <div className="page-title">🧠 Sentiment Analysis</div>
        <div className="page-subtitle">VADER-powered sentiment analysis across all news sources</div>
      </div>
      <div className="page-body animate-in">
        <div className="metric-grid metric-grid-4 mb-md">
          <div className="metric-card">
            <div className="metric-label">Avg Impact Score</div>
            <div className="metric-value" style={{color: avgImpact>0?'var(--green)':'var(--red)'}}>
              {avgImpact>0?'+':''}{avgImpact.toFixed(1)}
            </div>
            <div className="metric-sub">Last 24 hours</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Articles Analyzed</div>
            <div className="metric-value">{sentimentAvg?.count || 0}</div>
            <div className="metric-sub">Sentiment scored</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Avg Confidence</div>
            <div className="metric-value">{parseFloat(sentimentAvg?.avg_confidence || 0).toFixed(0)}%</div>
            <div className="metric-sub">Signal strength</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Bull/Bear Ratio</div>
            <div className="metric-value">{sentimentAvg?.bullish_count || 0}/{sentimentAvg?.bearish_count || 0}</div>
            <div className="metric-sub">24h articles</div>
          </div>
        </div>

        <div className="grid-2 mb-md">
          <SentimentChart timeline={sentimentTimeline || []} />
          <SocialSentiment data={latestSocial} />
        </div>

        {/* Recent individual sentiment scores */}
        <div className="glass-card">
          <div className="card-title">Recent Sentiment Scores</div>
          <div className="scroll-container" style={{maxHeight:400}}>
            {(recentSentiment || []).map((s, i) => (
              <div key={s.id||i} style={{display:'flex', alignItems:'center', gap:12, padding:'10px 14px', borderBottom:'1px solid var(--border-subtle)'}}>
                <span className={`badge ${s.sentiment==='bullish'?'badge-bullish':s.sentiment==='bearish'?'badge-bearish':'badge-neutral'}`} style={{width:60, justifyContent:'center'}}>
                  {s.sentiment}
                </span>
                <div style={{flex:1}}>
                  <div style={{fontSize:'0.75rem', color:'var(--text-secondary)'}}>
                    Impact: <span style={{fontFamily:'var(--font-mono)', color: s.impact_score>0?'var(--green)':'var(--red)'}}>{s.impact_score>0?'+':''}{parseFloat(s.impact_score).toFixed(1)}</span>
                    <span className="text-muted"> • Confidence: {parseFloat(s.confidence).toFixed(0)}%</span>
                  </div>
                  {s.reasoning && <div style={{fontSize:'0.7rem', color:'var(--text-dim)', marginTop:2}}>{s.reasoning.substring(0,120)}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
