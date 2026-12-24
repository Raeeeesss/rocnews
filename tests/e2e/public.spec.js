import { expect, test } from '@playwright/test';
import { signIn } from './helpers.js';
import { E2E_ADMIN_EMAIL as email, E2E_ADMIN_PASSWORD as password } from './global-setup.mjs';

test.describe('visitors who are not signed in', () => {
  test("see today's front page, and sign in to read a story", async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Free credits, betas and startup programmes');
    await expect(page.getByRole('link', { name: 'Login' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The whole story, A to Z.' })).toBeVisible();
    // Headlines and pictures are public; the story pages behind them are for readers.
    const stories = page.locator('main a[href^="/story/"]');
    if (await stories.count()) {
      await expect(page.getByRole('heading', { name: /Newest/ })).toBeVisible();
      const href = await stories.first().getAttribute('href');
      await page.goto(href);
      await expect(page).toHaveURL(/\/signin\?next=%2Fstory%2F/);
      await page.goto('/');
    }
    // The page explains the product: steps, sources and the nine sections, each linking to its feed.
    await expect(page.getByRole('heading', { name: 'From the newsroom to your phone in minutes.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /sources, straight from the newsroom/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Inside RocNews.' })).toBeVisible();
    expect(await page.locator('main h4').count()).toBe(16);
    // Real logos with the names under them, and real screens in the tour.
    expect(await page.locator('main img[src^="/images/sources/"]').count()).toBeGreaterThan(30);
    expect(await page.locator('main img[src^="/images/screens/"]').count()).toBeGreaterThan(5);
    await expect(page.locator('section[aria-labelledby="lp-cover"] a[href="/security"]')).toHaveCount(1);
    await page.screenshot({ path: `test-results/screens/landing-${info.project.name}.png`, fullPage: false });
    await page.locator('section[aria-labelledby="lp-cover"] a[href="/security"]').click();
    await expect(page).toHaveURL(/\/signin\?next=%2Fsecurity/);
  });

  test('are sent to sign in from every news page', async ({ page }) => {
    for (const path of ['/ai', '/search?q=india', '/brief']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/signin\?next=/);
    }
  });

  test('can see what each programme is, but not how to apply', async ({ page }) => {
    await page.goto('/opportunities');
    await page.locator('main li a[href^="/opportunities/"]').first().click();
    await expect(page.getByText('See who qualifies and how to apply')).toBeVisible();
    await expect(page.locator('main')).not.toContainText('Required documents');
    await expect(page.locator('main a[target="_blank"]')).toHaveCount(0);
  });

  test('drafts and staff areas stay hidden', async ({ page }) => {
    await page.goto('/opportunities/posthog-for-startups');
    await expect(page.locator('body')).not.toContainText('PostHog for Startups');
    expect((await page.goto('/admin')).status()).toBe(404);
  });

  test('can read the image credits', async ({ page }) => {
    await page.goto('/about/image-credits');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Image credits');
    expect(await page.locator('main img').count()).toBeGreaterThan(20);
  });
});

test.describe('reading (signed in)', () => {
  // Sign in once and reuse the session: sign-in is rate-limited per account.
  let cookies;
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext();
    expect(await signIn(await ctx.newPage(), email, password)).toBe(true);
    ({ cookies } = await ctx.storageState());
    await ctx.close();
  });
  test.beforeEach(async ({ context }) => {
    await context.addCookies(cookies);
  });

  test('home shows ranked, verified stories with pictures and opportunities', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'RocNews home' }).first()).toBeVisible();
    const headlines = page.locator('article h2 a, article h3 a');
    expect(await headlines.count()).toBeGreaterThan(5);
    await expect(page.getByRole('heading', { name: 'Top stories' })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Deadlines' })).toBeVisible();
    // Every pictured story has a picture, and nothing on the page is rounded.
    const lead = page.locator('article .pic img').first();
    await expect(lead).toBeVisible();
    expect(await lead.evaluate((img) => getComputedStyle(img).borderRadius)).toBe('0px');
    await page.screenshot({ path: `test-results/screens/home-${info.project.name}.png`, fullPage: false });
  });

  test('story page has a picture with a credit, lists sources and explains verification', async ({ page }, info) => {
    await page.goto('/');
    await page.locator('#all-news a[href^="/story/"]').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('figure img').first()).toBeVisible();
    await expect(page.locator('figure figcaption').first()).not.toBeEmpty();
    await expect(page.getByRole('heading', { name: 'Sources', exact: true })).toBeVisible();
    await expect(page.getByText('How verified is this?')).toBeVisible();
    const external = page.locator('ol a[target="_blank"]');
    expect(await external.count()).toBeGreaterThan(0);
    await expect(external.first()).toHaveAttribute('rel', /noopener/);
    await page.screenshot({ path: `test-results/screens/story-${info.project.name}.png` });
  });

  test('expired programme is never shown as open; full programme shows FULL', async ({ page }) => {
    await page.goto('/opportunities/google-for-startups-accelerator-india-2026');
    await expect(page.locator('main').getByText('Closed', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /^Apply on/ })).toHaveCount(0);
    await page.goto('/opportunities/claude-for-startups');
    await expect(page.locator('main').getByText('Full', { exact: true }).first()).toBeVisible();
  });

  test('opportunity filters work', async ({ page }, info) => {
    await page.goto('/opportunities');
    await page.getByRole('link', { name: /Open to Indian founders/ }).click();
    await expect(page).toHaveURL(/india=1/);
    await page.getByRole('link', { name: /^Open now/ }).click();
    await expect(page).toHaveURL(/status=open/);
    await page.screenshot({ path: `test-results/screens/opportunities-${info.project.name}.png` });
  });

  test('search returns results', async ({ page }) => {
    await page.goto('/search?q=india');
    await expect(page.getByRole('heading', { name: /Stories \(\d+\)/ })).toBeVisible();
  });

  test('pricing and legal pages explain the subscription', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('One plan');
    await expect(page.getByText('$1', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/merchant of record/).first()).toBeVisible();
    await page.goto('/refunds');
    await expect(page.getByRole('heading', { name: 'Cancelling' })).toBeVisible();
  });

  test('removed sections redirect into the tech feed', async ({ page }) => {
    await page.goto('/sports');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/kerala');
    await expect(page).toHaveURL(/\/india$/);
  });

  test('push and billing APIs refuse cross-site and unauthenticated calls', async ({ request }) => {
    expect((await request.post('/api/push/subscribe', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
    expect((await request.post('/api/billing/webhook', { data: '{}' })).status()).toBeGreaterThanOrEqual(400);
  });
});
