import type { Env } from '../shared/types';
import { handleFeedbackList, handleFeedbackDetail } from './handlers/feedback';
import { handleAnalyticsOverview, handleAnalyticsThemes, handleLatestSummary } from './handlers/analytics';
import { handleIngest } from './handlers/ingest';
import { handleGenerateMockData, handleAnalyzeAll } from './handlers/admin';

// CORS headers for dashboard
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

function handleCORS(): Response {
    return new Response(null, { headers: corsHeaders });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        // Handle CORS preflight
        if (request.method === 'OPTIONS') {
            return handleCORS();
        }

        const url = new URL(request.url);
        const path = url.pathname;

        try {
            let response: Response;

            // Route requests
            if (path === '/api/feedback' && request.method === 'GET') {
                response = await handleFeedbackList(request, env);
            }
            else if (path.startsWith('/api/feedback/') && request.method === 'GET') {
                const feedbackId = path.split('/').pop()!;
                response = await handleFeedbackDetail(feedbackId, env);
            }
            else if (path === '/api/analytics/overview' && request.method === 'GET') {
                response = await handleAnalyticsOverview(env);
            }
            else if (path === '/api/analytics/themes' && request.method === 'GET') {
                response = await handleAnalyticsThemes(env);
            }
            else if (path === '/api/analytics/summary/latest' && request.method === 'GET') {
                response = await handleLatestSummary(env);
            }
            else if (path === '/api/ingest' && request.method === 'POST') {
                response = await handleIngest(request, env);
            }
            else if (path === '/api/admin/generate-mock-data' && request.method === 'POST') {
                response = await handleGenerateMockData(env);
            }
            else if (path === '/api/admin/analyze-all' && request.method === 'POST') {
                response = await handleAnalyzeAll(env);
            }
            else {
                response = new Response(JSON.stringify({
                    error: 'Not found',
                    available_endpoints: [
                        'GET /api/feedback',
                        'GET /api/feedback/:id',
                        'GET /api/analytics/overview',
                        'GET /api/analytics/themes',
                        'GET /api/analytics/summary/latest',
                        'POST /api/ingest',
                        'POST /api/admin/generate-mock-data',
                        'POST /api/admin/analyze-all'
                    ]
                }), {
                    status: 404,
                    headers: { 'Content-Type': 'application/json' }
                });
            }

            // Add CORS headers to all responses
            const newHeaders = new Headers(response.headers);
            Object.entries(corsHeaders).forEach(([key, value]) => {
                newHeaders.set(key, value);
            });

            return new Response(response.body, {
                status: response.status,
                statusText: response.statusText,
                headers: newHeaders
            });
        } catch (error) {
            console.error('Unhandled error:', error);
            return new Response(JSON.stringify({
                error: 'Internal server error',
                details: error instanceof Error ? error.message : 'Unknown error'
            }), {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }
    }
};
