import type { Env, AnalyticsOverview, ThemeInsights } from '../../shared/types';

/**
 * GET /api/analytics/overview - Dashboard overview metrics
 */
export async function handleAnalyticsOverview(env: Env): Promise<Response> {
  try {
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);

    // Total feedback count (30 days)
    const totalResult = await env.DB.prepare(`
      SELECT COUNT(*) as count
      FROM feedback
      WHERE created_at >= ?
    `).bind(thirtyDaysAgo).first<{ count: number }>();

    // Average sentiment
    const sentimentResult = await env.DB.prepare(`
      SELECT AVG(sentiment_score) as avg_sentiment
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ?
    `).bind(thirtyDaysAgo).first<{ avg_sentiment: number }>();

    // Top category
    const topCategoryResult = await env.DB.prepare(`
      SELECT category, COUNT(*) as count
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ?
      GROUP BY category
      ORDER BY count DESC
      LIMIT 1
    `).bind(thirtyDaysAgo).first<{ category: string; count: number }>();

    // Urgent items count
    const urgentResult = await env.DB.prepare(`
      SELECT COUNT(*) as count
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ? AND a.urgency_score >= 4
    `).bind(thirtyDaysAgo).first<{ count: number }>();

    // Sentiment trend (last 30 days, daily)
    const trendResult = await env.DB.prepare(`
      SELECT 
        DATE(f.created_at / 1000, 'unixepoch') as date,
        AVG(a.sentiment_score) as score
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ?
      GROUP BY date
      ORDER BY date ASC
    `).bind(thirtyDaysAgo).all<{ date: string; score: number }>();

    // Theme distribution
    const themeResult = await env.DB.prepare(`
      SELECT 
        a.category,
        COUNT(*) as count,
        AVG(a.sentiment_score) as sentiment_avg
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ?
      GROUP BY a.category
      ORDER BY count DESC
    `).bind(thirtyDaysAgo).all<{ category: string; count: number; sentiment_avg: number }>();

    // Urgency vs Value scatter data
    const scatterResult = await env.DB.prepare(`
      SELECT 
        f.id,
        a.urgency_score as urgency,
        a.value_score as value,
        a.category
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ? AND a.urgency_score > 0 AND a.value_score > 0
      LIMIT 100
    `).bind(thirtyDaysAgo).all<{ id: string; urgency: number; value: number; category: string }>();

    const overview: AnalyticsOverview = {
      totalFeedback30d: totalResult?.count || 0,
      sentimentAvg: sentimentResult?.avg_sentiment || 0,
      topCategory: topCategoryResult?.category || 'support',
      urgentCount: urgentResult?.count || 0,
      sentimentTrend: trendResult.results || [],
      themeDistribution: themeResult.results || [],
      urgencyValueScatter: scatterResult.results || []
    };

    return new Response(JSON.stringify(overview), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error fetching analytics overview:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch analytics' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * GET /api/analytics/themes - Theme insights and trending topics
 */
export async function handleAnalyticsThemes(env: Env): Promise<Response> {
  try {
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

    // Theme counts with trend calculation
    const themesResult = await env.DB.prepare(`
      SELECT 
        a.category,
        COUNT(*) as count,
        SUM(CASE WHEN f.created_at >= ? THEN 1 ELSE 0 END) as recent_count,
        AVG(a.sentiment_score) as current_sentiment,
        (SELECT AVG(a2.sentiment_score) 
         FROM analysis a2 
         JOIN feedback f2 ON a2.feedback_id = f2.id 
         WHERE a2.category = a.category AND f2.created_at < ?) as prev_sentiment
      FROM analysis a
      JOIN feedback f ON a.feedback_id = f.id
      WHERE f.created_at >= ?
      GROUP BY a.category
    `).bind(sevenDaysAgo, sevenDaysAgo, thirtyDaysAgo).all<{
      category: string;
      count: number;
      recent_count: number;
      current_sentiment: number;
      prev_sentiment: number;
    }>();

    const themes = themesResult.results.map(row => ({
      category: row.category,
      count: row.count,
      trend: row.count > 0 ? (row.recent_count / row.count) : 0,
      sentiment_shift: (row.current_sentiment || 0) - (row.prev_sentiment || 0)
    }));

    // Customer segment breakdown
    const segmentResult = await env.DB.prepare(`
      SELECT 
        f.author_segment as segment,
        COUNT(*) as count,
        AVG(a.sentiment_score) as sentiment
      FROM feedback f
      JOIN analysis a ON f.id = a.feedback_id
      WHERE f.created_at >= ? AND f.author_segment IS NOT NULL
      GROUP BY f.author_segment
    `).bind(thirtyDaysAgo).all<{ segment: string; count: number; sentiment: number }>();

    // Source comparison
    const sourceResult = await env.DB.prepare(`
      SELECT 
        f.source,
        COUNT(*) as count,
        AVG(a.sentiment_score) as sentiment_avg
      FROM feedback f
      JOIN analysis a ON f.id = a.feedback_id
      WHERE f.created_at >= ?
      GROUP BY f.source
    `).bind(thirtyDaysAgo).all<{ source: string; count: number; sentiment_avg: number }>();

    const insights: ThemeInsights = {
      themes,
      trendingTopics: [], // Simplified - would need more complex analysis
      segmentBreakdown: segmentResult.results as any,
      sourceComparison: sourceResult.results as any
    };

    return new Response(JSON.stringify(insights), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error fetching theme insights:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch theme insights' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * GET /api/analytics/summary/latest - Get latest daily summary
 */
export async function handleLatestSummary(env: Env): Promise<Response> {
  try {
    const result = await env.DB.prepare(`
      SELECT *
      FROM daily_summaries
      ORDER BY created_at DESC
      LIMIT 1
    `).first<any>();

    if (!result) {
      return new Response(JSON.stringify({ error: 'No summary available' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error fetching latest summary:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch summary' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
