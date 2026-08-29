import { expect, test } from '@playwright/test';

test.describe('dashboard', () => {
  test('renders node state on the server, before any JavaScript runs', async ({
    browser,
  }) => {
    // The operator's first paint should be real balances, not a spinner. With
    // scripting disabled nothing but the SSR output can produce them.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');

    await expect(page.getByText('Outbound liquidity')).toBeVisible();
    await expect(page.getByTestId('block-height')).not.toHaveText('block —');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await context.close();
  });

  test('shows balances, channel counts and node identity', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText(/of channel capacity is outbound/)).toBeVisible();
    await expect(page.getByText(/\d+ active · \d+ inactive/)).toBeVisible();
    await expect(page.getByText('terminal-demo').first()).toBeVisible();
  });

  test('unit preference applies everywhere and survives a reload', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByTestId('unit-toggle');
    await expect(toggle).toHaveText('sats');

    await toggle.click();
    await expect(toggle).toHaveText('BTC');

    // Persisted to IndexedDB, so it has to come back after a full reload.
    await page.reload();
    await expect(page.getByTestId('unit-toggle')).toHaveText('BTC');

    await page.goto('/channels');
    await expect(page.getByTestId('unit-toggle')).toHaveText('BTC');
  });

  test('navigates to each section', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('link', { name: 'Channels' }).click();
    await expect(page.getByRole('heading', { name: 'Channels' })).toBeVisible();

    await page.getByRole('link', { name: 'Loop' }).click();
    await expect(page.getByRole('heading', { name: 'Loop' })).toBeVisible();

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });
});
