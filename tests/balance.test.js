import { test, expect } from 'vitest';
import simulation from './simulation.cjs';
import { verifyEndless } from './campaign.test.cjs';
import runStrategy from './endless-plan.cjs';

const { createSimulation } = simulation;

test('pausa, perforación de armadura y jefe que escapa quita tres puntos', () => {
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
  expect(Array.from(result)).toEqual([true, 'running', 2.35, 0]); // Campanario 1,85 + 0,5 de la bendición.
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
  expect(r.bossMax).toBe(6000); // Señor de la Guerra en la oleada 20: 1200 × 5.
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
    const rally = ENEMIES.commander.maneuver, route = level.routes.north, out = {};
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
    state.phase = "ready"; state.health = 3; state.blessingDue = true; ui["bless-mend"].handlers.click();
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
  expect(r.damage).toBeCloseTo(16 * 1.1, 2);
  expect(r.cooldown).toBeCloseTo(0.48 / 1.08, 3);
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

test('los jefes quitan 3 de integridad, los arietes 1, y el aviso previo lo dice', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("infinito");
    const out = { cost: ["commander", "dragon", "giant", "ram"].map(type => ENEMIES[type].livesCost ?? 1) };
    out.ram = [ENEMIES.ram.steadfast, ENEMIES.ram.speed < ENEMIES.raider.speed];
    state.seed = 42;
    out.rams = Math.max(...Array.from({ length: 80 }, (_, i) => endlessWave(i).spawns.filter(spawn => spawn.enemy === "ram").length));
    out.warnings = [4, 9, 14].map(i => waveWarning(endlessWave(i)));
    out.plain = waveWarning(endlessWave(2));
    // A partir de la oleada 20 un jefe siempre aguanta más que el ariete más duro de su oleada.
    out.tougher = [19, 39, 59, 79].every(i => ENEMIES.commander.health * bossStrength(i) > ENEMIES.ram.health * (1 + i * 0.11 + 0.025 * Math.max(0, i - 19) ** 2));
    return JSON.stringify(out);
  })()`));
  expect(r.cost).toEqual([3, 3, 3, 1]);
  expect(r.ram).toEqual([true, true]);
  expect(r.rams).toBe(6);
  expect(r.warnings[0]).toMatch(/Jefe: señor de la guerra\. Si alcanza el portón quita 3 de integridad/);
  expect(r.warnings[1]).toMatch(/Jefe: dragón joven.*quita 3/);
  expect(r.warnings[2]).toMatch(/Jefe: gigante.*quita 3/);
  expect(r.plain).not.toMatch(/Jefe/);
  expect(r.tougher).toBe(true);
});

test('el dragón avisa batiendo las alas casi quieto y después se lanza', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    const plan = ENEMIES.dragon.maneuver, route = level.routes.north.flight, out = {};
    state.phase = "running"; state.spawned = 0; state.waveTime = -999; state.health = 7;
    const start = route.length * plan.at[0] - 0.5;
    const dragon = { type: "dragon", route, distance: start, health: 1e9, maxHealth: 1e9, ...positionAt(route, start) };
    state.enemies = [dragon];
    const run = seconds => { for (let i = 0; i < Math.round(seconds * 60); i++) update(1 / 60); };
    const speed = seconds => { const from = dragon.distance; run(seconds); return (dragon.distance - from) / seconds; };
    out.cruise = speed(0.3);
    out.before = dragon.rallyPhase ?? null;
    run(0.4);
    out.raise = dragon.rallyPhase;
    out.hover = speed(0.5) / out.cruise;
    run(plan.windup - 0.5);
    out.charge = dragon.rallyPhase;
    out.dash = speed(1) / out.cruise;
    run(plan.duration);
    out.after = [dragon.rallyPhase ?? null, +(speed(0.5) / out.cruise).toFixed(2)];
    return JSON.stringify(out);
  })()`));
  expect(r.before).toBe(null);
  expect(r.raise).toBe('raise');
  expect(r.hover).toBeCloseTo(0.1, 1);
  expect(r.charge).toBe('charge');
  expect(r.dash).toBeCloseTo(2.2, 1);
  expect(r.after).toEqual([null, 1]); // Solo una batida por dragón.
});

