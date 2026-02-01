-- Customer Feedback Aggregation Database Schema
-- SQLite database for Cloudflare D1

-- Table: feedback
-- Stores raw feedback from all sources
CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL, -- 'zendesk', 'discord', 'github', 'email', 'twitter', 'forum'
  source_id TEXT, -- Original ID from the source system
  author TEXT,
  author_segment TEXT, -- 'enterprise', 'smb', 'individual'
  title TEXT,
  content TEXT NOT NULL,
  url TEXT, -- Link to original feedback
  created_at INTEGER NOT NULL, -- Unix timestamp when feedback was created
  imported_at INTEGER NOT NULL -- Unix timestamp when imported into system
);

-- Table: analysis
-- AI-generated analysis results for each feedback item
CREATE TABLE IF NOT EXISTS analysis (
  feedback_id TEXT PRIMARY KEY,
  sentiment_score REAL, -- -1.0 to 1.0
  sentiment_label TEXT, -- 'positive', 'negative', 'neutral', 'mixed'
  category TEXT, -- Main category/theme
  urgency_score INTEGER, -- 1-5 scale
  value_score INTEGER, -- 1-5 scale for business value
  themes TEXT, -- JSON array of theme tags
  entities TEXT, -- JSON array of extracted entities (features, competitors, etc.)
  action_items TEXT, -- JSON array of extracted action items
  ai_summary TEXT, -- Brief AI-generated summary
  analyzed_at INTEGER NOT NULL, -- Unix timestamp when analyzed
  FOREIGN KEY (feedback_id) REFERENCES feedback(id) ON DELETE CASCADE
);

-- Table: daily_summaries
-- Pre-computed daily digest summaries
CREATE TABLE IF NOT EXISTS daily_summaries (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL, -- YYYY-MM-DD format
  total_feedback INTEGER,
  sentiment_avg REAL,
  top_themes TEXT, -- JSON array of top themes with counts
  urgent_count INTEGER,
  summary_text TEXT, -- AI-generated executive summary
  created_at INTEGER NOT NULL,
  UNIQUE(date)
);

-- Indexes for optimized queries
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_source ON feedback(source);
CREATE INDEX IF NOT EXISTS idx_analysis_category ON analysis(category);
CREATE INDEX IF NOT EXISTS idx_analysis_urgency ON analysis(urgency_score DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_sentiment ON analysis(sentiment_label);
CREATE INDEX IF NOT EXISTS idx_daily_summaries_date ON daily_summaries(date DESC);
