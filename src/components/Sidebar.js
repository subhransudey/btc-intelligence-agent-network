'use client';
import { usePathname, useRouter } from 'next/navigation';

const NAV_ITEMS = [
  { section: 'Overview' },
  { path: '/', icon: '⚡', label: 'Dashboard' },
  { section: 'Intelligence' },
  { path: '/news', icon: '📰', label: 'News Feed' },
  { path: '/sentiment', icon: '🧠', label: 'Sentiment' },
  { path: '/market', icon: '📈', label: 'Market & Price' },
  { section: 'Data Sources' },
  { path: '/etf', icon: '🏦', label: 'ETF Flows' },
  { path: '/macro', icon: '🏛️', label: 'Macro Events' },
  { section: 'System' },
  { path: '/reports', icon: '📋', label: 'Reports' },
  { path: '/agents', icon: '🤖', label: 'Agent Status' },
  { path: '/alerts', icon: '🔔', label: 'Alerts' },
];

export default function Sidebar({ price, priceChange }) {
  const pathname = usePathname();
  const router = useRouter();

  const priceVal = price || 0;
  const changeVal = priceChange || 0;
  const isUp = changeVal >= 0;

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-logo">₿</div>
        <div>
          <div className="sidebar-title">BTC Intelligence</div>
          <div className="sidebar-subtitle">Agent Network</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item, i) => {
          if (item.section) {
            return (
              <div key={i} className="sidebar-section">
                <div className="sidebar-section-label">{item.section}</div>
              </div>
            );
          }
          const isActive = pathname === item.path;
          return (
            <button
              key={item.path}
              className={`nav-link ${isActive ? 'active' : ''}`}
              onClick={() => router.push(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer with price */}
      <div className="sidebar-footer">
        <div>
          <div className="sidebar-price">
            ${priceVal.toLocaleString('en-US', { minimumFractionDigits: 0 })}
          </div>
          <div className={`sidebar-change ${isUp ? 'text-green' : 'text-red'}`}>
            {isUp ? '▲' : '▼'} {Math.abs(changeVal).toFixed(2)}%
          </div>
        </div>
        <span className="status-dot running" style={{ marginLeft: 'auto' }} />
      </div>
    </aside>
  );
}
