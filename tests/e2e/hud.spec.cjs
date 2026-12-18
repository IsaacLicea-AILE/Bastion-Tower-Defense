const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

test('la cobertura visible respeta el radio y los tipos de ruta', async ({ page }) => {
  await page.goto(pathToFileURL(resolve('index.html')).href);
  const samples = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.scale(100, 100);
    const segment = y => ({ start: { x: 0, y }, end: { x: 4, y } });
    const routes = { north: { segments: [segment(1.5)], flight: { segments: [segment(2.5)] } } };
    function painted(stats) {
      ctx.clearRect(0, 0, 4, 4);
      battlefield.coverage(ctx, { x: 2, y: 2 }, 1, stats, routes);
      // Cuenta píxeles opacos en el centro de cada línea, incluidos los huecos del vuelo.
      function pixels(x, y, width) {
        const data = ctx.getImageData(x, y, width, 1).data;
        return data.filter((value, i) => i % 4 === 3 && value === 255).length;
      }
      return [pixels(165, 150, 70), pixels(165, 250, 70), pixels(5, 150, 50)];
    }
    return [painted(TOWERS.catapult), painted(TOWERS.harpoon), painted(TOWERS.bell)];
  });
  const [ground, air, bell] = samples;
  expect(ground).toEqual([70, 0, 0]);
  expect(air[0]).toBe(0);
  expect(air[1]).toBeGreaterThan(0);
  expect(air[1]).toBeLessThan(70);
  expect(bell).toEqual([70, air[1], 0]);
});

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
