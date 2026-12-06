/**
 * E2E Tests: SEO and Blog Navigation
 *
 * Essential SEO and meta data tests to ensure proper search engine indexing
 * and user navigation between calculator and blog pages.
 *
 * @see https://playwright.dev/docs/writing-tests
 */

import { expect, test } from '@playwright/test';

test.describe('Essential SEO Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to page
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Dismiss cookie banner if it appears
    const acceptCookiesButton = page.locator('button:has-text("Accept All")');
    const cookieBannerVisible = await acceptCookiesButton.isVisible().catch(() => false);
    if (cookieBannerVisible) {
      await acceptCookiesButton.click();
      await expect(acceptCookiesButton)
        .toBeHidden({ timeout: 5000 })
        .catch(() => {});
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🍪 Cookie banner dismissed');
    }
  });

  test.describe('Homepage Meta Data', () => {
    test('should have proper page title', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Checking homepage title...');

      // Check page title
      await expect(page).toHaveTitle(/UK.*Tax.*Calculator.*PayeTax/i);

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('✅ Homepage title is correct');
    });

    test('should have meta description', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Checking meta description...');

      // Check meta description exists
      const metaDescription = page.locator('meta[name="description"]');
      await expect(metaDescription).toHaveAttribute('content', /.+/);

      const content = await metaDescription.getAttribute('content');
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log(`📝 Meta description: ${content?.substring(0, 50)}...`);
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('✅ Meta description exists');
    });

    test('should have structured data schema', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Checking structured data schemas...');

      // Check for structured data scripts - we now have 1 script with SoftwareApplication schema
      const structuredDataScripts = page.locator('script[type="application/ld+json"]');
      const scriptCount = await structuredDataScripts.count();

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log(`📊 Found ${scriptCount} structured data script(s)`);

      expect(scriptCount).toBeGreaterThanOrEqual(1);

      // Verify key structured data exists
      const scriptContents = await structuredDataScripts.allTextContents();
      const combinedContent = scriptContents.join(' ');
      expect(combinedContent).toContain('"@type":"SoftwareApplication"');

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('✅ Structured data schema verified');
    });

    test('should have primary calculator CTA', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Checking calculator CTA visibility...');

      const calculatorCta = page.getByRole('link', { name: /open calculator/i });
      await expect(calculatorCta).toBeVisible({ timeout: 10000 });

      const href = (await calculatorCta.getAttribute('href')) ?? '';
      expect(href).toMatch(/\/calculator|#tax-calculator/);

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('✅ Calculator CTA present');
    });
  });

  test.describe('Missing Page Meta Data', () => {
    test('should not inherit homepage discovery metadata', async ({ page }) => {
      const response = await page.goto('/definitely-not-a-published-page', {
        waitUntil: 'domcontentloaded',
      });

      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle('Page Not Found | PayeTax');
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        'The requested PayeTax page could not be found.',
      );
      const robotsMeta = page.locator('meta[name="robots"]');
      const robotsDirectives = await robotsMeta.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('content') ?? ''),
      );
      expect(robotsDirectives.length).toBeGreaterThan(0);
      expect(robotsDirectives.every((directive) => directive.includes('noindex'))).toBe(true);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
      await expect(page.locator('meta[property="og:title"]')).toHaveCount(0);
      await expect(page.locator('meta[property="og:description"]')).toHaveCount(0);
      await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
      await expect(page.locator('meta[name="twitter:title"]')).toHaveCount(0);
      await expect(page.locator('meta[name="twitter:description"]')).toHaveCount(0);
    });
  });

  test.describe('Blog Navigation', () => {
    test.beforeEach(async ({ page }) => {
      // Navigate to blog
      await page.goto('/blog', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await expect(page.getByRole('main')).toBeVisible({ timeout: 10000 });

      // Dismiss cookie banner if it appears
      const acceptCookiesButton = page.locator('button:has-text("Accept All")');
      const cookieBannerVisible = await acceptCookiesButton.isVisible().catch(() => false);
      if (cookieBannerVisible) {
        await acceptCookiesButton.click();
        await expect(acceptCookiesButton)
          .toBeHidden({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('should load blog page with proper heading', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Checking blog page heading...');

      const heading = page.getByRole('heading', {
        level: 1,
        name: 'UK Tax Guides & PAYE Insights',
        exact: true,
      });
      await expect(heading).toBeVisible({ timeout: 10000 });

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('✅ Blog heading found');

      // Take screenshot for visual verification
      await page.screenshot({
        path: 'audit-outputs/test-results/seo-blog-page.png',
        fullPage: false,
      });
    });

    test('should navigate back to calculator from blog', async ({ page }) => {
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🔍 Testing navigation back to calculator...');

      // Prefer explicit blog CTA; fallback to general calculator nav link.
      const ctaLink = page.getByRole('link', { name: /try the free calculator/i });
      const navLink = page
        .getByRole('link', { name: /^calculator$/i })
        .or(page.getByRole('link', { name: /open calculator/i }))
        .first();
      const homeLink = (await ctaLink.count()) > 0 ? ctaLink.first() : navLink;

      await expect(homeLink).toBeVisible();

      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log('🎯 Clicking calculator link from blog...');

      await homeLink.click();
      await page
        .waitForURL((url) => {
          const pathname = url.pathname;
          return pathname === '/' || pathname.startsWith('/calculator');
        })
        .catch(() => {});
      await page.waitForLoadState('domcontentloaded').catch(() => {});

      // Should arrive at calculator page
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'UK PAYE tax calculator See your take-home pay',
          exact: true,
        }),
      ).toBeVisible({ timeout: 10000 });

      const currentURL = page.url();
      // biome-ignore lint/suspicious/noConsole: Test debugging output
      console.log(`✅ Navigated back to calculator: ${currentURL}`);
    });

    test('publishes the tax-code guide at its established URL with the correct advice', async ({
      page,
    }) => {
      await expect(page.getByRole('article').first()).toBeVisible();
      await page.goto('/blog/category/tax-basics');
      const guidePath = '/blog/understanding-uk-tax-codes';
      const guideLink = page.getByRole('main').getByRole('link', {
        name: /UK Tax Codes Explained.*1257L.*K500.*BR/i,
      });
      await expect(guideLink).toHaveAttribute('href', guidePath);
      await guideLink.click();

      await expect(page).toHaveURL(new RegExp(`${guidePath}$`));
      const article = page.getByRole('article');
      await expect(article.getByRole('heading', { level: 1 })).toContainText(
        'UK Tax Codes Explained',
      );
      // HMRC 2026/27 annual allowance and basic rate: (£30,000 − £12,570) × 20%.
      // https://www.gov.uk/income-tax-rates
      await expect(article.getByText(/Annual Income Tax:.*£3,486/)).toBeVisible();
      await expect(
        article.getByText(/K500.*roughly £5,000 a year.*work out your tax/),
      ).toBeVisible();
      await expect(article.getByText(/owe £5,000/i)).toHaveCount(0);
      await expect(
        article.getByText(
          /50% overriding limit.*all tax codes.*at most 50% of each relevant payment as PAYE Income Tax/,
        ),
      ).toBeVisible();
      await expect(
        article.getByText(
          /SD0 intermediate \(21%\).*SD1 higher \(42%\).*SD2 advanced \(45%\).*SD3 top \(48%\)/,
        ),
      ).toBeVisible();
      await expect(
        article.getByText(/PayeTax estimates that job’s PAYE and its 50% limit/),
      ).toBeVisible();
      await expect(
        article.getByText(/Combined take-home.*before any separate Income Tax/),
      ).toBeVisible();
      await expect(
        article.getByText(/Month 1 basis.*no year-to-date payroll figures/),
      ).toBeVisible();

      await expect(page).toHaveTitle(/UK Tax Codes Explained.*1257L.*K500.*BR/);
      await expect(page).not.toHaveTitle(/\b20\d{2}\b/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://payetax.co.uk${guidePath}`,
      );
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /2026\/27/);
      const structuredData = page.locator('script[type="application/ld+json"]');
      await expect
        .poll(async () =>
          (await structuredData.allTextContents()).map((schema) => JSON.parse(schema)),
        )
        .toContainEqual(
          expect.objectContaining({
            '@type': 'FAQPage',
            mainEntity: expect.arrayContaining([
              expect.objectContaining({
                name: 'What is the standard tax code for 2026/27?',
                acceptedAnswer: expect.objectContaining({
                  text: expect.stringContaining('1257L'),
                }),
              }),
            ]),
          }),
        );
      await expect(article.locator('[id="k-codes-when-you-owe-money"]')).toHaveCount(1);
      await expect(article.locator('[id="scottish-tax-codes-the-weird-cousin"]')).toHaveCount(1);
    });
  });
});
