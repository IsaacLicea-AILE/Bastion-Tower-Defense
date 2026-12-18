"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

function createSimulation(initialRecords = {}) {
  const records = new Map(Object.entries(initialRecords));
  const elements = new Map();
  const drawing = new Proxy({}, { get: () => () => {} });

  function element() {
    return {
      width: 864, height: 576, style: {}, handlers: {},
      getContext: () => drawing,
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute() {}, removeAttribute() {}, append() {}, replaceChildren() {}, focus() {}, querySelector: () => null,
      addEventListener(name, callback) { this.handlers[name] = callback; },
    };
  }

  const context = createContext({
    document: {
      ...element(),
      createElement: element,
      querySelector: element,
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
    },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    battlefield: { terrain() {}, water() {}, king() {}, gate() {}, tower() {}, enemy() {}, healthBar() {}, coverage() {} },
    gameAudio: { unlock() {}, play() {}, scene() {} },
    fx: { shot() {}, bell() {}, smite() {}, death() {}, step() {}, draw() {}, reset() {}, setReduced() {}, reduced: false, counts: () => ({}) },
    localStorage: {
      getItem: key => records.get(key) ?? null,
      setItem: (key, value) => records.set(key, String(value)),
      removeItem: key => records.delete(key),
    },
  });
  const run = code => runInContext(code, context);
  for (const file of ["levels.js", "game.js"]) run(readFileSync(join(__dirname, "..", file), "utf8"));
  run(`
    function siteIndex(column, row) {
      const index = level.sites.findIndex(p => p.x === column - 0.5 && p.y === row - 0.5);
      if (index < 0) throw Error("Casilla bloqueada: " + column + ", " + row);
      return index;
    }

    function playPlans(plans) {
      loadLevel();
      const results = [];
      for (const plan of plans) {
        if (state.phase !== "ready") break;
        for (const [type, column, row] of plan) {
          const index = siteIndex(column, row);
          if (type === "upgrade") {
            if (!state.towers.has(index)) throw Error("Falta torre para mejorar");
            selectTower(index);
            const rank = state.towers.get(index).rank;
            ui["upgrade-tower"].handlers.click();
            cancelMove();
            if (state.towers.get(index).rank === rank) throw Error("No se pudo mejorar la torre");
          } else {
            ui["tower-" + type].handlers.click();
            useSite(index);
            if (state.towers.get(index)?.type !== type) throw Error("No se pudo construir " + type);
          }
        }
        ui.start.handlers.click();
        for (let frame = 0; frame < 5400 && state.phase === "running"; frame++) update(1 / 60);
        results.push({ phase: state.phase, health: state.health, gold: state.gold, towers: state.towers.size });
      }
      return results;
    }
  `);
  return { run, records, play: plans => run(`playPlans(${JSON.stringify(plans)})`) };
}

module.exports = { createSimulation };
