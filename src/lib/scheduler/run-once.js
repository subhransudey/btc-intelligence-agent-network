#!/usr/bin/env node

/**
 * run-once.js
 * Standalone script that runs all 10 agents once in sequence, then exits.
 * Useful for testing, manual data refresh, or cron-based invocation.
 *
 * Usage:  node src/lib/scheduler/run-once.js
 */

import { getDatabase, closeDatabase } from '../database/index.js';

// Agents 1–7
import { NewsScoutAgent } from '../agents/news-scout.js';
import { SentimentAnalystAgent } from '../agents/sentiment-analyst.js';
import { SocialSentimentAgent } from '../agents/social-sentiment.js';
import { ETFFlowAgent } from '../agents/etf-flow.js';
import { FearGreedAgent } from '../agents/fear-greed.js';
import { MacroAgent } from '../agents/macro-agent.js';
import { PriceActionAgent } from '../agents/price-action.js';

// Agents 8–10
import { SignalGeneratorAgent } from '../agents/signal-generator.js';
import { ReportWriterAgent } from '../agents/report-writer.js';
import { AlertAgent } from '../agents/alert-agent.js';

/**
 * Safely run a single agent — logs errors but never throws.
 */
async function safeRun(AgentClass) {
  const agent = new AgentClass();
  try {
    console.log(`\n${'─'.repeat(60)}`);
    const data = await agent.run();
    return { name: agent.name, status: 'ok', data };
  } catch (err) {
    console.error(`[run-once] ❌ ${agent.name} failed:`, err.message);
    return { name: agent.name, status: 'error', error: err.message };
  }
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║        BTC Intelligence — Run All Agents Once         ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log(`Started at: ${new Date().toISOString()}\n`);

  const startTime = Date.now();

  // Initialize database
  console.log('[run-once] Initializing database…');
  getDatabase();

  const results = [];

  // ---------- Data collection agents (sequential) ----------
  console.log('\n[run-once] === Phase 1: Data Collection ===');

  results.push(await safeRun(NewsScoutAgent));
  results.push(await safeRun(SentimentAnalystAgent));
  results.push(await safeRun(SocialSentimentAgent));
  results.push(await safeRun(PriceActionAgent));
  results.push(await safeRun(ETFFlowAgent));
  results.push(await safeRun(FearGreedAgent));
  results.push(await safeRun(MacroAgent));

  // ---------- Intelligence layer ----------
  console.log('\n[run-once] === Phase 2: Intelligence Layer ===');

  results.push(await safeRun(SignalGeneratorAgent));
  results.push(await safeRun(AlertAgent));

  // ---------- Report ----------
  console.log('\n[run-once] === Phase 3: Report Generation ===');

  results.push(await safeRun(ReportWriterAgent));

  // ---------- Summary ----------
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  const succeeded = results.filter(r => r.status === 'ok').length;
  const failed = results.filter(r => r.status === 'error').length;

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`[run-once] Complete: ${succeeded}/${results.length} succeeded, ${failed} failed, ${duration}s total`);
  console.log('');

  // Print table
  console.log('  Agent                   Status');
  console.log('  ' + '─'.repeat(40));
  for (const r of results) {
    const icon = r.status === 'ok' ? '✅' : '❌';
    const name = r.name.padEnd(24);
    const detail = r.status === 'error' ? ` — ${r.error}` : '';
    console.log(`  ${icon} ${name}${r.status}${detail}`);
  }
  console.log('');

  // Close database
  closeDatabase();

  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('[run-once] Fatal error:', err);
  process.exit(2);
});
