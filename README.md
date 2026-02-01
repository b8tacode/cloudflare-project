# Customer Feedback Aggregation & AI Analysis Tool

A portfolio-quality serverless application built on Cloudflare's stack that helps product managers aggregate, analyze, and extract actionable insights from scattered customer feedback sources using AI.

![Architecture](https://img.shields.io/badge/Cloudflare-Workers-orange) ![Database](https://img.shields.io/badge/Cloudflare-D1-blue) ![AI](https://img.shields.io/badge/Cloudflare-Workers%20AI-green) ![Frontend](https://img.shields.io/badge/React-18-blue)

## 🎯 Features

- **Multi-Source Feedback Aggregation**: Collect feedback from Zendesk, Discord, GitHub, Email, Twitter, and Forums
- **AI-Powered Analysis**: Automatic sentiment analysis, theme extraction, urgency scoring, and business value estimation
- **Beautiful Dashboard**: Real-time insights with interactive charts and filtering
- **Daily Digests**: Automated Slack/Discord summaries of key findings
- **Smart Filtering**: Advanced search and filter capabilities
- **Scalable Architecture**: Serverless edge computing with global distribution

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    USER INTERFACES                      │
├──────────────────────┬──────────────────────────────────┤
│  React Dashboard     │    Slack/Discord Digest          │
│  (Cloudflare Pages)  │    (Webhooks)                    │
└──────────┬───────────┴────────────┬─────────────────────┘
           │                        │
           ▼                        ▼
    ┌─────────────────────────────────────────┐
    │       Cloudflare Workers (Edge)         │
    ├─────────────────────────────────────────┤
    │  • API Worker (GET/POST endpoints)      │
    │  • Digest Worker (Cron: daily 9 AM)     │
    └───┬─────────────┬───────────┬───────────┘
        │             │           │
        ▼             ▼           ▼
    ┌────────┐  ┌──────────┐  ┌─────┐
    │   D1   │  │Workers AI│  │ KV  │
    │Database│  │(Sentiment│  │Cache│
    │        │  │ Analysis)│  │     │
    └────────┘  └──────────┘  └─────┘
```

### Why Cloudflare?

**Cloudflare Workers** - Edge computing provides sub-50ms response times globally. Serverless architecture means zero idle costs and automatic scaling.

**Cloudflare D1** - SQL database perfect for complex filtering (source + sentiment + date range) and aggregations. Supports transactions for data consistency.

**Workers AI** - On-platform ML eliminates external API calls, reducing latency and costs. Pre-optimized sentiment and LLM models ready to use.

**Cloudflare Pages** - Static hosting with CDN-backed performance. Seamless integration with Workers for unified deployment.

**Cloudflare KV** (Optional) - Cache daily digest results for instant access. Eventually consistent, perfect for caching use cases.

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn
- [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/)

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd cloudflare-project

# Install root dependencies
npm install

# Install dashboard dependencies
cd dashboard && npm install && cd ..
```

### Database Setup

```bash
# Create D1 database
npx wrangler d1 create feedback-db

# Copy the database_id from output and update it in:
# - workers/api/wrangler.toml
# - workers/digest/wrangler.toml

# Apply schema
npx wrangler d1 execute feedback-db --file=schema/schema.sql
```

### Local Development

```bash
# Terminal 1: Start API worker
cd workers/api
npx wrangler dev --local

# Terminal 2: Start dashboard
cd dashboard
npm run dev
```

Open http://localhost:3000 to view the dashboard.

### Generate Mock Data

```bash
# Generate 150 realistic feedback items
curl -X POST http://localhost:8787/api/admin/generate-mock-data

# Run AI analysis on all feedback
curl -X POST http://localhost:8787/api/admin/analyze-all
```

## 📦 Deployment

### Deploy Workers

```bash
# Deploy API worker
npx wrangler deploy --config workers/api/wrangler.toml

# Deploy digest worker
npx wrangler deploy --config workers/digest/wrangler.toml
```

### Deploy Dashboard

```bash
cd dashboard
npm run build
npx wrangler pages deploy dist --project-name=feedback-dashboard
```

### Configure Webhooks (Optional)

Add webhook URLs to `workers/digest/wrangler.toml`:

```toml
[vars]
DASHBOARD_URL = "https://your-dashboard.pages.dev"
SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/YOUR/WEBHOOK/URL"
```

Then redeploy the digest worker.

## 📊 API Endpoints

### Feedback
- `GET /api/feedback` - List feedback with filters (source, sentiment, category, days, urgency_min, limit, offset, search)
- `GET /api/feedback/:id` - Get single feedback with analysis and related items

### Analytics
- `GET /api/analytics/overview` - Dashboard metrics and charts
- `GET /api/analytics/themes` - Theme distribution and trending topics
- `GET /api/analytics/summary/latest` - Latest daily summary

### Admin
- `POST /api/admin/generate-mock-data` - Generate mock feedback items
- `POST /api/admin/analyze-all` - Run AI analysis on unprocessed feedback

### Ingestion
- `POST /api/ingest` - Ingest feedback from external sources

## 🎨 Dashboard Features

### Overview Page
- **Hero Metrics**: Total feedback, sentiment score, top category, urgent count
- **Sentiment Trend**: Line chart with 7/14/30 day views
- **Theme Distribution**: Bar chart showing category counts
- **Urgency vs Value**: Scatter plot for prioritization
- **Recent Feedback**: Live-updating stream

### Feedback Explorer
- **Advanced Filtering**: Source, sentiment, category, date range, search
- **Quick Actions**: Pre-configured filters for common queries
- **Pagination**: Navigate through large datasets
- **Detail View**: Full feedback with AI analysis

## 🤖 AI Analysis

Each feedback item is analyzed for:

- **Sentiment Score** (-1 to 1): Using DistilBERT sentiment model
- **Theme/Category**: Auto-classification into 8 categories (bug, feature-request, ux-issue, performance, pricing, documentation, integration, support)
- **Urgency Score** (1-5): Keyword-based detection + sentiment intensity
- **Business Value** (1-5): Based on customer segment and mentioned features
- **Entities**: Extracted product features, competitors, integrations
- **Action Items**: Specific actionable requests identified by LLM
- **AI Summary**: One-sentence summary of the feedback

## 📅 Daily Digest

Runs daily at 9 AM UTC via Cloudflare Cron Triggers.

**Includes:**
- Yesterday's feedback count and sentiment
- Top 3 urgent issues
- Top 3 feature requests
- Negative sentiment trends
- Positive highlights

**Delivery:** Slack and/or Discord webhooks (configurable)

## 🗂️ Project Structure

```
cloudflare-project/
├── schema/
│   └── schema.sql              # D1 database schema
├── workers/
│   ├── shared/
│   │   ├── types.ts            # Shared TypeScript types
│   │   ├── mock-data-generator.ts
│   │   └── ai-analyzer.ts      # Workers AI integration
│   ├── api/
│   │   ├── index.ts            # Main API worker
│   │   ├── handlers/           # Endpoint handlers
│   │   └── wrangler.toml       # API worker config
│   └── digest/
│       ├── index.ts            # Daily digest worker
│       └── wrangler.toml       # Digest worker config
├── dashboard/
│   ├── src/
│   │   ├── pages/              # React pages
│   │   ├── components/         # Reusable components
│   │   ├── lib/                # API client
│   │   └── App.tsx             # Main app
│   ├── vite.config.ts
│   └── tailwind.config.js
└── package.json
```

## 🧪 Testing

```bash
# Test API endpoints locally
curl "http://localhost:8787/api/feedback?limit=5"
curl "http://localhost:8787/api/analytics/overview"

# Test with filters
curl "http://localhost:8787/api/feedback?source=github&sentiment=negative&category=bug"

# Trigger digest manually
npx wrangler dev workers/digest/index.ts
```

## 🎓 Learning Resources

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [D1 Database Guide](https://developers.cloudflare.com/d1/)
- [Workers AI Models](https://developers.cloudflare.com/workers-ai/models/)
- [Cloudflare Pages](https://developers.cloudflare.com/pages/)

## 📝 Mock Data

The system includes a comprehensive mock data generator that creates realistic feedback across 6 sources:

- **Variety**: 40% positive, 35% negative, 20% neutral, 5% mixed sentiment
- **Topics**: Bugs, features, UX, performance, pricing, docs, integrations, support
- **Clustering**: Simulates trending topics (e.g., "API timeout" appears 5-7 times)
- **Segments**: Enterprise, SMB, and individual users
- **Time Distribution**: Spread over 30 days with realistic patterns

## 🚧 Future Enhancements

- **Insights Page**: AI-generated executive summaries and trending topics
- **Email Integration**: Direct email ingestion via Cloudflare Email Workers
- **Export Features**: CSV/JSON export of filtered feedback
- **User Authentication**: Secure dashboard with team access controls
- **Custom Categories**: Allow PMs to define custom feedback categories
- **Integration APIs**: Native connectors for Zendesk, GitHub, etc.

## 📜 License

MIT License - feel free to use this project as a portfolio piece or learning resource.

## 🙏 Acknowledgments

Built with Cloudflare's serverless platform, showcasing the power of edge computing, AI, and modern web development.

---

**Built by:** [Your Name]
**Demo:** [Your Dashboard URL]
**Portfolio:** [Your Portfolio URL]
