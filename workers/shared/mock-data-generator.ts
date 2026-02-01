import type { Feedback, FeedbackSource, CustomerSegment } from './types';

// Realistic feedback templates for each source
const feedbackTemplates = {
    zendesk: [
        {
            title: 'API timeout errors on dashboard load',
            content: 'We\'ve been experiencing intermittent timeout errors when loading the analytics dashboard. This happens about 3-4 times per day and affects our team\'s ability to monitor metrics. Priority: High',
            category: 'bug',
            sentiment: 'negative',
            urgency: 4,
            segment: 'enterprise' as CustomerSegment
        },
        {
            title: 'Feature Request: Dark Mode',
            content: 'Would love to see dark mode support in the application. Our team works late hours and the bright interface causes eye strain. This would be a huge quality of life improvement!',
            category: 'feature-request',
            sentiment: 'neutral',
            urgency: 2,
            segment: 'smb' as CustomerSegment
        },
        {
            title: 'Billing page broken on mobile',
            content: 'URGENT: The billing page is completely unusable on mobile devices. Buttons are cut off and we can\'t update payment information. This is blocking our renewal process.',
            category: 'bug',
            sentiment: 'negative',
            urgency: 5,
            segment: 'enterprise' as CustomerSegment
        },
        {
            title: 'Excellent onboarding experience!',
            content: 'Just wanted to say the new onboarding flow is fantastic! Very smooth, clear instructions, and we got our team set up in under 10 minutes. Great work!',
            category: 'support',
            sentiment: 'positive',
            urgency: 1,
            segment: 'smb' as CustomerSegment
        },
        {
            title: 'Slow performance on large datasets',
            content: 'When we try to analyze datasets with more than 100k rows, the system becomes very slow. Sometimes it takes 30+ seconds to load a chart. We need better performance for enterprise use cases.',
            category: 'performance',
            sentiment: 'negative',
            urgency: 3,
            segment: 'enterprise' as CustomerSegment
        },
        {
            title: 'Documentation for API webhooks missing',
            content: 'I was trying to set up webhooks but couldn\'t find any documentation on the payload format or authentication. Had to contact support to figure it out.',
            category: 'documentation',
            sentiment: 'negative',
            urgency: 2,
            segment: 'individual' as CustomerSegment
        }
    ],

    discord: [
        {
            content: 'yo the new dashboard update is sick! loving the redesign 🔥',
            category: 'ux-issue',
            sentiment: 'positive',
            urgency: 1,
            segment: 'individual' as CustomerSegment
        },
        {
            content: 'is anyone else getting 500 errors when trying to export data? been happening all morning',
            category: 'bug',
            sentiment: 'negative',
            urgency: 3,
            segment: 'smb' as CustomerSegment
        },
        {
            content: 'feature idea: would be awesome to have slack notifications when reports are ready. would save so much time checking manually',
            category: 'feature-request',
            sentiment: 'neutral',
            urgency: 2,
            segment: 'smb' as CustomerSegment
        },
        {
            content: 'SSO login completely broken for our enterprise account. no one on our team can sign in. THIS IS CRITICAL',
            category: 'bug',
            sentiment: 'negative',
            urgency: 5,
            segment: 'enterprise' as CustomerSegment
        },
        {
            content: 'the bulk export feature is working great now! exported 50k records in seconds. thanks for the fix 👍',
            category: 'support',
            sentiment: 'positive',
            urgency: 1,
            segment: 'enterprise' as CustomerSegment
        }
    ],

    github: [
        {
            title: '[BUG] Memory leak in data processing worker',
            content: '## Description\nMemory usage continuously increases when processing large batches of data.\n\n## Steps to Reproduce\n1. Upload dataset with 500k+ rows\n2. Run analysis\n3. Monitor memory usage\n\n## Expected behavior\nMemory should stabilize after processing\n\n## Actual behavior\nMemory grows to 2GB+ and crashes\n\n## Environment\n- Version: 2.3.1\n- Browser: Chrome 120',
            category: 'bug',
            sentiment: 'negative',
            urgency: 4,
            segment: 'individual' as CustomerSegment
        },
        {
            title: '[Feature Request] Add GraphQL API support',
            content: 'Currently only REST API is available. Adding GraphQL support would allow more flexible queries and reduce over-fetching. This would be especially useful for mobile clients.',
            category: 'feature-request',
            sentiment: 'neutral',
            urgency: 2,
            segment: 'individual' as CustomerSegment
        },
        {
            title: '[Enhancement] Improve error messages',
            content: 'Current error messages are too generic (e.g., "Something went wrong"). More specific error messages would help developers debug issues faster.',
            category: 'ux-issue',
            sentiment: 'neutral',
            urgency: 2,
            segment: 'individual' as CustomerSegment
        }
    ],

    email: [
        {
            title: 'Enterprise pricing inquiry',
            content: 'Hi, we\'re a 200-person company interested in your enterprise plan. However, the pricing page doesn\'t show enterprise pricing details. Could you provide information on volume discounts and custom SLAs?',
            category: 'pricing',
            sentiment: 'neutral',
            urgency: 3,
            segment: 'enterprise' as CustomerSegment
        },
        {
            title: 'Integration with Salesforce',
            content: 'We\'re currently using Salesforce as our CRM and would love to see native integration. Being able to sync customer data automatically would be a game changer for our sales team. Is this on the roadmap?',
            category: 'integration',
            sentiment: 'neutral',
            urgency: 3,
            segment: 'enterprise' as CustomerSegment
        },
        {
            title: 'Thank you for excellent support!',
            content: 'I just wanted to reach out and thank your support team, especially Sarah, for helping us resolve our data migration issue. The level of expertise and responsiveness was outstanding!',
            category: 'support',
            sentiment: 'positive',
            urgency: 1,
            segment: 'smb' as CustomerSegment
        }
    ],

    twitter: [
        {
            content: 'Been using @yourproduct for 3 months now and it\'s completely transformed how we handle analytics. Highly recommend! 🚀',
            category: 'support',
            sentiment: 'positive',
            urgency: 1,
            segment: 'individual' as CustomerSegment
        },
        {
            content: '@yourproduct Why is the mobile app so slow? Takes forever to load anything. Considering switching to @competitor',
            category: 'performance',
            sentiment: 'negative',
            urgency: 3,
            segment: 'individual' as CustomerSegment
        },
        {
            content: '@yourproduct any plans to add two-factor authentication? bit concerned about security without it',
            category: 'feature-request',
            sentiment: 'neutral',
            urgency: 3,
            segment: 'individual' as CustomerSegment
        }
    ],

    forum: [
        {
            title: 'How to set up custom domains?',
            content: 'I\'ve been trying to configure custom domains for our deployment but the documentation is unclear. The screenshots are outdated and don\'t match the current UI. Can someone provide updated instructions?',
            category: 'documentation',
            sentiment: 'negative',
            urgency: 2,
            segment: 'smb' as CustomerSegment
        },
        {
            title: 'Best practices for API rate limiting',
            content: 'What are the current rate limits for the API? I couldn\'t find this information in the docs. Also, what\'s the best practice for handling rate limit errors?',
            category: 'documentation',
            sentiment: 'neutral',
            urgency: 2,
            segment: 'individual' as CustomerSegment
        },
        {
            title: 'CSV export formatting issues',
            content: 'When I export data to CSV, special characters are not properly escaped. This breaks our import pipeline. Needs to be fixed ASAP.',
            category: 'bug',
            sentiment: 'negative',
            urgency: 4,
            segment: 'enterprise' as CustomerSegment
        }
    ]
};

