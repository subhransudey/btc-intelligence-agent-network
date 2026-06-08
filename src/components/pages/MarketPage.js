'use client';
import PriceChart from '@/components/PriceChart';
import FearGreedGauge from '@/components/FearGreedGauge';
import { useMemo } from 'react';

export default function MarketPage({ data }) {
  const { latestPrice, latestPriceAction, priceHistory, latestFearGreed } = data;

  const indicators = useMemo(() => {
    try {
      return typeof latestPriceAction?.indicators === 'string'
        ? JSON.parse(latestPriceAction.indicators) : latestPriceAction?.indicators || {};
    } catch { return {}; }
  }, [latestPriceAction?.indicators]);

  return (
    <>
      <div className="page-header">
        <div className="page-title">📈 Market & Price Action</div>
        <div className="page-subtitle">Technical analysis powered by RSI, MACD, Bollinger Bands, ATR, SMA</div>
      </div>
      <div className="page-body animate-in">
        <div className="metric-grid metric-grid-4 mb-md">
          <div className="metric-card">
            <div className="metric-label">BTC Price</div>
            <div className="metric-value" style={{color:(latestPrice?.change_24h||0)>=0?'var(--green)':'var(--red)'}}>
              ${(latestPrice?.price||0).toLocaleString('en-US',{maximumFractionDigits:2})}
            </div>
            <div className="metric-sub">{(latestPrice?.change_24h||0)>=0?'+':''}{(latestPrice?.change_24h||0).toFixed(2)}% (24h)</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Trend</div>
            <div className="metric-value" style={{fontSize:'1.2rem', textTransform:'capitalize'}}>{(latestPriceAction?.trend||'N/A').replace(/_/g,' ')}</div>
            <div className="metric-sub">SMA crossover based</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Momentum</div>
            <div className="metric-value" style={{fontSize:'1.2rem', textTransform:'capitalize'}}>{(latestPriceAction?.momentum||'N/A').replace(/_/g,' ')}</div>
            <div className="metric-sub">RSI based</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Volatility</div>
            <div className="metric-value" style={{fontSize:'1.2rem', textTransform:'capitalize'}}>{(latestPriceAction?.volatility||'N/A').replace(/_/g,' ')}</div>
            <div className="metric-sub">ATR relative to price</div>
          </div>
        </div>

        <div className="mb-md">
          <PriceChart priceHistory={priceHistory||[]} priceAction={latestPriceAction} currentPrice={latestPrice} />
        </div>

        <div className="grid-2 mb-md">
          <FearGreedGauge data={latestFearGreed} />
          <div className="glass-card">
            <div className="card-title">Technical Indicators</div>
            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16}}>
              {[
                {label:'RSI (14)', value: indicators.rsi?.toFixed(1), good: indicators.rsi > 30 && indicators.rsi < 70},
                {label:'MACD', value: indicators.macd?.MACD?.toFixed(2), good: indicators.macd?.MACD > 0},
                {label:'MACD Signal', value: indicators.macd?.signal?.toFixed(2)},
                {label:'MACD Histogram', value: indicators.macd?.histogram?.toFixed(2), good: indicators.macd?.histogram > 0},
                {label:'Bollinger Upper', value: indicators.bollingerBands?.upper?.toFixed(0)},
                {label:'Bollinger Lower', value: indicators.bollingerBands?.lower?.toFixed(0)},
                {label:'ATR (14)', value: indicators.atr?.toFixed(2)},
                {label:'SMA 50', value: indicators.sma50?.toFixed(0)},
                {label:'SMA 200', value: indicators.sma200?.toFixed(0)},
                {label:'Volume 24h', value: latestPrice?.volume_24h ? `$${(latestPrice.volume_24h/1e9).toFixed(1)}B` : 'N/A'},
              ].map(({label, value, good}) => (
                <div key={label} style={{padding:'10px 14px', background:'rgba(255,255,255,0.02)', borderRadius:'var(--radius-md)', border:'1px solid var(--border-subtle)'}}>
                  <div className="metric-label">{label}</div>
                  <div style={{fontFamily:'var(--font-mono)', fontSize:'1rem', fontWeight:600, color: good===true?'var(--green)':good===false?'var(--red)':'var(--text-primary)', marginTop:4}}>
                    {value || 'N/A'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
