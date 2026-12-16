import { expect } from '@playwright/test';

/** Submit the sign-in form and wait for the server action to finish. Returns true on success. */
export async function signIn(page, email, password) {
  await page.goto('/signin');
  await skipPush(page);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const error = page.getByText('Email or password is incorrect.');
  await Promise.race([page.waitForURL((u) => !u.pathname.startsWith('/signin'), { timeout: 15_000 }), error.waitFor({ timeout: 15_000 })]).catch(() => {});
  if (await error.isVisible()) return false;
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  return true;
}

/** Sign up (email and password only; the name is set later in Account). */
export async function signUp(page, email, password) {
  await page.goto('/signup');
  await skipPush(page);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /^(Create account|Continue)$/ }).click();
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 15_000 });
}

/**
 * Test browsers cannot get a push subscription, so set-up is told this browser
 * cannot show notifications (the same cookie its "Continue to RocNews" sets).
 */
export async function skipPush(page) {
  await page.context().addCookies([{ name: 'rn_setup_nopush', value: '1', url: new URL(page.url()).origin }]);
}

/** Finish the first-time set-up: switch on one topic (nothing is on by itself), keep the suggested alerts. */
export async function finishSetup(page) {
  await expect(page.getByRole('heading', { name: 'What should RocNews bring you?' })).toBeVisible();
  const ai = page.getByRole('switch', { name: /^AI\b/ });
  if (!(await ai.isChecked())) await ai.check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/onboarding'), { timeout: 15_000 });
}
