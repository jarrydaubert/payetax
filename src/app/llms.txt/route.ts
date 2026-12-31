// src/app/llms.txt/route.ts

import { CURRENT_TAX_GUIDANCE } from '@/constants/currentTaxGuidance';
import { RATES_LAST_VERIFIED } from '@/constants/freshness';
import {
  HMRC_INCOME_TAX_RATES_URL,
  HMRC_NI_RATES_URL,
  HMRC_STUDENT_LOAN_REPAYMENT_URL,
  REVENUE_SCOTLAND_INCOME_TAX_URL,
} from '@/constants/sources';
import { CURRENT_TAX_YEAR, formatTaxYearDisplay } from '@/constants/taxRates';
import { getBlogCategories, getBlogPosts } from '@/lib/blog';
import { getLatestContentDate } from '@/lib/contentDates';
import { getCrawlableTaxFactsMarkdown } from '@/lib/crawlableTaxFacts';
import { SITE_URL } from '@/lib/metadata';
import type { BlogCategory, BlogPost } from '@/types/blog';

export const dynamic = 'force-static';
export const revalidate = 3600;

function sanitize(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, ' ')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .trim();
}

function getContentLastUpdated(posts: BlogPost[]): string {
  const contentDates = [
    RATES_LAST_VERIFIED,
    ...CURRENT_TAX_GUIDANCE.map(({ reviewedAt }) => reviewedAt),
    ...posts.flatMap((post) => [post.publishedAt, post.updatedAt]),
  ];

  return getLatestContentDate(contentDates) ?? RATES_LAST_VERIFIED;
}

export async function GET() {
  let posts: BlogPost[] = [];
  let categories: BlogCategory[] = [];

  try {
    const [fetchedPosts, fetchedCategories] = await Promise.all([
      getBlogPosts({ pageSize: 1000 }),
      getBlogCategories(),
    ]);
    posts = fetchedPosts as BlogPost[];
    categories = fetchedCategories;
  } catch {
    posts = [];
    categories = [];
  }

  const postsByCategory = new Map<string, BlogPost[]>();
  for (const post of posts) {
    const categoryPosts = postsByCategory.get(post.category) || [];
    categoryPosts.push(post);
    postsByCategory.set(post.category, categoryPosts);
  }

  const blogSections = categories
    .map((category) => {
      const categoryPosts = postsByCategory.get(category.slug) || [];
      if (categoryPosts.length === 0) return '';

      const postLinks = categoryPosts
        .map((post) => {
          const title = sanitize(post.title);
          const excerpt = sanitize(post.excerpt).slice(0, 150);
          const canonicalUrl = post.canonicalUrl ?? `${SITE_URL}/blog/${post.slug}`;
          return `- [${title}](${canonicalUrl}): ${excerpt}${post.excerpt.length > 150 ? '...' : ''}`;
        })
        .join('\n');

      return `## Blog Posts - ${category.name}\n\n${postLinks}`;
    })
    .filter(Boolean)
    .join('\n\n');

  const postsBySlug = new Map(posts.map((post) => [post.slug, post]));
  const reviewedGuidanceLinks = CURRENT_TAX_GUIDANCE.map(({ slug, reviewedAt }) => {
    const post = postsBySlug.get(slug);
    if (!post) return null;

    const title = sanitize(post.title);
    const excerpt = sanitize(post.excerpt).slice(0, 150);
    const canonicalUrl = post.canonicalUrl ?? `${SITE_URL}/blog/${post.slug}`;
    return `- [${title}](${canonicalUrl}) (reviewed ${reviewedAt}): ${excerpt}${post.excerpt.length > 150 ? '...' : ''}`;
  })
    .filter((line): line is string => Boolean(line))
    .join('\n');

  const lastUpdated = getContentLastUpdated(posts);
  const currentTaxYearDisplay = formatTaxYearDisplay(CURRENT_TAX_YEAR, { separator: '-' });
  const crawlableTaxFacts = getCrawlableTaxFactsMarkdown();

  const llmsTxt = `# PayeTax

> PayeTax helps people in the UK understand pay, tax and money through a take-home pay calculator, TaxInsights and Director Intelligence.

Last updated: ${lastUpdated}

The PAYE calculator uses official HMRC rates for ${currentTaxYearDisplay}. Interactive calculations run in the browser. PayeTax offers estimates and general guidance, not personalised tax advice.

## Crawler Policy

Search crawlers and AI crawlers are allowed. Public calculator, tool, blog, and policy pages may be indexed; operational and private paths such as /_vercel/ remain disallowed in robots.txt.

## Main Pages

- [Calculator](${SITE_URL}): Enter your pay and select Calculate to see estimated take-home pay, Income Tax, National Insurance, student loans and pension deductions
- [TaxInsights](${SITE_URL}/blog): A British publication about tax, money and work with ${posts.length} articles across ${categories.length} categories
- [Tools](${SITE_URL}/tools): Focused tax tools
- [About](${SITE_URL}/about): What PayeTax offers and how to use its estimates
- [Compliance](${SITE_URL}/compliance): Tax-rate sources and calculation limits
- [Privacy Policy](${SITE_URL}/privacy): Privacy policy and data handling

## Tools

- [Director Intelligence](${SITE_URL}/tools/director-guide): Compare salary and dividends, plan company cash and find guidance on records and deadlines for limited-company directors
- [Tax Code Decoder](${SITE_URL}/tools/tax-code-decoder): Decode and understand HMRC tax codes
- [Scottish Tax Calculator](${SITE_URL}/tools/scottish-tax-calculator): Scottish income tax calculations
- [National Insurance Calculator](${SITE_URL}/tools/national-insurance-calculator): NI contribution calculations
- [Marriage Allowance Calculator](${SITE_URL}/tools/marriage-allowance-calculator): Marriage Allowance eligibility and estimated savings

## Tax Sources

- [HMRC Income Tax Rates](${HMRC_INCOME_TAX_RATES_URL})
- [HMRC National Insurance Rates](${HMRC_NI_RATES_URL})
- [Revenue Scotland Tax Rates](${REVENUE_SCOTLAND_INCOME_TAX_URL})
- [Student Loan Repayment Thresholds](${HMRC_STUDENT_LOAN_REPAYMENT_URL})

${crawlableTaxFacts}

## Reviewed Current Tax Guidance

${reviewedGuidanceLinks || 'No reviewed guidance entries are currently available.'}

${blogSections}

## Technical Details

- Framework: Next.js, React, TypeScript
- Hosting: Vercel
- Analytics: Vercel Web Analytics and Speed Insights for cookieless visibility and performance signals; GA4 after consent
- Error monitoring: retained-surface Sentry
- Privacy: interactive calculations run in the browser and figures stay in memory while the page is open. The Privacy page offers removal of historically saved figures for this browser or installed app. Analytics and attached diagnostic context exclude calculator figures and financial attributes. Emailing results sends inputs to the server for email preparation
- PWA: installable progressive web app

## Optional

- [Sitemap](${SITE_URL}/sitemap.xml): Current retained public routes
- [Compliance](${SITE_URL}/compliance): HMRC compliance and tax rate verification
`;

  return new Response(llmsTxt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
