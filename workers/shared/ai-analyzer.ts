import type { Env, Feedback, FeedbackAnalysis, FeedbackCategory, SentimentLabel } from './types';

// Predefined categories for consistent classification
const CATEGORIES: FeedbackCategory[] = [
    'bug',
    'feature-request',
    'ux-issue',
    'performance',
    'pricing',
    'documentation',
    'integration',
    'support'
];

// Urgency keywords for scoring
const URGENCY_KEYWORDS = {
    critical: ['urgent', 'critical', 'asap', 'immediately', 'emergency', 'broken', 'down', 'not working'],
    high: ['important', 'serious', 'blocking', 'cannot', 'can\'t', 'unable'],
    medium: ['should', 'would like', 'annoying', 'frustrating'],
    low: ['nice to have', 'suggestion', 'idea', 'maybe']
};

// Business value indicators
const VALUE_INDICATORS = {
    high: ['enterprise', 'revenue', 'billing', 'payment', 'sso', 'security', 'compliance'],
    medium: ['integration', 'api', 'team', 'workflow', 'productivity'],
    low: ['ui', 'color', 'cosmetic', 'minor']
};

/**
 * Analyze sentiment using Workers AI
 */
async function analyzeSentiment(env: Env, text: string): Promise<{ score: number; label: SentimentLabel }> {
    try {
        const response = await env.AI.run('@cf/huggingface/distilbert-sst-2-int8', {
            text: text.slice(0, 512) // Limit to 512 chars for model
        }) as Array<{ label: string; score: number }>;

        if (!response || response.length === 0) {
            return { score: 0, label: 'neutral' };
        }

        // DistilBERT returns array like [{ label: 'POSITIVE', score: 0.95 }]
        const sentiment = response[0];
        const isPositive = sentiment.label.toUpperCase().includes('POSITIVE');
        const score = isPositive ? sentiment.score : -sentiment.score;

        let label: SentimentLabel;
        if (score > 0.3) label = 'positive';
        else if (score < -0.3) label = 'negative';
        else label = 'neutral';

        return { score, label };
    } catch (error) {
        console.error('Sentiment analysis failed:', error);
        return { score: 0, label: 'neutral' };
    }
}

/**
 * Extract category/theme using LLM
 */
async function extractCategory(env: Env, feedback: Feedback): Promise<FeedbackCategory> {
    try {
        const prompt = `Categorize this customer feedback into ONE of these categories: ${CATEGORIES.join(', ')}.
    
Feedback title: ${feedback.title || 'N/A'}
Feedback content: ${feedback.content.slice(0, 300)}

Respond with ONLY the category name, nothing else.`;

        const response = await env.AI.run('@cf/meta/llama-2-7b-chat-int8', {
            messages: [{
                role: 'user',
                content: prompt
            }]
        }) as { response: string };

        const category = response.response.trim().toLowerCase();

        // Find matching category
        const match = CATEGORIES.find(c => category.includes(c));
        return match || 'support'; // Default to support if no match
    } catch (error) {
        console.error('Category extraction failed:', error);
        return 'support';
    }
}

/**
 * Calculate urgency score based on keywords and sentiment
 */
function calculateUrgencyScore(feedback: Feedback, sentimentScore: number): number {
    const text = `${feedback.title || ''} ${feedback.content}`.toLowerCase();

    let score = 1; // Base score

    // Check urgency keywords
    if (URGENCY_KEYWORDS.critical.some(keyword => text.includes(keyword))) {
        score = 5;
    } else if (URGENCY_KEYWORDS.high.some(keyword => text.includes(keyword))) {
        score = 4;
    } else if (URGENCY_KEYWORDS.medium.some(keyword => text.includes(keyword))) {
        score = 3;
    } else if (URGENCY_KEYWORDS.low.some(keyword => text.includes(keyword))) {
        score = 2;
    }

    // Boost urgency for very negative sentiment
    if (sentimentScore < -0.7 && score < 4) {
        score += 1;
    }

    // Enterprise customer urgency boost
    if (feedback.author_segment === 'enterprise' && score < 5) {
        score += 1;
    }

    return Math.min(score, 5);
}

/**
 * Estimate business value
 */
function estimateBusinessValue(feedback: Feedback): number {
    const text = `${feedback.title || ''} ${feedback.content}`.toLowerCase();

    // Enterprise customers = higher value
    if (feedback.author_segment === 'enterprise') {
        return VALUE_INDICATORS.high.some(ind => text.includes(ind)) ? 5 : 4;
    }

    // Check value indicators
    if (VALUE_INDICATORS.high.some(ind => text.includes(ind))) {
        return 4;
    }

    if (VALUE_INDICATORS.medium.some(ind => text.includes(ind))) {
        return 3;
    }

    if (VALUE_INDICATORS.low.some(ind => text.includes(ind))) {
        return 1;
    }

    return 2; // Default medium-low value
}

