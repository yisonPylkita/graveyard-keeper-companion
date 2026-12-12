import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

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

test('renders the calculator and edits starting skull counts', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Corpse Calculator' })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Displayed red skulls' })).toHaveValue('2')
  await expect(page.getByRole('spinbutton', { name: 'Total white skulls' })).toHaveValue('5')
  await page.getByRole('button', { name: 'Increase Displayed red skulls' }).click()
  await expect(page.getByRole('spinbutton', { name: 'Displayed red skulls' })).toHaveValue('3')
  await expect(page.getByText(/3 red · 5 white/).first()).toBeVisible()
})

test('applies an injection, blocks duplicates, and supports undo and redo', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('tab', { name: /Embalming/ }).click()
  await page.getByRole('button', { name: /Lye injection/ }).click()
  await expect(page.getByText('1 of 1 steps')).toBeVisible()
  await expect(page.getByRole('button', { name: /Lye injection/ }).first()).toBeDisabled()
  await page.getByRole('button', { name: 'Undo action' }).click()
  await expect(page.getByText('0 of 1 steps')).toBeVisible()
  await page.getByRole('button', { name: 'Redo action' }).click()
  await expect(page.getByText('1 of 1 steps')).toBeVisible()
})

test('runs the optimizer, certifies the result, and applies the plan', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./')
  await page.getByRole('button', { name: /Find optimal preparation/ }).click()
  await expect(page.getByText('PROVEN OPTIMAL')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByText('22', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: /Apply plan to simulation/ }).click()
  await expect(page.getByText(/recorded operations/)).toBeVisible()
  await expect(page.getByText('22 total white').first()).toBeVisible()
})


test('loads the perfect 26 assembly and certifies a 26-white plan', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./')
  await page.getByText('Load a preset scenario').click()
  await page.getByRole('button', { name: /Perfect 26-skull assembly/ }).click()
  await expect(page.getByText('Advanced assembly loaded')).toBeVisible()
  await expect(page.getByText(/21 total white/).first()).toBeVisible()
  await page.getByRole('button', { name: /Find optimal preparation/ }).click()
  await expect(page.getByText('PROVEN OPTIMAL')).toBeVisible({ timeout: 25_000 })
  await expect(page.getByText('26 white').first()).toBeVisible()
  await page.getByRole('button', { name: /Apply plan to simulation/ }).click()
  await expect(page.getByText('0 red · 26 white').first()).toBeVisible()
})

test('saves a corpse and grave, then restores them after reload', async ({ page }) => {
  await page.goto('./')
  await page
    .getByRole('button', { name: /Save corpse/ })
    .first()
    .click()
  const corpseDialog = page.getByRole('dialog')
  await corpseDialog.getByLabel('Corpse name').fill('E2E saved corpse')
  await corpseDialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Saved corpse/)).toBeVisible()

  await page
    .getByRole('button', { name: /Save grave/ })
    .first()
    .click()
  const graveDialog = page.getByRole('dialog')
  await graveDialog.getByLabel(/Grave name or plot ID/).fill('E2E saved grave')
  await graveDialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Saved grave/)).toBeVisible()

  await page.getByRole('button', { name: 'Graveyard Planner' }).click()
  await expect(page.getByText('E2E saved grave').first()).toBeVisible()
  await expect
    .poll(async () =>
      page.evaluate(() => localStorage.getItem('gkc:state:v1')?.includes('E2E saved grave')),
    )
    .toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Graveyard Planner' })).toBeVisible()
  await expect(page.getByText('E2E saved grave').first()).toBeVisible()
  await page.getByRole('button', { name: 'Corpse Calculator' }).click()
  await expect(page.getByText('E2E saved corpse').first()).toBeVisible()
})

test('shares an executable plan through the URL fragment', async ({ page, context }) => {
  await page.goto('./')
  await page.getByRole('tab', { name: /Embalming/ }).click()
  await page.getByRole('button', { name: /Lye injection/ }).click()
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text: string) => {
      ;(window as unknown as { __shareUrl?: string }).__shareUrl = text
      return Promise.resolve()
    }
  })
  await page.getByRole('button', { name: /Share plan/ }).click()
  const shareUrl = await page.evaluate(
    () => (window as unknown as { __shareUrl?: string }).__shareUrl,
  )
  expect(shareUrl).toBeTruthy()
  const sharedPage = await context.newPage()
  await sharedPage.goto(shareUrl ?? '')
  await expect(sharedPage.getByText(/Loaded shared preparation/)).toBeVisible()
  await expect(sharedPage.getByText('1 of 1 steps')).toBeVisible()
  await sharedPage.close()
})

test('adds, inserts, extracts and enhances an organ in the workshop', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Organ Workshop' }).click()
  await page.getByRole('button', { name: /Add to storage/ }).click()
  await expect(page.getByText(/Added blood/)).toBeVisible()
  const row = page.locator('tbody tr').filter({ hasText: 'Blood' }).first()
  await row.getByRole('button', { name: 'Insert', exact: true }).click()
  await expect(page.getByText(/Inserted blood/)).toBeVisible()
  await page.getByRole('button', { name: 'Extract to tray' }).first().click()
  await page.getByRole('button', { name: /Blood/ }).first().click()
  await expect(page.getByText(/Enhance an extracted organ/)).toBeVisible()
  await page
    .getByRole('button', { name: /Enhance \+1/ })
    .first()
    .click()
  await expect(page.getByText(/Enhanced white/)).toBeVisible()
})

test('exports a valid backup and imports it into a fresh browser context', async ({
  page,
  browser,
}) => {
  await page.goto('./')
  await page
    .getByRole('button', { name: /Save corpse/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Corpse name').fill('Backup corpse')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /Export backup/ }).click()
  const download = await downloadPromise
  const path = await download.path()
  expect(path).toBeTruthy()
  const raw = await readFile(path ?? '', 'utf8')
  const parsed = JSON.parse(raw) as { app?: string; schemaVersion?: number }
  expect(parsed.app).toBe('graveyard-keeper-companion')
  expect(parsed.schemaVersion).toBe(1)

  const freshContext = await browser.newContext()
  const importedPage = await freshContext.newPage()
  await importedPage.goto('http://127.0.0.1:4173/graveyard-keeper-companion/#/settings')
  await importedPage.locator('input[type=file]').setInputFiles(path ?? '')
  await importedPage.waitForLoadState('networkidle')
  await importedPage.waitForTimeout(1200)
  await importedPage.getByRole('button', { name: 'Corpse Calculator' }).click()
  await expect(importedPage.getByText('Backup corpse')).toBeVisible()
  await freshContext.close()
})

test('loads a direct hash URL and avoids horizontal page overflow on mobile', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/graveyard-keeper-companion/#/zombies')
  await expect(page.getByRole('heading', { name: 'Zombie Calculator' })).toBeVisible()
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1)
})
