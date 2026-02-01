import type { Env } from '../shared/types';

interface DigestData {
    yesterdayCount: number;
    sentimentPercentage: number;
    urgentIssues: Array<{ title: string; content: string; count: number; id: string }>;
    topFeatureRequests: Array<{ request: string; count: number }>;
    negativeTrends: string[];
    positiveHighlights: string[];
}

/**
 * Generate daily digest summary
 */
async function generateDigest(env: Env): Promise<DigestData> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterdayStart = yesterday.getTime();
    const todayStart = today.getTime();

    // Yesterday's feedback count
    const countResult = await env.DB.prepare(`
    SELECT COUNT(*) as count
    FROM feedback
    WHERE created_at >= ? AND created_at < ?
  `).bind(yesterdayStart, todayStart).first<{ count: number }>();

    // Average sentiment
    const sentimentResult = await env.DB.prepare(`
    SELECT AVG(sentiment_score) as avg_sentiment
    FROM analysis a
    JOIN feedback f ON a.feedback_id = f.id
    WHERE f.created_at >= ? AND f.created_at < ?
  `).bind(yesterdayStart, todayStart).first<{ avg_sentiment: number }>();

    // Urgent issues (urgency >= 4)
    const urgentResult = await env.DB.prepare(`
    SELECT f.id, f.title, f.content, COUNT(*) OVER (PARTITION BY a.ai_summary) as similar_count
    FROM analysis a
    JOIN feedback f ON a.feedback_id = f.id
    WHERE a.urgency_score >= 4 AND f.created_at >= ?
    ORDER BY a.urgency_score DESC, similar_count DESC
    LIMIT 3
  `).bind(yesterdayStart).all<{ id: string; title: string; content: string; similar_count: number }>();

    // Top feature requests
    const featureResult = await env.DB.prepare(`
    SELECT a.ai_summary as request, COUNT(*) as count
    FROM analysis a
    JOIN feedback f ON a.feedback_id = f.id
    WHERE a.category = 'feature-request' AND f.created_at >= ?
    GROUP BY a.ai_summary
    ORDER BY count DESC
    LIMIT 3
  `).bind(yesterdayStart).all<{ request: string; count: number }>();

    // Negative trends (categories with sentiment drop)
    const trendResult = await env.DB.prepare(`
    SELECT 
      a.category,
      AVG(CASE WHEN f.created_at >= ? THEN a.sentiment_score END) as recent_sentiment,
      AVG(CASE WHEN f.created_at < ? THEN a.sentiment_score END) as prev_sentiment
    FROM analysis a
    JOIN feedback f ON a.feedback_id = f.id
    WHERE f.created_at >= ?
    GROUP BY a.category
    HAVING recent_sentiment < prev_sentiment - 0.2
  `).bind(yesterdayStart, yesterdayStart, yesterdayStart - 7 * 24 * 60 * 60 * 1000).all<{
        category: string;
        recent_sentiment: number;
        prev_sentiment: number;
    }>();

    // Positive highlights
    const positiveResult = await env.DB.prepare(`
    SELECT f.content, a.ai_summary
    FROM analysis a
    JOIN feedback f ON a.feedback_id = f.id
    WHERE a.sentiment_score > 0.7 AND f.created_at >= ?
    ORDER BY a.sentiment_score DESC
    LIMIT 3
  `).bind(yesterdayStart).all<{ content: string; ai_summary: string }>();

    return {
        yesterdayCount: countResult?.count || 0,
        sentimentPercentage: Math.round(((sentimentResult?.avg_sentiment || 0) + 1) * 50), // Convert -1..1 to 0..100
        urgentIssues: urgentResult.results.map(r => ({
            title: r.title || 'Untitled',
            content: r.content,
            count: r.similar_count,
            id: r.id
        })),
        topFeatureRequests: featureResult.results,
        negativeTrends: trendResult.results.map(r =>
            `${r.category} complaints up ${Math.round((r.prev_sentiment - r.recent_sentiment) * 100)}%`
        ),
        positiveHighlights: positiveResult.results.map(r => r.ai_summary)
    };
}

/**
 * Format digest message for Slack/Discord
 */
function formatDigestMessage(data: DigestData, dashboardUrl: string): string {
    const date = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });

    let message = `📊 **Daily Feedback Digest - ${date}**\n\n`;
    message += `📈 Yesterday: ${data.yesterdayCount} new items | Sentiment: ${data.sentimentPercentage}% positive\n\n`;

    if (data.urgentIssues.length > 0) {
        message += `🚨 **Urgent Issues (${data.urgentIssues.length}):**\n`;
        data.urgentIssues.forEach(issue => {
            const title = issue.title.slice(0, 60);
            const count = issue.count > 1 ? ` - ${issue.count} reports` : '';
            message += `• ${title}${count} - [View →](${dashboardUrl}/feedback/${issue.id})\n`;
        });
        message += `\n`;
    }

    if (data.topFeatureRequests.length > 0) {
        message += `💡 **Top Feature Requests (${data.topFeatureRequests.length}):**\n`;
        data.topFeatureRequests.forEach(req => {
            message += `• ${req.request.slice(0, 60)} (${req.count} requests)\n`;
        });
        message += `\n`;
    }

    if (data.negativeTrends.length > 0) {
        message += `⚠️ **Negative Trends:**\n`;
        data.negativeTrends.forEach(trend => {
            message += `• ${trend}\n`;
        });
        message += `\n`;
    }

    if (data.positiveHighlights.length > 0) {
        message += `✨ **Positive Highlights:**\n`;
        data.positiveHighlights.forEach(highlight => {
            message += `• ${highlight.slice(0, 80)}\n`;
        });
        message += `\n`;
    }

    message += `[View Full Dashboard →](${dashboardUrl})`;

    return message;
}

/**
 * Send digest via webhook
 */
async function sendWebhook(url: string, message: string): Promise<void> {
    const payload = {
        content: message, // Discord format
        text: message     // Slack format
    };

    await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
}

export default {
    async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
        console.log('Running daily digest cron job...');

        try {
            // Generate digest data
            const digest = await generateDigest(env);

            // Format message
            const dashboardUrl = env.DASHBOARD_URL || 'https://your-dashboard.pages.dev';
            const message = formatDigestMessage(digest, dashboardUrl);

            console.log('Generated digest:');
            console.log(message);

            // Send to Slack if configured
            if (env.SLACK_WEBHOOK_URL) {
                await sendWebhook(env.SLACK_WEBHOOK_URL, message);
                console.log('Sent to Slack');
            }

            // Send to Discord if configured
            if (env.DISCORD_WEBHOOK_URL) {
                await sendWebhook(env.DISCORD_WEBHOOK_URL, message);
                console.log('Sent to Discord');
            }

            // Store summary in database
            const summaryId = `summary-${Date.now()}`;
            const date = new Date().toISOString().split('T')[0];

            await env.DB.prepare(`
        INSERT INTO daily_summaries (
          id, date, total_feedback, sentiment_avg, top_themes, urgent_count, summary_text, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
                summaryId,
                date,
                digest.yesterdayCount,
                digest.sentimentPercentage / 100,
                JSON.stringify(digest.topFeatureRequests),
                digest.urgentIssues.length,
                message,
                Date.now()
            ).run();

            console.log('Stored summary in database');
        } catch (error) {
            console.error('Error generating daily digest:', error);
        }
    }
};