// Generate random ID
function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Generate random date within range
function randomDate(start: Date, end: Date): number {
    return Math.floor(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Select random item from array
function randomItem<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

// Generate author name
function generateAuthor(segment: CustomerSegment): string {
    const firstNames = ['Alex', 'Sam', 'Jordan', 'Morgan', 'Casey', 'Taylor', 'Jamie', 'Riley'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis'];

    if (segment === 'enterprise') {
        const companies = ['TechCorp', 'GlobalSystems', 'EnterpriseInc', 'BigCompany'];
        return `${randomItem(firstNames)} ${randomItem(lastNames)} (${randomItem(companies)})`;
    }

    return `${randomItem(firstNames)} ${randomItem(lastNames)}`;
}

export function generateMockFeedback(count: number = 150): Feedback[] {
    const feedback: Feedback[] = [];
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 30); // 30 days ago

    const sources: FeedbackSource[] = ['zendesk', 'discord', 'github', 'email', 'twitter', 'forum'];

    // Create some trending topics (clusters of related feedback)
    const trendingTopics = [
        { keyword: 'API timeout', count: 6, template: 'zendesk' },
        { keyword: 'dark mode', count: 8, template: 'zendesk' },
        { keyword: 'mobile performance', count: 5, template: 'twitter' },
        { keyword: 'SSO login', count: 4, template: 'discord' }
    ];

    let generatedCount = 0;

    // Generate trending topic clusters
    for (const topic of trendingTopics) {
        for (let i = 0; i < topic.count && generatedCount < count; i++) {
            const source = topic.template as FeedbackSource;
            const templates = feedbackTemplates[source];
            const template = templates.find(t =>
                t.title?.toLowerCase().includes(topic.keyword.toLowerCase()) ||
                t.content.toLowerCase().includes(topic.keyword.toLowerCase())
            ) || randomItem(templates);

            const createdAt = randomDate(startDate, endDate);

            feedback.push({
                id: generateId(),
                source,
                source_id: `${source}-${Math.floor(Math.random() * 10000)}`,
                author: generateAuthor(template.segment),
                author_segment: template.segment,
                title: template.title,
                content: template.content,
                url: `https://example.com/${source}/${Math.floor(Math.random() * 10000)}`,
                created_at: createdAt,
                imported_at: Date.now()
            });

            generatedCount++;
        }
    }

    // Generate remaining random feedback
    while (generatedCount < count) {
        const source = randomItem(sources);
        const templates = feedbackTemplates[source];
        const template = randomItem(templates);

        const createdAt = randomDate(startDate, endDate);

        feedback.push({
            id: generateId(),
            source,
            source_id: `${source}-${Math.floor(Math.random() * 10000)}`,
            author: generateAuthor(template.segment),
            author_segment: template.segment,
            title: template.title,
            content: template.content,
            url: `https://example.com/${source}/${Math.floor(Math.random() * 10000)}`,
            created_at: createdAt,
            imported_at: Date.now()
        });

        generatedCount++;
    }

    // Sort by created_at descending (most recent first)
    return feedback.sort((a, b) => b.created_at - a.created_at);
}
