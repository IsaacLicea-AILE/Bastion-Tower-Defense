"use strict";

const { createSimulation } = require("./simulation.cjs");

// Se ejecuta dentro de la misma máquina virtual que el juego.
function defend(strategy, seed, limit, map) {
  loadLevel(map);
  state.seed = seed;
  state.currentWave = endlessWave(0);
  state.nextWave = endlessWave(1);
  const opening = [
    ["catapult", 8, 4], ["watch", 8, 5], ["catapult", 6, 4],
    ["watch", 11, 4], ["watch", 7, 5], ["ballista", 10, 4],
    ["ballista", 6, 5], ["bell", 10, 3], ["harpoon", 7, 4],
  ];
  const order = ["ballista", "watch", "catapult", "harpoon", "cannon", "trebuchet", "bell", "oil"];
  let openingIndex = 0;
  const history = [];
  while (state.phase === "ready" && history.length < limit) {
    const wave = state.waveIndex + 1;
    if (state.blessingDue) ui[state.blessings.gold < BLESSINGS.gold.max ? "bless-gold" : "bless-power"].handlers.click();
    if (mordorDue()) chooseMordor(MORDOR_KEYS.find(power => !mordorUsed().includes(power)));
    const cannons = strategy === "cannon" && wave >= 10;
    if (cannons && wave === 10) {
      for (const index of [...state.towers.keys()]) {
        selectTower(index);
        ui["remove-tower"].handlers.click();
      }
    }
    function build(type, index) {
      selectTowerType(type);
      useSite(index);
      if (state.towers.get(index)?.type !== type) throw Error("Compra inválida: " + type);
    }
    if (!cannons && strategy !== "spend" && map === "infinito") {
      while (openingIndex < opening.length) {
        const [type, col, row] = opening[openingIndex];
        if (!available(type) || buildCost(type) > state.gold) break;
        build(type, siteIndex(col, row));
        openingIndex++;
      }
    }
    const sites = level.sites.map((site, index) => index).filter(index => !state.towers.has(index));
    sites.sort((a, b) => {
      // En el mapa original, cerca del cruce; en los demás, la casilla con más camino a su alcance.
      const cover = i => -level.sites.filter(() => false).length - Object.values(level.routes).reduce((sum, route) => { let n = 0; for (let d = 0; d < route.length; d += 0.5) { const p = positionAt(route, d); if (Math.hypot(p.x - level.sites[i].x, p.y - level.sites[i].y) <= 2.4) n++; } return sum + n; }, 0);
      const distance = map === "infinito" ? i => Math.hypot(level.sites[i].x - 8, level.sites[i].y - 4.5) : cover;
      return distance(a) - distance(b);
    });
    while (true) {
      const options = [];
      for (const [index, tower] of state.towers) {
        if (tower.rank >= 4) continue;
        options.push({ cost: upgradeCost(tower), priority: tower.rank === 3 ? 6 : 1 + tower.rank * 0.15, index });
      }
      for (const type of cannons ? ["cannon"] : order) {
        if (!sites.length || !available(type)) continue;
        if (strategy !== "spend" && !cannons && map === "infinito" && openingIndex < opening.length) continue;
        const copies = [...state.towers.values()].filter(tower => tower.type === type).length;
        options.push({ cost: buildCost(type), priority: copies + 1, type });
      }
      const affordable = options.filter(o => o.cost <= state.gold);
      affordable.sort((a, b) => strategy === "spend" ? a.cost - b.cost : a.priority - b.priority);
      const action = affordable[0];
      if (!action) break;
      if (action.type) build(action.type, sites.shift());
      else {
        selectTower(action.index);
        ui["upgrade-tower"].handlers.click();
        if (state.towers.get(action.index).rank === 3) ui["branch-a"].handlers.click();
        cancelMove();
      }
    }
    while (state.health < 7 && state.gold >= reinforcementCost()) ui.reinforce.handlers.click();
    const reserve = state.gold;
    ui.start.handlers.click();
    for (let frame = 0; frame < 5400 && state.phase === "running"; frame++) update(1 / 60);
    if (state.phase === "running") throw Error("Oleada sin resolver");
    history.push({ wave, reserve, health: state.health, gold: state.gold, towers: state.towers.size,
      types: [...new Set([...state.towers.values()].map(t => t.type))], phase: state.phase });
  }
  return history;
}

module.exports = function runStrategy(strategy, seed = 42, limit = 35, map = "infinito") {
  const sim = createSimulation();
  return sim.run("(" + defend.toString() + ")(" + [JSON.stringify(strategy), seed, limit, JSON.stringify(map)].join(",") + ")");
};
