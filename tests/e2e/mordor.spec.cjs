// Torre de Mordor y bendiciones del Rey en el navegador: pantalla de elección, panel, recarga y ciclo de tres poderes.
const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const game = page => page.evaluate(() => window.__bastion.getState());
const skip = (page, wave) => page.evaluate(n => window.__bastion.skipToWave(n), wave);

test('Torre de Mordor: elección en la 55, panel, recarga a mitad del beneficio y ciclo de tres poderes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(pathToFileURL(resolve('index.html')).href + '?dev=1');
  await page.evaluate(() => { window.__bastion.startLevel('valle'); window.__bastion.setGold(5000); window.__bastion.placeTower('watch', level.sites[0].x + 0.5, level.sites[0].y + 0.5); });

  // Las tarjetas de las bendiciones del Rey muestran los valores de la tabla del juego.
  await page.evaluate(() => { state.blessingDue = true; refreshInterface(); });
  await expect(page.locator('#bless-damage small')).toHaveText('Catapultas +30 % de daño');
  await expect(page.locator('#bless-gold small')).toHaveText('+30 % de oro por baja (máx. 5)');
  await expect(page.locator('#bless-haste small')).toHaveText('Todas las torres +8 % de ataques por segundo (máx. 6)');
  await page.screenshot({ path: test.info().outputPath('bendiciones.png') });
  await page.click('#bless-mend');
  await expect(page.locator('#blessings')).toBeHidden();

  // Antes de la 55 no aparece.
  await skip(page, 54);
  await expect(page.locator('#mordor')).toBeHidden();
  await expect(page.locator('#mordor-status')).toBeHidden();
  const plain = (await game(page)).factors;

  // Preparación de la 55: tres poderes; sin elegir no se puede enviar la oleada.
  await skip(page, 55);
  await expect(page.locator('#mordor')).toBeVisible();
  await expect(page.locator('#mordor .mordor-icon')).toBeVisible();
  for (const power of ['fury', 'haste', 'wealth']) await expect(page.locator(`#mordor-${power}`)).toBeEnabled();
  await expect(page.locator('#mordor-fury')).toContainText('Furia');
  await expect(page.locator('#mordor-fury small')).toHaveText('Todas las torres +15 % de daño: impactos, área y quemadura');
  await expect(page.locator('#start')).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('mordor-55.png') });
  await page.click('#mordor-wealth');
  await expect(page.locator('#mordor')).toBeHidden();
  await expect(page.locator('#mordor-status')).toHaveText('Torre de Mordor · Riqueza +50 % · activa hasta terminar la oleada 59');
  await expect(page.locator('#start')).toBeEnabled();
  let now = await game(page);
  expect(now.mordor).toMatchObject({ active: 'wealth', until: 59, used: ['wealth'], due: false });
  expect(now.factors.gold / (1 + 0.05 * 25)).toBeCloseTo(1.5, 5); // Oro tardío de la 55 × 1,5.
  expect(now.factors.attackRate).toBe(plain.attackRate);

  // Recarga a mitad del beneficio (preparación de la 57): mismo poder y misma duración.
  await skip(page, 57);
  await page.reload();
  await page.click('.map-card.current');
  await page.click('#resume-continue');
  await expect(page.locator('#mordor-status')).toHaveText('Torre de Mordor · Riqueza +50 % · activa hasta terminar la oleada 59');
  now = await game(page);
  expect([now.wave, now.mordor.active, now.mordor.until, now.mordor.due]).toEqual([57, 'wealth', 59, false]);
  await skip(page, 59);
  expect((await game(page)).mordor.active).toBe('wealth');

  // Preparación de la 60: la usada sigue a la vista, desactivada y marcada.
  await skip(page, 60);
  await expect(page.locator('#mordor')).toBeVisible();
  await expect(page.locator('#mordor-status')).toBeHidden();
  await expect(page.locator('#mordor-wealth')).toBeDisabled();
  await expect(page.locator('#mordor-wealth em')).toHaveText('Usada en este ciclo');
  await page.click('#mordor-fury');
  await expect(page.locator('#mordor-status')).toHaveText('Torre de Mordor · Furia +15 % · activa hasta terminar la oleada 64');
  expect((await game(page)).factors.burn).toBeCloseTo(plain.burn * 1.15, 5);

  // Preparación de la 65: solo queda una; la pantalla explica por qué y permite confirmarla.
  await skip(page, 65);
  await expect(page.locator('#mordor-sub')).toContainText('Solo queda Cadencia: Riqueza y Furia ya se usaron en este ciclo');
  await expect(page.locator('#mordor-fury')).toBeDisabled();
  await expect(page.locator('#mordor-wealth')).toBeDisabled();
  await expect(page.locator('#mordor-haste strong')).toHaveText('Confirmar Cadencia');
  await page.screenshot({ path: test.info().outputPath('mordor-65.png') });
  await page.click('#mordor-haste');
  await expect(page.locator('#mordor-status')).toHaveText('Torre de Mordor · Cadencia +15 % · activa hasta terminar la oleada 69');
  expect((await game(page)).factors.attackRate).toBeCloseTo(plain.attackRate * 1.15, 5);

  // Preparación de la 70: ciclo nuevo con las tres opciones.
  await skip(page, 70);
  for (const power of ['fury', 'haste', 'wealth']) await expect(page.locator(`#mordor-${power}`)).toBeEnabled();
  await expect(page.locator('#mordor-haste strong')).toHaveText('Cadencia');

  // La guía muestra los mismos valores.
  await page.click('#mordor-fury');
  await page.keyboard.press('g');
  await page.click('[data-guide-tab="blessings"]');
  await expect(page.locator('.guide-list')).toContainText('Catapultas +30 % de daño');
  await expect(page.locator('.guide-list')).toContainText('+50 % de oro por baja, también la recompensa de los jefes');
  await page.screenshot({ path: test.info().outputPath('guia-bendiciones.png') });
  expect(errors).toEqual([]);
});
