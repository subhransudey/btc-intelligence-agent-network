import { BaseAgent } from './base-agent.js';
import { RSS_SOURCES, CATEGORY_KEYWORDS, ENTITY_KEYWORDS } from './rss-sources.js';
import { insertRowIgnore } from '../database/index.js';
import { stripHtml, truncate, nowISO } from '../utils/helpers.js';
import RSSParser from 'rss-parser';

/**
 * Agent 1: News Scout
 * Scans RSS feeds from top crypto news sources, filters for Bitcoin-related
 * articles, categorizes them, extracts entities, scores importance, and stores
 * deduplicated articles in the database.
 */
export class NewsScoutAgent extends BaseAgent {
  constructor() {
    super('news-scout');
    this.parser = new RSSParser({
      timeout: 15000,
      headers: { 'User-Agent': 'BTCIntelligenceAgent/1.0' },
    });
    this.btcKeywords = [
      'bitcoin', 'btc', 'crypto', 'cryptocurrency', 'satoshi',
      'digital currency', 'digital asset', 'blockchain',
    ];
  }

  /**
   * Execute: fetch all RSS feeds, filter, categorize, score, and return articles.
   */
  async execute() {
    console.log(`[${this.name}] Scanning ${RSS_SOURCES.length} RSS feeds...`);
    const allArticles = [];

    for (const source of RSS_SOURCES) {
      try {
        console.log(`[${this.name}] Fetching feed: ${source.name} (${source.url})`);
        const feed = await this.parser.parseURL(source.url);
        const items = feed.items || [];
        console.log(`[${this.name}] ${source.name}: ${items.length} items fetched`);

        for (const item of items) {
          const article = this.processItem(item, source);
          if (article) {
            allArticles.push(article);
          }
        }
      } catch (error) {
        console.error(`[${this.name}] Failed to fetch ${source.name}: ${error.message}`);
        // Continue with other sources — don't crash the entire agent
      }
    }

    console.log(`[${this.name}] Filtered to ${allArticles.length} Bitcoin-related articles`);
    return allArticles;
  }

  /**
   * Process a single RSS feed item into a structured article object.
   * Returns null if the article is not Bitcoin-related.
   */
  processItem(item, source) {
    const headline = (item.title || '').trim();
    const url = (item.link || '').trim();

    if (!headline || !url) return null;

    // Check if the article is Bitcoin-related
    const rawText = `${headline} ${item.contentSnippet || ''} ${item.content || ''}`.toLowerCase();
    const isBtcRelated = this.btcKeywords.some(kw => rawText.includes(kw));
    if (!isBtcRelated) return null;

    const urlHash = this.hashString(url);
    const rawSummary = item.contentSnippet || item.content || item.summary || '';
    const summary = truncate(stripHtml(rawSummary), 500);
    const publishedAt = item.pubDate || item.isoDate || null;

    const category = this.categorize(rawText);
    const entities = this.extractEntities(rawText);
    const importanceScore = this.calculateImportance(rawText, source, entities, category);

    return {
      url_hash: urlHash,
      headline,
      url,
      source: source.name,
      summary,
      category,
      entities: JSON.stringify(entities),
      importance_score: Math.round(importanceScore * 10) / 10,
      published_at: publishedAt ? new Date(publishedAt).toISOString().replace('T', ' ').substring(0, 19) : null,
      fetched_at: nowISO(),
    };
  }

  /**
   * Categorize article by matching text against CATEGORY_KEYWORDS.
   * Returns the category with the highest keyword match count.
   */
  categorize(text) {
    let bestCategory = 'general';
    let bestScore = 0;

    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      let matchCount = 0;
      for (const keyword of keywords) {
        if (text.includes(keyword)) {
          matchCount++;
        }
      }
      if (matchCount > bestScore) {
        bestScore = matchCount;
        bestCategory = category;
      }
    }

    return bestCategory;
  }

  /**
   * Extract named entities (organizations, people, concepts) from text.
   */
  extractEntities(text) {
    const found = [];

    for (const [entityType, keywords] of Object.entries(ENTITY_KEYWORDS)) {
      for (const keyword of keywords) {
        if (text.includes(keyword.toLowerCase())) {
          found.push({ type: entityType, name: keyword });
        }
      }
    }

    // Deduplicate by name
    const unique = [];
    const seen = new Set();
    for (const entity of found) {
      if (!seen.has(entity.name)) {
        seen.add(entity.name);
        unique.push(entity);
      }
    }

    return unique;
  }

  /**
   * Calculate an importance score (1-10) based on multiple factors:
   * - Source authority weight (from RSS_SOURCES config)
   * - Keyword density (how many BTC keywords appear)
   * - Entity count (more entities = more newsworthy)
   * - Category relevance (regulatory and ETF news score higher)
   */
  calculateImportance(text, source, entities, category) {
    // Factor 1: Source authority (0-10 scale already)
    const authorityWeight = (source.authority || 5) / 10; // 0.0 - 1.0

    // Factor 2: Keyword density — count how many BTC keywords appear
    let keywordHits = 0;
    for (const kw of this.btcKeywords) {
      const regex = new RegExp(kw, 'gi');
      const matches = text.match(regex);
      if (matches) keywordHits += matches.length;
    }
    const keywordDensity = Math.min(keywordHits / 5, 1.0); // normalize: 5+ hits = max

    // Factor 3: Entity count
    const entityScore = Math.min(entities.length / 4, 1.0); // 4+ entities = max

    // Factor 4: Category relevance — some categories are inherently more impactful
    const categoryWeights = {
      regulatory: 0.95,
      etf: 0.90,
      security: 0.85,
      macro: 0.80,
      market: 0.75,
      adoption: 0.70,
      technology: 0.65,
      general: 0.50,
    };
    const categoryRelevance = categoryWeights[category] || 0.50;

    // Weighted composite score mapped to 1-10
    const composite =
      authorityWeight * 0.30 +
      keywordDensity * 0.25 +
      entityScore * 0.20 +
      categoryRelevance * 0.25;

    // Map 0-1 composite to 1-10 range
    const score = 1 + composite * 9;
    return Math.max(1, Math.min(10, score));
  }

  /**
   * Store all articles in the news_articles table.
   * Uses INSERT OR IGNORE so duplicate url_hash values are skipped.
   */
  async store(articles) {
    if (!articles || articles.length === 0) {
      console.log(`[${this.name}] No articles to store`);
      return 0;
    }

    let storedCount = 0;

    for (const article of articles) {
      try {
        const result = insertRowIgnore('news_articles', article);
        if (result.changes > 0) {
          storedCount++;
        }
      } catch (error) {
        console.error(`[${this.name}] Failed to store article "${article.headline}": ${error.message}`);
      }
    }

    console.log(`[${this.name}] Stored ${storedCount} new articles (${articles.length - storedCount} duplicates skipped)`);
    return storedCount;
  }
}

export default NewsScoutAgent;