test('el gigante se afianza a mitad de camino y embiste sin que lo frenen campanas ni cañones', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    const plan = ENEMIES.giant.maneuver, route = level.routes.north, out = {};
    state.phase = "running"; state.spawned = 0; state.waveTime = -999; state.health = 7;
    const start = route.length * plan.at[0] - 0.3;
    const giant = { type: "giant", route, distance: start, health: 1e9, maxHealth: 1e9, ...positionAt(route, start) };
    state.enemies = [giant];
    const spot = positionAt(route, route.length * plan.at[0]);
    const place = (key, type) => state.towers.set(key, { x: spot.x + 0.5, y: spot.y + 0.5, type, rank: 1, cooldown: 1e9, mode: "first" });
    const run = seconds => { for (let i = 0; i < Math.round(seconds * 60); i++) update(1 / 60); };
    // Retroceso que causa un disparo de cañón: avance de un fotograma sin disparo menos el avance con disparo.
    const step = fire => { state.towers.get(1).cooldown = fire ? 0 : 1e9; const from = giant.distance; update(1 / 60); return giant.distance - from; };
    const shove = () => +(step(false) - step(true)).toFixed(2);
    place(0, "bell");
    place(1, "cannon");
    run(0.2);
    out.slowedBefore = giant.slowed;
    out.pushBefore = shove();
    giant.distance = route.length * plan.at[0] + 0.01;
    run(0.1);
    out.raise = giant.rallyPhase;
    const from = giant.distance; run(0.5);
    out.planted = giant.distance === from;
    run(plan.windup - 0.5);
    out.charge = giant.rallyPhase;
    out.slowedDuring = giant.slowed;
    out.pushDuring = shove();
    run(plan.duration + 0.1);
    out.after = giant.rallyPhase ?? null;
    out.slowedAfter = giant.slowed;
    return JSON.stringify(out);
  })()`));
  expect(r.slowedBefore).toBe(true);
  expect(r.pushBefore).toBe(0.14); // La mitad del empuje del cañón (0,28).
  expect(r.raise).toBe('raise');
  expect(r.planted).toBe(true);
  expect(r.charge).toBe('charge');
  expect(r.slowedDuring).toBe(false);
  expect(r.pushDuring).toBe(0);
  expect(r.after).toBe(null);
});

test('bendiciones del Rey: valores centralizados, la especializada supera a la general y oro, cadencia y alcance tienen tope', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    const out = { values: Object.fromEntries(BLESSING_KEYS.map(key => [key, [BLESSINGS[key].value, BLESSINGS[key].max ?? null]])) };
    out.texts = BLESSING_KEYS.map(key => BLESSINGS[key].text(BLESSINGS[key].value));
    const pick = (key, times) => { let taken = 0; for (let i = 0; i < times; i++) { state.phase = "ready"; state.blessingDue = true; const before = state.blessings[key]; ui["bless-" + key].handlers.click(); if (state.blessings[key] > before) taken++; state.blessingDue = false; } return taken; };
    const catapult = { type: "catapult", rank: 1 }, watch = { type: "watch", rank: 1 };
    pick("damage", 1); pick("power", 1);
    out.special = [+damageFactor(catapult).toFixed(3), +damageFactor(watch).toFixed(3), +burnFactor().toFixed(3)];
    // Partida larga: 14 jefes derrotados eligiendo siempre lo mismo.
    out.taken = { gold: pick("gold", 14), haste: pick("haste", 14), range: pick("range", 14) };
    state.waveIndex = 0;
    out.long = [+goldFactor().toFixed(3), +attackRate().toFixed(3), +(towerRange("bell") - TOWERS.bell.range).toFixed(2)];
    // Partida antigua con más elecciones de las que ahora cuentan: el efecto se queda en el tope.
    state.blessings.gold = 9; state.blessings.haste = 12;
    out.legacy = [+goldFactor().toFixed(3), +attackRate().toFixed(3)];
    return JSON.stringify(out);
  })()`));
  expect(r.values).toEqual({ damage: [0.3, null], gold: [0.3, 5], range: [0.5, 4], power: [0.1, null], haste: [0.08, 6], mend: [3, null] });
  expect(r.texts).toEqual(['Catapultas +30 % de daño', '+30 % de oro por baja', 'Campanarios +0,5 de alcance', 'Todas las torres +10 % de daño',
    'Todas las torres +8 % de ataques por segundo', 'Recupera 3 de integridad']);
  expect(r.special).toEqual([1.43, 1.1, 1.1]); // Catapulta: 1,3 × 1,1; el resto y la quemadura: 1,1.
  expect(r.taken).toEqual({ gold: 5, haste: 6, range: 4 });
  expect(r.long).toEqual([2.5, 1.48, 2]);
  expect(r.legacy).toEqual([2.5, 1.48]);
});

