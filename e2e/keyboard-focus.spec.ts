import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('onboarding-completed', 'true');
    window.localStorage.setItem('onboarding-complete', 'true');
  });
});

test.describe('Keyboard and focus flows', () => {
  test('skip link moves focus to main content', async ({ page }) => {
    await page.goto('/');

    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /skip to main content/i });
    await expect(skipLink).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('keyboard shortcuts modal opens and closes with Escape', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /keyboard shortcuts/i }).click();
    const dialog = page.getByRole('dialog', { name: /keyboard shortcuts/i });
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('assistant dialog traps focus and closes with Escape', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /open ai assistant/i }).click();
    const dialog = page.locator('#assistant-dialog');
    await expect(dialog).toBeVisible();

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
    }

    const focusInsideDialog = await page.evaluate(() => {
      const active = document.activeElement;
      const dialogElement = document.getElementById('assistant-dialog');
      return Boolean(active && dialogElement && dialogElement.contains(active));
    });

    expect(focusInsideDialog).toBeTruthy();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test.describe('Responsive checks', () => {
  test('layout has no horizontal overflow on home', async ({ page }) => {
    await page.goto('/');

    const hasOverflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth > root.clientWidth + 1;
    });

    expect(hasOverflow).toBeFalsy();
  });

  test('assistant dialog stays inside viewport', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /open ai assistant/i }).click();
    const dialog = page.locator('#assistant-dialog');
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    const viewport = page.viewportSize();

    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();

    if (box && viewport) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    }
  });
});
