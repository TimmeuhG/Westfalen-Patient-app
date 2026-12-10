import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.PW_CHROMIUM_PATH; // optioneel: eigen Chromium

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
    // Tests starten ingelogd als demopatiënt; tests/inloggen.spec.ts test de inlogpagina zelf.
    storageState: {
      cookies: [],
      origins: [{ origin: 'http://localhost:5173', localStorage: [{ name: 'westfalen-demo-sessie', value: '1' }] }],
    },
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'mobiel', use: { ...devices['Pixel 7'] } },
    { name: 'tablet', use: { ...devices['Galaxy Tab S4'] }, testMatch: /layout\.spec\.ts/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } }, testMatch: /layout\.spec\.ts/ },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
