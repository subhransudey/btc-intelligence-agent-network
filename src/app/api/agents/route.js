import { getLatestAgentRuns, getAgentRunHistory } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const latest = getLatestAgentRuns();
    const history = getAgentRunHistory(50);
    return Response.json({ latest, history });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { agent } = body;

    // Dynamic import to avoid circular deps at startup
    const agentMap = {
      'news-scout': () => import('@/lib/agents/news-scout.js'),
      'sentiment-analyst': () => import('@/lib/agents/sentiment-analyst.js'),
      'social-sentiment': () => import('@/lib/agents/social-sentiment.js'),
      'etf-flow': () => import('@/lib/agents/etf-flow.js'),
      'fear-greed': () => import('@/lib/agents/fear-greed.js'),
      'macro-agent': () => import('@/lib/agents/macro-agent.js'),
      'price-action': () => import('@/lib/agents/price-action.js'),
      'signal-generator': () => import('@/lib/agents/signal-generator.js'),
      'report-writer': () => import('@/lib/agents/report-writer.js'),
      'alert-agent': () => import('@/lib/agents/alert-agent.js'),
    };

    if (agent === 'all') {
      const results = [];
      for (const [name, loader] of Object.entries(agentMap)) {
        try {
          const mod = await loader();
          const AgentClass = mod.default;
          const instance = new AgentClass();
          await instance.run();
          results.push({ agent: name, status: 'completed' });
        } catch (e) {
          results.push({ agent: name, status: 'failed', error: e.message });
        }
      }
      return Response.json({ results });
    }

    if (!agentMap[agent]) {
      return Response.json({ error: `Unknown agent: ${agent}` }, { status: 400 });
    }

    const mod = await agentMap[agent]();
    const AgentClass = mod.default;
    const instance = new AgentClass();
    const result = await instance.run();
    return Response.json({ agent, status: 'completed', result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