test('Torre de Mordor: aparece en la 55, cada poder dura cinco oleadas y solo se usa una vez por ciclo', () => {
  const run = order => {
    const sim = createSimulation();
    return JSON.parse(sim.run(`(() => {
      loadLevel("valle");
      const order = ${JSON.stringify(order)};
      const out = { log: [], offers: {}, lines: {} };
      // Termina la oleada en curso con el mismo código que una partida real y deja lista la siguiente preparación.
      const finish = () => { state.phase = "running"; state.spawned = state.currentWave.spawns.length; state.enemies = []; update(1 / 60); if (state.blessingDue) ui["bless-power"].handlers.click(); };
      const goTo = wave => { state.waveIndex = wave - 2; state.currentWave = endlessWave(wave - 2); state.nextWave = endlessWave(wave - 1); finish(); };
      const snap = () => [state.waveIndex + 1, mordorDue(), mordorActive(), +damageFactor({ type: "watch" }).toFixed(3), +burnFactor().toFixed(3), +attackRate().toFixed(3), +(goldFactor() / lateGold()).toFixed(3)];
      state.blessings.power = 0;
      goTo(54); out.log.push(snap());                                    // Preparación de la 54: todavía nada.
      const base = { damage: damageFactor({ type: "watch" }), rate: attackRate(), gold: goldFactor() / lateGold() };
      finish(); out.log.push(snap());                                    // 54 → 55: primera elección.
      ui.start.handlers.click(); out.blocked = state.phase;              // Sin elegir no se puede enviar la oleada.
      out.offers[55] = MORDOR_KEYS.filter(power => !mordorUsed().includes(power));
      chooseMordor(order[0]); out.lines[55] = mordorLine(); out.log.push(snap());
      out.twice = chooseMordor(order[1]);                                // Una sola elección por preparación.
      for (let wave = 56; wave <= 59; wave++) { finish(); out.log.push(snap()); }
      finish(); out.log.push(snap());                                    // 59 → 60: expira y toca elegir.
      out.offers[60] = MORDOR_KEYS.filter(power => !mordorUsed().includes(power));
      out.repeat = chooseMordor(order[0]);                               // La ya usada no se puede repetir.
      chooseMordor(order[1]); out.lines[60] = mordorLine(); out.log.push(snap());
      for (let wave = 61; wave <= 64; wave++) finish();
      out.log.push(snap());                                              // Preparación de la 64: sigue activa.
      finish(); out.log.push(snap());                                    // 64 → 65: solo queda una.
      out.offers[65] = MORDOR_KEYS.filter(power => !mordorUsed().includes(power));
      chooseMordor(order[2]); out.lines[65] = mordorLine();
      for (let wave = 66; wave <= 69; wave++) finish();
      out.log.push(snap());
      finish(); out.log.push(snap());                                    // 69 → 70: ciclo nuevo.
      out.offers[70] = MORDOR_KEYS.filter(power => !mordorUsed().includes(power));
      chooseMordor(order[2]); out.lines[70] = mordorLine();
      return JSON.stringify(out);
    })()`));
  };
  const effect = { fury: [1.15, 1.15, 1, 1], haste: [1, 1, 1.15, 1], wealth: [1, 1, 1, 1.5] };
  const none = [1, 1, 1, 1];
  for (const order of [['wealth', 'fury', 'haste'], ['haste', 'wealth', 'fury']]) {
    const r = run(order);
    const [a, b, c] = order;
    expect(r.log).toEqual([
      [54, false, null, ...none],
      [55, true, null, ...none],
      [55, false, a, ...effect[a]],
      [56, false, a, ...effect[a]], [57, false, a, ...effect[a]], [58, false, a, ...effect[a]], [59, false, a, ...effect[a]],
      [60, true, null, ...none],
      [60, false, b, ...effect[b]],
      [64, false, b, ...effect[b]],
      [65, true, null, ...none],
      [69, false, c, ...effect[c]],
      [70, true, null, ...none],
    ]);
    expect(r.blocked).toBe('ready');
    expect([r.twice, r.repeat]).toEqual([false, false]);
    expect(r.offers[55].sort()).toEqual(['fury', 'haste', 'wealth']);
    expect(r.offers[60].sort()).toEqual([b, c].sort());
    expect(r.offers[65]).toEqual([c]);
    expect(r.offers[70].sort()).toEqual(['fury', 'haste', 'wealth']);
    expect(r.lines[55]).toMatch(/^Torre de Mordor · (Furia \+15 %|Cadencia \+15 %|Riqueza \+50 %) · activa hasta terminar la oleada 59$/);
    expect(r.lines[60]).toMatch(/oleada 64$/);
    expect(r.lines[65]).toMatch(/oleada 69$/);
    expect(r.lines[70]).toMatch(/oleada 74$/);
  }
});

