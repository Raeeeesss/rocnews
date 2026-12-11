import { expect, test } from '@playwright/test';
import { signIn } from './helpers.js';
import { E2E_ADMIN_EMAIL as email, E2E_ADMIN_PASSWORD as password } from './global-setup.mjs';

// The admin account is provisioned in the local database by global-setup.mjs.
async function signInOrUp(page) {
  expect(await signIn(page, email, password)).toBe(true);
}

test('admin can see dashboard, sources, editorial and run a job', async ({ page }) => {
  await signInOrUp(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/admin-dashboard.png' });
  await page.goto('/admin/sources');
  await expect(page.getByRole('heading', { name: /Sources/ })).toBeVisible();
  await page.goto('/admin/editorial');
  await expect(page.getByRole('heading', { name: 'Editorial' })).toBeVisible();
  await page.goto('/admin/jobs');
  const row = page.locator('li', { hasText: 'opportunity_status' }).first();
  await row.getByRole('button', { name: 'Run now' }).click();
  await expect(row.getByText(/opportunity_status finished/)).toBeVisible({ timeout: 30_000 });
  await page.goto('/admin/opportunities');
  await expect(page.getByRole('heading', { name: /Opportunities/ })).toBeVisible();
});
