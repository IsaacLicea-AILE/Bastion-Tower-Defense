import { test, expect } from 'vitest';
import simulation from './simulation.cjs';
import { verifyEndless } from './campaign.test.cjs';
import runStrategy from './endless-plan.cjs';

const { createSimulation } = simulation;

test('pausa, perforación de armadura y jefe que escapa quita dos puntos', () => {
  expect(verifyEndless()).toBe('ok');
});

test.each([42, 17])('la defensa mixta supera a los cañones con semilla %i', seed => {
  const cannon = runStrategy('cannon', seed);
  const mixed = runStrategy('mixed', seed);
  expect(cannon.at(-1).types).toEqual(['cannon']);
  expect(cannon.at(-1).phase).toBe('lost');
  expect(cannon.length).toBeLessThan(20);
  expect(mixed[29]?.phase).toBe('ready');
  expect(mixed.length - cannon.length).toBeGreaterThanOrEqual(10);
}, 30000);

test('gasta todo reinvierte mientras tiene compras o mejoras asequibles', () => {
  const waves = runStrategy('spend', 42);
  expect(waves.length).toBeGreaterThan(1);
  expect(waves[0].reserve).toBeLessThan(35);
  expect(waves.at(-1).towers).toBeGreaterThan(waves[0].towers);
}, 30000);

test('cañón y caldero aplican daño, empuje y quemadura', () => {
  const sim = simulation.createSimulation();
  const result = sim.run(`(() => {
    loadLevel();
    const route = level.routes[Object.keys(level.routes)[0]];
    const point = positionAt(route, 1);
    state.phase = 'running';
    state.spawned = state.currentWave.spawns.length;
    state.enemies = [{type: 'guard', route, distance: 1, ...point, health: 1000, maxHealth: 1000}];
    state.towers.set(0, {...point, type: 'cannon', rank: 1, cooldown: 0});
    state.towers.set(1, {...point, type: 'oil', rank: 2, cooldown: 0});
    update(1 / 60);
    const enemy = state.enemies[0];
    return [enemy.health < 910, enemy.distance < 1, enemy.burnTime > 0, enemy.burnDamage > 9];
  })()`);
  expect(Array.from(result)).toEqual([true, true, true, true]);
});

test('el caldero no alcanza enemigos voladores', () => {
  const sim = simulation.createSimulation();
  const health = sim.run(`(() => {
    loadLevel();
    ENEMIES.testFlying = { health: 100, speed: 0, reward: 0, flying: true };
    const route = level.routes[Object.keys(level.routes)[0]];
    const point = positionAt(route, 1);
    state.phase = 'running';
    state.spawned = state.currentWave.spawns.length;
    state.enemies = [
      {type: 'raider', route, distance: 1, ...point, health: 100, maxHealth: 100},
      {type: 'testFlying', route, distance: 1, ...point, health: 100, maxHealth: 100},
    ];
    state.towers.set(0, {...point, type: 'oil', rank: 1, cooldown: 0});
    update(1 / 60);
    return state.enemies.map(enemy => enemy.health);
  })()`);
  expect(health[0]).toBeLessThan(100);
  expect(health[1]).toBe(100);
});

test('el jefe derrotado concede el premio adicional en infinito', () => {
  const sim = simulation.createSimulation();
  const reward = sim.run(`(() => {
    loadLevel();
    state.phase = 'running';
    state.spawned = state.currentWave.spawns.length;
    const route = level.routes.north;
    state.enemies = [{ type: 'commander', route, distance: 1, health: 0, maxHealth: 100, ...positionAt(route, 1) }];
    const gold = state.gold;
    update(1 / 60);
    return state.gold - gold;
  })()`);
  expect(reward).toBe(145);
});

test('precios por copia, venta con mejoras y refuerzos hasta siete', () => {
  const sim = simulation.createSimulation();
  const values = sim.run(`(() => {
    loadLevel();
    useSite(0);
    useSite(1);
    selectTower(1);
    ui["upgrade-tower"].handlers.click();
    const invested = state.towers.get(1).invested;
    const before = state.gold;
    ui["remove-tower"].handlers.click();
    const refund = state.gold - before;
    state.gold = 1000;
    for (let i = 0; i < 3; i++) ui.reinforce.handlers.click();
    return [invested, refund, buildCost("watch"), state.health, state.gold, ui.reinforce.textContent, ui.reinforce.disabled];
  })()`);
  expect(Array.from(values)).toEqual([72, 61, 40, 7, 780, 'Integridad máxima', true]);
});