test('Torre de Mordor: valores efectivos sobre las estadísticas vigentes y torres nuevas incluidas', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    const out = {};
    const route = level.routes.north, spot = positionAt(route, 6);
    const site = level.sites.map((s, i) => [Math.hypot(s.x - spot.x, s.y - spot.y), i]).sort((x, y) => x[0] - y[0])[0][1];
    const prepare = power => { state.waveIndex = 54; state.phase = "ready"; state.mordor = newMordor(); state.blessings = { ...newBlessings(), power: 2, haste: 2, gold: 1 };
      if (power) chooseMordor(power); state.towers = new Map(); state.gold = 0; };
    // Un disparo de una torre recién construida, con las bendiciones permanentes ya puestas.
    const shot = (type, power) => {
      prepare(power);
      const tower = { ...level.sites[site], type, rank: 1, cooldown: 0, angle: 0, mode: "first" };
      state.towers.set(site, tower); state.phase = "running"; state.waveTime = -999; state.spawned = 0;
      const enemy = { type: "raider", route, health: 1e6, maxHealth: 1e6, distance: 6, ...spot };
      state.enemies = [enemy]; update(1 / 60);
      return { damage: +(1e6 - enemy.health).toFixed(3), cooldown: +tower.cooldown.toFixed(4), burn: +(enemy.burnDamage ?? 0).toFixed(3) };
    };
    const kill = (type, power) => { prepare(power); state.phase = "running"; state.waveTime = -999; state.spawned = 0;
      state.enemies = [{ type, route, health: 0, maxHealth: 1, distance: 1, x: 1, y: 1 }]; update(1 / 60); return state.gold; };
    out.watch = { none: shot("watch"), fury: shot("watch", "fury"), haste: shot("watch", "haste") };
    out.oil = { none: shot("oil"), fury: shot("oil", "fury") };
    out.gold = { raider: [kill("raider"), kill("raider", "wealth")], giant: [kill("giant"), kill("giant", "wealth")] };
    out.late = lateGold();
    return JSON.stringify(out);
  })()`));
  // Vigía: 16 de daño y 0,48 s. Permanentes: +20 % de daño y +16 % de ataques por segundo.
  expect(r.watch.none.damage).toBeCloseTo(16 * 1.2, 2);
  expect(r.watch.fury.damage).toBeCloseTo(16 * 1.2 * 1.15, 2);
  expect(r.watch.fury.cooldown).toBeCloseTo(0.48 / 1.16, 3);
  expect(r.watch.haste.damage).toBeCloseTo(16 * 1.2, 2);
  expect(r.watch.haste.cooldown).toBeCloseTo(0.48 / 1.16 / 1.15, 3);
  // Caldero: la quemadura (9 por segundo) también sube con la Furia.
  expect(r.oil.none.burn).toBeCloseTo(9 * 1.2, 2);
  expect(r.oil.fury.burn).toBeCloseTo(9 * 1.2 * 1.15, 2);
  // Oro en la oleada 55: recompensa × 1,3 (botín) × oro tardío; la Riqueza lo multiplica por 1,5. El premio fijo de 75 del jefe no cambia.
  const base = type => ({ raider: 8, giant: 70 })[type];
  expect(r.late).toBeCloseTo(2.25, 5);
  const raider = r.gold.raider, giant = r.gold.giant;
  expect(raider[1] / raider[0]).toBeCloseTo(1.5, 1);
  expect(giant[0]).toBe(Math.round(70 * 1.3 * 2.25) + 75);
  expect(giant[1]).toBe(Math.round(70 * 1.3 * 2.25 * 1.5) + 75);
});

test('Torre de Mordor: se conserva al recargar, reintentar, mover torres y cambiar de estrategia; las partidas antiguas no reciben nada retroactivo', () => {
  const first = createSimulation();
  const key = first.run(`(() => {
    loadLevel("valle");
    state.gold = 5000; state.waveIndex = 20; refreshInterface();
    ["harpoon", "oil", "watch"].forEach((type, index) => { selectTowerType(type); useSite(index); });
    saveStrategy(0); swapTowers(0, 1); saveStrategy(1);
    state.waveIndex = 54; state.currentWave = endlessWave(54); state.nextWave = endlessWave(55); refreshInterface();
    chooseMordor("fury");
    state.phase = "running"; state.spawned = state.currentWave.spawns.length; state.enemies = []; update(1 / 60);   // Termina la 55.
    if (state.blessingDue) ui["bless-power"].handlers.click();
    state.phase = "running"; state.spawned = state.currentWave.spawns.length; state.enemies = []; update(1 / 60);   // Termina la 56.
    refreshInterface();                                                                                              // Preparación de la 57: se guarda sola.
    return saveKey();
  })()`);
  const records = Object.fromEntries(first.records);
  const again = createSimulation(records);
  const r = JSON.parse(again.run(`(() => {
    loadLevel("valle");
    chooseResume(true);
    const out = { wave: state.waveIndex + 1, active: mordorActive(), line: mordorLine(), due: mordorDue() };
    applyStrategy(0); useSite(0); useSite(5);                              // Cambiar de estrategia y mover una torre.
    out.afterMoves = [mordorActive(), state.mordor.until];
    // Perder la 57 y reintentarla: vuelve al inicio de esa oleada con el mismo poder y la misma duración.
    ui.start.handlers.click(); state.health = 1;
    const route = level.routes.north;
    state.enemies.push({ type: "raider", route, health: 1, maxHealth: 1, distance: route.length - 0.001, ...positionAt(route, route.length - 0.001) });
    for (let i = 0; i < 600 && state.phase === "running"; i++) update(1 / 60);
    out.lost = state.phase;
    ui["result-retry"].handlers.click();
    out.retry = [state.phase, state.waveIndex + 1, mordorActive(), state.mordor.until, state.mordor.used];
    return JSON.stringify(out);
  })()`));
  expect(r.wave).toBe(57);
  expect(r.active).toBe('fury');
  expect(r.line).toBe('Torre de Mordor · Furia +15 % · activa hasta terminar la oleada 59');
  expect(r.due).toBe(false);
  expect(r.afterMoves).toEqual(['fury', 59]);
  expect(r.lost).toBe('lost');
  expect(r.retry).toEqual(['ready', 57, 'fury', 59, ['fury']]);

  // Partida anterior a Mordor guardada en la oleada 62: nada activo, y la primera elección llega en la preparación de la 65.
  const old = JSON.parse(records[key]);
  delete old.mordor;
  old.waveIndex = 61;
  const legacy = createSimulation({ [key]: JSON.stringify(old) });
  const l = JSON.parse(legacy.run(`(() => {
    loadLevel("valle");
    chooseResume(true);
    const out = { at62: [mordorDue(), mordorActive(), +damageFactor({ type: "watch" }).toFixed(3)] };
    const finish = () => { state.phase = "running"; state.spawned = state.currentWave.spawns.length; state.enemies = []; update(1 / 60); if (state.blessingDue) ui["bless-mend"].handlers.click(); };
    finish(); finish();
    out.at64 = [state.waveIndex + 1, mordorDue()];
    finish();
    out.at65 = [state.waveIndex + 1, mordorDue(), MORDOR_KEYS.filter(power => !mordorUsed().includes(power)).length];
    return JSON.stringify(out);
  })()`));
  expect(l.at62[0]).toBe(false);
  expect(l.at62[1]).toBe(null);
  expect(l.at64).toEqual([64, false]);
  expect(l.at65).toEqual([65, true, 3]);
});

test('estrategias: tres distribuciones que se alternan con el tablero lleno, sin coste y conservando cada torre', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    state.waveIndex = 20; state.gold = 1e6; refreshInterface(); // La tienda se entera de la oleada.
    const types = ["harpoon", "oil", "ballista", "watch", "catapult", "bell", "cannon"];
    level.sites.forEach((site, index) => { selectTowerType(types[index % types.length]); useSite(index); });
    const layout = () => Object.fromEntries(Array.from(state.towers, ([site, tower]) => [tower.id, site]));
    const same = expected => JSON.stringify(layout()) === JSON.stringify(expected) &&
      Array.from(state.towers).every(([site, tower]) => tower.x === level.sites[site].x && tower.y === level.sites[site].y);
    const of = type => Array.from(state.towers).filter(([, tower]) => tower.type === type).map(([site]) => site);
    const out = { full: state.towers.size === level.sites.length, ids: new Set(Object.keys(layout())).size, empty: applyStrategy(1).reason };
    out.defaults = [0, 1, 2].map(strategyLabel);

    out.save1 = saveStrategy(0).ok;                                        // 1 · Terrestre
    const ground = layout();
    const harpoons = of("harpoon"), oils = of("oil"), ballistas = of("ballista");
    const upgraded = state.towers.get(harpoons[0]);                         // Este arpón cambia de casilla en las tres distribuciones.
    swapTowers(harpoons[0], oils[0]);                                      // Intercambio simple.
    swapTowers(harpoons[1], oils[1]); swapTowers(oils[1], harpoons[2]);    // Ciclo de tres torres.
    out.modified = !strategyMatches(0);
    out.save2 = saveStrategy(1).ok;                                        // 2 · Aérea
    const air = layout();
    swapTowers(ballistas[0], oils[2]); swapTowers(ballistas[1], oils[0]);  // El arpón mejorado (ahora en oils[0]) pasa a ballistas[1].
    out.save3 = saveStrategy(2, "  Jefes y arietes  ").ok;                // 3 · con nombre propio
    const bosses = layout();
    out.differ = [ground, air, bosses].map((a, i, all) => { const b = all[(i + 1) % 3]; return Object.keys(a).filter(id => a[id] !== b[id]).length; });

    const where = Number(Object.entries(layout()).find(([id]) => Number(id) === upgraded.id)[1]);
    selectTower(where); ui["upgrade-tower"].handlers.click(); cancelMove();   // Tras guardar, se mejora y se cambia el apuntado.
    upgraded.mode = "strong";
    const gold = state.gold, invested = upgraded.invested;
    const keeps = () => upgraded.rank === 2 && upgraded.mode === "strong" && upgraded.invested === invested;

    out.cycle = [[0, ground], [1, air], [2, bosses], [0, ground]].map(([slot, expected]) => [applyStrategy(slot).ok, same(expected) && keeps()]);
    out.again = applyStrategy(0);
    out.free = [state.gold === gold, state.towers.size === level.sites.length];
    out.names = [0, 1, 2].map(strategyLabel);
    renameStrategy(1, "Cuervos"); out.renamed = strategyLabel(1);

    // Torre vendida: se omite. La casilla que deja libre es destino de otra torre en la estrategia 2.
    const soldSite = ground[upgraded.id];
    selectTower(soldSite); ui["remove-tower"].handlers.click();
    out.sold = applyStrategy(1);
    out.afterSold = [state.towers.size === level.sites.length - 1, Object.entries(layout()).every(([id, site]) => air[id] === site)];
    out.backSold = applyStrategy(0).ok;

    // Torre nueva en un destino de la estrategia 2: se aparta sola a la reserva y el cambio se hace completo.
    selectTowerType("watch"); useSite(soldSite);
    const fresh = state.towers.get(soldSite);
    out.aside = applyStrategy(1);
    out.asideTo = [state.reserve.get(0) === fresh, state.towers.get(soldSite)?.type, Object.entries(layout()).every(([id, site]) => Number(id) === fresh.id || air[id] === site)];
    out.returns = [applyStrategy(0).displaced, state.reserve.get(0) === fresh, strategyMatches(0)]; // Ya no estorba: se queda en la reserva.
    const before = layout();

    // En combate no se guarda ni se aplica.
    ui.start.handlers.click();
    out.combat = [state.phase, applyStrategy(1).reason, saveStrategy(0).reason, same(before)];
    return JSON.stringify(out);
  })()`));
  expect(r.full).toBe(true);
  expect(r.ids).toBe(53);
  expect(r.empty).toBe('empty');
  expect(r.defaults).toEqual(['1 · Terrestre', '2 · Aérea', '3 · Jefes']);
  expect([r.save1, r.save2, r.save3, r.modified]).toEqual([true, true, true, true]);
  expect(r.differ.every(count => count >= 4)).toBe(true);
  expect(r.cycle).toEqual([[true, true], [true, true], [true, true], [true, true]]);
  expect(r.again).toEqual({ ok: true, moved: 0, sold: 0, displaced: 0 });
  expect(r.free).toEqual([true, true]);
  expect(r.names).toEqual(['1 · Terrestre', '2 · Aérea', '3 · Jefes y arietes']);
  expect(r.renamed).toBe('2 · Cuervos');
  expect(r.sold.ok && r.sold.sold === 1).toBe(true);
  expect(r.afterSold).toEqual([true, true]);
  expect(r.backSold).toBe(true);
  expect(r.aside).toMatchObject({ ok: true, displaced: 1 });
  expect(r.asideTo).toEqual([true, 'oil', true]);
  expect(r.returns).toEqual([0, true, true]);
  expect(r.combat).toEqual(['running', 'combat', 'combat', true]);
});

