import { test, expect } from '@playwright/test';

// Basic production readiness checks for Twitch Extension surfaces

test.describe('Twitch Extension Surfaces', () => {
  const setupConsoleGuards = (page: any) => {
    const errors: string[] = [];
    page.on('console', (msg: any) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err: any) => errors.push(String(err?.message || err)));
    return errors;
  };

  test('Panel has noindex, skip link, H1, and no console errors', async ({ page }) => {
    const errors = setupConsoleGuards(page);
    await page.goto('/ext/panel');

    // SEO robots
    const robots = await page.getAttribute('meta[name="robots"]', 'content');
    expect(robots).toContain('noindex');

    // Skip link present
    await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);

    // Single H1 exists (sr-only ok)
    await expect(page.locator('h1')).toContainText('Twitch Extension Panel');

    expect(errors, `Console errors on /ext/panel: ${errors.join('\n')}`).toEqual([]);
  });

  test('Overlay is noindex, non-interactive, announces sentiment, and no console errors', async ({ page }) => {
    const errors = setupConsoleGuards(page);
    await page.goto('/ext/overlay');

    // SEO robots
    const robots = await page.getAttribute('meta[name="robots"]', 'content');
    expect(robots).toContain('noindex');

    // Non-interactive overlay root
    const root = page.locator('#main-content');
    const cls = (await root.getAttribute('class')) || '';
    expect(cls).toContain('pointer-events-none');
    await expect(root).toHaveAttribute('inert', '');

    // Aria live region for sentiment updates
    await expect(page.locator('[role="status"][aria-live="polite"]')).toHaveCount(1);

    expect(errors, `Console errors on /ext/overlay: ${errors.join('\n')}`).toEqual([]);
  });
});

