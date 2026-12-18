"use strict";

// El centro de la primera casilla es (0.5, 0.5).
// Un solo mapa: el modo infinito. Las oleadas las genera endlessWave en game.js.
const LEVELS = [
  {
    id: "infinito",
    name: "Guardia infinita",
    endless: true,
    initialGold: 245,
    rewardScale: 1,
    theme: "castle",
    routeLabel: "Dos rutas de asedio rodean el patio y se juntan ante el portón del castillo",
    entranceLabel: "Frentes norte y sur",
    routeNames: { north: "Norte", south: "Sur" },
    tip: "Defiende ambos frentes. Cada oleada aumenta la resistencia enemiga y cada quinta oleada trae un jefe. Derrótalo para elegir una bendición.",
    upgrades: true,
    blocked: [[2, 4], [3, 4], [4, 4], [7, 2], [8, 2], [7, 7], [8, 7], [11, 2], [12, 2], [11, 7], [12, 7]],
    routes: {
      north: [[-0.3, 0.5], [5.5, 0.5], [5.5, 2.5], [8.5, 2.5], [8.5, 4.5], [11.5, 4.5]],
      south: [[-0.3, 7.5], [4.5, 7.5], [4.5, 5.5], [10.5, 5.5], [10.5, 4.5], [11.5, 4.5]],
    },
    // Las oleadas del modo infinito se generan en game.js (endlessWave).
    waves: [],
  },
];
