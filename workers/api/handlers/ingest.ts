import type { Env, IngestRequest, IngestResponse, Feedback } from '../../shared/types';
import { analyzeFeedback } from '../../shared/ai-analyzer';

/**
 * POST /api/ingest - Ingest feedback from external sources
 */
export async function handleIngest(request: Request, env: Env): Promise<Response> {
    try {
        const body = await request.json<IngestRequest>();

        if (!body.source || !body.items || !Array.isArray(body.items)) {
            return new Response(JSON.stringify({ error: 'Invalid request body' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        let processed = 0;

        // Insert feedback items into database
        for (const item of body.items) {
            const feedbackId = `${body.source}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

            await env.DB.prepare(`
        INSERT INTO feedback (
          id, source, source_id, author, author_segment, title, content, url, created_at, imported_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
                feedbackId,
                body.source,
                item.source_id || null,
                item.author || null,
                item.author_segment || null,
                item.title || null,
                item.content,
                item.url || null,
                item.created_at || Date.now(),
                Date.now()
            ).run();

            processed++;
        }

        const response: IngestResponse = {
            processed,
            queued: 0 // Would be > 0 if using Queues for async processing
        };

        return new Response(JSON.stringify(response), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Error ingesting feedback:', error);
        return new Response(JSON.stringify({ error: 'Failed to ingest feedback' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