test('estrategias: se guardan con la partida de cada mapa y las partidas antiguas abren con los espacios vacíos', () => {
  const first = createSimulation();
  const saved = JSON.parse(first.run(`(() => {
    loadLevel("valle");
    state.waveIndex = 20; state.gold = 5000; refreshInterface();
    ["harpoon", "oil", "watch"].forEach((type, index) => { selectTowerType(type); useSite(index); });
    saveStrategy(0);
    swapTowers(0, 1);
    saveStrategy(1, "Cuervos");
    swapTowers(1, 2);
    saveStrategy(2);
    return JSON.stringify({ key: saveKey(), other: saveKey("infinito") });
  })()`));
  const records = Object.fromEntries(first.records);
  expect(JSON.parse(records[saved.other]).strategies).toEqual([null, null, null]); // La partida del otro mapa no las recibe.

  const again = createSimulation(records);
  const r = JSON.parse(again.run(`(() => {
    loadLevel("valle");
    chooseResume(true);
    const out = { names: [0, 1, 2].map(strategyLabel), active: [0, 1, 2].map(strategyMatches) };
    out.apply = applyStrategy(0);
    out.types = [0, 1, 2].map(site => state.towers.get(site).type);
    selectTowerType("ballista"); useSite(3);
    out.newId = state.towers.get(3).id;
    loadLevel("infinito");
    out.otherMap = state.strategies;
    return JSON.stringify(out);
  })()`));
  expect(r.names).toEqual(['1 · Terrestre', '2 · Cuervos', '3 · Jefes']);
  expect(r.active).toEqual([false, false, true]);
  expect(r.apply.ok).toBe(true);
  expect(r.types).toEqual(['harpoon', 'oil', 'watch']);
  expect(r.newId).toBe(4); // Los números de torre no se repiten tras recargar.
  expect(r.otherMap).toEqual([null, null, null]);

  // Partida de una versión anterior: sin números de torre ni estrategias (o con solo dos). Una estrategia dañada queda vacía.
  const old = JSON.parse(records[saved.key]);
  const two = JSON.stringify({ ...old, strategies: old.strategies.slice(0, 2) });
  delete old.strategies; delete old.nextTowerId;
  for (const tower of old.towers) delete tower.id;
  const legacy = createSimulation({ [saved.key]: JSON.stringify(old) });
  const l = JSON.parse(legacy.run(`(() => {
    loadLevel("valle");
    chooseResume(true);
    const out = { towers: state.towers.size, strategies: state.strategies.slice(), ids: Array.from(state.towers.values(), tower => tower.id) };
    out.save = saveStrategy(0).ok;
    out.broken = cleanStrategies([{ name: "x", places: [[1, 0], [1, 1]] }, { name: "y", places: [[1, 999]] }], level.sites.length);
    return JSON.stringify(out);
  })()`));
  expect(l.towers).toBe(3);
  expect(l.strategies).toEqual([null, null, null]);
  expect(l.ids).toEqual([1, 2, 3]);
  expect(l.save).toBe(true);
  expect(l.broken).toEqual([null, null, null]);
  const pair = createSimulation({ [saved.key]: two });
  expect(JSON.parse(pair.run(`(() => { loadLevel("valle"); chooseResume(true); return JSON.stringify(state.strategies.map(s => s && s.name)); })()`)))
    .toEqual(['Terrestre', 'Cuervos', null]);
});

