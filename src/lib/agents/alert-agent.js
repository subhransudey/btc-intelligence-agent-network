import { BaseAgent } from './base-agent.js';
import { insertRow } from '../database/index.js';
import {
  getLatestSignal,
  getLatestETFSummary,
  getRecentNews,
  getLatestSocialSentiment,
  getSocialSentimentHistory,
  getRecentMacroEvents,
  getLatestFearGreed,
  getLatestPriceAction,
  hasRecentAlert,
} from '../database/queries.js';
import { formatCurrency, formatLargeNumber, nowISO } from '../utils/helpers.js';

/**
 * Agent 10: Alert Agent
 * Monitors all agent outputs for trigger conditions and dispatches
 * notifications via Telegram, email, and in-app alerts table.
 */
export class AlertAgent extends BaseAgent {
  constructor() {
    super('alert-agent');
  }

  // -------------------------------------------------------
  // execute
  // -------------------------------------------------------
  async execute() {
    console.log(`[${this.name}] Checking alert trigger conditions…`);

    const triggered = [];

    // ---- 1. BTC Score extremes ----
    try {
      const signal = getLatestSignal();
      if (signal) {
        if (signal.btc_score > 80) {
          triggered.push({
            alert_type: 'btc_score_high',
            severity: 'warning',
            title: `BTC Score High: ${signal.btc_score}`,
            message: `BTC Intelligence Score reached ${signal.btc_score} (${signal.classification}). Market conditions are strongly bullish — potential overbought territory.`,
            data: { btc_score: signal.btc_score, classification: signal.classification },
          });
        }
        if (signal.btc_score < 20) {
          triggered.push({
            alert_type: 'btc_score_low',
            severity: 'critical',
            title: `BTC Score Critical Low: ${signal.btc_score}`,
            message: `BTC Intelligence Score dropped to ${signal.btc_score} (${signal.classification}). Market conditions are strongly bearish — exercise extreme caution.`,
            data: { btc_score: signal.btc_score, classification: signal.classification },
          });
        }
      }
    } catch (err) {
      console.warn(`[${this.name}] BTC score check failed:`, err.message);
    }

    // ---- 2. Major ETF flow ----
    try {
      const etf = getLatestETFSummary();
      if (etf && etf.abnormal_flow === 1) {
        triggered.push({
          alert_type: 'etf_abnormal_flow',
          severity: 'warning',
          title: `Abnormal ETF Flow Detected`,
          message: `ETF flow summary shows abnormal activity. Daily: ${formatLargeNumber(etf.daily_flow)}, Signal: ${etf.etf_signal}. Weekly: ${formatLargeNumber(etf.weekly_flow)}.`,
          data: { daily_flow: etf.daily_flow, weekly_flow: etf.weekly_flow, signal: etf.etf_signal },
        });
      }
    } catch (err) {
      console.warn(`[${this.name}] ETF flow check failed:`, err.message);
    }

    // ---- 3. Breaking news (importance >= 9) ----
    try {
      const news = getRecentNews(20);
      if (news && news.length > 0) {
        const breaking = news.filter(n => n.importance_score >= 9);
        for (const article of breaking) {
          triggered.push({
            alert_type: 'breaking_news',
            severity: 'critical',
            title: `Breaking: ${article.headline?.substring(0, 80)}`,
            message: `High-importance news (${article.importance_score}/10) from ${article.source}: ${article.headline}`,
            data: { headline: article.headline, source: article.source, importance: article.importance_score, url: article.url },
          });
        }
      }
    } catch (err) {
      console.warn(`[${this.name}] Breaking news check failed:`, err.message);
    }

    // ---- 4. Social sentiment spike (>20% shift) ----
    try {
      const history = getSocialSentimentHistory(2);
      if (history && history.length >= 2) {
        const current = history[0];
        const previous = history[1];
        const posShift = Math.abs(current.positive_pct - previous.positive_pct);
        const negShift = Math.abs(current.negative_pct - previous.negative_pct);
        const scoreShift = Math.abs(current.sentiment_score - previous.sentiment_score);

        if (posShift > 20 || negShift > 20 || scoreShift > 20) {
          const direction = current.sentiment_score > previous.sentiment_score ? 'positive' : 'negative';
          triggered.push({
            alert_type: 'social_sentiment_spike',
            severity: 'warning',
            title: `Social Sentiment Spike (${direction})`,
            message: `Social sentiment shifted significantly: score ${previous.sentiment_score} → ${current.sentiment_score}. Positive ${previous.positive_pct}% → ${current.positive_pct}%, Negative ${previous.negative_pct}% → ${current.negative_pct}%.`,
            data: {
              current_score: current.sentiment_score,
              previous_score: previous.sentiment_score,
              pos_shift: posShift,
              neg_shift: negShift,
            },
          });
        }
      }
    } catch (err) {
      console.warn(`[${this.name}] Social sentiment check failed:`, err.message);
    }

    // ---- 5. Macro event risk (>= 8) ----
    try {
      const macroEvents = getRecentMacroEvents(5);
      if (macroEvents && macroEvents.length > 0) {
        const highRisk = macroEvents.filter(e => e.risk_score >= 8);
        for (const event of highRisk) {
          triggered.push({
            alert_type: 'macro_high_risk',
            severity: event.risk_score >= 9 ? 'critical' : 'warning',
            title: `High-Risk Macro Event: ${event.event_name}`,
            message: `${event.event_name} (${event.event_type}) has risk score ${event.risk_score}/10. ${event.summary || ''}`,
            data: { event_name: event.event_name, event_type: event.event_type, risk_score: event.risk_score },
          });
        }
      }
    } catch (err) {
      console.warn(`[${this.name}] Macro event check failed:`, err.message);
    }

    // ---- Deduplicate: skip alerts that were already sent within the last hour ----
    const deduped = [];
    for (const alert of triggered) {
      try {
        if (!hasRecentAlert(alert.alert_type, 1)) {
          deduped.push(alert);
        } else {
          console.log(`[${this.name}] Skipping duplicate alert: ${alert.alert_type}`);
        }
      } catch (err) {
        // If dedup check fails, send the alert anyway
        deduped.push(alert);
      }
    }

    console.log(`[${this.name}] ${triggered.length} conditions triggered, ${deduped.length} after dedup`);

    return { alerts: deduped, totalTriggered: triggered.length, deduplicated: triggered.length - deduped.length };
  }

