'use client';
import { useState } from 'react';

export default function ReportViewer({ report, reportHistory = [] }) {
  const [activeTab, setActiveTab] = useState('latest');

  const displayReport = report;

  if (!displayReport) {
    return (
      <div className="glass-card">
        <div className="card-title">Intelligence Reports</div>
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-text">No reports generated yet</div>
          <div className="empty-state-sub">Reports are generated at 08:00 and 20:00 UTC</div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-lg)' }}>
        <div className="card-title" style={{ marginBottom: 0 }}>Intelligence Reports</div>
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          {['latest', 'morning', 'evening'].map(tab => (
            <button
              key={tab}
              className={`report-tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
        <div>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{displayReport.title}</span>
          <span className="badge badge-info" style={{ marginLeft: 8 }}>{displayReport.report_type}</span>
        </div>
        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
          {displayReport.generated_at}
        </span>
      </div>

      <div
        className="report-content"
        dangerouslySetInnerHTML={{ __html: displayReport.content || '<p>Report content unavailable</p>' }}
      />

      {/* Report history */}
      {reportHistory.length > 1 && (
        <div style={{ marginTop: 'var(--space-lg)' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 'var(--space-sm)' }}>
            Previous Reports
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
            {reportHistory.slice(1, 5).map((r, i) => (
              <span key={r.id || i} className="badge badge-neutral" style={{ fontSize: '0.6rem' }}>
                {r.report_type} • {r.generated_at?.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
