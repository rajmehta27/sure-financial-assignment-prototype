import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function start(page: Page, name: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'I agree' }).click();
  await page.getByRole('button', { name: `Use ${name}’s report` }).click();
  await expect(page.getByRole('heading', { name: 'What affects your score' })).toBeVisible();
}
const open = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true }).click();

async function setSlider(page: Page, label: RegExp, value: string) {
  await page.getByRole('slider', { name: label }).fill(value);
}

test('report to plan to dispute to checked result', async ({ page }) => {
  await start(page, 'Asha');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Your report may contain a mistake',
  );

  await open(page, 'What if?');
  await setSlider(page, /Cash/, '40000');
  await setSlider(page, /applications/, '0');
  await page.getByRole('checkbox').check();
  await expect(page.getByText('803 to 816', { exact: true })).toBeVisible();

  await open(page, 'My plan');
  await page.getByRole('button', { name: 'Build my plan' }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText('Dispute');
  await page.getByRole('button', { name: /Mark done: Pay/ }).click();
  await expect(page.getByRole('button', { name: /Undo: Pay/ })).toBeVisible();

  await page.getByRole('link', { name: 'Prepare the letter' }).click();
  await page.getByRole('button', { name: /Prepare a dispute for Meridian Recoveries/ }).click();
  await page.getByRole('button', { name: /Create letter/ }).click();
  await expect(page.getByText('Confirm that the facts are true')).toBeVisible();
  await page.getByRole('checkbox', { name: /checked my own records/ }).check();
  await page.getByRole('button', { name: /Create letter/ }).click();
  await expect(page.getByText('Waiting for the lender, day 0')).toBeVisible();
  await page.getByText('Show the letter').click();
  await expect(page.getByText('This loan is listed twice')).toBeVisible();

  await open(page, 'My plan');
  await expect(page.getByText('Only the 2 steps')).toBeVisible();
  await page.getByRole('button', { name: 'Simulate the next report' }).click();
  await expect(page.getByRole('region', { name: 'Last result' })).toContainText('684 →');
  await expect(page.getByText(/Simulated time/)).toBeVisible();
});

test('overdue borrower is told to pay that first', async ({ page }) => {
  await start(page, 'Kabir');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pay the ₹3,000 overdue first');
  await open(page, 'My plan');
  await page.getByRole('button', { name: 'Build my plan' }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Clear ₹3,000 overdue');
});

test('withdrawing consent removes the report', async ({ page }) => {
  await start(page, 'Meera');
  await open(page, 'Privacy');
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Withdraw consent' }).click();
  await expect(page.getByText('we hold no reports')).toBeVisible();
  await open(page, 'Overview');
  await expect(page.getByRole('button', { name: 'I agree' })).toBeVisible();
});

test('signed-out visitors are sent home, and accounts can be created', async ({ page }) => {
  await page.goto('/plan');
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Create an account instead' }).click();
  await page.getByLabel('Email').fill(`test-${Date.now()}-${Math.random()}@example.com`);
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();
  await page.getByLabel('Password').fill('a long password');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'I agree' })).toBeVisible();
});

test('every screen passes automated accessibility checks and fits the viewport', async ({
  page,
}) => {
  const check = async (name: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map((v) => `${name}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  };
  await page.goto('/');
  await check('home');
  await start(page, 'Asha');
  await check('overview');
  await open(page, 'My plan');
  await page.getByRole('button', { name: 'Build my plan' }).click();
  await expect(page.getByRole('heading', { name: 'Did it work?' })).toBeVisible();
  await check('plan');
  for (const name of ['What if?', 'Disputes', 'Home loan', 'Privacy']) {
    await open(page, name);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await check(name);
  }
});
