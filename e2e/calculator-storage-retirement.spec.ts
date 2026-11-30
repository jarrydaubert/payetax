import { expect, type Locator, type Page, test } from '@playwright/test';
import { openCalculatorForAmountEntry } from './helpers/calculator-ui';

const legacyStorage = {
  'payetax-remember-figures': JSON.stringify({ version: 1, id: 'old-opt-in', enabled: true }),
  'tax-calculator-storage': JSON.stringify({
    version: 0,
    state: { input: { salary: 54321.98 }, _rememberId: 'old-opt-in' },
  }),
  'director-guide-storage': JSON.stringify({
    version: 4,
    state: { formData: { revenue: 87654.32 }, selectedStrategy: 'allSalary' },
  }),
};

function readStorage(page: Page, keys: string[]) {
  return page.evaluate(
    (names) => Object.fromEntries(names.map((name) => [name, localStorage.getItem(name)])),
    keys,
  );
}

function privacyLink(page: Page) {
  return page
    .getByRole('navigation', { name: 'Footer navigation' })
    .getByRole('link', { name: 'Privacy', exact: true });
}

async function enterAmount(field: Locator, value: string) {
  await field.click();
  await field.press('ControlOrMeta+A');
  await field.pressSequentially(value);
  await field.blur();
}

test('ignores historical calculator storage until the Privacy action removes only those keys @critical', async ({
  page,
  isMobile,
}) => {
  await page.goto('/privacy#cookies');
  await page.evaluate((legacy) => {
    for (const [key, value] of Object.entries(legacy)) localStorage.setItem(key, value);
    localStorage.setItem('taxTrapAlertDismissed', 'true');
    localStorage.setItem('pwa-install-banner-dismissed-at', String(Date.now()));
  }, legacyStorage);
  const keys = Object.keys(legacyStorage);
  const unrelated = [
    'cookie-consent',
    'cookie-consent-timestamp',
    'taxTrapAlertDismissed',
    'pwa-install-banner-dismissed-at',
  ];
  const before = await readStorage(page, unrelated);

  await openCalculatorForAmountEntry(page, isMobile);
  await expect(page.getByTestId('salary-input')).toHaveValue('0.00');
  await expect(page.getByTestId('tax-results')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Remember figures' })).toHaveCount(0);

  await page.goto('/tools/director-guide');
  const sales = page.getByTestId('director-revenue-input');
  await expect(sales).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Your results' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Remember figures' })).toHaveCount(0);
  await enterAmount(sales, '100000.25');
  await expect(sales).toHaveValue('£100,000.25');
  expect(await readStorage(page, keys)).toEqual(legacyStorage);

  await privacyLink(page).click();
  const remove = page.getByRole('button', { name: 'Remove previously saved figures' });
  await expect(remove).toHaveAccessibleDescription(/finish and close other PayeTax tabs/i);
  expect(await readStorage(page, keys)).toEqual(legacyStorage);
  if (isMobile) await remove.tap();
  else await remove.press('Enter');
  await expect(page.getByText(/Removal complete for this browser or installed app/)).toBeVisible();
  expect(await readStorage(page, keys)).toEqual(Object.fromEntries(keys.map((key) => [key, null])));
  expect(await readStorage(page, unrelated)).toEqual(before);

  await page.goBack();
  await expect(sales).toHaveValue('£100,000.25');
  await page.reload();
  await expect(sales).toHaveValue('');
  expect(await readStorage(page, keys)).toEqual(Object.fromEntries(keys.map((key) => [key, null])));
});

test('PAYE retains its submitted result across in-app navigation and starts fresh on reload @critical', async ({
  page,
  context,
  isMobile,
}) => {
  await openCalculatorForAmountEntry(page, isMobile);
  const salary = page.getByTestId('salary-input');
  const calculate = page.getByTestId('calculate-button');
  const results = page.getByTestId('tax-results');
  await enterAmount(salary, '40000');
  await expect(results).toHaveCount(0);
  if (isMobile) await calculate.tap();
  else await calculate.press('Enter');
  await expect(results).toBeVisible();
  await enterAmount(salary, '45000');

  await privacyLink(page).click();
  await expect(page.getByRole('button', { name: 'Remove previously saved figures' })).toBeVisible();
  await page.goBack();
  await expect(salary).toHaveValue('45,000.00');
  await expect(results).toBeVisible();

  const freshTab = await context.newPage();
  await freshTab.goto('/#tax-calculator');
  await expect(freshTab.getByTestId('salary-input')).toHaveValue('0.00');
  await expect(freshTab.getByTestId('tax-results')).toHaveCount(0);
  await freshTab.close();

  await page.reload();
  await expect(salary).toHaveValue('0.00');
  await expect(results).toHaveCount(0);
  expect(Object.values(await readStorage(page, Object.keys(legacyStorage)))).toEqual([
    null,
    null,
    null,
  ]);
});
