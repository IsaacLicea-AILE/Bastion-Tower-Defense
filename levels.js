"use strict";

// El centro de la primera casilla es (0.5, 0.5).
// Tres mapas para la Guardia infinita. Las oleadas las genera endlessWave en game.js.
// Todos los tramos son horizontales o verticales y todas las rutas acaban en el mismo portón.
const LEVELS = [
  {
    id: "infinito",
    name: "Paso del castillo",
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
    difficulty: "Normal",
    summary: "Dos caminos de longitud media que se juntan ante el portón.",
  },
  {
    id: "valle",
    name: "Valle del molino",
    endless: true,
    initialGold: 245,
    rewardScale: 1,
    theme: "valley",
    routeLabel: "Dos senderos se juntan pronto y serpentean por todo el valle hasta el portón",
    entranceLabel: "Senderos norte y sur",
    routeNames: { north: "Norte", south: "Sur" },
    tip: "El camino es largo y da muchas vueltas: tus torres tienen tiempo de sobra. Buen mapa para aprender y probar combinaciones.",
    upgrades: true,
    blocked: [[3, 6], [3, 7], [9, 4], [11, 2], [12, 2], [11, 8], [12, 8]],
    routes: {
      north: [[-0.3, 0.5], [1.5, 0.5], [1.5, 3.5], [3.5, 3.5], [3.5, 1.5], [5.5, 1.5], [5.5, 6.5], [7.5, 6.5], [7.5, 1.5], [9.5, 1.5], [9.5, 5.5], [11.5, 5.5]],
      south: [[-0.3, 7.5], [1.5, 7.5], [1.5, 3.5], [3.5, 3.5], [3.5, 1.5], [5.5, 1.5], [5.5, 6.5], [7.5, 6.5], [7.5, 1.5], [9.5, 1.5], [9.5, 5.5], [11.5, 5.5]],
    },
    waves: [],
    difficulty: "Fácil",
    summary: "Un solo camino largo y sinuoso. Las torres disparan mucho más tiempo.",
  },
  {
    id: "cumbre",
    name: "Tres pasos de la cumbre",
    endless: true,
    initialGold: 300,
    rewardScale: 1,
    theme: "mountain",
    routeLabel: "Tres pasos cortos bajan de la montaña y se juntan justo ante el portón",
    entranceLabel: "Pasos norte, sur y de la cumbre",
    routeNames: { north: "Norte", south: "Sur", peak: "Cumbre" },
    tip: "Tres entradas y caminos cortos: hay que repartir la defensa. El paso de la cumbre es el más corto; no lo descuides.",
    upgrades: true,
    blocked: [[1, 4], [2, 4], [6, 8], [7, 8], [12, 1], [12, 8]],
    routes: {
      north: [[-0.3, 1.5], [4.5, 1.5], [4.5, 3.5], [9.5, 3.5], [9.5, 4.5], [11.5, 4.5]],
      south: [[-0.3, 6.5], [3.5, 6.5], [3.5, 5.5], [8.5, 5.5], [8.5, 4.5], [11.5, 4.5]],
      peak: [[6.5, -0.3], [6.5, 1.5], [10.5, 1.5], [10.5, 4.5], [11.5, 4.5]],
    },
    waves: [],
    difficulty: "Difícil",
    summary: "Tres entradas y caminos cortos. Empiezas con algo más de oro.",
  },
];
