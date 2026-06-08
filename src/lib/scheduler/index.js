import cron from 'node-cron';
import { getDatabase } from '../database/index.js';

// ---- Import all agent classes ----
// Agents 1–7 (data collectors)
import { NewsScoutAgent } from '../agents/news-scout.js';
import { SentimentAnalystAgent } from '../agents/sentiment-analyst.js';
import { SocialSentimentAgent } from '../agents/social-sentiment.js';
import { ETFFlowAgent } from '../agents/etf-flow.js';
import { FearGreedAgent } from '../agents/fear-greed.js';
import { MacroAgent } from '../agents/macro-agent.js';
import { PriceActionAgent } from '../agents/price-action.js';

// Agents 8–10 (intelligence layer)
import { SignalGeneratorAgent } from '../agents/signal-generator.js';
import { ReportWriterAgent } from '../agents/report-writer.js';
import { AlertAgent } from '../agents/alert-agent.js';

/** Track active cron tasks so we can stop them cleanly */
const cronJobs = [];

/**
 * Safely run a single agent — never throws.
 * Returns the agent's data on success, null on failure.
 */
async function safeRun(AgentClass) {
  const agent = new AgentClass();
  try {
    const data = await agent.run();
    return data;
  } catch (err) {
    console.error(`[Scheduler] Agent ${agent.name} failed:`, err.message);
    return null;
  }
}

/**
 * Run a sequence of agent classes one after the other.
 */
async function runSequential(agentClasses) {
  const results = [];
  for (const Cls of agentClasses) {
    const data = await safeRun(Cls);
    results.push(data);
  }
  return results;
}

/**
 * Run the intelligence layer (signal + alert) after data agents finish.
 */
async function runIntelligenceLayer() {
  console.log('[Scheduler] Running intelligence layer…');
  await safeRun(SignalGeneratorAgent);
  await safeRun(AlertAgent);
}

/**
 * Run ALL agents once — used on startup and for testing.
 */
async function runAllAgents() {
  console.log('[Scheduler] ===== Running full agent sweep =====');
  const startTime = Date.now();

  // Data-collection group 1: high-frequency (news, sentiment, social, price)
  console.log('[Scheduler] Group 1: News → Sentiment → Social → Price');
  await runSequential([
    NewsScoutAgent,
    SentimentAnalystAgent,
    SocialSentimentAgent,
    PriceActionAgent,
  ]);

  // Data-collection group 2: lower-frequency (ETF, Fear & Greed, Macro)
  console.log('[Scheduler] Group 2: ETF → Fear & Greed → Macro');
  await runSequential([
    ETFFlowAgent,
    FearGreedAgent,
    MacroAgent,
  ]);

  // Intelligence layer
  await runIntelligenceLayer();

  // Report
  console.log('[Scheduler] Generating initial report…');
  await safeRun(ReportWriterAgent);

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[Scheduler] ===== Full sweep complete in ${duration}s =====`);
}

// ======================================================
// startScheduler
// ======================================================

export function startScheduler() {
  console.log('[Scheduler] Initializing…');

  // Ensure database is ready
  getDatabase();
  console.log('[Scheduler] Database initialized.');

  // ---- Every 15 minutes: high-frequency agents + intelligence ----
  const job15m = cron.schedule('*/15 * * * *', async () => {
    console.log(`[Scheduler] 15-min tick: ${new Date().toISOString()}`);
    await runSequential([
      NewsScoutAgent,
      SentimentAnalystAgent,
      SocialSentimentAgent,
      PriceActionAgent,
    ]);
    await runIntelligenceLayer();
  }, { scheduled: true });
  cronJobs.push(job15m);
  console.log('[Scheduler] Registered: Every 15 min → News, Sentiment, Social, Price + Signal + Alerts');

  // ---- Every hour: lower-frequency agents + intelligence ----
  const jobHourly = cron.schedule('0 * * * *', async () => {
    console.log(`[Scheduler] Hourly tick: ${new Date().toISOString()}`);
    await runSequential([
      ETFFlowAgent,
      FearGreedAgent,
      MacroAgent,
    ]);
    await runIntelligenceLayer();
  }, { scheduled: true });
  cronJobs.push(jobHourly);
  console.log('[Scheduler] Registered: Every hour → ETF, Fear & Greed, Macro + Signal + Alerts');

  // ---- Twice daily: reports at 08:00 and 20:00 UTC ----
  const jobReport = cron.schedule('0 8,20 * * *', async () => {
    console.log(`[Scheduler] Report tick: ${new Date().toISOString()}`);
    await safeRun(ReportWriterAgent);
  }, { scheduled: true });
  cronJobs.push(jobReport);
  console.log('[Scheduler] Registered: 08:00 & 20:00 UTC → Report Writer');

  // ---- Initial sweep on startup ----
  console.log('[Scheduler] Running initial full sweep…');
  runAllAgents().catch(err => {
    console.error('[Scheduler] Initial sweep error:', err.message);
  });

  console.log('[Scheduler] All cron jobs started. System running.');
}

// ======================================================
// stopScheduler
// ======================================================

export function stopScheduler() {
  console.log('[Scheduler] Stopping all cron jobs…');
  for (const job of cronJobs) {
    try {
      job.stop();
    } catch (err) {
      console.warn('[Scheduler] Error stopping job:', err.message);
    }
  }
  cronJobs.length = 0;
  console.log('[Scheduler] All jobs stopped.');
}

export { runAllAgents };
export default { startScheduler, stopScheduler, runAllAgents };
