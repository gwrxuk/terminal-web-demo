import { expect, test } from '@playwright/test';

test.describe('loop swaps', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/swaps');
  });

  test('rejects an amount outside the swap terms before quoting', async ({ page }) => {
    await page.getByTestId('swap-amount').fill('1000');

    await expect(page.getByText('Minimum swap is 250,000 sats')).toBeVisible();
    await expect(page.getByTestId('get-quote')).toBeDisabled();
  });

  test('quotes, confirms, and follows the swap to completion', async ({ page }) => {
    await page.getByTestId('swap-amount').fill('1000000');
    await page.getByTestId('get-quote').click();

    const review = page.getByTestId('quote-review');
    await expect(review).toBeVisible();
    await expect(page.getByTestId('quote-total-fee')).toContainText(/\d/);

    await page.getByTestId('confirm-swap').click();
    await expect(page.getByTestId('new-swap')).toBeVisible();

    // The new swap is the newest row. Scoping to it matters: the seeded history
    // already contains a settled swap, so an unscoped SUCCESS assertion would
    // pass without the new one ever progressing.
    const newest = page.getByTestId('swap-row').first();
    await expect(newest).toContainText('Loop Out');
    await expect(newest.getByTestId('swap-state-INITIATED')).toBeVisible();

    // The swap server publishes an HTLC, reveals the preimage, then settles.
    // Polling has to carry the row all the way through without a reload.
    await expect(newest.getByTestId('swap-state-HTLC_PUBLISHED')).toBeVisible({
      timeout: 15_000,
    });
    await expect(newest.getByTestId('swap-state-SUCCESS')).toBeVisible({
      timeout: 30_000,
    });
  });

  test('editing the amount invalidates a quote already on screen', async ({ page }) => {
    await page.getByTestId('swap-amount').fill('1000000');
    await page.getByTestId('get-quote').click();
    await expect(page.getByTestId('quote-review')).toBeVisible();

    await page.getByTestId('swap-amount').fill('2000000');

    // Confirming against a fee computed for a different amount must be impossible.
    await expect(page.getByTestId('quote-review')).toBeHidden();
    await expect(page.getByTestId('get-quote')).toBeVisible();
  });

  test('switching direction drops the routing fee line', async ({ page }) => {
    await page.getByTestId('swap-amount').fill('1000000');
    await page.getByTestId('get-quote').click();
    await expect(page.getByText('Off-chain routing')).toBeVisible();

    await page.getByTestId('kind-LOOP_IN').click();
    await page.getByTestId('get-quote').click();

    await expect(page.getByTestId('quote-review')).toBeVisible();
    await expect(page.getByText('Off-chain routing')).toBeHidden();
  });
});
