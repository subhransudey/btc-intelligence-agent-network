'use client';
import AgentStatus from '@/components/AgentStatus';

export default function AgentsPage({ data }) {
  return (
    <>
      <div className="page-header">
        <div className="page-title">🤖 Agent Status</div>
        <div className="page-subtitle">10 autonomous agents — real-time execution monitoring</div>
      </div>
      <div className="page-body animate-in">
        <AgentStatus agents={data?.agentRuns || []} />
      </div>
    </>
  );
}
