import { expect, test } from '@playwright/test';
import { signIn, signUp } from './helpers.js';

const email = `e2e-${Date.now()}@example.test`;
const password = 'correct-horse-battery-9';

test.describe.serial('signed-in reader', () => {
  test('sign up → onboarding preset → For You', async ({ page }) => {
    await page.goto('/signup');
    await page.getByLabel('Name (optional)').fill('E2E Reader');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByRole('button', { name: /^Founder/ }).click();
    await expect(page.getByText(/Founder preset applied/)).toBeVisible();
    await page.getByRole('link', { name: 'Go to my feed' }).click();
    await expect(page.getByRole('heading', { name: 'For You', level: 1 })).toBeVisible();
    await expect(page.getByText(/Why you’re seeing this/).first()).toBeVisible();
  });

  test('bookmark, track, follow, collect', async ({ page }) => {
    expect(await signIn(page, email, password)).toBe(true);

    // Bookmark the lead story on /latest
    await page.goto('/latest');
    const first = page.locator('article').first();
    const title = (await first.locator('h2 a, h3 a').first().textContent()).trim();
    await first.getByRole('button', { name: 'Bookmark' }).click();
    await expect(first.getByRole('button', { name: 'Remove bookmark' })).toBeVisible();

    // Track an open opportunity
    await page.goto('/opportunities/eic-accelerator');
    await page.getByLabel('Track this opportunity').selectOption('interested');
    await expect(page.getByText(/Saved to your tracker/)).toBeVisible();
    await page.goto('/opportunities/tracker');
    await expect(page.getByRole('link', { name: /EIC Accelerator/ })).toBeVisible();

    // Follow a topic
    await page.goto('/topics/nvidia');
    await page.getByRole('button', { name: 'Follow' }).click();
    await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
    await page.goto('/following');
    await expect(page.getByRole('link', { name: 'Nvidia' })).toBeVisible();

    // Collection
    await page.goto('/collections');
    await page.getByLabel('Name').fill('Read later');
    await page.getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByText('Collection created.')).toBeVisible();
    await page.goto('/bookmarks');
    await expect(page.getByRole('link', { name: title })).toBeVisible();
    await page.getByLabel('Add to collection').first().selectOption({ label: 'Read later' });
    await expect(page.getByText('Added')).toBeVisible();
  });

  test('another user cannot see my collection (RLS)', async ({ page, browser }) => {
    expect(await signIn(page, email, password)).toBe(true);
    await page.goto('/collections');
    await page.getByRole('link', { name: /Read later/ }).click();
    await page.waitForURL(/\/collections\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Read later', level: 1 })).toBeVisible();
    const url = page.url();

    const other = await browser.newContext();
    const p2 = await other.newPage();
    await signUp(p2, `e2e-other-${Date.now()}@example.test`, password);
    const res = await p2.goto(url);
    expect(res.status()).toBe(404);
    await other.close();
  });

  test('preferences save and sign out', async ({ page }) => {
    expect(await signIn(page, email, password)).toBe(true);
    await page.goto('/preferences');
    await page.getByRole('button', { name: 'Save preferences' }).click();
    await expect(page.getByText(/Preferences saved/)).toBeVisible();
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  });
});
