import { expect, test } from '@playwright/test'
import { signInAsTestUser } from './auth'

test('redirects unauthenticated dashboard requests to login', async ({ page }) => {
  await page.goto('/dashboard')

  await expect(page).toHaveURL(/\/login\?redirectTo=%2Fdashboard/)
  await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible()
})

test('shows dashboard data for an authenticated user', async ({ page }) => {
  await signInAsTestUser(page)
  await page.goto('/dashboard')

  await expect(page.getByRole('heading', { name: 'Your Progress' })).toBeVisible()
  await expect(page.getByText('Vocabulary')).toBeVisible()
  await expect(page.getByText('12')).toBeVisible()
})

test('creates a chat session and displays the assistant reply', async ({ page }) => {
  await signInAsTestUser(page)
  await page.goto('/chat')

  const messagesLoaded = page.waitForResponse(
    (response) =>
      response.url().includes('/api/proxy/api/messages/e2e-session-1') &&
      response.status() === 200,
  )
  await page.getByRole('button', { name: 'New Session' }).click()
  await expect(page).toHaveURL(/\/chat\/e2e-session-1$/)
  await messagesLoaded

  await page.getByPlaceholder('Message EvoChat...').fill('Help me practice English')
  await page.getByTitle('Send message').click()

  await expect(page.getByText('Help me practice English')).toBeVisible()
  await expect(page.getByText('Mocked assistant response')).toBeVisible()
})
