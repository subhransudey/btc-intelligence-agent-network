import { startAgentRun, completeAgentRun, failAgentRun } from '../database/queries.js';

/**
 * BaseAgent — Abstract base class for all intelligence agents.
 * Provides lifecycle management, error handling, and execution logging.
 */
export class BaseAgent {
  constructor(name) {
    this.name = name;
    this.runId = null;
  }

  /**
   * Main entry point — handles lifecycle:
   * init → execute → store → cleanup
   */
  async run() {
    this.runId = startAgentRun(this.name);
    const startTime = Date.now();
    
    try {
      console.log(`[${this.name}] Starting execution...`);
      
      const data = await this.execute();
      const recordCount = await this.store(data);
      
      const duration = Date.now() - startTime;
      completeAgentRun(this.runId, recordCount || 0);
      
      console.log(`[${this.name}] Completed in ${duration}ms — ${recordCount || 0} records`);
      return data;
    } catch (error) {
      const duration = Date.now() - startTime;
      failAgentRun(this.runId, error.message);
      console.error(`[${this.name}] Failed after ${duration}ms:`, error.message);
      throw error;
    }
  }

  /**
   * Execute the agent's core logic.
   * Must be overridden by subclasses.
   * @returns {Promise<any>} The data produced by the agent
   */
  async execute() {
    throw new Error(`${this.name}: execute() not implemented`);
  }

  /**
   * Store the agent's output in the shared memory (database).
   * Must be overridden by subclasses.
   * @param {any} data — The data returned by execute()
   * @returns {Promise<number>} Number of records stored
   */
  async store(data) {
    throw new Error(`${this.name}: store() not implemented`);
  }

  /**
   * Rate-limited fetch wrapper with retry logic.
   */
  async fetchWithRetry(url, options = {}, retries = 3) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            'User-Agent': 'BTCIntelligenceAgent/1.0',
            ...options.headers,
          },
          signal: AbortSignal.timeout(30000),
        });

        if (response.status === 429) {
          const retryAfter = response.headers.get('retry-after') || 60;
          console.warn(`[${this.name}] Rate limited. Waiting ${retryAfter}s...`);
          await this.sleep(parseInt(retryAfter) * 1000);
          continue;
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response;
      } catch (error) {
        if (attempt === retries) throw error;
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        console.warn(`[${this.name}] Attempt ${attempt} failed, retrying in ${delay}ms...`);
        await this.sleep(delay);
      }
    }
  }

  /**
   * Fetch JSON with retry.
   */
  async fetchJSON(url, options = {}) {
    const response = await this.fetchWithRetry(url, options);
    return response.json();
  }

  /**
   * Fetch text with retry.
   */
  async fetchText(url, options = {}) {
    const response = await this.fetchWithRetry(url, options);
    return response.text();
  }

  /**
   * Sleep helper.
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Create a simple hash for deduplication.
   */
  hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }
}

export default BaseAgent;