test('temas reproducibles sin repeticiones consecutivas, rutas aéreas y rotación de jefes', () => {
  const sim = simulation.createSimulation();
  const valid = sim.run(`(() => {
    loadLevel();
    const themes = seed => Array.from({ length: 50 }, (_, i) => themeFor(i, seed));
    const a = themes(42);
    const bosses = [4, 9, 14, 19].map(i => endlessWave(i).spawns.find(s => ENEMIES[s.enemy].boss).enemy);
    const route = level.routes.north;
    return a.every((theme, i) => !i || theme !== a[i - 1]) && a.join() === themes(42).join() &&
      a.join() !== themes(17).join() && bosses.join() === "commander,dragon,giant,commander" &&
      route.flight.segments.length === 1 && route.flight.length < route.length;
  })()`);
  expect(valid).toBe(true);
});

test('monje cura, zapador desactiva cinco segundos y el ariete resiste al cañón y al campanario', () => {
  const sim = simulation.createSimulation();
  const checks = sim.run(`(() => {
    loadLevel();
    state.phase = "running";
    state.spawned = state.currentWave.spawns.length;
    const route = level.routes.north;
    const point = positionAt(route, 1);
    function unit(type, health) { return { type, route, ...point, distance: 1, health, maxHealth: 1000 }; }
    const ram = unit("ram", 600), monk = unit("monk", 80), sapper = unit("sapper", 0);
    const bell = { type: "bell", rank: 1, ...point };
    const cannon = { type: "cannon", mode: "strong", rank: 1, x: point.x + 1, y: point.y, cooldown: 1 };
    state.towers.set(0, bell);
    state.towers.set(1, cannon);
    state.enemies = [ram, monk, sapper];
    update(1 / 60);
    const healed = ram.health > 600;
    const disabled = bell.disabledTime === 5 && !cannon.disabledTime;
    cannon.cooldown = 0;
    update(1 / 60);
    return [healed, disabled, !ram.slowed, ram.distance > 1, ram.health < 600, !monk.slowed];
  })()`);
  expect(Array.from(checks)).toEqual(Array(6).fill(true));
});

test('prioridades de objetivo y exclusiones aéreas', () => {
  const sim = simulation.createSimulation();
  const result = sim.run(`(() => {
    loadLevel();
    const route = level.routes.north;
    state.enemies = [ ["ram", 2, 900], ["monk", 1, 8], ["crow", 4, 33] ].map(
      ([type, distance, health]) => ({ type, distance, health, route, x: 3, y: 2 }));
    function target(type, mode) {
      return pickTarget({ type, mode, rank: 1, x: 3, y: 2 }, TOWERS[type])?.type;
    }
    return [target("watch", "first"), target("watch", "last"), target("watch", "strong"),
      target("watch", "weak"), target("cannon"), target("harpoon")];
  })()`);
  expect(Array.from(result)).toEqual(['crow', 'monk', 'ram', 'monk', 'ram', 'crow']);
});

test('cada jefe derrotado permite elegir exactamente una bendición antes de continuar', () => {
  const sim = simulation.createSimulation();
  const result = sim.run(`(() => {
    loadLevel();
    state.phase = "running";
    state.spawned = state.currentWave.spawns.length;
    const route = level.routes.north;
    state.enemies = [{ type: "giant", route, distance: 1, health: 0, ...positionAt(route, 1) }];
    update(1 / 60);
    ui.start.handlers.click();
    const waiting = state.phase === "ready" && state.blessingDue;
    ui["bless-range"].handlers.click();
    ui["bless-gold"].handlers.click();
    ui.start.handlers.click();
    return [waiting, state.phase, towerRange("bell"), state.blessings.gold];
  })()`);
  expect(Array.from(result)).toEqual([true, 'running', 2.25, 0]);
});

test('ni 56 cañones de nivel 4 pueden detener un ataque aéreo', () => {
  const sim = simulation.createSimulation();
  const result = sim.run(`(() => {
    loadLevel();
    state.seed = 42;
    state.waveIndex = 12;
    state.currentWave = endlessWave(state.waveIndex);
    state.nextWave = endlessWave(state.waveIndex + 1);
    for (const [i, site] of level.sites.entries()) {
      const branch = BRANCHES.cannon[i % 2];
      state.towers.set(i, { ...site, type: "cannon", rank: 4, branch,
        stats: { ...TOWERS.cannon, ...branch }, cooldown: 0 });
    }
    ui.start.handlers.click();
    for (let i = 0; i < 5400 && state.phase === "running"; i++) update(1 / 60);
    return [state.currentWave.lineup.startsWith("Ataque aéreo"), state.towers.size, state.phase];
  })()`);
  expect(Array.from(result)).toEqual([true, 56, 'lost']);
});

