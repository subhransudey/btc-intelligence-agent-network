'use client';
import MacroEvents from '@/components/MacroEvents';

export default function MacroPage({ data }) {
  return (
    <>
      <div className="page-header">
        <div className="page-title">🏛️ Macro Events</div>
        <div className="page-subtitle">CPI, FOMC, Interest Rates, GDP, Unemployment — Impact on Bitcoin</div>
      </div>
      <div className="page-body animate-in">
        <MacroEvents events={data?.recentMacro || []} />
      </div>
    </>
  );
}
