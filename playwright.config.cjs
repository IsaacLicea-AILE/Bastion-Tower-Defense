const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 600000,
  workers: 1,
  reporter: 'line',
  use: { channel: process.env.PW_CHANNEL || 'msedge', headless: true },
});
