/**
 * Blog Library Tests
 * Coverage Audit - PAYTAX-160
 *
 * Tests for blog post management functions:
 * - getBlogPosts
 * - getBlogPostBySlug
 * - getBlogCategories
 * - getRelatedPosts
 */

import type { BlogPost } from '@/types/blog';

// Mock next/cache
jest.mock('next/cache', () => ({
  cacheLife: jest.fn(),
  cacheTag: jest.fn(),
}));

// Mock mdx module
jest.mock('@/lib/mdx', () => ({
  getAllPosts: jest.fn(),
  getPostBySlug: jest.fn(),
}));

// Mock blog config
jest.mock('@/config/blog.config', () => ({
  BLOG_CATEGORIES: [
    { slug: 'tax-basics', name: 'Tax Basics', description: 'Tax fundamentals' },
    { slug: 'income-tax', name: 'Income Tax', description: 'Income tax info' },
    { slug: 'national-insurance', name: 'National Insurance', description: 'NI info' },
  ],
  BLOG_CONFIG: {
    postsPerPage: 2,
    relatedPostsCount: 3,
  },
  getCategoryBySlug: jest.fn((slug: string) => ({
    slug,
    name: slug.replace(/-/g, ' '),
    description: `Description for ${slug}`,
  })),
}));

import { getAllPosts, getPostBySlug } from '@/lib/mdx';
import {
  getBlogCategories,
  getBlogPostBySlug,
  getBlogPosts,
  getBlogPostsCount,
  getRelatedPosts,
} from '../blog';

const mockGetAllPosts = getAllPosts as jest.Mock;
const mockGetPostBySlug = getPostBySlug as jest.Mock;

// Sample mock post data
const createMockPost = (overrides: Partial<ReturnType<typeof getAllPosts>[0]> = {}) => ({
  slug: 'test-post',
  title: 'Test Post Title',
  excerpt: 'Test excerpt',
  publishedAt: '2025-01-15',
  category: 'tax-basics',
  readingTime: 5,
  wordCount: 1000,
  featured: false,
  author: 'Test Author',
  tags: ['tax', 'uk'],
  seoKeywords: ['tax', 'uk'],
  ...overrides,
});

const mockPosts = [
  createMockPost({
    slug: 'post-1',
    title: 'Alpha Post',
    publishedAt: '2025-01-10',
    category: 'tax-basics',
    featured: true,
  }),
  createMockPost({
    slug: 'post-2',
    title: 'Beta Post',
    publishedAt: '2025-01-15',
    category: 'income-tax',
  }),
  createMockPost({
    slug: 'post-3',
    title: 'Gamma Post',
    publishedAt: '2025-01-05',
    category: 'tax-basics',
    tags: ['tax', 'basics'],
  }),
];

