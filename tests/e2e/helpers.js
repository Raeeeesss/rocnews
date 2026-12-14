import { expect } from '@playwright/test';

/** Submit the sign-in form and wait for the server action to finish. Returns true on success. */
export async function signIn(page, email, password) {
  await page.goto('/signin');
  await skipPush(page);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const error = page.getByText('Email or password is incorrect.');
  await Promise.race([page.waitForURL((u) => !u.pathname.startsWith('/signin'), { timeout: 15_000 }), error.waitFor({ timeout: 15_000 })]).catch(() => {});
  if (await error.isVisible()) return false;
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  return true;
}

export async function signUp(page, email, password, name) {
  await page.goto('/signup');
  await skipPush(page);
  if (name) await page.getByLabel('Name (optional)').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 15_000 });
}

/**
 * Test browsers cannot get a push subscription, so set-up is told this browser
 * cannot show notifications (the same cookie its "Continue to RocNews" sets).
 */
export async function skipPush(page) {
  await page.context().addCookies([{ name: 'rn_setup_nopush', value: '1', url: new URL(page.url()).origin }]);
}

/** Finish the first-time set-up: keep the suggested topics and alerts. */
export async function finishSetup(page) {
  await expect(page.getByRole('heading', { name: 'What should RocNews bring you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/onboarding'), { timeout: 15_000 });
}