test('reserva: ocho casillas fuera del mapa donde las torres no disparan, y las estrategias las alternan con el tablero lleno', () => {
  const sim = createSimulation();
  const r = JSON.parse(sim.run(`(() => {
    loadLevel("valle");
    state.waveIndex = 20; state.gold = 1e6; refreshInterface();
    const types = ["oil", "ballista", "watch", "catapult", "bell", "cannon", "harpoon"];
    level.sites.forEach((site, index) => { selectTowerType(types[index % types.length]); useSite(index); });
    const out = { slots: RESERVE_SLOTS, full: state.towers.size === level.sites.length };
    const key = slot => RESERVE_BASE + slot;
    const where = () => Object.fromEntries(allPlaces().map(([place, tower]) => [tower.id, place]));
    const count = type => ownedTowers().filter(tower => tower.type === type).length;

    // Con el tablero lleno se compran cinco arpones directamente en la reserva: cuestan lo mismo y encarecen el siguiente.
    const price = buildCost("harpoon"), before = state.gold, had = count("harpoon");
    selectTowerType("harpoon");
    for (let slot = 0; slot < 5; slot++) useReserve(slot);
    out.bought = [state.reserve.size, state.towers.size === level.sites.length, count("harpoon") - had, buildCost("harpoon") > price, before - state.gold >= price * 5];
    out.warning = /en la reserva/.test(waveWarning({ spawns: Array.from({ length: 60 }, () => ({ enemy: "crow" })) }));

    out.save1 = saveStrategy(0).ok;                                         // 1 · Terrestre: arpones nuevos en la reserva.
    const ground = where();
    const oils = Array.from(state.towers).filter(([, tower]) => tower.type === "oil").map(([site]) => site).slice(0, 5);
    oils.forEach((site, slot) => swapTowers(key(slot), site));              // Cinco arpones al tablero, cinco calderos a la reserva.
    out.swapped = [oils.every(site => state.towers.get(site).type === "harpoon"), [0, 1, 2, 3, 4].every(slot => state.reserve.get(slot).type === "oil")];
    out.modified = !strategyMatches(0);
    out.save2 = saveStrategy(1).ok;                                         // 2 · Aérea.
    const air = where();

    // Una torre de la reserva se puede mejorar y cambiar de apuntado desde su menú; después se alterna.
    const benched = state.reserve.get(0);
    selectTower(key(0)); ui["upgrade-tower"].handlers.click(); ui["target-mode"].handlers.click(); cancelMove();
    const gold = state.gold;
    const same = expected => JSON.stringify(where()) === JSON.stringify(expected) && state.towers.size === level.sites.length && state.reserve.size === 5 &&
      Array.from(state.towers).every(([site, tower]) => tower.x === level.sites[site].x && tower.y === level.sites[site].y);
    out.cycle = [[0, ground], [1, air], [0, ground]].map(([slot, expected]) => [applyStrategy(slot).ok, same(expected)]);
    out.kept = [benched.rank, benched.mode !== "first", state.gold === gold, state.towers.get(oils[0]) === benched];

    // Mover a mano: una torre del tablero a una casilla libre de la reserva y de vuelta.
    selectTower(oils[1]); useReserve(6);
    out.toReserve = [state.towers.has(oils[1]), state.reserve.get(6)?.type];
    selectTower(key(6)); useSite(oils[1]);
    out.back = [state.towers.get(oils[1])?.type, state.reserve.has(6), same(ground)];

    // Vender desde la reserva devuelve el 85 % de lo invertido.
    const sold = state.reserve.get(4), goldBefore = state.gold;
    selectTower(key(4)); ui["remove-tower"].handlers.click();
    out.sale = [state.reserve.has(4), state.gold - goldBefore === Math.round(sold.invested * SELL_REFUND)];

    // Una torre nueva ocupa la casilla de la reserva que la estrategia 2 destina a un caldero: se corre a otra casilla libre.
    applyStrategy(0);
    selectTowerType("watch"); useReserve(4);
    const newcomer = state.reserve.get(4);
    out.shift = applyStrategy(1);
    out.shifted = [state.reserve.get(4)?.type, state.reserve.get(5) === newcomer];

    // Flujo natural: guardar una estrategia, comprar torres DESPUÉS, guardar otra y volver a la primera sin actualizarla.
    for (const slot of [...state.reserve.keys()]) { selectTower(key(slot)); ui["remove-tower"].handlers.click(); }
    out.clean = saveStrategy(0).ok && state.reserve.size === 0;             // «Terrestre» sin nada en la reserva.
    const boardSize = state.towers.size;
    selectTowerType("trebuchet");
    for (let slot = 0; slot < 8; slot++) useReserve(slot);                  // Ocho torres nuevas: la reserva queda llena.
    const cannons = Array.from(state.towers).filter(([, tower]) => tower.type === "cannon").map(([site]) => site).slice(0, 3);
    cannons.forEach((site, slot) => swapTowers(key(slot), site));           // Tres entran al tablero por tres cañones.
    saveStrategy(2);
    out.natural = applyStrategy(0);                                         // «Terrestre» no conoce los trabuquetes: se apartan solos.
    out.naturalBoard = [cannons.every(site => state.towers.get(site).type === "cannon"), state.towers.size === boardSize,
      [...state.reserve.values()].every(tower => tower.type === "trebuchet"), state.reserve.size, strategyMatches(0)];
    out.naturalBack = [applyStrategy(2).ok, cannons.every(site => state.towers.get(site).type === "trebuchet"), strategyMatches(2)];
    // Con la reserva llena también hay sitio: la torre que sale del tablero deja libre la casilla de la que entra.
    selectTower(cannons[0]); ui["remove-tower"].handlers.click();          // Se vende un trabuquete del tablero…
    selectTowerType("watch"); useSite(cannons[0]);                         // …y se construye una torre nueva en su casilla.
    out.crowded = [state.reserve.size, applyStrategy(0).ok, strategyMatches(0), ownedTowers().length];
    applyStrategy(2);

    // En combate la reserva no se toca.
    ui.start.handlers.click();
    const fighting = JSON.stringify(where());
    selectTowerType("watch"); useReserve(7); swapTowers(key(0), oils[0]);
    out.combat = [state.phase, JSON.stringify(where()) === fighting];
    return JSON.stringify(out);
  })()`));
  expect(r.slots).toBe(8);
  expect(r.full).toBe(true);
  expect(r.bought).toEqual([5, true, 5, true, true]);
  expect(r.warning).toBe(true);
  expect([r.save1, r.save2, r.modified]).toEqual([true, true, true]);
  expect(r.swapped).toEqual([true, true]);
  expect(r.cycle).toEqual([[true, true], [true, true], [true, true]]);
  expect(r.kept).toEqual([2, true, true, true]);
  expect(r.toReserve).toEqual([false, 'oil']);
  expect(r.back).toEqual(['oil', false, true]); // De vuelta en su casilla: otra vez la distribución «Terrestre».
  expect(r.sale).toEqual([false, true]);
  expect(r.shift).toMatchObject({ ok: true, displaced: 1 });
  expect(r.shifted).toEqual(['oil', true]);
  expect(r.clean).toBe(true);
  expect(r.natural).toMatchObject({ ok: true, moved: 3, displaced: 3 });
  expect(r.naturalBoard).toEqual([true, true, true, 8, true]);
  expect(r.naturalBack).toEqual([true, true, true]);
  expect(r.crowded.slice(0, 3)).toEqual([8, true, true]);
  expect(r.combat).toEqual(['running', true]);
});