/**
 * Extract entities (features, competitors, integrations)
 */
function extractEntities(feedback: Feedback): string[] {
    const text = `${feedback.title || ''} ${feedback.content}`;
    const entities: string[] = [];

    // Common product features
    const features = ['dashboard', 'api', 'webhook', 'export', 'integration', 'sso', 'billing', 'chart', 'report'];
    features.forEach(feature => {
        if (text.toLowerCase().includes(feature)) {
            entities.push(feature);
        }
    });

    // Competitors (mentioned with @)
    const competitorMatch = text.match(/@(\w+)/g);
    if (competitorMatch) {
        entities.push(...competitorMatch.map(c => c.slice(1)));
    }

    // Integrations
    const integrations = ['salesforce', 'slack', 'discord', 'github', 'jira', 'zendesk'];
    integrations.forEach(integration => {
        if (text.toLowerCase().includes(integration)) {
            entities.push(integration);
        }
    });

    return [...new Set(entities)]; // Remove duplicates
}

/**
 * Extract action items using LLM
 */
async function extractActionItems(env: Env, feedback: Feedback): Promise<string[]> {
    try {
        const prompt = `Extract specific, actionable items from this customer feedback. List each action item on a new line. If there are no clear action items, respond with "None".

Feedback: ${feedback.content.slice(0, 400)}

Action items:`;

        const response = await env.AI.run('@cf/meta/llama-2-7b-chat-int8', {
            messages: [{
                role: 'user',
                content: prompt
            }]
        }) as { response: string };

        const items = response.response
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0 && !line.toLowerCase().includes('none'))
            .slice(0, 5); // Max 5 action items

        return items;
    } catch (error) {
        console.error('Action item extraction failed:', error);
        return [];
    }
}

/**
 * Generate AI summary
 */
async function generateSummary(env: Env, feedback: Feedback, category: string): Promise<string> {
    try {
        const prompt = `Summarize this ${category} feedback in one concise sentence (max 20 words):

${feedback.content.slice(0, 300)}`;

        const response = await env.AI.run('@cf/meta/llama-2-7b-chat-int8', {
            messages: [{
                role: 'user',
                content: prompt
            }]
        }) as { response: string };

        return response.response.trim().slice(0, 200);
    } catch (error) {
        console.error('Summary generation failed:', error);
        return feedback.content.slice(0, 100) + '...';
    }
}

/**
 * Main analysis function - orchestrates all AI processing
 */
export async function analyzeFeedback(env: Env, feedback: Feedback): Promise<FeedbackAnalysis> {
    console.log(`Analyzing feedback: ${feedback.id}`);

    // Run analyses in parallel where possible
    const [
        sentiment,
        category,
    ] = await Promise.all([
        analyzeSentiment(env, feedback.content),
        extractCategory(env, feedback),
    ]);

    // These depend on previous results
    const urgencyScore = calculateUrgencyScore(feedback, sentiment.score);
    const valueScore = estimateBusinessValue(feedback);
    const entities = extractEntities(feedback);

    // These can run in parallel
    const [actionItems, summary] = await Promise.all([
        extractActionItems(env, feedback),
        generateSummary(env, feedback, category)
    ]);

    const themes = [category]; // Simple approach: category is the main theme

    return {
        feedback_id: feedback.id,
        sentiment_score: sentiment.score,
        sentiment_label: sentiment.label,
        category,
        urgency_score: urgencyScore,
        value_score: valueScore,
        themes: JSON.stringify(themes),
        entities: JSON.stringify(entities),
        action_items: JSON.stringify(actionItems),
        ai_summary: summary,
        analyzed_at: Date.now()
    };
}

/**
 * Batch analyze multiple feedback items
 */
export async function analyzeFeedbackBatch(env: Env, feedbackList: Feedback[]): Promise<FeedbackAnalysis[]> {
    const analyses: FeedbackAnalysis[] = [];

    // Process in batches of 5 to avoid overwhelming the AI
    const batchSize = 5;
    for (let i = 0; i < feedbackList.length; i += batchSize) {
        const batch = feedbackList.slice(i, i + batchSize);
        const batchResults = await Promise.all(
            batch.map(feedback => analyzeFeedback(env, feedback))
        );
        analyses.push(...batchResults);
    }

    return analyses;
}
