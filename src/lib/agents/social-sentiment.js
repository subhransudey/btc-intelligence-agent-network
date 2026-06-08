import { BaseAgent } from './base-agent.js';
import { insertRow, getLatestRows } from '../database/index.js';
import { getLatestSocialSentiment, getRecentNews } from '../database/queries.js';
import { coinGeckoFetch } from '../utils/api-client.js';
import { nowISO, clamp } from '../utils/helpers.js';
import vader from 'vader-sentiment';

/**
 * Agent 3: Social Sentiment
 * Aggregates social media sentiment from CoinGecko community data and
 * recent news headlines. Tracks trending keywords, sentiment distribution,
 * and detects unusual shifts in market mood.
 */
export class SocialSentimentAgent extends BaseAgent {
  constructor() {
    super('social-sentiment');
    this.stopWords = new Set([
      'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
      'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
      'should', 'may', 'might', 'can', 'shall', 'to', 'of', 'in', 'for',
      'on', 'with', 'at', 'by', 'from', 'as', 'into', 'through', 'during',
      'before', 'after', 'above', 'below', 'between', 'out', 'off', 'over',
      'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when',
      'where', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more',
      'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
      'same', 'so', 'than', 'too', 'very', 'just', 'but', 'and', 'or',
      'if', 'it', 'its', 'this', 'that', 'these', 'those', 'he', 'she',
      'they', 'we', 'you', 'i', 'me', 'him', 'her', 'us', 'them', 'my',
      'your', 'his', 'our', 'their', 'what', 'which', 'who', 'whom',
      'up', 'about', 'also', 'new', 'says', 'said', 'get', 'gets',
    ]);
  }

  /**
   * Execute: gather social sentiment data from CoinGecko + news headlines.
   */
  async execute() {
    console.log(`[${this.name}] Gathering social sentiment data...`);

    // Fetch CoinGecko community data
    let communityData = null;
    try {
      const coinData = await coinGeckoFetch('/coins/bitcoin', {
        localization: 'false',
        tickers: 'false',
        market_data: 'false',
        community_data: 'true',
        developer_data: 'false',
        sparkline: 'false',
      });
      communityData = coinData.community_data || null;
      console.log(`[${this.name}] CoinGecko community data fetched successfully`);
    } catch (error) {
      console.warn(`[${this.name}] CoinGecko community data unavailable: ${error.message}`);
    }

    // Get recent news headlines for sentiment analysis
    const recentArticles = getRecentNews(50);
    console.log(`[${this.name}] Analyzing ${recentArticles.length} recent headlines`);

    // Run VADER sentiment on all headlines
    const sentimentResults = this.analyzeBatchSentiment(recentArticles);

    // Extract trending keywords from headlines
    const trendingKeywords = this.extractTrendingKeywords(recentArticles);

    // Get previous social sentiment record for shift detection
    const previousRecord = getLatestSocialSentiment();

    // Detect sentiment shifts and unusual activity
    const sentimentShift = this.detectSentimentShift(sentimentResults, previousRecord);
    const unusualActivity = this.detectUnusualActivity(sentimentResults, previousRecord, communityData);

    // Compute overall sentiment score (-100 to +100)
    const sentimentScore = this.calculateSentimentScore(sentimentResults, communityData);

    return {
      positive_pct: sentimentResults.positivePct,
      negative_pct: sentimentResults.negativePct,
      neutral_pct: sentimentResults.neutralPct,
      trending_keywords: JSON.stringify(trendingKeywords),
      sentiment_score: Math.round(sentimentScore * 10) / 10,
      data_source: communityData ? 'coingecko+news' : 'news',
      unusual_activity: unusualActivity ? 1 : 0,
      recorded_at: nowISO(),
    };
  }