test('Ira del Rey: se desbloquea en la 20, aniquila a quien tenga la mitad de vida o menos, quita la mitad al resto y a los que faltan, una vez por oleada', () => {
  const sim = createSimulation();
  const r = sim.run(`(() => {
    const out = {};
    state.waveIndex = 18;
    state.currentWave = endlessWave(18);
    state.nextWave = endlessWave(19);
    refreshInterface();
    out.hiddenBefore20 = ui.wrath.hidden === true && !wrathUnlocked();

    state.waveIndex = 19;
    state.currentWave = endlessWave(19);
    state.nextWave = endlessWave(20);
    state.gold = 399;
    refreshInterface();
    out.visibleAt20 = ui.wrath.hidden === false && wrathCost() === 200;
    state.gold = 1000;
    ui.start.handlers.click();
    for (let i = 0; i < 60; i++) update(1 / 60);
    out.spawnedBefore = state.enemies.length;
    state.enemies[0].health = state.enemies[0].maxHealth * 0.4;
    const before = state.enemies.map(enemy => [enemy.health, enemy.maxHealth]);
    const goldBefore = state.gold;
    ui.wrath.handlers.click();
    out.slain = state.enemies[0].health === 0 && state.wrathSlain >= 1;
    out.halved = state.enemies.slice(1).every((enemy, i) => before[i + 1][0] <= before[i + 1][1] / 2
      ? enemy.health === 0 : enemy.health === before[i + 1][0] / 2 && enemy.maxHealth === before[i + 1][1]);
    out.cost = goldBefore - state.gold;
    ui.wrath.handlers.click();
    out.once = goldBefore - state.gold === 200;
    out.label = ui.wrath.textContent;

    for (let i = 0; i < 60 * 9; i++) update(1 / 60);
    const boss = state.enemies.find(enemy => enemy.type === "commander");
    out.bossMax = boss?.maxHealth;

    state.spawned = state.currentWave.spawns.length;
    state.enemies = [];
    update(1 / 60);
    out.nextPhase = state.phase;
    out.nextWave = state.waveIndex + 1;
    out.nextCost = wrathCost();
    out.nextLabel = ui.wrath.textContent;
    out.reset = state.wrath === false;
    return out;
  })()`);
  expect(r.hiddenBefore20).toBe(true);
  expect(r.visibleAt20).toBe(true);
  expect(r.spawnedBefore).toBeGreaterThan(0);
  expect(r.slain).toBe(true);
  expect(r.halved).toBe(true);
  expect(r.cost).toBe(200);
  expect(r.once).toBe(true);
  expect(r.label).toContain('ya usada');
  expect(r.bossMax).toBe(2400);
  expect(r.nextPhase).toBe('ready');
  expect(r.nextWave).toBe(21);
  expect(r.nextCost).toBe(208);
  expect(r.nextLabel).toContain('208');
  expect(r.reset).toBe(true);
});

test('aviso de preparación, venta al 85 % y nivel 4 más barato', () => {
  const sim = createSimulation();
  const r = sim.run(`(() => {
    const out = {};
    const wave = types => ({ spawns: types.flatMap(([enemy, n]) => Array.from({ length: n }, () => ({ enemy }))) });
    state.waveIndex = 68;
    out.air = waveWarning(wave([["crow", 47], ["wolf", 26]]));
    const put = (site, type, rank = 1) => state.towers.set(site, { ...level.sites[site], type, rank, invested: 1000, cooldown: 0, mode: "first" });
    for (let i = 0; i < 8; i++) put(i, "harpoon");
    out.airOk = waveWarning(wave([["crow", 47], ["wolf", 26]]));
    out.armor = waveWarning(wave([["ram", 10], ["raider", 30]]));
    put(10, "ballista"); put(11, "cannon");
    out.armorOk = waveWarning(wave([["ram", 10], ["raider", 30]]));
    put(20, "watch", 4); put(21, "watch", 4); put(22, "watch", 3);
    out.elite = upgradeCost(state.towers.get(22));
    return out;
  })()`);
  expect(r.air).toContain('47 voladores');
  expect(r.air).toContain('al menos 8');
  expect(r.airOk).toBe('');
  expect(r.armor).toContain('armadura (10)');
  expect(r.armorOk).toBe('');
  expect(r.elite).toBe(35 * 3 + 25 * 2);
});

