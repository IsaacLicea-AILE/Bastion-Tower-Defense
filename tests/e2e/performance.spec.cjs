const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

// Rendimiento con efectos: oleada 30, todas las casillas ocupadas y velocidad ×3.
test('efectos visuales con 56 torres en la oleada 30 mantienen el percentil 1 de FPS en 30 o más', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${pathToFileURL(resolve('index.html')).href}?dev=1`);
  await expect(page.locator('#effects-toggle')).toHaveText('Efectos: completos');
  const towers = await page.evaluate(() => {
    const B = window.__bastion;
    B.startLevel();
    B.skipToWave(30);
    B.setGold(10000000);
    const types = ['watch', 'catapult', 'ballista', 'bell', 'cannon', 'oil', 'trebuchet', 'harpoon'];
    let n = 0;
    for (let row = 1; row <= 8; row++) for (let col = 1; col <= 12; col++) {
      try { B.placeTower(types[n % types.length], col, row); n++; } catch { /* Casilla de camino o bloqueada. */ }
    }
    B.setSpeed(3);
    B.startWave();
    return n;
  });
  expect(towers).toBeGreaterThanOrEqual(50);
  let peak = 0;
  let state;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(300);
    state = await page.evaluate(() => window.__bastion.getState());
    peak = Math.max(peak, state.effects.projectiles + state.effects.rings + state.effects.particles);
    if (state.result !== 'running') break;
  }
  expect(peak).toBeGreaterThan(20);
  expect(state.fps.p1).toBeGreaterThanOrEqual(30);

  await page.locator('#effects-toggle').click();
  await expect(page.locator('#effects-toggle')).toHaveText('Efectos: reducidos');
  await page.waitForTimeout(500);
  const reduced = await page.evaluate(() => window.__bastion.getState().effects);
  expect(reduced.numbers).toBe(0);
  await page.reload();
  await expect(page.locator('#effects-toggle')).toHaveText('Efectos: reducidos');
  expect(errors).toEqual([]);
});
