'use client';
import { useState } from 'react';
import { DataProvider, useData } from '@/components/DataProvider';
import Sidebar from '@/components/Sidebar';
import OverviewPage from '@/components/pages/OverviewPage';
import NewsPage from '@/components/pages/NewsPage';
import SentimentPage from '@/components/pages/SentimentPage';
import MarketPage from '@/components/pages/MarketPage';
import ETFPage from '@/components/pages/ETFPage';
import MacroPage from '@/components/pages/MacroPage';
import ReportsPage from '@/components/pages/ReportsPage';
import AgentsPage from '@/components/pages/AgentsPage';
import AlertsPage from '@/components/pages/AlertsPage';

function AppShell() {
  const { data, loading } = useData();
  const [activePage, setActivePage] = useState('/');

  const price = data?.latestPrice?.price || 0;
  const change = data?.latestPrice?.change_24h || 0;

  const renderPage = () => {
    if (loading || !data) {
      return (
        <div className="page-body">
          <div className="metric-grid metric-grid-4 mb-md">
            {[1,2,3,4].map(i => <div key={i} className="metric-card"><div className="skeleton skeleton-block" style={{height:80}} /></div>)}
          </div>
          <div className="grid-2">
            <div className="glass-card"><div className="skeleton skeleton-block" /></div>
            <div className="glass-card"><div className="skeleton skeleton-block" /></div>
          </div>
        </div>
      );
    }

    switch (activePage) {
      case '/': return <OverviewPage data={data} />;
      case '/news': return <NewsPage data={data} />;
      case '/sentiment': return <SentimentPage data={data} />;
      case '/market': return <MarketPage data={data} />;
      case '/etf': return <ETFPage data={data} />;
      case '/macro': return <MacroPage data={data} />;
      case '/reports': return <ReportsPage data={data} />;
      case '/agents': return <AgentsPage data={data} />;
      case '/alerts': return <AlertsPage data={data} />;
      default: return <OverviewPage data={data} />;
    }
  };

  return (
    <div className="app-layout">
      <SidebarWithNav price={price} change={change} activePage={activePage} onNavigate={setActivePage} />
      <main className="main-content">
        {renderPage()}
      </main>
    </div>
  );
}

function SidebarWithNav({ price, change, activePage, onNavigate }) {
  const NAV = [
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
    { path: '/agents', icon: '🤖', label: 'Agents' },
    { path: '/alerts', icon: '🔔', label: 'Alerts' },
  ];

  const isUp = (change || 0) >= 0;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">₿</div>
        <div>
          <div className="sidebar-title">BTC Intelligence</div>
          <div className="sidebar-subtitle">Agent Network</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {NAV.map((item, i) => {
          if (item.section) return <div key={i} className="sidebar-section"><div className="sidebar-section-label">{item.section}</div></div>;
          return (
            <button key={item.path} className={`nav-link ${activePage === item.path ? 'active' : ''}`} onClick={() => onNavigate(item.path)}>
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="sidebar-footer">
        <div>
          <div className="sidebar-price">${(price || 0).toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
          <div className={`sidebar-change ${isUp ? 'text-green' : 'text-red'}`}>
            {isUp ? '▲' : '▼'} {Math.abs(change || 0).toFixed(2)}%
          </div>
        </div>
        <span className="status-dot running" style={{marginLeft:'auto'}} />
      </div>
    </aside>
  );
}

export default function Home() {
  return (
    <DataProvider>
      <AppShell />
    </DataProvider>
  );
}