test('tres mapas con partida y récord propios, tercer paso e intercambio de torres', () => {
  const sim = createSimulation();
  const r = sim.run(`(() => {
    const out = { maps: levels.map(item => [item.id, item.sites.length, Object.keys(item.routes).length]) };
    // Todas las rutas son ortogonales y acaban en el mismo portón.
    out.valid = levels.every(item => Object.values(item.routes).every(route =>
      route.segments.every(({ start, end }) => start.x === end.x || start.y === end.y) &&
      route.points.at(-1).x === item.base.x && route.points.at(-1).y === item.base.y));
    loadLevel("cumbre");
    out.gold = state.gold;
    out.paths = [...new Set(endlessWave(4).spawns.map(spawn => spawn.path))].sort();
    selectTowerType("watch"); useSite(0); selectTowerType("catapult"); useSite(1);
    const before = [state.towers.get(0).type, state.towers.get(1).type, state.gold];
    swapTowers(0, 1);
    const a = state.towers.get(0), b = state.towers.get(1);
    out.swap = [a.type, b.type, a.x === level.sites[0].x && a.y === level.sites[0].y, b.x === level.sites[1].x, state.gold === before[2]];
    state.phase = "running"; swapTowers(0, 1); state.phase = "ready";
    out.locked = state.towers.get(0).type;
    refreshInterface();
    out.keys = [localStorage.getItem("bastion.partida.v3.cumbre") !== null, localStorage.getItem("bastion.mapa")];
    loadLevel("infinito");
    out.other = [state.towers.size, level.id, pendingSave === null];
    loadLevel("cumbre");
    out.back = pendingSave && pendingSave.towers.length;
    return JSON.stringify(out);
  })()`);
  const out = JSON.parse(r);
  expect(out.maps).toEqual([['infinito', 56, 2], ['valle', out.maps[1][1], 2], ['cumbre', out.maps[2][1], 3]]);
  expect(out.valid).toBe(true);
  expect(out.gold).toBe(300);
  expect(out.paths).toEqual(['north', 'peak', 'south']);
  expect(out.swap).toEqual(['catapult', 'watch', true, true, true]);
  expect(out.locked).toBe('catapult');
  expect(out.keys).toEqual([true, 'cumbre']);
  expect(out.other).toEqual([0, 'infinito', true]);
  expect(out.back).toBe(2);
});

