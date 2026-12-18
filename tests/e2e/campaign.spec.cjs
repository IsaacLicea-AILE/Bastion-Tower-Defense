// Antes recorría la campaña. Ahora prueba el modo infinito, la única partida del juego.
const { test, expect } = require('@playwright/test');
const { mkdir, writeFile, readdir, unlink } = require('node:fs/promises');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');

const qa = resolve('docs/qa');
const screenshots = join(qa, 'screenshots');
const hud = ['#gold', '#health', '#wave-number', '#start', '#board', '#tower-watch'];

test('modo infinito completo y reporte de calidad', async ({ page }) => {
  await mkdir(screenshots, { recursive: true });
  for (const file of await readdir(screenshots)) {
    if (/^fallo-[1-3]\.png$/.test(file)) await unlink(join(screenshots, file));
  }
  const errors = [];
  let state = null;
  let captures = 0;
  const fail = async message => {
    errors.push(message);
    if (captures < 3) {
      captures++;
      await page.screenshot({ path: join(screenshots, `fallo-${captures}.png`), fullPage: true }).catch(() => {});
    }
  };
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  try {
    await page.goto(`${pathToFileURL(resolve('index.html')).href}?dev=1`);
    await expect(page.locator('#balance-watch')).toHaveText('Quedan 210 de oro');
    await page.evaluate(() => window.__bastion.placeTower('watch', 8, 4));
    await expect(page.locator('#balance-watch')).toHaveText('Quedan 170 de oro');
    for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(size);
      await page.evaluate(() => { window.scrollTo(0, 0); window.__bastion.startLevel(); });
      for (const selector of hud) await expect(page.locator(selector), `${size.width}x${size.height} ${selector}`).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => window.__bastion.startWave());
      for (const selector of hud) await expect(page.locator(selector), `partida ${size.width}x${size.height} ${selector}`).toBeInViewport({ ratio: 1 });
    }

    await page.evaluate(() => { window.__bastion.startLevel(); window.__bastion.setSpeed(3); });
    await expect(page.locator('#tower-cannon')).toBeDisabled();
    await expect(page.locator('#price-cannon')).toHaveText('Oleada 10');
    await expect(page.evaluate(() => window.__bastion.placeTower('cannon', 8, 4))).rejects.toThrow(/oleada 10/);
    await expect(page.evaluate(() => window.__bastion.placeTower('watch', 7, 6))).rejects.toThrow(/camino o bloqueada/);
    await expect(page.locator('#wrath')).toBeHidden();
    await page.evaluate(() => window.__bastion.placeTower('watch', 8, 4));
    await expect(page.locator('#price-watch')).toHaveText('40 oro');
    await page.getByRole('button', { name: 'Seleccionar torre en columna 8, fila 4', exact: true }).click();
    await page.locator('#target-mode').click();
    await expect(page.locator('#target-mode')).toHaveText('Objetivo · Último');
    await page.locator('#upgrade-tower').click();
    await page.locator('#upgrade-tower').click();
    await page.locator('#branch-b').click();
    await page.locator('#upgrade-tower').click();
    await expect(page.locator('#placement-selection')).toContainText('nivel 4 · Doble cuerda');

    await page.evaluate(() => { window.__bastion.startLevel(); window.__bastion.skipToWave(20); });
    await expect(page.locator('#wrath')).toBeVisible();
    await expect(page.locator('#wrath')).toHaveText('Ira del Rey · 200 oro');
    await expect(page.locator('#wrath')).toBeDisabled();
    await page.evaluate(() => { window.__bastion.setGold(1000); window.__bastion.startWave(); });
    await expect(page.locator('#wrath')).toBeEnabled();
    await page.locator('#wrath').click();
    await expect(page.locator('#wrath')).toContainText('ya usada');
    expect((await page.evaluate(() => window.__bastion.getState())).gold).toBe(800);

    await page.evaluate(() => { window.__bastion.startLevel(); window.__bastion.skipToWave(10); });
    await expect(page.locator('#tower-cannon')).toBeEnabled();
    await page.locator('#reinforce').click();
    await expect(page.locator('#health')).toHaveText('6 / 7');
    await page.evaluate(() => {
      window.__bastion.placeTower('cannon', 8, 4);
      window.__bastion.startWave();
    });
    await page.waitForFunction(() => window.__bastion.getState().result !== 'running', null, { timeout: 60000 });
    state = await page.evaluate(() => window.__bastion.getState());
    if (state.result !== 'lost' || state.wave !== 10) await fail(`Resultado ${state.result}, oleada ${state.wave}`);
    if (state.fps?.p1 == null || state.fps.p1 < 30) await fail(`FPS percentil 1 inferior a 30: ${state.fps?.p1?.toFixed(1) ?? 'sin muestras'}`);
    const overlay = page.locator('#result-overlay');
    if (!await overlay.isVisible() || !await page.locator('#start').isDisabled() || !await page.locator('#pause').isDisabled() || !await page.locator('#speed').isDisabled()) await fail('Estado final o controles incorrectos');
    await expect(page.locator('#result-breaches')).toContainText(/Oleada 10 · Fugas por entrada · (Norte|Sur)/);
    await expect(page.locator('#result-detail')).toHaveText(new RegExp(`Oleadas defendidas: ${state.wave - 1} · Récord: \\d+`));
    await page.locator('#result-retry').click();
    if (await overlay.isVisible() || (await page.evaluate(() => window.__bastion.getState().result)) !== 'ready') await fail('Reintento incorrecto');

    // Guardar y continuar tras recargar la página.
    await page.evaluate(() => { window.__bastion.startLevel(); window.__bastion.placeTower('catapult', 8, 4); window.__bastion.skipToWave(3); });
    await page.locator('#reinforce').click();
    await page.reload();
    await expect(page.locator('.map-card')).toHaveCount(3);
    await page.locator('.map-card.current').click();
    await expect(page.locator('#map-picker')).toBeHidden();
    await expect(page.locator('#resume-overlay')).toBeVisible();
    await expect(page.locator('#resume-detail')).toContainText('Oleada 3');
    await page.locator('#resume-continue').click();
    await expect(page.locator('#resume-overlay')).toBeHidden();
    await expect(page.locator('#wave-number')).toHaveText('3 · Infinito');
    await expect(page.locator('#health')).toHaveText('6 / 7');
    await page.reload();
    await expect(page.locator('.map-card')).toHaveCount(3);
    await page.locator('.map-card.current').click();
    await expect(page.locator('#map-picker')).toBeHidden();
    await page.locator('#resume-new').click();
    await expect(page.locator('#wave-number')).toHaveText('1 · Infinito');

    // Cambiar de mapa: cada uno con su partida; intercambio de torres arrastrando.
    await page.evaluate(() => { window.__bastion.placeTower('watch', 8, 4); refreshInterface(); });
    await page.locator('#change-map').click();
    await page.locator('.map-card', { hasText: 'Tres pasos de la cumbre' }).click();
    await expect(page.locator('#map-title')).toHaveText('Tres pasos de la cumbre');
    await expect(page.locator('#gold')).toHaveText('300');
    await page.evaluate(() => { window.__bastion.placeTower('watch', 1, 1); window.__bastion.placeTower('catapult', 2, 1); });
    await page.getByRole('button', { name: 'Seleccionar torre en columna 1, fila 1', exact: true })
      .dragTo(page.getByRole('button', { name: 'Seleccionar torre en columna 2, fila 1', exact: true }));
    await expect(page.locator('#message')).toHaveText('Torres intercambiadas sin gastar oro.');
    await page.locator('#change-map').click();
    await expect(page.locator('.map-card', { hasText: 'Tres pasos de la cumbre' })).toContainText('Partida guardada');
    await page.locator('.map-card', { hasText: 'Paso del castillo' }).click();
    await page.locator('#resume-continue').click();
    await expect(page.locator('#map-title')).toHaveText('Paso del castillo');
    await expect(page.locator('#gold')).toHaveText('210');
  } catch (error) {
    await fail(`Ejecución: ${error.message.split('\n')[0]}`);
    throw error;
  } finally {
    const details = errors.length ? errors.slice(0, 14).map(error => `- ${error.replace(/[\r\n|]/g, ' ').slice(0, 220)}`) : ['- Ninguno.'];
    const row = `| infinito | ${state?.result ?? 'error'} | ${state?.fps?.p1?.toFixed(1) ?? '—'} | ${state?.fps?.average?.toFixed(1) ?? '—'} | ${errors.length ? 'FALLA' : 'PASA'} |`;
    await writeFile(join(qa, 'QA_REPORT.md'), ['# Informe de pruebas automáticas', '', `Fecha UTC: ${new Date().toISOString()}`, '', '| Modo | Resultado | FPS percentil 1 | FPS promedio | Veredicto |', '| --- | --- | ---: | ---: | --- |', row, '', 'Errores de consola y ejecución', ...details, '', `Veredicto general: **${errors.length ? 'FALLA' : 'PASA'}**`].join('\n') + '\n');
  }
  expect(errors).toEqual([]);
});
