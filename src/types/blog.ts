// src/types/blog.ts
/**
 * Types for the custom blog system
 * Uses next-mdx-remote for MDX compilation and rendering
 */

/**
 * ISO 8601 date string (e.g., "2025-01-15")
 * Used for publishedAt, updatedAt fields
 */
export type ISODateString = string;

/**
 * Frontmatter structure for MDX blog posts
 * This defines all the metadata that can be included at the top of each .mdx file
 */
export interface BlogPostFrontmatter {
  // Required fields
  title: string;
  slug: string;
  excerpt: string;
  publishedAt: ISODateString;
  category: string; // category slug

  // Optional fields
  updatedAt?: ISODateString;
  featured?: boolean;
  editorsPick?: boolean; // Show in Editor's Picks sidebar
  author?: string;
  readTime?: string; // e.g., "5 min read"
  tags?: string[];
  image?: string; // relative path to image in /public/images/blog/
  imageAlt?: string;

  // SEO fields
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  canonicalUrl?: string;
}

/**
 * Complete blog post including content
 * This is what gets returned when reading and processing MDX files
 */
export interface BlogPost extends BlogPostFrontmatter {
  id: string; // generated from filename
  content: string; // MDX content (raw)
  categoryData?: BlogCategory; // populated category info
  published?: boolean; // publication status
  readingTime?: number; // calculated reading time in minutes
  wordCount?: number; // word count
}

/**
 * Category structure for blog organization
 *
 * Note: Also exported from blog.config.ts (inferred from Zod schema).
 * The `count` field is populated at runtime when querying posts.
 */
export interface BlogCategory {
  name: string;
  slug: string;
  description?: string;
  count?: number; // number of posts in this category
}

/**
 * Pagination options for blog queries
 */
export interface BlogPaginationOptions {
  page?: number;
  pageSize?: number;
  categories?: string[];
}

/**
 * Structure for related posts - derived from BlogPostFrontmatter to avoid drift
 */
export type RelatedPost = Pick<
  BlogPostFrontmatter,
  'title' | 'slug' | 'excerpt' | 'publishedAt' | 'readTime' | 'category'
>;