test('el Señor de la Guerra alza el estandarte, se detiene y después su escolta carga', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle"); // Camino largo: nadie llega al portón durante la prueba.
    const rally = ENEMIES.commander.rally, route = level.routes.north, out = {};
    const setup = withEscort => {
      state.phase = "running"; state.spawned = 0; state.waveTime = -999; state.health = 7;
      const leader = { type: "commander", route, distance: 2, health: 1e9, maxHealth: 1e9, ...positionAt(route, 2) };
      const ally = { type: "raider", route, distance: 0.4, health: 1e9, maxHealth: 1e9, ...positionAt(route, 0.4) };
      state.enemies = withEscort ? [leader, ally] : [leader];
      return [leader, ally];
    };
    const run = seconds => { for (let i = 0; i < Math.round(seconds * 60); i++) update(1 / 60); };
    const speed = (unit, seconds) => { const from = unit.distance; run(seconds); return (unit.distance - from) / seconds; };

    let [leader, ally] = setup(true);
    out.base = speed(ally, 1);
    run(rally.first - 1 - 0.1);
    out.before = leader.rallyPhase ?? null;
    run(0.2);
    out.raise = leader.rallyPhase;
    out.leaderStopped = speed(leader, 1) === 0;
    out.notYet = !(ally.chargeTime > 0);
    run(rally.windup - 1 + 0.05);
    out.charge = leader.rallyPhase;
    out.boost = speed(ally, 1) / out.base;
    out.leaderWalks = speed(leader, 0.5) > 0;
    run(rally.duration - 1.5 + 0.1);
    out.after = [leader.rallyPhase ?? null, ally.chargeTime, +(speed(ally, 1) / out.base).toFixed(2)];

    [leader] = setup(false);
    run(rally.first + rally.windup + 1);
    out.alone = leader.rallyPhase ?? null;
    return JSON.stringify(out);
  })()`));
  expect(r.before).toBe(null);
  expect(r.raise).toBe('raise');
  expect(r.leaderStopped).toBe(true);
  expect(r.notYet).toBe(true);
  expect(r.charge).toBe('charge');
  expect(r.boost).toBeCloseTo(1.6, 1);
  expect(r.leaderWalks).toBe(true);
  expect(r.after).toEqual([null, 0, 1]);
  expect(r.alone).toBe(null);
});

test('bendiciones nuevas y oro extra desde la oleada 31', () => {
  const sim = createSimulation();
  const r = sim.run(`(() => {
    const out = {};
    const kill = wave => { state.waveIndex = wave - 1; state.phase = "running"; state.currentWave = endlessWave(wave - 1);
      state.spawned = 0; state.waveTime = -999; const before = state.gold;
      state.enemies = [{ type: "ram", route: level.routes.north, health: 0, maxHealth: 1, distance: 1, x: 1, y: 1 }];
      update(1 / 60); return state.gold - before; };
    out.wave30 = kill(30); out.wave31 = kill(31); out.wave50 = kill(50);
    state.phase = "ready"; state.health = 4; state.blessingDue = true; ui["bless-mend"].handlers.click();
    out.mend = state.health;
    state.blessingDue = true; ui["bless-mend"].handlers.click(); state.blessingDue = true; ui["bless-mend"].handlers.click();
    out.capped = state.health;
    state.blessingDue = true; ui["bless-power"].handlers.click();
    state.blessingDue = true; ui["bless-haste"].handlers.click();
    out.counts = [state.blessings.power, state.blessings.haste, state.blessings.mend];
    const spot = positionAt(level.routes.north, 6);
    const site = level.sites.map((s, i) => [Math.hypot(s.x - spot.x, s.y - spot.y), i]).sort((x, y) => x[0] - y[0])[0][1];
    const tower = { ...level.sites[site], type: "watch", rank: 1, cooldown: 0, angle: 0, mode: "first" };
    state.towers.set(site, tower); state.phase = "running"; state.waveTime = -999; state.spawned = 0;
    const enemy = { type: "raider", route: level.routes.north, health: 1000, maxHealth: 1000, distance: 6, ...spot };
    state.enemies = [enemy]; update(1 / 60);
    out.damage = +(1000 - enemy.health).toFixed(3); out.cooldown = +tower.cooldown.toFixed(4);
    return out;
  })()`);
  expect(r.wave30).toBe(26);
  expect(r.wave31).toBe(27);   // 26 × 1,05
  expect(r.wave50).toBe(52);   // 26 × 2
  expect(r.mend).toBe(6);
  expect(r.capped).toBe(7);
  expect(Array.from(r.counts)).toEqual([1, 1, 3]);
  expect(r.damage).toBeCloseTo(16 * 1.06, 2);
  expect(r.cooldown).toBeCloseTo(0.48 * 0.96, 3);
});

test('Ira del Rey exige oro suficiente y una oleada en curso', () => {
  const sim = createSimulation();
  const r = sim.run(`(() => {
    state.waveIndex = 19;
    state.currentWave = endlessWave(19);
    state.nextWave = endlessWave(20);
    state.gold = 1000;
    const notRunning = canCastWrath();
    ui.start.handlers.click();
    state.gold = 199;
    const poor = canCastWrath();
    state.gold = 200;
    const rich = canCastWrath();
    togglePause();
    const paused = canCastWrath();
    return [notRunning, poor, rich, paused];
  })()`);
  expect(Array.from(r)).toEqual([false, false, true, false]);
});

test('el récord se guarda por versión de balance e ignora el de versiones anteriores', () => {
  expect(createSimulation({ 'bastion.infinito.oleadas': '60' }).run('endlessBest')).toBe(0);
  expect(createSimulation({ 'bastion.infinito.v3.oleadas': '12' }).run('endlessBest')).toBe(12);
});

test('guardar y continuar: la partida restaurada juega igual que la original', () => {
  const original = createSimulation();
  original.run(`(() => {
    state.seed = 42;
    state.currentWave = endlessWave(0);
    state.nextWave = endlessWave(1);
    for (const [type, col, row] of [["catapult", 8, 4], ["watch", 8, 5], ["catapult", 6, 4], ["watch", 11, 4]]) {
      selectTowerType(type);
      useSite(siteIndex(col, row));
    }
    for (let wave = 0; wave < 3; wave++) {
      ui.start.handlers.click();
      for (let i = 0; i < 5400 && state.phase === "running"; i++) update(1 / 60);
    }
    selectTower(siteIndex(8, 4));
    ui["upgrade-tower"].handlers.click();
    ui["target-mode"].handlers.click();
    cancelMove();
  })()`);
  const saved = original.records.get('bastion.partida.v3');
  expect(typeof saved).toBe('string');

  const restored = createSimulation({ 'bastion.partida.v3': saved });
  expect(restored.run('ui["resume-overlay"].hidden')).toBe(false);
  restored.run('ui["resume-continue"].handlers.click()');
  const snapshot = 'JSON.stringify([state.gold, state.health, state.waveIndex, state.seed, Array.from(state.towers, ([i, t]) => [i, t.type, t.rank, t.invested, t.mode ?? "first"])])';
  expect(restored.run(snapshot)).toBe(original.run(snapshot));

  const play = 'for (let w = 0; w < 4 && state.phase === "ready"; w++) { if (state.blessingDue) ui["bless-gold"].handlers.click(); ui.start.handlers.click(); for (let i = 0; i < 5400 && state.phase === "running"; i++) update(1 / 60); } JSON.stringify([state.gold, state.health, state.waveIndex, state.phase])';
  expect(restored.run(play)).toBe(original.run(play));
}, 30000);

test('nueva partida borra la guardada; al perder se vuelve al inicio de la oleada perdida con las mismas torres, oro e integridad', () => {
  const first = createSimulation();
  first.run('state.gold = 999; refreshInterface();');
  const saved = first.records.get('bastion.partida.v3');
  const fresh = createSimulation({ 'bastion.partida.v3': saved });
  fresh.run('ui["resume-new"].handlers.click()');
  expect(fresh.run('state.gold')).toBe(245);
  expect(JSON.parse(fresh.records.get('bastion.partida.v3')).gold).toBe(245);

  first.run(`(() => {
    state.phase = "running";
    state.health = 1;
    state.spawned = state.currentWave.spawns.length;
    const route = level.routes.north;
    state.enemies = [{ type: "raider", route, health: 50, distance: route.length - 0.001, ...positionAt(route, 1) }];
    update(1 / 60);
  })()`);
  expect(first.run('state.phase')).toBe('lost');
  expect(JSON.parse(first.records.get('bastion.partida.v3')).gold).toBe(999);
  const back = first.run(`(() => { ui["result-retry"].handlers.click();
    return [state.phase, state.gold, state.health, state.waveIndex, state.towers.size, state.enemies.length]; })()`);
  expect(Array.from(back)).toEqual(['ready', 999, 5, 0, 0, 0]);
  first.run(`state.phase = "lost"; ui["result-new"].handlers.click();`);
  expect(first.run('state.gold')).toBe(245);
});

test('un guardado corrupto o de otra versión se ignora', () => {
  for (const value of ['no es json', '{"version":2,"towers":[]}', JSON.stringify({ version: 3, gold: 10, seed: 1, health: 5, waveIndex: 3, reinforcements: 0, towers: [{ site: 9999, type: 'watch', rank: 1, branch: null }] })]) {
    const sim = createSimulation({ 'bastion.partida.v3': value });
    expect(sim.run('ui["resume-overlay"].hidden')).not.toBe(false);
    expect(sim.run('state.waveIndex')).toBe(0);
  }
});

test('el resumen distingue entrada, tipo y cantidad, y se reinicia por oleada', () => {
  const sim = createSimulation();
  const result = sim.run(`(() => {
    loadLevel("cumbre");
    function finish(enemies) {
      ui.start.handlers.click();
      state.spawned = state.currentWave.spawns.length;
      state.enemies = enemies.map(([type, path]) => {
        const ground = level.routes[path];
        const route = ENEMIES[type].flying ? ground.flight : ground;
        return { type, route, distance: route.length, health: 1, maxHealth: 1, ...level.base };
      });
      update(1 / 60);
    }
    finish([["crow", "peak"], ["wolf", "north"], ["crow", "peak"]]);
    const mixed = ui["breach-report"].textContent;
    finish([]);
    const clean = ui["breach-report"].textContent;
    finish([["commander", "south"]]);
    return [mixed, clean, ui["result-breaches"].textContent, state.phase];
  })()`);
  expect(Array.from(result)).toEqual([
    'Oleada 1 · Fugas por entrada · Cumbre: 2 cuervos · Norte: 1 lobo',
    'Oleada 2 · Defensa intacta',
    'Oleada 3 · Fugas por entrada · Sur: 1 señor de la guerra',
    'lost',
  ]);
});
