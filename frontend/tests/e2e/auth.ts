import { encode } from 'next-auth/jwt'
import type { Page } from '@playwright/test'

export const testAuthSecret = 'playwright-only-auth-secret-not-for-production'
const sessionCookieName = 'authjs.session-token'

export async function signInAsTestUser(page: Page) {
  const sessionToken = await encode({
    token: {
      sub: 'test-user',
      name: 'Test User',
      email: 'test@example.com',
      accessToken: 'e2e-access-token',
      refreshToken: 'e2e-refresh-token',
      expiresAt: Math.floor(Date.now() / 1000) + 60 * 60,
    },
    secret: testAuthSecret,
    salt: sessionCookieName,
    maxAge: 60 * 60,
  })

  await page.context().addCookies([
    {
      name: sessionCookieName,
      value: sessionToken,
      url: 'http://127.0.0.1:13000',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 60 * 60,
    },
  ])
}
