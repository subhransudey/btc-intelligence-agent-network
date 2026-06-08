'use client';

const AGENT_LABELS = {
  'NewsScout': '📰 News Scout',
  'SentimentAnalyst': '🧠 Sentiment',
  'SocialSentiment': '💬 Social',
  'ETFFlow': '🏦 ETF Flow',
  'FearGreed': '😰 Fear/Greed',
  'MacroAgent': '🏛️ Macro',
  'PriceAction': '📈 Price Action',
  'SignalGenerator': '⚡ Signal Gen',
  'ReportWriter': '📝 Report',
  'AlertAgent': '🚨 Alerts',
};

function timeAgo(dateStr) {
  if (!dateStr) return 'never';
  const now = new Date();
  const date = new Date(dateStr.includes('T') ? dateStr : dateStr + 'Z');
  const seconds = Math.floor((now - date) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function AgentStatus({ agents = [] }) {
  if (!agents || agents.length === 0) {
    return (
      <div className="glass-card">
        <div className="card-title">Agent Status</div>
        <div className="empty-state">
          <div className="empty-state-icon">🤖</div>
          <div className="empty-state-text">No agent runs yet</div>
          <div className="empty-state-sub">Agents will start automatically</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="card-title">Agent Status</div>
      <div className="scroll-container" style={{ maxHeight: 340 }}>
        <div style={{ display: 'grid', gap: 'var(--space-sm)' }}>
          {agents.map((agent, i) => {
            const label = AGENT_LABELS[agent.agent_name] || agent.agent_name;
            const isRunning = agent.status === 'running';
            const isFailed = agent.status === 'failed';

            return (
              <div key={agent.id || i} className="agent-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`status-dot ${agent.status}`} />
                    <span className="agent-name">{label}</span>
                  </div>
                  <span style={{
                    fontSize: '0.6rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: isRunning ? 'var(--yellow)' : isFailed ? 'var(--red)' : 'var(--green)',
                  }}>
                    {agent.status}
                  </span>
                </div>
                <div className="agent-meta">
                  {agent.duration_ms != null && agent.duration_ms > 0 && (
                    <span>{(agent.duration_ms / 1000).toFixed(1)}s</span>
                  )}
                  {agent.records_processed > 0 && (
                    <span> • {agent.records_processed} records</span>
                  )}
                  <span> • {timeAgo(agent.completed_at || agent.started_at)}</span>
                </div>
                {isFailed && agent.error_message && (
                  <div style={{ fontSize: '0.6rem', color: 'var(--red)', marginTop: 3, opacity: 0.8 }}>
                    {agent.error_message.substring(0, 80)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
