import type {
    Env,
    FeedbackListParams,
    FeedbackListResponse,
    FeedbackWithAnalysis
} from '../../shared/types';

/**
 * GET /api/feedback - List feedback with filters and pagination
 */
export async function handleFeedbackList(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const params: FeedbackListParams = {
        source: url.searchParams.get('source') as any,
        sentiment: url.searchParams.get('sentiment') as any,
        category: url.searchParams.get('category') as any,
        days: parseInt(url.searchParams.get('days') || '30'),
        urgency_min: parseInt(url.searchParams.get('urgency_min') || '0'),
        limit: parseInt(url.searchParams.get('limit') || '50'),
        offset: parseInt(url.searchParams.get('offset') || '0'),
        search: url.searchParams.get('search') || undefined
    };

    try {
        // Build dynamic SQL query based on filters
        let whereConditions: string[] = [];
        let queryParams: any[] = [];

        // Date filter
        if (params.days) {
            const cutoffTime = Date.now() - (params.days * 24 * 60 * 60 * 1000);
            whereConditions.push('f.created_at >= ?');
            queryParams.push(cutoffTime);
        }

        // Source filter
        if (params.source) {
            whereConditions.push('f.source = ?');
            queryParams.push(params.source);
        }

        // Sentiment filter
        if (params.sentiment) {
            whereConditions.push('a.sentiment_label = ?');
            queryParams.push(params.sentiment);
        }

        // Category filter
        if (params.category) {
            whereConditions.push('a.category = ?');
            queryParams.push(params.category);
        }

        // Urgency filter
        if (params.urgency_min && params.urgency_min > 0) {
            whereConditions.push('a.urgency_score >= ?');
            queryParams.push(params.urgency_min);
        }

        // Search filter (title and content)
        if (params.search) {
            whereConditions.push('(f.title LIKE ? OR f.content LIKE ?)');
            queryParams.push(`%${params.search}%`, `%${params.search}%`);
        }

        const whereClause = whereConditions.length > 0
            ? 'WHERE ' + whereConditions.join(' AND ')
            : '';

        // Count total matching records
        const countQuery = `
      SELECT COUNT(*) as total
      FROM feedback f
      LEFT JOIN analysis a ON f.id = a.feedback_id
      ${whereClause}
    `;

        const countResult = await env.DB.prepare(countQuery)
            .bind(...queryParams)
            .first<{ total: number }>();

        const total = countResult?.total || 0;

        // Fetch paginated results
        const dataQuery = `
      SELECT 
        f.*,
        a.sentiment_score,
        a.sentiment_label,
        a.category,
        a.urgency_score,
        a.value_score,
        a.themes,
        a.entities,
        a.action_items,
        a.ai_summary,
        a.analyzed_at
      FROM feedback f
      LEFT JOIN analysis a ON f.id = a.feedback_id
      ${whereClause}
      ORDER BY f.created_at DESC
      LIMIT ? OFFSET ?
    `;

        const results = await env.DB.prepare(dataQuery)
            .bind(...queryParams, params.limit, params.offset)
            .all<any>();

        // Transform results to include analysis as nested object
        const items: FeedbackWithAnalysis[] = results.results.map(row => ({
            id: row.id,
            source: row.source,
            source_id: row.source_id,
            author: row.author,
            author_segment: row.author_segment,
            title: row.title,
            content: row.content,
            url: row.url,
            created_at: row.created_at,
            imported_at: row.imported_at,
            analysis: row.sentiment_score !== null ? {
                feedback_id: row.id,
                sentiment_score: row.sentiment_score,
                sentiment_label: row.sentiment_label,
                category: row.category,
                urgency_score: row.urgency_score,
                value_score: row.value_score,
                themes: row.themes,
                entities: row.entities,
                action_items: row.action_items,
                ai_summary: row.ai_summary,
                analyzed_at: row.analyzed_at
            } : undefined
        }));

        const response: FeedbackListResponse = {
            items,
            total,
            limit: params.limit || 50,
            offset: params.offset || 0
        };

        return new Response(JSON.stringify(response), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Error fetching feedback:', error);
        return new Response(JSON.stringify({ error: 'Failed to fetch feedback' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

/**
 * GET /api/feedback/:id - Get single feedback with full details
 */
export async function handleFeedbackDetail(feedbackId: string, env: Env): Promise<Response> {
    try {
        const query = `
      SELECT 
        f.*,
        a.sentiment_score,
        a.sentiment_label,
        a.category,
        a.urgency_score,
        a.value_score,
        a.themes,
        a.entities,
        a.action_items,
        a.ai_summary,
        a.analyzed_at
      FROM feedback f
      LEFT JOIN analysis a ON f.id = a.feedback_id
      WHERE f.id = ?
    `;

        const result = await env.DB.prepare(query)
            .bind(feedbackId)
            .first<any>();

        if (!result) {
            return new Response(JSON.stringify({ error: 'Feedback not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Find related feedback (same category, recent timeframe)
        const relatedQuery = `
      SELECT f.id, f.title, f.content, a.category, a.sentiment_label
      FROM feedback f
      JOIN analysis a ON f.id = a.feedback_id
      WHERE a.category = ? AND f.id != ?
      ORDER BY ABS(f.created_at - ?) ASC
      LIMIT 5
    `;

        const related = await env.DB.prepare(relatedQuery)
            .bind(result.category, feedbackId, result.created_at)
            .all<any>();

        const feedback: FeedbackWithAnalysis = {
            id: result.id,
            source: result.source,
            source_id: result.source_id,
            author: result.author,
            author_segment: result.author_segment,
            title: result.title,
            content: result.content,
            url: result.url,
            created_at: result.created_at,
            imported_at: result.imported_at,
            analysis: result.sentiment_score !== null ? {
                feedback_id: result.id,
                sentiment_score: result.sentiment_score,
                sentiment_label: result.sentiment_label,
                category: result.category,
                urgency_score: result.urgency_score,
                value_score: result.value_score,
                themes: result.themes,
                entities: result.entities,
                action_items: result.action_items,
                ai_summary: result.ai_summary,
                analyzed_at: result.analyzed_at
            } : undefined
        };

        return new Response(JSON.stringify({
            feedback,
            related: related.results
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Error fetching feedback detail:', error);
        return new Response(JSON.stringify({ error: 'Failed to fetch feedback' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
