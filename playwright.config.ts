import { defineConfig } from '@playwright/test';

// Clicks through the finished app at phone size. All answers from the server are made up.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 6,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: 'http://localhost:4180',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    // Keeps every step when a test fails, without pictures because taking them is slow.
    trace: { mode: 'retain-on-failure', screenshots: false },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4180 --strictPort',
    url: 'http://localhost:4180',
    reuseExistingServer: false,
    stderr: 'pipe',
  },
});
