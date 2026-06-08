'use client';
import ReportViewer from '@/components/ReportViewer';
import { useState, useEffect } from 'react';

export default function ReportsPage({ data }) {
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetch('/api/reports').then(r => r.json()).then(d => {
      setReport(d.latest);
      setHistory(d.history || []);
    }).catch(() => {});
  }, []);

  return (
    <>
      <div className="page-header">
        <div className="page-title">📋 Intelligence Reports</div>
        <div className="page-subtitle">Morning and evening reports generated at 08:00 and 20:00 UTC</div>
      </div>
      <div className="page-body animate-in">
        <ReportViewer report={report} reportHistory={history} />
      </div>
    </>
  );
}
