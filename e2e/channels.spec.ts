import { expect, test } from '@playwright/test';

test.describe('channels', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/channels');
    await expect(page.getByTestId('channel-row').first()).toBeVisible();
  });

  test('filters, sorts, and totals the visible rows', async ({ page }) => {
    const rows = page.getByTestId('channel-row');
    const initialCount = await rows.count();
    expect(initialCount).toBeGreaterThan(5);

    await page.getByTestId('channel-filter').fill('ACINQ');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('ACINQ');

    await page.getByTestId('channel-filter').fill('');
    await expect(rows).toHaveCount(initialCount);

    // Sorting is a pure reorder: the row count must not change.
    await page.getByTestId('sort-capacity').click();
    await expect(page.getByRole('columnheader', { name: /capacity/i })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    await expect(rows).toHaveCount(initialCount);
  });

  test('hiding inactive channels removes exactly the offline ones', async ({ page }) => {
    const rows = page.getByTestId('channel-row');
    const before = await rows.count();
    const offline = await page.getByText('offline').count();
    expect(offline).toBeGreaterThan(0);

    await page.getByTestId('hide-inactive').check();

    await expect(rows).toHaveCount(before - offline);
    await expect(page.getByText('offline')).toHaveCount(0);
  });

  test('opens channel detail and starts a scoped Loop Out', async ({ page }) => {
    await page.getByTestId('channel-filter').fill('ACINQ');
    await page.getByTestId('channel-row').first().click();

    const detail = page.getByTestId('channel-detail');
    await expect(detail).toBeVisible();
    await expect(detail).toContainText('Spendable outbound');
    await expect(detail).toContainText('Channel reserve');

    await detail.getByTestId('loop-out-channel').click();

    await expect(page).toHaveURL(/\/swaps/);
    await expect(page.getByText('ACINQ')).toBeVisible();
  });

  test('surfaces a node failure with a retry instead of an empty table', async ({
    page,
  }) => {
    await page.goto('/channels?simulate=error');

    const alert = page.getByTestId('notice');
    await expect(alert).toContainText('Could not list channels');
    await expect(alert.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});
