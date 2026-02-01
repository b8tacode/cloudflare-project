import type { Env, Feedback } from '../../shared/types';
import { generateMockFeedback } from '../../shared/mock-data-generator';
import { analyzeFeedbackBatch } from '../../shared/ai-analyzer';

/**
 * POST /api/admin/generate-mock-data - Generate and insert mock feedback
 */
export async function handleGenerateMockData(env: Env): Promise<Response> {
    try {
        const mockData = generateMockFeedback(150);

        let inserted = 0;

        // Insert in batches
        for (const feedback of mockData) {
            await env.DB.prepare(`
        INSERT INTO feedback (
          id, source, source_id, author, author_segment, title, content, url, created_at, imported_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
                feedback.id,
                feedback.source,
                feedback.source_id || null,
                feedback.author || null,
                feedback.author_segment || null,
                feedback.title || null,
                feedback.content,
                feedback.url || null,
                feedback.created_at,
                feedback.imported_at
            ).run();

            inserted++;
        }

        return new Response(JSON.stringify({
            success: true,
            inserted,
            message: `Generated and inserted ${inserted} mock feedback items`
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Error generating mock data:', error);
        return new Response(JSON.stringify({
            error: 'Failed to generate mock data',
            details: error instanceof Error ? error.message : 'Unknown error'
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

/**
 * POST /api/admin/analyze-all - Run AI analysis on unprocessed feedback
 */
export async function handleAnalyzeAll(env: Env): Promise<Response> {
    try {
        // Find feedback without analysis
        const unanalyzed = await env.DB.prepare(`
      SELECT f.*
      FROM feedback f
      LEFT JOIN analysis a ON f.id = a.feedback_id
      WHERE a.feedback_id IS NULL
      ORDER BY f.created_at DESC
      LIMIT 100
    `).all<Feedback>();

        if (unanalyzed.results.length === 0) {
            return new Response(JSON.stringify({
                success: true,
                processed: 0,
                message: 'No unanalyzed feedback found'
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        console.log(`Analyzing ${unanalyzed.results.length} feedback items...`);

        // Analyze in batches
        const analyses = await analyzeFeedbackBatch(env, unanalyzed.results);

        // Insert analyses
        let processed = 0;
        for (const analysis of analyses) {
            await env.DB.prepare(`
        INSERT OR REPLACE INTO analysis (
          feedback_id, sentiment_score, sentiment_label, category, urgency_score,
          value_score, themes, entities, action_items, ai_summary, analyzed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
                analysis.feedback_id,
                analysis.sentiment_score,
                analysis.sentiment_label,
                analysis.category,
                analysis.urgency_score,
                analysis.value_score,
                analysis.themes,
                analysis.entities,
                analysis.action_items,
                analysis.ai_summary,
                analysis.analyzed_at
            ).run();

            processed++;
        }

        return new Response(JSON.stringify({
            success: true,
            processed,
            message: `Analyzed ${processed} feedback items`
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Error analyzing feedback:', error);
        return new Response(JSON.stringify({
            error: 'Failed to analyze feedback',
            details: error instanceof Error ? error.message : 'Unknown error'
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
