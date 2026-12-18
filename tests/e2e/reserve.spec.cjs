// Reserva: ocho casillas fuera del mapa para tener más torres de las que caben y alternarlas con las estrategias.
const { test, expect } = require('@playwright/test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const layout = page => page.evaluate(() => window.__bastion.getLayout());
const places = towers => Object.fromEntries(towers.map(tower => [tower.id, tower.site]));
const RESERVE = 1000;
const cell = (page, key) => key >= RESERVE ? page.locator('#reserve .reserve-slot').nth(key - RESERVE) : page.locator('#sites .site').nth(key);

// Arrastra con el ratón entre dos casillas cualesquiera (tablero o reserva).
async function drag(page, from, to) {
  const centre = async key => {
    const box = await cell(page, key).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const [ax, ay] = await centre(from), [bx, by] = await centre(to);
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
}

test('reserva: cinco arpones fuera del mapa que entran y salen con las estrategias, con el tablero lleno', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(pathToFileURL(resolve('index.html')).href + '?dev=1');

  // Tablero lleno, sin arpones: la defensa terrestre.
  const sites = await page.evaluate(() => {
    const game = window.__bastion;
    game.startLevel('valle');
    game.skipToWave(16);
    game.setGold(200000);
    const types = ['oil', 'ballista', 'watch', 'catapult', 'bell', 'cannon'];
    level.sites.forEach((site, index) => game.placeTower(types[index % types.length], site.x + 0.5, site.y + 0.5));
    return level.sites.length;
  });
  await expect(page.locator('#reserve .reserve-slot')).toHaveCount(8);
  await expect(page.locator('#reserve-count')).toHaveText('0 / 8');

  // «Terrestre» se guarda ANTES de comprar los arpones, como haría cualquiera: no hay que actualizarla después.
  await page.click('#strategies-toggle');
  await page.click('#strategy-save-1');

  // Se compran cinco arpones directamente en la reserva: eliges la torre y pulsas una casilla libre de la reserva.
  await page.click('#tower-harpoon');
  for (let slot = 0; slot < 5; slot++) await cell(page, RESERVE + slot).click();
  await expect(page.locator('#reserve-count')).toHaveText('5 / 8');
  let towers = await layout(page);
  expect(towers.filter(tower => !tower.reserve)).toHaveLength(sites);
  expect(towers.filter(tower => tower.reserve).map(tower => tower.type)).toEqual(Array(5).fill('harpoon'));
  const ground = places(towers);

  // Para la defensa aérea se arrastran los arpones sobre cinco calderos: se intercambian, y los calderos quedan en la reserva.
  const oils = towers.filter(tower => tower.type === 'oil').slice(0, 5);
  for (let slot = 0; slot < 5; slot++) await drag(page, RESERVE + slot, oils[slot].site);
  await expect(page.locator('#strategy-status')).toHaveText('Distribución modificada');
  towers = await layout(page);
  expect(oils.every(oil => towers.find(tower => tower.site === oil.site).type === 'harpoon')).toBe(true);
  expect(towers.filter(tower => tower.reserve).map(tower => tower.type)).toEqual(Array(5).fill('oil'));
  await page.click('#strategy-save-2');
  await expect(page.locator('#message')).toContainText(`${sites} torres en el tablero y 5 en la reserva`);
  const air = places(towers);

  // Una torre de la reserva se mejora desde su menú, igual que en el tablero.
  await cell(page, RESERVE).click();
  await expect(page.locator('#placement-tools')).toBeVisible();
  await page.click('#upgrade-tower');
  await page.keyboard.press('Escape');
  const upgraded = (await layout(page)).find(tower => tower.site === RESERVE);
  expect([upgraded.type, upgraded.rank]).toEqual(['oil', 2]);
  const gold = (await page.evaluate(() => window.__bastion.getState())).gold;

  // Terrestre → Aérea → Terrestre con un clic: todo vuelve a su casilla, dentro y fuera del mapa, sin gastar oro.
  const check = async (expected, label) => {
    const now = await layout(page);
    expect(places(now), label).toEqual(expected);
    expect([now.filter(tower => !tower.reserve).length, now.filter(tower => tower.reserve).length], label).toEqual([sites, 5]);
    expect(now.find(tower => tower.id === upgraded.id).rank, label).toBe(2);
    expect((await page.evaluate(() => window.__bastion.getState())).gold, label).toBe(gold);
  };
  await page.click('#strategy-apply-1');
  await check(ground, 'Terrestre');
  // «Terrestre» no conoce los arpones: los calderos vuelven a su sitio y los arpones se apartan solos a la reserva.
  await expect(page.locator('#message')).toContainText('5 torres cambiaron de casilla sin gastar oro. 5 torres que no forman parte de ella pasaron a la reserva');
  await expect(page.locator('#strategy-status')).toHaveText('Distribución actual: 1 · Terrestre');
  await page.screenshot({ path: test.info().outputPath('reserva-terrestre.png') });
  await page.click('#strategy-apply-2');
  await check(air, 'Aérea');
  await page.screenshot({ path: test.info().outputPath('reserva-aerea.png') });
  await page.click('#strategy-apply-1');
  await check(ground, 'Terrestre otra vez');

  // A mano: una torre del tablero a una casilla libre de la reserva arrastrándola, y de vuelta con dos clics.
  const moved = (await layout(page)).find(tower => tower.type === 'watch');
  await drag(page, moved.site, RESERVE + 6);
  expect((await layout(page)).find(tower => tower.id === moved.id).site).toBe(RESERVE + 6);
  await expect(page.locator('#reserve-count')).toHaveText('6 / 8');
  await cell(page, RESERVE + 6).click();
  await cell(page, moved.site).click();
  await check(ground, 'tras mover a mano');

  // Recargar: la reserva y las estrategias siguen ahí.
  await page.reload();
  await page.click('.map-card.current');
  await page.click('#resume-continue');
  await expect(page.locator('#reserve-count')).toHaveText('5 / 8');
  await check(ground, 'tras recargar');
  await page.click('#strategy-apply-2');
  await check(air, 'tras recargar y aplicar Aérea');

  // En combate la reserva queda desactivada.
  await page.evaluate(() => window.__bastion.startWave());
  for (let slot = 0; slot < 8; slot++) await expect(cell(page, RESERVE + slot)).toBeDisabled();
  expect(places(await layout(page))).toEqual(air);
  expect(errors).toEqual([]);
});
