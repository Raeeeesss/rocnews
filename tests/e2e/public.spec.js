import { expect, test } from '@playwright/test';

test.describe('public pages', () => {
  test('home shows ranked, verified stories and opportunities', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'RocNews home' }).first()).toBeVisible();
    const headlines = page.locator('article h2 a, article h3 a');
    expect(await headlines.count()).toBeGreaterThan(5);
    await expect(page.getByRole('heading', { name: 'Top stories' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Deadlines' })).toBeVisible();
    await page.screenshot({ path: `test-results/screens/home-${info.project.name}.png`, fullPage: false });
  });

  test('story page lists sources and explains verification', async ({ page }, info) => {
    await page.goto('/latest');
    await page.locator('article h2 a, article h3 a').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sources' })).toBeVisible();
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

  test('drafts and staff areas are hidden from the public', async ({ page, request }) => {
    expect((await page.goto('/opportunities/posthog-for-startups')).status()).toBe(404);
    expect((await page.goto('/admin')).status()).toBe(404);
    expect((await request.get('/api/cron/tick')).status()).toBe(401);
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
    await expect(page).toHaveURL(/\/latest$/);
    await page.goto('/kerala');
    await expect(page).toHaveURL(/\/india$/);
  });

  test('push and billing APIs refuse cross-site and unauthenticated calls', async ({ request }) => {
    expect((await request.post('/api/push/subscribe', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
    expect((await request.post('/api/billing/webhook', { data: '{}' })).status()).toBeGreaterThanOrEqual(400);
  });
});
