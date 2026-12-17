import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (issue #37). The API is mocked in each test, so no backend
 * is needed: `npm run test:e2e` builds the app and serves it with vite preview.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173/open-reels-player/',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/open-reels-player/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
