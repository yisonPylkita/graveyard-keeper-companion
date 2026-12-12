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

async function enableInjections(page: Page) {
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('checkbox', { name: 'Enable injections' }).check()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('6 steps')).toBeVisible({ timeout: 10_000 })
}

test('shows an organ-removal-only plan by default', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Graveyard Keeper Companion' })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('4')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('5')
  await expect(page.getByText('Optimal plan')).toBeVisible()
  await expect(page.getByText(/Organ removal only/)).toBeVisible()
  await expect(page.getByText('2 steps')).toBeVisible()
  await expect(page.getByText('Remove fat').first()).toBeVisible()
  await expect(page.getByText('Remove blood').first()).toBeVisible()
  await expect(page.getByText('Lye injection')).toHaveCount(0)
  await expect(page.getByText('Maximum grave rating')).toBeVisible()
  await expect(page.getByText('+7', { exact: true })).toBeVisible()
  await expect(page.getByText('18%', { exact: true })).toBeVisible()
  await expect(page.getByText('+2 W')).toBeVisible()
})

test('enables injections and shows the individual injection types', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByRole('checkbox', { name: /Gold/ })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Enable injections' }).check()
  await expect(page.getByRole('checkbox', { name: /Gold/ })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('6 steps')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Lye injection').first()).toBeVisible()
  await expect(page.getByText('Gold injection').first()).toBeVisible()
  await expect(page.getByText('Remove fat').first()).toBeVisible()
  await expect(page.getByText('+12', { exact: true })).toBeVisible()
  await expect(page.getByText('30%', { exact: true })).toBeVisible()
  await expect(page.getByText('+7 W')).toBeVisible()
})

test('can disable one injection type while keeping injections enabled', async ({ page }) => {
  await page.goto('./')
  await enableInjections(page)
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('checkbox', { name: /Gold/ }).uncheck()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Gold injection')).toHaveCount(0)
  await expect(page.getByText('+10', { exact: true })).toBeVisible({ timeout: 10_000 })
})

test('recalculates after editing the corpse counts and freshness', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('2')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('5')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('50')
  await expect(page.getByText(/white lost to decay/).first()).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: /Copy preparation plan/ })).toBeVisible()
})

test('copies the organ-removal plan to the clipboard', async ({ page }) => {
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
  expect(plan).toContain('Remove fat')
  expect(plan).toContain('Remove blood')
  expect(plan).toContain('Finish: 2 red / 7 white')
  await expect(page.getByRole('button', { name: /Plan copied/ })).toBeVisible()
})

test('keeps inputs, injection mode and settings after reload', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('6')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('8')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('85')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('checkbox', { name: 'Enable injections' }).check()
  await page.getByLabel('Best grave decorations available').selectOption('16')
  await page.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('6')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('8')
  await expect(page.getByRole('spinbutton', { name: 'Freshness percentage' })).toHaveValue('85')
  await expect(page.getByText(/Using the injection types/)).toBeVisible()
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByRole('checkbox', { name: 'Enable injections' })).toBeChecked()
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
