"use strict";

// Antes verificaba la campaña. La campaña se eliminó: este archivo conserva su nombre y comprueba
// las mecánicas básicas del modo infinito. Puedes renombrarlo a endless.test.cjs si lo prefieres.
const assert = require("node:assert/strict");
const { createSimulation } = require("./simulation.cjs");

function verifyEndless() {
  const sim = createSimulation();
  const checks = sim.run(`(() => {
    ui.start.handlers.click();
    togglePause();
    update(1);
    const paused = state.waveTime === 0;
    togglePause();
    update(1 / 60);
    const resumed = state.waveTime > 0;
    const guarded = { type: "guard", health: 120 };
    hitEnemy(guarded, 54, TOWERS.ballista.armorPierce);
    const pierces = guarded.health === 66;
    loadLevel();
    const route = level.routes.north;
    state.phase = "running";
    state.enemies.push({ type: "commander", route, health: 1, distance: route.length - 0.009 });
    update(1 / 60);
    return [paused, resumed, pierces, state.health];
  })()`);
  assert.deepEqual(Array.from(checks), [true, true, true, 2]); // 5 de integridad − 3 del jefe.
  return "ok";
}

if (require.main === module) console.log(verifyEndless());
module.exports = { verifyEndless };
