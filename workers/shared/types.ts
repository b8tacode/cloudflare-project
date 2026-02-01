// Shared TypeScript types for the feedback aggregation system

export type FeedbackSource = 'zendesk' | 'discord' | 'github' | 'email' | 'twitter' | 'forum';
export type CustomerSegment = 'enterprise' | 'smb' | 'individual';
export type SentimentLabel = 'positive' | 'negative' | 'neutral' | 'mixed';
export type FeedbackCategory =
    | 'bug'
    | 'feature-request'
    | 'ux-issue'
    | 'performance'
    | 'pricing'
    | 'documentation'
    | 'integration'
    | 'support';

// Database models
export interface Feedback {
    id: string;
    source: FeedbackSource;
    source_id?: string;
    author?: string;
    author_segment?: CustomerSegment;
    title?: string;
    content: string;
    url?: string;
    created_at: number; // Unix timestamp
    imported_at: number; // Unix timestamp
}

export interface FeedbackAnalysis {
    feedback_id: string;
    sentiment_score: number; // -1.0 to 1.0
    sentiment_label: SentimentLabel;
    category: FeedbackCategory;
    urgency_score: number; // 1-5
    value_score: number; // 1-5
    themes: string[]; // JSON array stored as string in DB
    entities: string[]; // JSON array stored as string in DB
    action_items: string[]; // JSON array stored as string in DB
    ai_summary: string;
    analyzed_at: number; // Unix timestamp
}

export interface DailySummary {
    id: string;
    date: string; // YYYY-MM-DD
    total_feedback: number;
    sentiment_avg: number;
    top_themes: Array<{ category: string; count: number }>; // JSON stored as string in DB
    urgent_count: number;
    summary_text: string;
    created_at: number;
}

// Combined types for API responses
export interface FeedbackWithAnalysis extends Feedback {
    analysis?: FeedbackAnalysis;
}

// API request/response types
export interface FeedbackListParams {
    source?: FeedbackSource;
    sentiment?: SentimentLabel;
    category?: FeedbackCategory;
    days?: number;
    urgency_min?: number;
    limit?: number;
    offset?: number;
    search?: string;
}

export interface FeedbackListResponse {
    items: FeedbackWithAnalysis[];
    total: number;
    limit: number;
    offset: number;
}

export interface AnalyticsOverview {
    totalFeedback30d: number;
    sentimentAvg: number;
    topCategory: string;
    urgentCount: number;
    sentimentTrend: Array<{ date: string; score: number }>;
    themeDistribution: Array<{ category: string; count: number; sentiment_avg: number }>;
    urgencyValueScatter: Array<{ id: string; urgency: number; value: number; category: string }>;
}

export interface ThemeInsights {
    themes: Array<{
        category: string;
        count: number;
        trend: number;
        sentiment_shift: number
    }>;
    trendingTopics: Array<{
        topic: string;
        mentions: number;
        growth_rate: number
    }>;
    segmentBreakdown: Array<{
        segment: CustomerSegment;
        count: number;
        sentiment: number
    }>;
    sourceComparison: Array<{
        source: FeedbackSource;
        count: number;
        sentiment_avg: number;
    }>;
}

export interface IngestRequest {
    source: FeedbackSource;
    items: Array<{
        source_id?: string;
        author?: string;
        author_segment?: CustomerSegment;
        title?: string;
        content: string;
        url?: string;
        created_at?: number;
    }>;
}

export interface IngestResponse {
    processed: number;
    queued: number;
}

// Workers environment bindings
export interface Env {
    DB: D1Database;
    AI: Ai;
    CACHE?: KVNamespace;
    QUEUE?: Queue;
    SLACK_WEBHOOK_URL?: string;
    DISCORD_WEBHOOK_URL?: string;
}

// Mock data generation types
export interface MockDataConfig {
    count: number;
    startDate: Date;
    endDate: Date;
    sources: FeedbackSource[];
}
