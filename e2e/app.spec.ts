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

function forecast(page: Page) {
  return page.locator('.forecast-panel')
}

async function enableInjections(page: Page) {
  await page.getByRole('checkbox', { name: 'Enable injections' }).check()
  await expect(page.getByRole('checkbox', { name: 'Gold injection' })).toBeEnabled()
  await expect(page.getByText('6 steps', { exact: true })).toBeVisible({ timeout: 10_000 })
}

test('renders the ledger with a dynamic organ-removal plan and no restore controls', async ({
  page,
}) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /Keeper’s Ledger/ })).toBeVisible()
  await expect(page.getByText('Graveyard Keeper Companion')).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('4')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('5')
  await expect(page.locator('.plan-status')).toContainText('Optimal plan')
  await expect(page.getByText(/Organ removal only/)).toBeVisible()
  await expect(page.getByText('2 steps', { exact: true })).toBeVisible()
  await expect(page.getByText('Remove fat').first()).toBeVisible()
  await expect(page.getByText('Remove blood').first()).toBeVisible()
  await expect(page.getByText('Lye injection')).toHaveCount(0)
  await expect(forecast(page)).toContainText('Maximum grave rating')
  await expect(forecast(page)).toContainText('+7')
  await expect(forecast(page)).toContainText('Zombie efficiency')
  await expect(forecast(page)).toContainText('18%')
  await expect(forecast(page)).toContainText('White skulls gained')
  await expect(forecast(page)).toContainText('+2')
  await expect(forecast(page)).toContainText('Injections used')
  await expect(page.getByText('In plan')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /restore/i })).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Enable injections' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Gold injection' })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: 'Allow removing fat' })).toBeChecked()
  await expect(page.getByText(/Heart, brain and intestines are variable/)).toBeVisible()
})

test('body-part choices constrain the plan without changing the intact corpse', async ({
  page,
}) => {
  await page.goto('./')
  const fatChoice = page.getByRole('checkbox', { name: 'Allow removing fat' })
  await fatChoice.uncheck()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('4')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('5')
  await expect(page.getByText('1 step', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Remove fat')).toHaveCount(0)
  await expect(page.getByText('Remove blood').first()).toBeVisible()
  await expect(page.getByText('In plan')).toHaveCount(1)
  await expect(forecast(page)).toContainText('+6')

  await fatChoice.focus()
  await page.keyboard.press('Space')
  await expect(fatChoice).toBeChecked()
  await expect(page.getByText('2 steps', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('4')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('5')

  await fatChoice.uncheck()
  await page.getByRole('checkbox', { name: 'Allow removing blood' }).uncheck()
  await expect(page.getByText('No preparation needed')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('In plan')).toHaveCount(0)
})

test('enables injection options inline and recalculates when one is removed', async ({ page }) => {
  await page.goto('./')
  await enableInjections(page)
  await expect(page.getByText('Lye injection').first()).toBeVisible()
  await expect(page.getByText('Gold injection').first()).toBeVisible()
  await expect(forecast(page)).toContainText('+12')
  await expect(forecast(page)).toContainText('30%')
  await expect(forecast(page)).toContainText('+7')
  await expect(forecast(page)).toContainText('Injections used')
  await page.getByRole('checkbox', { name: 'Gold injection' }).uncheck()
  await expect(page.getByText('Gold injection')).toHaveCount(0)
  await expect(page.getByText('5 steps', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(forecast(page)).toContainText('+10')
})

test('recalculates after editing skull counts and freshness', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('2')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('5')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('50')
  await expect(page.getByText(/white lost to decay/).first()).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Copy Plan' })).toBeVisible()
  await expect(forecast(page)).toContainText('Injections used')
  await expect(forecast(page)).toContainText('0')
})

test('copies the current optimized plan to the clipboard', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text: string) => {
      ;(window as unknown as { __plan?: string }).__plan = text
      return Promise.resolve()
    }
  })
  await page.getByRole('button', { name: 'Copy Plan' }).click()
  const plan = await page.evaluate(() => (window as unknown as { __plan?: string }).__plan)
  expect(plan).toContain('Graveyard Keeper corpse plan')
  expect(plan).toContain('Remove fat')
  expect(plan).toContain('Remove blood')
  expect(plan).toContain('Finish: 2 red / 7 white')
  expect(plan).toContain('Maximum grave rating: +7')
  await expect(page.getByRole('button', { name: 'Plan Copied' })).toBeVisible()
})

test('keeps inputs, removal choices, injection mode and decoration capacity after reload', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('6')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('8')
  await page.getByRole('spinbutton', { name: 'Freshness percentage' }).fill('85')
  await page.getByRole('checkbox', { name: 'Allow removing fat' }).uncheck()
  await page.getByRole('checkbox', { name: 'Enable injections' }).check()
  await page.getByRole('checkbox', { name: 'Gold injection' }).uncheck()
  await page.getByRole('radio', { name: /16, Game of Crone/ }).check()
  await page.waitForTimeout(400)
  await page.reload()
  await expect(page.getByRole('spinbutton', { name: 'Red skulls' })).toHaveValue('6')
  await expect(page.getByRole('spinbutton', { name: 'White skulls' })).toHaveValue('8')
  await expect(page.getByRole('spinbutton', { name: 'Freshness percentage' })).toHaveValue('85')
  await expect(page.getByRole('checkbox', { name: 'Allow removing fat' })).not.toBeChecked()
  await expect(page.getByText('5 of 6 allowed')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Enable injections' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Gold injection' })).not.toBeChecked()
  await expect(page.getByRole('radio', { name: /16, Game of Crone/ })).toBeChecked()
})

test('changes the grave rating ceiling with the selected decoration tier', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('spinbutton', { name: 'Red skulls' }).fill('0')
  await page.getByRole('spinbutton', { name: 'White skulls' }).fill('20')
  await expect(forecast(page)).toContainText('+12', { timeout: 10_000 })
  await expect(forecast(page)).toContainText('with 12 decoration slots')
  await page.getByRole('radio', { name: /26, Better Save Soul/ }).check()
  await expect(page.getByRole('radio', { name: /26, Better Save Soul/ })).toBeChecked()
  await expect(forecast(page)).toContainText('+22', { timeout: 10_000 })
  await expect(forecast(page)).toContainText('with 26 decoration slots')
})

test('fits the complete workflow on a short laptop viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /Keeper’s Ledger/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy Plan' })).toBeInViewport()
  const size = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }))
  expect(size.scrollHeight).toBeLessThanOrEqual(size.innerHeight + 1)
})

test('renders without horizontal overflow at narrow viewport sizes', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 760 })
    await page.goto('./')
    await expect(page.getByRole('heading', { name: /Keeper’s Ledger/ })).toBeVisible()
    const size = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1)
  }
})
