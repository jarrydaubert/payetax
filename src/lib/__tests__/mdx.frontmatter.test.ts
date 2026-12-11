jest.mock('next/cache', () => ({
  cacheLife: jest.fn(),
  cacheTag: jest.fn(),
}));
jest.mock('rehype-pretty-code', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('rehype-slug', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('remark-gfm', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/components/molecules/mdx-components', () => ({
  mdxComponents: {},
}));

import { POSTS_PER_PAGE } from '@/constants/blogCategories';
import { getBlogPostBySlug, getBlogPosts, getBlogPostsCount } from '@/lib/blog';
import { getPostBySlug } from '@/lib/mdx';

describe('repository MDX frontmatter', () => {
  it('parses representative arrays and booleans through gray-matter', () => {
    const post = getPostBySlug('beginners-guide-to-uk-taxation');

    expect(post).toMatchObject({
      slug: 'beginners-guide-to-uk-taxation',
      featured: true,
    });
    expect(post?.tags).toEqual(expect.arrayContaining([expect.any(String)]));
  });
});

describe('blog queries against published content', () => {
  it('joins index pages in listing order without duplicates or omissions', async () => {
    const total = await getBlogPostsCount();
    const listing = await getBlogPosts({ pageSize: total });
    const pages = await Promise.all(
      Array.from({ length: Math.ceil(total / POSTS_PER_PAGE) }, (_, index) =>
        getBlogPosts({ page: index + 1, pageSize: POSTS_PER_PAGE }),
      ),
    );
    const slugs = pages.flat().map((post) => post.slug);

    expect(total).toBeGreaterThan(0);
    expect(slugs).toEqual(listing.map((post) => post.slug));
    expect(new Set(slugs).size).toBe(total);
  });

  it('keeps listing and detail metadata aligned while loading the full article body', async () => {
    const listing = await getBlogPosts({ pageSize: await getBlogPostsCount() });
    for (const post of listing) {
      const raw = getPostBySlug(post.slug);
      const detail = await getBlogPostBySlug(post.slug);

      expect(post.content).toBe('');
      expect(raw?.content).toEqual(expect.stringMatching(/\S/));
      expect(detail).toEqual({ ...post, content: raw?.content });
    }
  });
});