  /**
   * Analyze batch of articles with VADER and return sentiment distribution.
   */
  analyzeBatchSentiment(articles) {
    if (!articles || articles.length === 0) {
      return { positivePct: 33.3, negativePct: 33.3, neutralPct: 33.4, avgCompound: 0, compounds: [] };
    }

    let bullishCount = 0;
    let bearishCount = 0;
    let neutralCount = 0;
    const compounds = [];

    for (const article of articles) {
      const text = `${article.headline || ''} ${article.summary || ''}`.trim();
      if (!text) {
        neutralCount++;
        compounds.push(0);
        continue;
      }

      try {
        const scores = vader.SentimentIntensityAnalyzer.polarity_scores(text);
        compounds.push(scores.compound);

        if (scores.compound > 0.15) {
          bullishCount++;
        } else if (scores.compound < -0.15) {
          bearishCount++;
        } else {
          neutralCount++;
        }
      } catch (error) {
        neutralCount++;
        compounds.push(0);
      }
    }

    const total = articles.length;
    const positivePct = Math.round((bullishCount / total) * 1000) / 10;
    const negativePct = Math.round((bearishCount / total) * 1000) / 10;
    const neutralPct = Math.round((100 - positivePct - negativePct) * 10) / 10;
    const avgCompound = compounds.reduce((sum, c) => sum + c, 0) / compounds.length;

    console.log(`[${this.name}] Sentiment distribution: ${positivePct}% positive, ${negativePct}% negative, ${neutralPct}% neutral`);

    return { positivePct, negativePct, neutralPct, avgCompound, compounds };
  }

  /**
   * Extract trending keywords from recent headlines using word frequency analysis.
   * Filters out common stop words.
   */
  extractTrendingKeywords(articles) {
    const wordFreq = {};

    for (const article of articles) {
      const text = (article.headline || '').toLowerCase();
      const words = text.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/);

      for (const word of words) {
        if (word.length < 3) continue;
        if (this.stopWords.has(word)) continue;
        wordFreq[word] = (wordFreq[word] || 0) + 1;
      }
    }

    // Sort by frequency and take top 10
    const sorted = Object.entries(wordFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({ word, count }));

    console.log(`[${this.name}] Top trending keywords:`, sorted.map(k => k.word).join(', '));
    return sorted;
  }

  /**
   * Detect significant sentiment shifts compared to previous reading.
   */
  detectSentimentShift(currentSentiment, previousRecord) {
    if (!previousRecord) return null;

    const prevPositive = previousRecord.positive_pct || 0;
    const currPositive = currentSentiment.positivePct || 0;
    const shift = currPositive - prevPositive;

    if (Math.abs(shift) > 15) {
      const direction = shift > 0 ? 'positive' : 'negative';
      console.log(`[${this.name}] Significant sentiment shift detected: ${direction} (${shift.toFixed(1)}%)`);
      return { direction, magnitude: Math.abs(shift) };
    }

    return null;
  }

  /**
   * Detect unusual activity if sentiment distribution changes > 20%.
   */
  detectUnusualActivity(currentSentiment, previousRecord, communityData) {
    if (!previousRecord) return false;

    const positiveChange = Math.abs(currentSentiment.positivePct - (previousRecord.positive_pct || 0));
    const negativeChange = Math.abs(currentSentiment.negativePct - (previousRecord.negative_pct || 0));
    const scoreChange = Math.abs(currentSentiment.avgCompound * 100 - (previousRecord.sentiment_score || 0));

    const isUnusual = positiveChange > 20 || negativeChange > 20 || scoreChange > 30;

    if (isUnusual) {
      console.log(`[${this.name}] Unusual social activity detected! Positive change: ${positiveChange.toFixed(1)}%, Negative change: ${negativeChange.toFixed(1)}%`);
    }

    return isUnusual;
  }

  /**
   * Calculate overall sentiment score (-100 to +100).
   */
  calculateSentimentScore(sentimentResults, communityData) {
    // Base score from VADER average compound (-1 to +1) → (-100 to +100)
    let score = sentimentResults.avgCompound * 100;

    // If we have community data, adjust slightly based on engagement levels
    if (communityData) {
      const redditSubs = communityData.reddit_subscribers || 0;
      const twitterFollowers = communityData.twitter_followers || 0;

      // High engagement is a mild positive signal
      if (redditSubs > 5000000 || twitterFollowers > 5000000) {
        score += 2; // Very slight nudge
      }
    }

    return clamp(score, -100, 100);
  }

  /**
   * Store social sentiment record.
   */
  async store(data) {
    if (!data) {
      console.log(`[${this.name}] No social sentiment data to store`);
      return 0;
    }

    try {
      insertRow('social_sentiment', data);
      console.log(`[${this.name}] Stored social sentiment record (score: ${data.sentiment_score})`);
      return 1;
    } catch (error) {
      console.error(`[${this.name}] Failed to store social sentiment: ${error.message}`);
      return 0;
    }
  }
}

export default SocialSentimentAgent;
