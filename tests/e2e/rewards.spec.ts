import { test, expect } from '@playwright/test';

// Smoke test: rewards route is protected; verify redirect for unauthenticated users
// (CRUD flows can be enabled later by injecting a mock session and intercepting Supabase requests.)
test('rewards route requires auth', async ({ page }) => {
  await page.goto('/rewards');
  await expect(page).toHaveURL(/\/auth/);
});
