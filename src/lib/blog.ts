// src/lib/blog.ts
/**
 * Blog library for managing local MDX blog posts
 * Native Next.js 16 implementation with direct file-system access
 * OPTIMIZED: Server-side caching with Cache Components
 */

import { cacheLife, cacheTag } from 'next/cache';
import { BLOG_CATEGORIES, BLOG_CONFIG, getCategoryBySlug } from '@/config/blog.config';
import { getPostBySlug as getMDXPostBySlug, getAllPosts as getMDXPosts } from '@/lib/mdx';
import type { BlogCategory, BlogPaginationOptions, BlogPost, RelatedPost } from '@/types/blog';

/**
 * Convert MDX post to BlogPost type
 */
function convertMDXPost(post: ReturnType<typeof getMDXPosts>[0]): BlogPost {
  const categoryData = getCategoryBySlug(post.category);

  return {
    id: post.slug,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    publishedAt: post.publishedAt,
    category: post.category,
    content: '', // Will be loaded separately if needed
    categoryData,

    // Optional fields
    updatedAt: post.updatedAt || post.publishedAt,
    featured: post.featured,
    editorsPick: post.editorsPick,
    published: true, // All posts in /content/blog are published
    author: post.author || 'PayeTax Team',
    readTime: `${post.readingTime} min read`,
    tags: post.tags || post.seoKeywords || [],
    image: post.image,
    imageAlt: post.imageAlt,
    readingTime: post.readingTime,
    wordCount: post.wordCount,

    // SEO fields
    seoTitle: post.seoTitle || post.title,
    seoDescription: post.seoDescription || post.excerpt,
    seoKeywords: post.seoKeywords || post.tags || [],
    canonicalUrl: post.canonicalUrl,
  };
}

/**
 * Get all published posts (cached)
 * Returns posts sorted by publishedAt desc (newest first) as the canonical order
 */
const BLOG_CACHE_PROFILE = { stale: 600, revalidate: 3600, expire: 86400 } as const;

// Keep Editor's Picks aligned with current traffic priorities rather than publish date.
const EDITORS_PICKS_ORDER = [
  'student-loan-repayment-changes-2025-26',
  '100k-tax-trap-avoid-60-percent-tax-2025',
  'salary-sacrifice-explained-2025-26',
  'spring-statement-2026-uk-what-to-expect',
  'scottish-vs-english-tax-rates-2026-comparison',
] as const;

// biome-ignore lint/suspicious/useAwait: `use cache` helpers stay async for Next.js cache components.
async function getAllCachedPosts(): Promise<BlogPost[]> {
  'use cache';
  cacheLife(BLOG_CACHE_PROFILE);
  cacheTag('blog');

  const posts = getMDXPosts();
  // All posts in /content/blog are published
  // Sort by publishedAt desc as canonical order
  return posts
    .map(convertMDXPost)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

/**
 * Get a page of published posts in newest-first order.
 */
export async function getBlogPosts({
  page = 1,
  pageSize = BLOG_CONFIG.postsPerPage,
  categories,
}: BlogPaginationOptions = {}): Promise<BlogPost[]> {
  const allPosts = await getAllCachedPosts();
  const categorySet = new Set(categories);
  const posts = categorySet.size
    ? allPosts.filter((post) => categorySet.has(post.category))
    : allPosts;
  const start = (page - 1) * pageSize;
  return posts.slice(start, start + pageSize);
}

/**
 * Get a single blog post by slug (cached)
 * PAYTAX-77: Added caching for individual post lookups
 */
// biome-ignore lint/suspicious/useAwait: `use cache` helpers stay async for Next.js cache components.
async function getCachedBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  'use cache';
  cacheLife(BLOG_CACHE_PROFILE);
  cacheTag('blog', `blog-post:${slug}`);

  const post = getMDXPostBySlug(slug);

  return post ? { ...convertMDXPost(post), content: post.content } : null;
}

/**
 * Get a single blog post by slug
 * PAYTAX-77: Now uses cached implementation (async)
 */
export async function getBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  return await getCachedBlogPostBySlug(slug);
}

/**
 * Get all categories from config with post counts
 * Returns ALL categories from BLOG_CATEGORIES, even if they have 0 posts
 */
export async function getBlogCategories(): Promise<BlogCategory[]> {
  const allPosts = await getAllCachedPosts();
  const categoryMap = new Map<string, number>();

  // Count posts per category
  for (const post of allPosts) {
    categoryMap.set(post.category, (categoryMap.get(post.category) || 0) + 1);
  }

  // Return ALL categories from config (not just ones with posts)
  return BLOG_CATEGORIES.map((category) => ({
    ...category,
    count: categoryMap.get(category.slug) || 0,
  }));
}

/**
 * Get the total number of published posts.
 */
export async function getBlogPostsCount(): Promise<number> {
  return (await getAllCachedPosts()).length;
}

/**
 * Get editor's picks posts
 * Primary: Posts with editorsPick: true frontmatter
 * Fallback: Most recent posts if insufficient picks (allPosts is sorted by publishedAt desc)
 */
export async function getEditorsPicks(limit: number = 5): Promise<BlogPost[]> {
  // getAllCachedPosts returns posts sorted by publishedAt desc
  const allPosts = await getAllCachedPosts();

  // Filter for editor's picks
  const orderedSlugs = new Map<string, number>(
    EDITORS_PICKS_ORDER.map((slug, index) => [slug, index]),
  );
  const editorsPicks = allPosts
    .filter((post) => post.editorsPick === true)
    .sort((a, b) => {
      const aIndex = orderedSlugs.get(a.slug);
      const bIndex = orderedSlugs.get(b.slug);

      if (aIndex !== undefined && bIndex !== undefined) return aIndex - bIndex;
      if (aIndex !== undefined) return -1;
      if (bIndex !== undefined) return 1;

      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

  // If we have enough editor's picks, return them
  if (editorsPicks.length >= limit) {
    return editorsPicks.slice(0, limit);
  }

  // Backfill with most recent posts (excluding already picked)
  const pickedSlugs = new Set(editorsPicks.map((p) => p.slug));
  const recentPosts = allPosts
    .filter((p) => !pickedSlugs.has(p.slug))
    .slice(0, limit - editorsPicks.length);

  return [...editorsPicks, ...recentPosts].slice(0, limit);
}

/**
 * Get the newest published posts.
 */
export async function getLatestPosts(limit: number = 5): Promise<BlogPost[]> {
  const allPosts = await getAllCachedPosts();
  return allPosts.slice(0, limit);
}

/**
 * Get related posts based on category and tags
 */
export async function getRelatedPosts(
  currentPost: BlogPost,
  limit: number = BLOG_CONFIG.relatedPostsCount,
): Promise<RelatedPost[]> {
  const allPosts = await getAllCachedPosts();

  // Score posts by relevance
  const scoredPosts = allPosts
    .filter((post) => post.slug !== currentPost.slug) // Exclude current post
    .map((post) => {
      let score = 0;

      // Same category: +10 points
      if (post.category === currentPost.category) {
        score += 10;
      }

      // Shared tags: +1 point per tag
      const sharedTags = post.tags?.filter((tag) => currentPost.tags?.includes(tag)) || [];
      score += sharedTags.length;

      return { post, score };
    })
    .filter((item) => item.score > 0) // Only include posts with some relevance
    .sort((a, b) => {
      // Sort by score, then by recency as tie-breaker
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.post.publishedAt).getTime() - new Date(a.post.publishedAt).getTime();
    })
    .slice(0, limit);

  // Convert to RelatedPost format
  return scoredPosts.map(({ post }) => ({
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
    category: post.category,
  }));
}
