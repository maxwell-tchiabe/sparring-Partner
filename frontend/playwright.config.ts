import { defineConfig, devices } from '@playwright/test'
import { testAuthSecret } from './tests/e2e/auth'

const baseURL = 'http://127.0.0.1:13000'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  workers: 1,
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node tests/e2e/mock-backend.cjs',
      url: 'http://127.0.0.1:18081/health',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npm run dev -- --hostname 127.0.0.1 --port 13000',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        AUTH_SECRET: testAuthSecret,
        AUTH_KEYCLOAK_ISSUER: 'http://127.0.0.1:18081/realms/sparring',
        AUTH_KEYCLOAK_ID: 'e2e-client',
        AUTH_KEYCLOAK_SECRET: 'e2e-client-secret',
        BACKEND_URL: 'http://127.0.0.1:18081',
        NEXT_DIST_DIR: '.next-playwright',
      },
    },
  ],
})