describe('blog.ts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAllPosts.mockReturnValue(mockPosts);
  });

  describe('getBlogPosts', () => {
    it('returns the first page using the configured default size', async () => {
      const posts = await getBlogPosts();
      expect(posts.map((post) => post.slug)).toEqual(['post-2', 'post-1']);
    });

    it('returns posts in descending publication order', async () => {
      const posts = await getBlogPosts({ pageSize: 3 });
      // Most recent first
      expect(posts[0].slug).toBe('post-2'); // Jan 15
      expect(posts[1].slug).toBe('post-1'); // Jan 10
      expect(posts[2].slug).toBe('post-3'); // Jan 5
    });

    it('should filter by category', async () => {
      const posts = await getBlogPosts({ categories: ['tax-basics'] });
      expect(posts).toHaveLength(2);
      for (const post of posts) {
        expect(post.category).toBe('tax-basics');
      }
    });

    it('returns the expected posts on successive pages and none past the end', async () => {
      const first = await getBlogPosts({ page: 1, pageSize: 2 });
      const second = await getBlogPosts({ page: 2, pageSize: 2 });
      const beyond = await getBlogPosts({ page: 3, pageSize: 2 });

      expect(first.map((post) => post.slug)).toEqual(['post-2', 'post-1']);
      expect(second.map((post) => post.slug)).toEqual(['post-3']);
      expect(beyond).toEqual([]);
    });

    it('filters before paging and preserves input order for tied dates across pages', async () => {
      mockGetAllPosts.mockReturnValue([
        createMockPost({ slug: 'older', publishedAt: '2025-01-05' }),
        createMockPost({ slug: 'tie-first', publishedAt: '2025-01-10' }),
        createMockPost({
          slug: 'other-category',
          publishedAt: '2025-01-20',
          category: 'income-tax',
        }),
        createMockPost({ slug: 'tie-second', publishedAt: '2025-01-10' }),
        createMockPost({ slug: 'newer', publishedAt: '2025-01-15' }),
      ]);
      const options = { categories: ['tax-basics'], pageSize: 2 };
      const first = await getBlogPosts({ ...options, page: 1 });
      const second = await getBlogPosts({ ...options, page: 2 });

      expect(first.map((post) => post.slug)).toEqual(['newer', 'tie-first']);
      expect(second.map((post) => post.slug)).toEqual(['tie-second', 'older']);
    });
  });

  describe('getBlogPostBySlug', () => {
    it('should return post when found', async () => {
      // getPostBySlug returns the listing shape plus full content.
      const mockPost = {
        ...createMockPost({
          slug: 'test-slug',
          canonicalUrl: 'https://payetax.co.uk/blog/test-slug',
        }),
        content: 'Full post content',
      };
      mockGetPostBySlug.mockReturnValue(mockPost);

      const post = await getBlogPostBySlug('test-slug');
      expect(post).not.toBeNull();
      expect(post?.slug).toBe('test-slug');
      expect(post?.canonicalUrl).toBe('https://payetax.co.uk/blog/test-slug');
    });

    it('should return null when post not found', async () => {
      mockGetPostBySlug.mockReturnValue(null);

      const post = await getBlogPostBySlug('non-existent');
      expect(post).toBeNull();
    });
  });

  describe('getBlogCategories', () => {
    it('should return all categories with post counts', async () => {
      const categories = await getBlogCategories();
      expect(categories).toHaveLength(3);
    });

    it('should include count for each category', async () => {
      const categories = await getBlogCategories();
      const taxBasics = categories.find((c) => c.slug === 'tax-basics');
      expect(taxBasics?.count).toBe(2);
    });

    it('should return 0 count for categories with no posts', async () => {
      const categories = await getBlogCategories();
      const nationalInsurance = categories.find((c) => c.slug === 'national-insurance');
      expect(nationalInsurance?.count).toBe(0);
    });
  });

  describe('getBlogPostsCount', () => {
    it('should return total post count', async () => {
      const count = await getBlogPostsCount();
      expect(count).toBe(3);
    });
  });

  describe('getRelatedPosts', () => {
    it('should return related posts by category', async () => {
      const currentPost: BlogPost = {
        id: 'current',
        slug: 'current-post',
        title: 'Current Post',
        excerpt: 'Excerpt',
        publishedAt: '2025-01-01',
        category: 'tax-basics',
        content: '',
        published: true,
        tags: ['tax'],
      };

      const related = await getRelatedPosts(currentPost);
      expect(related.length).toBeGreaterThan(0);
      // Should not include current post
      for (const post of related) {
        expect(post.slug).not.toBe('current-post');
      }
    });

    it('should prioritize posts in same category', async () => {
      const currentPost: BlogPost = {
        id: 'current',
        slug: 'current-post',
        title: 'Current Post',
        excerpt: 'Excerpt',
        publishedAt: '2025-01-01',
        category: 'tax-basics',
        content: '',
        published: true,
        tags: [],
      };

      const related = await getRelatedPosts(currentPost);
      // Related posts should be from same category when available
      expect(related[0].category).toBe('tax-basics');
    });

    it('should limit results', async () => {
      const currentPost: BlogPost = {
        id: 'current',
        slug: 'current-post',
        title: 'Current Post',
        excerpt: 'Excerpt',
        publishedAt: '2025-01-01',
        category: 'tax-basics',
        content: '',
        published: true,
        tags: [],
      };

      const related = await getRelatedPosts(currentPost, 1);
      expect(related).toHaveLength(1);
    });
  });
});
