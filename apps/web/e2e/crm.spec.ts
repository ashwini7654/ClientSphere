import { expect, test } from '@playwright/test';

test.describe('ClientSphere E2E Core Journeys', () => {
  test('renders login page and navigates CRM dashboard', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();

    await page.goto('/dashboard');
    await expect(page.getByText(/ClientSphere/i)).toBeVisible();
  });

  test('displays pipeline Kanban stages and opens opportunity detail drawer', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.getByText('Qualification')).toBeVisible();
    await expect(page.getByText('Negotiation')).toBeVisible();

    await page.getByText('Northstar Enterprise Renewal & Expansion').click();
    await expect(page.getByLabel(/pipeline stage/i)).toBeVisible();
  });

  test('supports lead search and conversion modal workflow', async ({ page }) => {
    await page.goto('/leads');
    await expect(page.getByText('Elena Rostova')).toBeVisible();

    await page.getByRole('button', { name: /convert to deal/i }).first().click();
    await expect(page.getByRole('button', { name: /create opportunity/i })).toBeVisible();
  });

  test('walks through the 3-step CSV import wizard', async ({ page }) => {
    await page.goto('/imports');
    await expect(page.getByText('Data Import Wizard')).toBeVisible();
    await page.getByRole('button', { name: /continue to field mapping/i }).click();
    await page.getByRole('button', { name: /preview validation & dedup/i }).click();
    await expect(page.getByText(/Validation & Deduplication Preview/i)).toBeVisible();
  });
});
