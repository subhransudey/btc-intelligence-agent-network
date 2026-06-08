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

export default function NewsFeed({ news = [] }) {
  if (!news || news.length === 0) {
    return (
      <div className="glass-card">
        <div className="card-title">Latest News</div>
        <div className="empty-state">
          <div className="empty-state-icon">📰</div>
          <div className="empty-state-text">No news yet</div>
          <div className="empty-state-sub">News Scout agent will fetch articles shortly</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title">Latest News</div>
      <div className="scroll-container">
        {news.map((item, i) => {
          const importance = item.importance_score || 5;
          const sentiment = item.sentiment;
          return (
            <div key={item.id || i} className="news-item">
              <div className="news-headline">{item.headline}</div>
              <div className="news-meta">
                <span className="badge badge-source">{item.source}</span>
                {item.category && (
                  <span className="badge badge-info">{item.category}</span>
                )}
                {sentiment && (
                  <span className={`badge ${sentiment === 'bullish' ? 'badge-bullish' : sentiment === 'bearish' ? 'badge-bearish' : 'badge-neutral'}`}>
                    {sentiment}
                  </span>
                )}
                <span className="importance-dots">
                  {Array.from({ length: 10 }, (_, j) => (
                    <span
                      key={j}
                      className={`importance-dot ${j < importance ? (importance >= 8 ? 'high' : 'active') : ''}`}
                    />
                  ))}
                </span>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-dim)', marginLeft: 'auto' }}>
                  {timeAgo(item.published_at || item.fetched_at)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