  // -------------------------------------------------------
  // store
  // -------------------------------------------------------
  async store(data) {
    if (!data || !data.alerts || data.alerts.length === 0) {
      console.log(`[${this.name}] No alerts to store.`);
      return 0;
    }

    let stored = 0;

    for (const alert of data.alerts) {
      try {
        // Attempt delivery
        const deliveredTelegram = await this._sendTelegram(alert);
        const deliveredEmail = await this._sendEmail(alert);

        insertRow('alerts', {
          alert_type: alert.alert_type,
          severity: alert.severity,
          title: alert.title,
          message: alert.message,
          data: JSON.stringify(alert.data || {}),
          delivered_telegram: deliveredTelegram ? 1 : 0,
          delivered_email: deliveredEmail ? 1 : 0,
          delivered_push: 0,
        });

        console.log(`[${this.name}] Alert stored: [${alert.severity}] ${alert.title} (tg:${deliveredTelegram} email:${deliveredEmail})`);
        stored++;
      } catch (err) {
        console.error(`[${this.name}] Failed to store alert "${alert.title}":`, err.message);
      }
    }

    return stored;
  }

  // -------------------------------------------------------
  // Telegram delivery
  // -------------------------------------------------------
  async _sendTelegram(alert) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return false;
    }

    try {
      const severityEmoji = { critical: '🚨', warning: '⚠️', info: 'ℹ️' };
      const emoji = severityEmoji[alert.severity] || 'ℹ️';
      const text = `${emoji} *${alert.title}*\n\n${alert.message}`;

      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        const body = await response.text();
        console.warn(`[${this.name}] Telegram send failed: ${response.status} — ${body}`);
        return false;
      }

      console.log(`[${this.name}] Telegram alert sent to chat ${chatId}`);
      return true;
    } catch (err) {
      console.warn(`[${this.name}] Telegram delivery error:`, err.message);
      return false;
    }
  }

  // -------------------------------------------------------
  // Email delivery (nodemailer)
  // -------------------------------------------------------
  async _sendEmail(alert) {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const to   = process.env.ALERT_EMAIL_TO;

    if (!host || !user || !pass || !to) {
      return false;
    }

    try {
      // Dynamic import — nodemailer may not be installed
      const nodemailer = await import('nodemailer');

      const transporter = nodemailer.default.createTransport({
        host,
        port: parseInt(port || '587', 10),
        secure: parseInt(port || '587', 10) === 465,
        auth: { user, pass },
      });

      const severityLabel = alert.severity.toUpperCase();
      await transporter.sendMail({
        from: user,
        to,
        subject: `[BTC Alert][${severityLabel}] ${alert.title}`,
        text: alert.message,
        html: `<div style="font-family:sans-serif;background:#0a0a0a;color:#e5e7eb;padding:20px;">
          <h2 style="color:${alert.severity === 'critical' ? '#ef4444' : '#f59e0b'};">[${severityLabel}] ${alert.title}</h2>
          <p>${alert.message}</p>
          <hr style="border-color:#374151;">
          <p style="font-size:12px;color:#6b7280;">BTC Intelligence Dashboard — Automated Alert</p>
        </div>`,
      });

      console.log(`[${this.name}] Email alert sent to ${to}`);
      return true;
    } catch (err) {
      console.warn(`[${this.name}] Email delivery error:`, err.message);
      return false;
    }
  }
}

export default AlertAgent;
