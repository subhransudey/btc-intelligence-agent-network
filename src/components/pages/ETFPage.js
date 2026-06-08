'use client';
import ETFFlowChart from '@/components/ETFFlowChart';

export default function ETFPage({ data }) {
  const { latestETF, etfHistory } = data;

  return (
    <>
      <div className="page-header">
        <div className="page-title">🏦 ETF Flows</div>
        <div className="page-subtitle">Bitcoin ETF flow tracking — BlackRock, Fidelity, Ark, Grayscale</div>
      </div>
      <div className="page-body animate-in">
        <div className="metric-grid metric-grid-4 mb-md">
          <div className="metric-card">
            <div className="metric-label">Daily Flow</div>
            <div className="metric-value" style={{color:(latestETF?.daily_flow||0)>=0?'var(--green)':'var(--red)'}}>
              {(latestETF?.daily_flow||0)>=0?'+':''}{(latestETF?.daily_flow||0).toFixed(1)}M
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Weekly Flow</div>
            <div className="metric-value" style={{color:(latestETF?.weekly_flow||0)>=0?'var(--green)':'var(--red)'}}>
              {(latestETF?.weekly_flow||0)>=0?'+':''}{(latestETF?.weekly_flow||0).toFixed(0)}M
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Monthly Flow</div>
            <div className="metric-value" style={{color:(latestETF?.monthly_flow||0)>=0?'var(--green)':'var(--red)'}}>
              {(latestETF?.monthly_flow||0)>=0?'+':''}{(latestETF?.monthly_flow||0).toFixed(0)}M
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Signal</div>
            <div style={{marginTop:8}}><span className={`badge ${latestETF?.etf_signal?.includes('inflow')?'badge-bullish':latestETF?.etf_signal?.includes('outflow')?'badge-bearish':'badge-neutral'}`} style={{fontSize:'0.75rem',padding:'4px 12px'}}>
              {(latestETF?.etf_signal||'neutral').replace(/_/g,' ')}
            </span></div>
          </div>
        </div>
        <ETFFlowChart etfSummary={latestETF} />

        {/* ETF history */}
        {etfHistory && etfHistory.length > 1 && (
          <div className="glass-card mt-md">
            <div className="card-title">Flow History</div>
            <div className="scroll-container" style={{maxHeight:300}}>
              <table style={{width:'100%',borderCollapse:'collapse',fontSize:'0.75rem'}}>
                <thead><tr style={{borderBottom:'1px solid var(--border-subtle)'}}>
                  <th style={{textAlign:'left',padding:8,color:'var(--text-muted)'}}>Date</th>
                  <th style={{textAlign:'right',padding:8,color:'var(--text-muted)'}}>Daily</th>
                  <th style={{textAlign:'right',padding:8,color:'var(--text-muted)'}}>Weekly</th>
                  <th style={{textAlign:'right',padding:8,color:'var(--text-muted)'}}>Signal</th>
                </tr></thead>
                <tbody>
                  {etfHistory.map((h,i)=>(
                    <tr key={h.id||i} style={{borderBottom:'1px solid var(--border-subtle)'}}>
                      <td style={{padding:8,fontFamily:'var(--font-mono)',fontSize:'0.7rem'}}>{h.recorded_at?.split(' ')[0]}</td>
                      <td style={{textAlign:'right',padding:8,fontFamily:'var(--font-mono)',color:(h.daily_flow||0)>=0?'var(--green)':'var(--red)'}}>{(h.daily_flow||0)>=0?'+':''}{(h.daily_flow||0).toFixed(1)}M</td>
                      <td style={{textAlign:'right',padding:8,fontFamily:'var(--font-mono)',color:(h.weekly_flow||0)>=0?'var(--green)':'var(--red)'}}>{(h.weekly_flow||0)>=0?'+':''}{(h.weekly_flow||0).toFixed(0)}M</td>
                      <td style={{textAlign:'right',padding:8}}><span className={`badge ${h.etf_signal?.includes('inflow')?'badge-bullish':h.etf_signal?.includes('outflow')?'badge-bearish':'badge-neutral'}`}>{(h.etf_signal||'').replace(/_/g,' ')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
