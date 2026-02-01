# 🚀 Cloudflare Production Deployment Guide

This guide will deploy your entire feedback aggregation system to Cloudflare's production infrastructure.

## Prerequisites

✅ You're already authenticated with Cloudflare (from earlier)
✅ D1 database exists in your account
✅ Local development is working

## Deployment Steps

### 1️⃣ Migrate D1 Database to Production

First, apply your schema to the **remote** (production) database:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/workers/api
npx wrangler d1 execute feedback-db --remote --file=../../schema/schema.sql
```

This creates the tables and indexes in Cloudflare's production D1 database.

---

### 2️⃣ Deploy API Worker

Deploy the main API worker to Cloudflare's edge network:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/workers/api
npx wrangler deploy
```

This will:
- Build and deploy your worker to Cloudflare's global network
- Automatically bind to D1 and Workers AI
- Return a URL like: `https://feedback-api.YOUR-SUBDOMAIN.workers.dev`

**Save this URL** - you'll need it for the dashboard configuration!

---

### 3️⃣ Deploy Digest Worker (Daily Summaries)

Deploy the cron-triggered digest worker:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/workers/digest
npx wrangler deploy
```

This worker will:
- Run automatically every day at 9 AM UTC
- Generate daily summaries
- Send to Slack/Discord (if configured)

---

### 4️⃣ Generate Production Data

Now populate your production database with mock data:

```bash
# Replace YOUR-WORKER-URL with the URL from step 2
curl -X POST https://feedback-api.YOUR-SUBDOMAIN.workers.dev/api/admin/generate-mock-data

# Run AI analysis
curl -X POST https://feedback-api.YOUR-SUBDOMAIN.workers.dev/api/admin/analyze-all
```

**Note:** Analysis will take 1-2 minutes. Workers AI runs on Cloudflare's infrastructure.

---

### 5️⃣ Configure Dashboard for Production

Create an environment file for production API URL:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/dashboard
echo "VITE_API_URL=https://feedback-api.YOUR-SUBDOMAIN.workers.dev/api" > .env.production
```

**Replace `YOUR-SUBDOMAIN`** with your actual worker URL!

---

### 6️⃣ Build Dashboard

Build the production-ready dashboard:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/dashboard
npm run build
```

This creates an optimized build in the `dist/` folder.

---

### 7️⃣ Deploy Dashboard to Cloudflare Pages

Deploy to Cloudflare Pages:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/dashboard
npx wrangler pages deploy dist --project-name=feedback-dashboard
```

This will:
- Create a new Cloudflare Pages project (if it doesn't exist)
- Deploy your dashboard globally
- Return a URL like: `https://feedback-dashboard.pages.dev`

---

### 8️⃣ (Optional) Configure Webhooks

To enable Slack/Discord daily digests, update the digest worker:

Edit `workers/digest/wrangler.toml`:

```toml
[vars]
DASHBOARD_URL = "https://feedback-dashboard.pages.dev"
SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/YOUR/WEBHOOK/URL"
```

Then redeploy:

```bash
cd /Users/nickerrington/Desktop/cloudflare-project/workers/digest
npx wrangler deploy
```

---

## 🎯 Final URLs

After deployment, you'll have:

- **Dashboard**: `https://feedback-dashboard.pages.dev`
- **API**: `https://feedback-api.YOUR-SUBDOMAIN.workers.dev`
- **Digest**: Runs automatically daily at 9 AM UTC

---

## 🔧 Updating After Changes

### Update API Worker
```bash
cd workers/api
npx wrangler deploy
```

### Update Dashboard
```bash
cd dashboard
npm run build
npx wrangler pages deploy dist --project-name=feedback-dashboard
```

### Update Digest Worker
```bash
cd workers/digest
npx wrangler deploy
```

---

## 📊 Production Benefits

✅ **Global Edge Network** - <50ms latency worldwide
✅ **Auto-Scaling** - Handles any traffic spike
✅ **Zero Idle Costs** - Pay only for requests
✅ **Built-in DDoS Protection** - Cloudflare security
✅ **Automatic HTTPS** - SSL certificates managed
✅ **99.99% Uptime SLA** - Enterprise reliability

---

## 💰 Estimated Costs

**Free Tier Includes:**
- 100,000 Workers requests/day
- 5M D1 reads, 100K writes/day
- Workers AI: 10,000 neurons/day

**Your App Usage:**
- ~1,000 dashboard loads/day = ~5,000 API requests
- ~150 AI analyses/day
- Well within free tier! 🎉

Costs only apply if you exceed free tier limits.

---

## 🔍 Monitoring

View your deployment:
- **Cloudflare Dashboard**: https://dash.cloudflare.com
- **Workers Analytics**: See request counts, errors, latency
- **D1 Analytics**: Query performance, storage usage
- **Pages Analytics**: Page views, build history

---

## 🆘 Troubleshooting

**Dashboard shows CORS errors:**
- The API worker already has CORS enabled
- Check that VITE_API_URL in `.env.production` is correct

**Workers AI errors:**
- Ensure your account has Workers AI enabled
- Check that you're not exceeding free tier limits

**Database errors:**
- Verify schema was applied to remote DB (step 1 with `--remote` flag)
- Check D1 bindings in wrangler.toml

---

Ready to deploy? Start with step 1! 🚀
