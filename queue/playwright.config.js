const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/ui',
  timeout: 90_000,
  expect: {
    timeout: 10_000
  },
  reporter: 'line',
  webServer: {
    command: 'npm run test:server',
    url: 'http://127.0.0.1:5120/sign-in',
    reuseExistingServer: false,
    timeout: 120_000
  },
  use: {
    baseURL: 'http://127.0.0.1:5120',
    browserName: 'chromium',
    headless: true,
    screenshot: 'off',
    trace: 'retain-on-failure'
  }
});
