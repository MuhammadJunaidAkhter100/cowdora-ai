import { test, expect } from '@playwright/test';

test('auth page loads and has correct title', async ({ page }) => {
  await page.goto('/auth');
  await expect(page).toHaveTitle(/Sign in to Crowdora/i);
});
