/**
 * Shared utility functions.
 */

/**
 * Format a number as currency (USD).
 */
export function formatCurrency(value, decimals = 2) {
  if (value == null) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format a large number with abbreviations (K, M, B, T).
 */
export function formatLargeNumber(value) {
  if (value == null) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return sign + (abs / 1e12).toFixed(2) + 'T';
  if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return sign + (abs / 1e6).toFixed(2) + 'M';
  if (abs >= 1e3) return sign + (abs / 1e3).toFixed(1) + 'K';
  return sign + abs.toFixed(2);
}

/**
 * Format a percentage.
 */
export function formatPercent(value, decimals = 1) {
  if (value == null) return '0%';
  return `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}

/**
 * Time ago formatter.
 */
export function timeAgo(dateStr) {
  if (!dateStr) return 'unknown';
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

/**
 * Clamp a value between min and max.
 */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Normalize a value from one range to another.
 */
export function normalize(value, fromMin, fromMax, toMin = 0, toMax = 100) {
  const clamped = clamp(value, fromMin, fromMax);
  return ((clamped - fromMin) / (fromMax - fromMin)) * (toMax - toMin) + toMin;
}

/**
 * Get classification label for a BTC score.
 */
export function getScoreClassification(score) {
  if (score <= 30) return 'Strong Bearish';
  if (score <= 50) return 'Bearish';
  if (score <= 70) return 'Neutral';
  if (score <= 85) return 'Bullish';
  return 'Strong Bullish';
}

/**
 * Get color for a BTC score.
 */
export function getScoreColor(score) {
  if (score <= 30) return '#ef4444'; // red
  if (score <= 50) return '#f97316'; // orange
  if (score <= 70) return '#eab308'; // yellow
  if (score <= 85) return '#22c55e'; // green
  return '#06b6d4'; // cyan
}

/**
 * Get sentiment color.
 */
export function getSentimentColor(sentiment) {
  switch (sentiment?.toLowerCase()) {
    case 'bullish': return '#22c55e';
    case 'bearish': return '#ef4444';
    default: return '#6b7280';
  }
}

/**
 * Strip HTML tags from a string.
 */
export function stripHtml(html) {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim();
}

/**
 * Truncate text to a max length.
 */
export function truncate(text, maxLength = 200) {
  if (!text || text.length <= maxLength) return text || '';
  return text.substring(0, maxLength).trim() + '...';
}

/**
 * ISO date string for SQLite compatibility.
 */
export function nowISO() {
  return new Date().toISOString().replace('T', ' ').substring(0, 19);
}

/**
 * Hours ago ISO string.
 */
export function hoursAgoISO(hours) {
  const d = new Date(Date.now() - hours * 3600000);
  return d.toISOString().replace('T', ' ').substring(0, 19);
}
