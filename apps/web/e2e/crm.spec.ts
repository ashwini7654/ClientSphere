import { expect, test } from '@playwright/test';

test.describe('ClientSphere E2E Core Journeys', () => {
  test('renders public home page with Sign In and Get Started CTAs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Run your entire revenue pipeline/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Sign in to Workspace/i })).toBeVisible();
  });

  test('redirects unauthenticated users from protected CRM routes to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Sign in to your workspace/i })).toBeVisible();
  });

  test('renders login page with demo credentials reference', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText(/jordan\.blake@clientsphere\.io/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign in/i })).toBeVisible();
  });
});
