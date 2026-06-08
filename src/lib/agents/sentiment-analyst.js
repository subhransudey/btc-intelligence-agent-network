import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import { getUnanalyzedNews } from '../database/queries.js';
import { nowISO } from '../utils/helpers.js';
import vader from 'vader-sentiment';

/**
 * Agent 2: Sentiment Analyst
 * Analyzes unprocessed news articles using VADER sentiment analysis.
 * Produces sentiment classification (bullish/bearish/neutral), confidence,
 * impact score, and a reasoning string for each article.
 */
export class SentimentAnalystAgent extends BaseAgent {
  constructor() {
    super('sentiment-analyst');
  }

  /**
   * Execute: fetch unanalyzed news, run VADER sentiment on each,
   * produce structured sentiment records.
   */
  async execute() {
    console.log(`[${this.name}] Fetching unanalyzed news articles...`);

    const articles = getUnanalyzedNews();
    console.log(`[${this.name}] Found ${articles.length} unanalyzed articles`);

    if (articles.length === 0) {
      return [];
    }

    const results = [];

    for (const article of articles) {
      try {
        const sentimentRecord = this.analyzeArticle(article);
        results.push(sentimentRecord);
      } catch (error) {
        console.error(`[${this.name}] Failed to analyze article ${article.id}: ${error.message}`);
      }
    }

    console.log(`[${this.name}] Analyzed ${results.length} articles`);
    return results;
  }

  /**
   * Analyze a single article using VADER sentiment.
   */
  analyzeArticle(article) {
    // Combine headline and summary for richer analysis
    const text = `${article.headline || ''} ${article.summary || ''}`.trim();

    if (!text) {
      return {
        article_id: article.id,
        sentiment: 'neutral',
        confidence: 0,
        impact_score: 0,
        reasoning: 'No text available for analysis',
        analyzed_at: nowISO(),
      };
    }

    // Run VADER sentiment analysis
    const scores = vader.SentimentIntensityAnalyzer.polarity_scores(text);

    // Map compound score to sentiment label
    const sentiment = this.classifySentiment(scores.compound);

    // Confidence: absolute value of compound normalized to 0-100
    const confidence = Math.round(Math.abs(scores.compound) * 100);

    // Impact score: compound * importance_score * 10, clamped to [-100, +100]
    const importanceScore = article.importance_score || 5;
    const rawImpact = scores.compound * importanceScore * 10;
    const impactScore = Math.round(Math.max(-100, Math.min(100, rawImpact)) * 10) / 10;

    // Generate human-readable reasoning
    const reasoning = this.generateReasoning(article, scores, sentiment, importanceScore);

    return {
      article_id: article.id,
      sentiment,
      confidence,
      impact_score: impactScore,
      reasoning,
      analyzed_at: nowISO(),
    };
  }

  /**
   * Classify compound score into bullish/bearish/neutral.
   */
  classifySentiment(compound) {
    if (compound > 0.15) return 'bullish';
    if (compound < -0.15) return 'bearish';
    return 'neutral';
  }

  /**
   * Generate a reasoning string explaining the sentiment determination.
   */
  generateReasoning(article, scores, sentiment, importanceScore) {
    const parts = [];

    parts.push(`VADER scores: pos=${scores.pos.toFixed(3)}, neg=${scores.neg.toFixed(3)}, neu=${scores.neu.toFixed(3)}, compound=${scores.compound.toFixed(3)}`);

    if (sentiment === 'bullish') {
      parts.push(`Positive language detected (compound ${scores.compound.toFixed(3)} > 0.15 threshold)`);
    } else if (sentiment === 'bearish') {
      parts.push(`Negative language detected (compound ${scores.compound.toFixed(3)} < -0.15 threshold)`);
    } else {
      parts.push(`Mixed/neutral language (compound ${scores.compound.toFixed(3)} within ±0.15 threshold)`);
    }

    parts.push(`Source: ${article.source}, Category: ${article.category}, Importance: ${importanceScore}/10`);

    return parts.join('. ');
  }

  /**
   * Store sentiment records in the sentiment_scores table.
   */
  async store(records) {
    if (!records || records.length === 0) {
      console.log(`[${this.name}] No sentiment records to store`);
      return 0;
    }

    let storedCount = 0;

    for (const record of records) {
      try {
        insertRow('sentiment_scores', record);
        storedCount++;
      } catch (error) {
        console.error(`[${this.name}] Failed to store sentiment for article ${record.article_id}: ${error.message}`);
      }
    }

    console.log(`[${this.name}] Stored ${storedCount} sentiment records`);
    return storedCount;
  }
}

export default SentimentAnalystAgent;
