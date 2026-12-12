import { expect, test, type Page } from '@playwright/test'

const errorsByPage = new WeakMap<Page, string[]>()

test.beforeEach(({ page }) => {
  const errors: string[] = []
  errorsByPage.set(page, errors)
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message}`))
})

test.afterEach(({ page }) => {
  expect(errorsByPage.get(page) ?? []).toEqual([])
})

test('shows the optimized corpse and standard six-step plan', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Graveyard Keeper Companion' })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('4')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('5')
  await expect(page.getByText('Optimal plan')).toBeVisible()
  await expect(page.getByText('Maximum grave rating')).toBeVisible()
  await expect(page.getByText('+12', { exact: true })).toBeVisible()
  await expect(page.getByText('30%', { exact: true })).toBeVisible()
  await expect(page.getByText('6 steps')).toBeVisible()
  for (const label of [
    'Lye injection',
    'Glue injection',
    'Silver injection',
    'Gold injection',
    'Remove fat',
    'Remove blood',
  ]) {
    await expect(page.getByText(label).first()).toBeVisible()
  }
  await expect(page.getByText('+7 W')).toBeVisible()
})

test('recalculates after editing the corpse counts and freshness', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('2')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('5')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('50')
  await expect(page.getByText(/white lost to decay/).first()).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('0', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Copy preparation plan')).toBeVisible()
})

test('settings can remove an injection and persist', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('checkbox', { name: /Gold/ }).uncheck()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Gold injection', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Maximum grave rating')).toBeVisible()
  await expect(page.getByText('+10', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Gold injection', { exact: true })).toHaveCount(0)
})

test('copies the preparation plan to the clipboard', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text: string) => {
      ;(window as unknown as { __plan?: string }).__plan = text
      return Promise.resolve()
    }
  })
  await page.getByRole('button', { name: /Copy preparation plan/ }).click()
  const plan = await page.evaluate(() => (window as unknown as { __plan?: string }).__plan)
  expect(plan).toContain('Graveyard Keeper corpse plan')
  expect(plan).toContain('1. Lye injection')
  expect(plan).toContain('Finish: 0 red / 12 white')
  await expect(page.getByRole('button', { name: /Plan copied/ })).toBeVisible()
})

test('keeps inputs and settings after reload', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('6')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('8')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('85')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Best grave decorations available').selectOption('16')
  await page.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('6')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('8')
  await expect(page.getByRole('spinbutton', { name: 'Freshness percentage' })).toHaveValue('85')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByLabel('Best grave decorations available')).toHaveValue('16')
})

test('renders without page overflow on a narrow viewport', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Graveyard Keeper Companion' })).toBeVisible()
  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1)
})
