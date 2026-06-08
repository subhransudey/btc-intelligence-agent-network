'use client';
import NewsFeed from '@/components/NewsFeed';

export default function NewsPage({ data }) {
  const news = data?.recentNews || [];
  const sentimentAvg = data?.sentimentAvg;

  return (
    <>
      <div className="page-header">
        <div className="page-title">📰 News Feed</div>
        <div className="page-subtitle">{news.length} articles from CoinDesk, CoinTelegraph, The Block, Decrypt, Bitcoin Magazine</div>
      </div>
      <div className="page-body animate-in">
        <div className="metric-grid metric-grid-4 mb-md">
          <div className="metric-card"><div className="metric-label">Total Articles</div><div className="metric-value">{data?.newsCount || 0}</div><div className="metric-sub">Last 24 hours</div></div>
          <div className="metric-card"><div className="metric-label">Bullish</div><div className="metric-value text-green">{sentimentAvg?.bullish_count || 0}</div><div className="metric-sub">Positive sentiment</div></div>
          <div className="metric-card"><div className="metric-label">Bearish</div><div className="metric-value text-red">{sentimentAvg?.bearish_count || 0}</div><div className="metric-sub">Negative sentiment</div></div>
          <div className="metric-card"><div className="metric-label">Neutral</div><div className="metric-value">{sentimentAvg?.neutral_count || 0}</div><div className="metric-sub">No clear signal</div></div>
        </div>
        <NewsFeed news={news} />
      </div>
    </>
  );
}
