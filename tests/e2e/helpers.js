import { expect } from '@playwright/test';

/** Submit the sign-in form and wait for the server action to finish. Returns true on success. */
export async function signIn(page, email, password) {
  await page.goto('/signin');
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
  if (name) await page.getByLabel('Name (optional)').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 15_000 });
}
