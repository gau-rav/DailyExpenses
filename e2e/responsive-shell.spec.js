import { expect, test } from '@playwright/test'

async function useSignedInFixtures(page, expenses = []) {
  await page.addInitScript(() => localStorage.setItem('penny-onboarding-complete', '1'))
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (!url.pathname.startsWith('/api/')) return route.continue()
    let response = { ok: true }

    if (url.pathname === '/api/auth/me') {
      response = {
        authenticated: true,
        user: { id: 'browser-test-user', email: 'browser@example.test', name: 'Browser Test', firstName: 'Browser' },
      }
    } else if (url.pathname === '/api/expenses' && request.method() === 'GET') {
      response = url.searchParams.has('includeDeleted')
        ? { ok: true, expenses: [], deleted: [] }
        : { ok: true, expenses, deleted: [] }
    } else if (url.pathname === '/api/budgets') {
      response = { ok: true, hasSaved: true, budgets: { daily: 1500, weekly: 6500, monthly: 24000 } }
    } else if (url.pathname === '/api/user-settings') {
      response = { ok: true, currency: 'INR' }
    } else if (url.pathname === '/api/current-monthly-cycle') {
      response = { ok: true, monthlyCycle: { startDate: null } }
    } else if (url.pathname === '/api/integrations/status') {
      response = {
        ok: true,
        enabled: false,
        pendingCount: 0,
        gmail: { connected: false, configured: false, loaded: true, status: 'disconnected' },
      }
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(response) })
  })
}

test('expenses page starts with this month and loads older records when scrolled', async ({ page }, testInfo) => {
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  const currentMonth = `${dateParts.year}-${dateParts.month}`
  const previousMonth = new Date(Date.UTC(Number(dateParts.year), Number(dateParts.month) - 2, 1)).toISOString().slice(0, 7)
  const expenses = [
    ...Array.from({ length: 7 }, (_, index) => ({
      id: `current-${index}`,
      title: `Current expense ${index + 1}`,
      amount: 100,
      category: 'Grocery',
      payment: 'UPI',
      date: `${currentMonth}-${String(index + 1).padStart(2, '0')}`,
      status: 'Paid',
    })),
    ...Array.from({ length: 25 }, (_, index) => ({
      id: `older-${index}`,
      title: `Older expense ${index + 1}`,
      amount: 10,
      category: 'Grocery',
      payment: 'UPI',
      date: `${previousMonth}-${String(index + 1).padStart(2, '0')}`,
      status: 'Paid',
    })),
  ]

  await useSignedInFixtures(page, expenses)
  await page.goto('/expenses')

  await expect(page.locator('.page-title p')).toContainText('7 logged')
  await expect(page.locator('.page-title p')).toContainText('this month')
  await expect(page.getByText('Older expense 25')).toBeHidden()
  await expect(page.getByText('Scroll to load more expenses…')).toBeVisible()

  if (testInfo.project.name === 'desktop-chromium') {
    await page.locator('.content').evaluate(element => element.scrollTo(0, element.scrollHeight))
  } else {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  }

  await expect(page.getByText('Older expense 25')).toBeVisible()
  await expect(page.locator('.page-title p')).toContainText('27 logged')
})

test('calendar day plus opens an expense form with that date preselected', async ({ page }) => {
  await useSignedInFixtures(page)
  await page.goto('/calendar')

  const addTodayButton = page.locator('.calendar-day.is-today .calendar-day-add')
  await expect(addTodayButton).toBeVisible()
  await addTodayButton.click()

  const dialog = page.getByRole('dialog', { name: 'Add expense' })
  await expect(dialog).toBeVisible()
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  await expect(dialog.getByLabel('Date', { exact: true })).toHaveValue(`${dateParts.year}-${dateParts.month}-${dateParts.day}`)
})

test('desktop shell stays within the viewport and opens a keyboard-dismissible expense dialog', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop viewport assertions run in the desktop project')
  await useSignedInFixtures(page)
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening|night), Browser/ })).toBeVisible()
  await expect(page.locator('.sidebar')).toBeVisible()
  await expect(page.locator('.mobile-bottom-nav')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page).toHaveScreenshot('dashboard-desktop.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
    mask: [page.locator('.page-title h1'), page.locator('.page-title .eyebrow')],
  })

  await page.getByRole('button', { name: 'Add expense' }).first().click()
  await expect(page.getByRole('dialog', { name: 'Add expense' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Add expense' })).toBeHidden()
})

test('mobile shell uses the mobile navigation and quick-add sheet without horizontal overflow', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile viewport assertions run in the mobile project')
  await useSignedInFixtures(page)
  await page.goto('/')

  await expect(page.locator('.sidebar')).toBeHidden()
  await expect(page.locator('.mobile-bottom-nav')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page).toHaveScreenshot('dashboard-mobile.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
    mask: [page.locator('.page-title h1'), page.locator('.page-title .eyebrow')],
  })

  await page.getByRole('button', { name: 'Add expense' }).last().click()
  await expect(page.getByRole('dialog', { name: 'Quick Add' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Quick Add' })).toBeHidden()
})
