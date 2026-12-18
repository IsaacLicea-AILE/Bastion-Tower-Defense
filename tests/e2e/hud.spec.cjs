const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

test('HUD, tablero y controles visibles en ambos tamaños', async ({ page }) => {
  await page.goto(`${pathToFileURL(resolve('index.html')).href}?dev=1`);
  for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    await page.evaluate(() => { window.scrollTo(0, 0); window.__bastion.startLevel(); });
    for (const id of ['gold', 'health', 'wave-number', 'start', 'board', 'tower-watch']) {
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
    }
    await page.evaluate(() => window.__bastion.startWave());
    for (const id of ['gold', 'health', 'wave-number', 'start', 'board', 'tower-watch']) {
      await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
    }
  }
});