test('reserva: sus torres no disparan, se guardan con la partida y las partidas antiguas abren con la reserva vacía', () => {
  const first = createSimulation();
  const info = JSON.parse(first.run(`(() => {
    loadLevel("valle");
    state.waveIndex = 20; state.gold = 5000; refreshInterface();
    const route = level.routes.north.flight, spot = positionAt(route, 5);
    const site = level.sites.map((s, i) => [Math.hypot(s.x - spot.x, s.y - spot.y), i]).sort((x, y) => x[0] - y[0])[0][1];
    selectTowerType("harpoon"); useReserve(2);
    selectTower(RESERVE_BASE + 2); ui["upgrade-tower"].handlers.click(); cancelMove();
    const fight = () => { state.phase = "running"; state.waveTime = -999; state.spawned = 0;
      const crow = { type: "crow", route, health: 1e6, maxHealth: 1e6, distance: 5, ...spot };
      state.enemies = [crow]; for (let i = 0; i < 120; i++) { crow.distance = 5; Object.assign(crow, spot); update(1 / 60); }
      state.enemies = []; state.phase = "ready"; return 1e6 - crow.health; };
    const idle = fight();                                                   // En la reserva: ningún disparo.
    selectTower(RESERVE_BASE + 2); useSite(site);
    const active = fight();                                                 // Desplegada junto a la ruta: dispara.
    selectTower(site); useReserve(5);
    saveStrategy(0);
    refreshInterface();
    return JSON.stringify({ idle, active: active > 0, key: saveKey() });
  })()`));
  expect(info.idle).toBe(0);
  expect(info.active).toBe(true);

  const records = Object.fromEntries(first.records);
  const again = createSimulation(records);
  const r = JSON.parse(again.run(`(() => {
    loadLevel("valle");
    chooseResume(true);
    const tower = state.reserve.get(5);
    return JSON.stringify({ board: state.towers.size, reserve: state.reserve.size, type: tower?.type, rank: tower?.rank, id: tower?.id, active: strategyMatches(0), next: state.nextTowerId });
  })()`));
  expect(r).toEqual({ board: 0, reserve: 1, type: 'harpoon', rank: 2, id: 1, active: true, next: 2 });

  const old = JSON.parse(records[info.key]);
  delete old.reserve;
  old.strategies = [null, null, null];
  old.towers = [{ site: 0, type: "watch", rank: 1, invested: 35, mode: "first", branch: null, disabledTime: 0 }];
  const legacy = createSimulation({ [info.key]: JSON.stringify(old) });
  expect(JSON.parse(legacy.run(`(() => { loadLevel("valle"); chooseResume(true); return JSON.stringify([state.towers.size, state.reserve.size]); })()`))).toEqual([1, 0]);
});
