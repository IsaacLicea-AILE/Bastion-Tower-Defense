// Prueba de aceptación de «Estrategias»: dos distribuciones de torres que se alternan con un clic entre oleadas.
const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const layout = page => page.evaluate(() => window.__bastion.getLayout());
const places = towers => Object.fromEntries(towers.map(tower => [tower.id, tower.site]));

// Arrastra una torre sobre otra con el ratón, como haría el jugador.
async function drag(page, from, to) {
  const centre = async site => {
    const box = await page.locator('#sites .site').nth(site).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const [ax, ay] = await centre(from), [bx, by] = await centre(to);
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
}

test('estrategias: tres distribuciones con el tablero lleno, Terrestre → Aérea → Jefes → Terrestre', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(pathToFileURL(resolve('index.html')).href + '?dev=1');

  // Tablero lleno en Valle del molino, con arpones, calderos y ballestas entre las torres.
  const sites = await page.evaluate(() => {
    const game = window.__bastion;
    game.startLevel('valle');
    game.skipToWave(16);
    game.setGold(200000);
    const types = ['harpoon', 'oil', 'ballista', 'watch', 'catapult', 'bell', 'cannon'];
    level.sites.forEach((site, index) => game.placeTower(types[index % types.length], site.x + 0.5, site.y + 0.5));
    return level.sites.length;
  });
  let towers = await layout(page);
  expect(towers).toHaveLength(sites);
  expect(new Set(towers.map(tower => tower.id)).size).toBe(sites);

  // Los tres botones están debajo de la vista previa de la oleada y encima de «Enviar siguiente oleada».
  const apply = n => page.locator(`#strategy-apply-${n}`);
  await expect(apply(1)).toHaveText('1 · Terrestrevacía');
  await expect(apply(2)).toHaveText('2 · Aéreavacía');
  await expect(apply(3)).toHaveText('3 · Jefesvacía');
  const [preview, buttons, start] = await Promise.all(['#lineup', '#strategy-quick', '#start'].map(id => page.locator(id).boundingBox()));
  expect(buttons.y).toBeGreaterThanOrEqual(preview.y + preview.height);
  expect(start.y).toBeGreaterThanOrEqual(buttons.y + buttons.height);

  // Pulsar un espacio vacío no guarda nada: abre el panel, donde guardar es una acción aparte.
  await apply(2).click();
  expect(await page.evaluate(() => window.__bastion.getStrategies())).toEqual([null, null, null]);
  await expect(page.locator('#strategies-panel')).toBeVisible();
  await expect(page.locator('#message')).toContainText('«2 · Aérea» está vacía');
  await page.click('#strategy-save-1');
  await expect(apply(1)).toHaveText('1 · Terrestre');
  await expect(page.locator('#strategy-status')).toHaveText('Distribución actual: 1 · Terrestre');
  const ground = places(towers);

  // Intercambios manuales (uno simple y un ciclo de tres torres) → «Distribución modificada» → se guarda la 2.
  const harpoons = towers.filter(tower => tower.type === 'harpoon'), oils = towers.filter(tower => tower.type === 'oil');
  const ballistas = towers.filter(tower => tower.type === 'ballista');
  await drag(page, harpoons[0].site, oils[0].site);
  await drag(page, harpoons[1].site, oils[1].site);
  await drag(page, oils[1].site, harpoons[2].site);
  await expect(page.locator('#strategy-status')).toHaveText('Distribución modificada');
  await page.click('#strategy-save-2');
  await expect(apply(2)).toHaveText('2 · Aérea');
  const air = places(await layout(page));

  // Más cambios → se guarda la 3. Renombrar es otra acción y escribir no dispara atajos del juego.
  await drag(page, ballistas[0].site, oils[2].site);
  await drag(page, ballistas[1].site, oils[0].site); // Ahí está ahora el primer arpón.
  await page.click('#strategy-save-3');
  await page.click('#strategy-rename-3');
  await page.locator('#strategy-name-3').press('g');
  await page.locator('#strategy-name-3').fill('Jefes y arietes');
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide')).toBeHidden();
  await expect(apply(3)).toHaveText('3 · Jefes y arietes');
  await page.click('#strategy-rename-3');
  await page.locator('#strategy-name-3').fill('Jefes');
  await page.click('#strategy-name-save-3');
  await expect(apply(3)).toHaveText('3 · Jefes');
  towers = await layout(page);
  const bosses = places(towers);
  const differ = (a, b) => Object.keys(a).filter(id => a[id] !== b[id]).length;
  expect(differ(ground, air)).toBe(5);
  expect(differ(air, bosses)).toBe(4);
  expect(differ(bosses, ground)).toBeGreaterThanOrEqual(6);
  expect(await page.evaluate(() => window.__bastion.getStrategies().map(s => s.places.length))).toEqual([sites, sites, sites]);

  // Se mejora, después de guardar, un arpón que cambia de casilla en las tres distribuciones.
  const upgraded = towers.find(tower => tower.id === harpoons[0].id);
  expect(new Set([ground, air, bosses].map(map => map[upgraded.id])).size).toBe(3);
  await page.evaluate(([col, row]) => window.__bastion.upgradeTower(col, row), [upgraded.col, upgraded.row]);
  const gold = (await page.evaluate(() => window.__bastion.getState())).gold;

  // Terrestre → Aérea → Jefes → Terrestre con un clic cada vez: posiciones exactas, mejora, oro y número de torres.
  const check = async (expected, label) => {
    const now = await layout(page);
    expect(places(now), label).toEqual(expected);
    expect(now, label).toHaveLength(sites);
    const tower = now.find(item => item.id === upgraded.id);
    expect([tower.type, tower.rank], label).toEqual(['harpoon', 2]);
    expect((await page.evaluate(() => window.__bastion.getState())).gold, label).toBe(gold);
  };
  await apply(1).click();
  await check(ground, 'Terrestre');
  await expect(page.locator('#strategy-status')).toHaveText('Distribución actual: 1 · Terrestre');
  await apply(2).click();
  await check(air, 'Aérea');
  await expect(page.locator('#message')).toContainText('5 torres cambiaron de casilla sin gastar oro');
  await apply(3).click();
  await check(bosses, 'Jefes');
  await expect(apply(3)).toHaveAttribute('aria-pressed', 'true');
  await apply(1).click();
  await check(ground, 'Terrestre otra vez');
  await page.screenshot({ path: test.info().outputPath('estrategias.png') });

  // Recargar: la partida del mapa conserva las tres estrategias.
  await page.reload();
  await page.click('.map-card.current');
  await page.click('#resume-continue');
  await expect(apply(1)).toHaveText('1 · Terrestre');
  await expect(apply(2)).toHaveText('2 · Aérea');
  await expect(apply(3)).toHaveText('3 · Jefes');
  await check(ground, 'tras recargar');
  await apply(3).click();
  await check(bosses, 'tras recargar y aplicar Jefes');
  await apply(1).click();

  // Torre vendida: se omite y las demás se mueven.
  await page.locator('#sites .site').nth(ground[upgraded.id]).click();
  await page.click('#remove-tower');
  await apply(2).click();
  const now = await layout(page);
  expect(now).toHaveLength(sites - 1);
  expect(now.every(tower => air[tower.id] === tower.site)).toBe(true);
  await expect(page.locator('#message')).toContainText('Se omitió 1 torre vendida');
  await apply(1).click();

  // Una torre nueva ocupa la casilla que la estrategia 2 reserva a otra: se aparta sola a la reserva y el cambio se completa.
  const takenSite = ground[upgraded.id];
  await page.evaluate(site => window.__bastion.placeTower('watch', level.sites[site].x + 0.5, level.sites[site].y + 0.5), takenSite);
  const fresh = (await layout(page)).find(tower => tower.site === takenSite);
  await apply(2).click();
  let after = await layout(page);
  expect(after.find(tower => tower.id === fresh.id)).toMatchObject({ reserve: true, type: 'watch' });
  expect(after.filter(tower => tower.id !== fresh.id).every(tower => air[tower.id] === tower.site)).toBe(true);
  await expect(page.locator('#message')).toContainText('1 torre que no forma parte de ella pasó a la reserva');
  await expect(page.locator('#strategy-status')).toHaveText('Distribución actual: 2 · Aérea');
  await expect(page.locator('#sites .site.conflict')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('estrategias-apartada.png') });
  const before = places(after);

  // En combate los botones quedan desactivados y no se puede guardar ni aplicar.
  await page.evaluate(() => window.__bastion.startWave());
  for (const n of [1, 2, 3]) await expect(apply(n)).toBeDisabled();
  await expect(page.locator('#strategy-update-1')).toBeDisabled();
  const attempt = await page.evaluate(() => [window.__bastion.applyStrategy(1), window.__bastion.saveStrategy(2)].map(result => result.reason));
  expect(attempt).toEqual(['combat', 'combat']);
  expect(places(await layout(page))).toEqual(before);
  expect(errors).toEqual([]);
});
