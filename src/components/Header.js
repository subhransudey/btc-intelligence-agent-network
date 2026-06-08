'use client';
import { useState, useEffect } from 'react';

export default function Header({ price, priceChange }) {
  const [time, setTime] = useState('');

  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString('en-US', { hour12: false }));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const priceVal = price || 0;
  const changeVal = priceChange || 0;
  const isPositive = changeVal >= 0;

  return (
    <header className="dashboard-header">
      <div className="header-brand">
        <div className="header-logo">₿</div>
        <div>
          <div className="header-title">BTC Intelligence</div>
          <div className="header-subtitle">Agent Network • Live</div>
        </div>
      </div>

      <div className="header-right">
        <div className="header-price">
          <div className="header-price-value">
            ${priceVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className={`header-price-change ${isPositive ? 'text-green' : 'text-red'}`}>
            {isPositive ? '▲' : '▼'} {Math.abs(changeVal).toFixed(2)}%
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div className="header-time">{time}</div>
          <div className="header-status">
            <span className="status-dot running" />
            System Active
          </div>
        </div>
      </div>
    </header>
  );
}
