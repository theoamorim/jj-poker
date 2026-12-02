import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const fallbackChromium = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/jj-poker/',
    viewport: { width: 390, height: 844 },
    launchOptions: existsSync(fallbackChromium) ? { executablePath: fallbackChromium } : {},
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/jj-poker/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
