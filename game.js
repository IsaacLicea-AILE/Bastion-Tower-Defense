"use strict";

const RULES = {
  columns: 12,
  rows: 8,
  baseHealth: 5,
  maxHealth: 7,
};

// Ira del Rey: desde la oleada `from`, una vez por oleada, reduce a la mitad la vida de todos los enemigos de la oleada.
// El coste es `cost` en la oleada `from` y crece `growth` por cada oleada posterior.
const WRATH = { from: 20, cost: 200, growth: 0.04, factor: 0.5 };
const WRATH_FLASH = 1.6;
// Vender devuelve este porcentaje de lo invertido. El nivel 4 cuesta 3 × base + ELITE_STEP por cada torre que ya lo tiene.
const SELL_REFUND = 0.85;
const ELITE_STEP = 25;
// Bendiciones del Rey: una por jefe derrotado, para el resto de la partida. Esta tabla es la única fuente de sus
// valores: de aquí salen el efecto real, el texto de la pantalla de elección y la guía.
//  - value: lo que añade cada elección (se suman entre sí); - max: elecciones que cuentan (sin max, no hay tope).
const percent = value => `${Math.round(value * 100)} %`;
const decimal = value => String(value).replace(".", ",");
const BLESSINGS = {
  damage: { name: "Fuerza de asedio", value: 0.3, text: v => `Catapultas +${percent(v)} de daño`,
    tip: "La más potente si tu defensa se apoya en catapultas: triplica lo que da Acero templado, pero solo a ellas." },
  gold: { name: "Botín de guerra", value: 0.3, max: 5, text: v => `+${percent(v)} de oro por baja`,
    tip: "Cuanto antes, mejor: el oro extra se convierte en torres y mejoras durante toda la partida." },
  range: { name: "Campanas lejanas", value: 0.5, max: 4, text: v => `Campanarios +${decimal(v)} de alcance`,
    tip: "Cada campanario frena un tramo mucho mayor. No afecta a arietes ni a un gigante embistiendo." },
  power: { name: "Acero templado", value: 0.1, text: v => `Todas las torres +${percent(v)} de daño`,
    tip: "Mejora general: impactos, área y quemadura de cualquier torre." },
  haste: { name: "Manos diestras", value: 0.08, max: 6, text: v => `Todas las torres +${percent(v)} de ataques por segundo`,
    tip: "Más disparos también significan más empujes de cañón y más quemaduras renovadas." },
  mend: { name: "Albañiles del rey", value: 3, text: v => `Recupera ${v} de integridad`,
    tip: "Repara de inmediato lo que quita un jefe que alcanza el portón. No supera la integridad máxima." },
};
const BLESSING_KEYS = Object.keys(BLESSINGS);
const newBlessings = () => Object.fromEntries(BLESSING_KEYS.map(key => [key, 0]));
// Elecciones que cuentan (hasta el tope) y bonificación total de una bendición.
const blessingCount = key => Math.min(state.blessings[key], BLESSINGS[key].max ?? Infinity);
const blessingBonus = key => blessingCount(key) * BLESSINGS[key].value;

// Torre de Mordor: bendición temporal de la fortaleza. Desde la preparación de la oleada 55 y cada 5 oleadas se
// elige un poder que dura 5 oleadas. Cada poder solo puede elegirse una vez por ciclo de tres elecciones.
// Se aplica una sola vez, multiplicando las estadísticas vigentes (bendiciones permanentes incluidas).
const MORDOR = {
  name: "Torre de Mordor", from: 55, every: 5, duration: 5,
  powers: {
    fury: { name: "Furia", value: 0.15, short: v => `+${percent(v)}`, text: v => `Todas las torres +${percent(v)} de daño: impactos, área y quemadura` },
    haste: { name: "Cadencia", value: 0.15, short: v => `+${percent(v)}`, text: v => `Todas las torres que disparan +${percent(v)} de ataques por segundo` },
    wealth: { name: "Riqueza", value: 0.5, short: v => `+${percent(v)}`, text: v => `+${percent(v)} de oro por baja, también la recompensa de los jefes` },
  },
};
const MORDOR_KEYS = Object.keys(MORDOR.powers);
const newMordor = () => ({ power: null, until: 0, used: [], chosenAt: 0 });
// Desde la oleada 31, cada oleada da un 5 % más de oro por enemigo derrotado (acumulable).
const LATE_GOLD = { after: 30, perWave: 0.05 };
const lateGold = () => 1 + LATE_GOLD.perWave * Math.max(0, state.waveIndex + 1 - LATE_GOLD.after);
// Súbela cuando cambie el balance: el récord guardado de una versión anterior deja de contar.
const BALANCE_VERSION = 3;
// Cada mapa tiene su récord y su partida guardada. El mapa original conserva las claves de siempre.
const recordKey = (id = level.id) => `bastion.${id}.v${BALANCE_VERSION}.oleadas`;
const saveKey = (id = level.id) => `bastion.partida.v${BALANCE_VERSION}` + (id === "infinito" ? "" : `.${id}`);
const MAP_KEY = "bastion.mapa";

const TOWERS = {
  watch: { name: "Torre vigía", cost: 35, range: 2.1, damage: 16, interval: 0.48 },
  catapult: { name: "Catapulta", cost: 55, groundOnly: true, range: 2.65, damage: 32, interval: 1.55, splash: 1.28 },
  ballista: { name: "Ballesta pesada", cost: 65, range: 2.95, damage: 54, interval: 1.02, armorPierce: 0.7 },
  bell: { name: "Campanario", cost: 60, range: 1.85, slow: 0.24 },
  cannon: { name: "Cañón", cost: 90, groundOnly: true, range: 2.6, damage: 90, interval: 1.7, armorPierce: 0.65, push: 0.28 },
  oil: { name: "Caldero de aceite", cost: 75, range: 1.55, damage: 12, interval: 1.1, splash: 0.8, burnDamage: 9, burnDuration: 3, groundOnly: true },
  trebuchet: { name: "Trabuquete", cost: 170, range: 7, damage: 275, interval: 4.5, splash: 1.15, groundOnly: true },
  harpoon: { name: "Arpón antiaéreo", cost: 85, range: 4.4, damage: 100, interval: 1.15, airOnly: true },
};

const BRANCHES = {
  watch: [{ name: "Arco largo (+0,8 alcance)", extraRange: 0.8 }, { name: "Doble cuerda (−25 % intervalo)", intervalScale: 0.75 }],
  catapult: [{ name: "Racimo (área 1,8)", splash: 1.8 }, { name: "Contrapeso (+45 % daño)", damageScale: 1.45 }],
  ballista: [{ name: "Virote pesado (+45 % daño)", damageScale: 1.45 }, { name: "Torno rápido (−25 % intervalo)", intervalScale: 0.75 }],
  bell: [{ name: "Bronce mayor (+1 alcance)", extraRange: 1 }, { name: "Toque grave (+14 puntos de lentitud)", slowBonus: 0.14 }],
  cannon: [{ name: "Bombarda (área 0,95)", splash: 0.95 }, { name: "Culebrina (−30 % intervalo)", intervalScale: 0.7 }],
  oil: [{ name: "Brea (quemadura de 6 s)", burnDuration: 6 }, { name: "Caldera doble (área 1,25)", splash: 1.25 }],
  trebuchet: [{ name: "Cantera (+50 % daño)", damageScale: 1.5 }, { name: "Pedrisco (área 1,9)", splash: 1.9 }],
  harpoon: [{ name: "Cazadragones (+55 % daño)", damageScale: 1.55 }, { name: "Cabrestante (−30 % intervalo)", intervalScale: 0.7 }],
};
const TARGET_MODES = { first: "Primero", last: "Último", strong: "Más fuerte", weak: "Más débil" };

const UNLOCK_WAVE = { watch: 1, catapult: 1, ballista: 3, bell: 6, cannon: 10, oil: 14, harpoon: 8, trebuchet: 18 };

function available(type) {
  return state.waveIndex + 1 >= UNLOCK_WAVE[type];
}

// Tope del grupo de escolta de cada oleada (crece 1 cada 4 oleadas). Los arietes tienen un tope propio, más bajo.
const ESCORT_MAX = { ram: 6, other: 10 };
// Un jefe que alcanza el portón quita esta integridad (el resto de enemigos, 1).
const BOSS_LIVES = 3;
// Vida de los jefes según la oleada: crece cada vez más deprisa (curve) y, desde la oleada 20, con un término extra
// (late) parecido al de la tropa. Con la escala lineal anterior caían a mitad de camino.
const BOSS_HEALTH = { base: 0.8, perWave: 0.16, curve: 0.008, late: 0.01 };

function bossStrength(index) {
  const since = index - 4; // El primer jefe llega en la oleada 5.
  return BOSS_HEALTH.base + since * BOSS_HEALTH.perWave + since ** 2 * BOSS_HEALTH.curve + Math.max(0, index - 19) ** 2 * BOSS_HEALTH.late;
}
const ENEMIES = {
  raider: { icon: "⚔", singular: "saqueador", label: "saqueadores", health: 72, speed: 1.35, reward: 8, color: "#d88152" },
  wolf: { icon: "🐺", singular: "lobo", label: "lobos", health: 48, speed: 2.65, reward: 6, color: "#b4b7d7" },
  guard: { icon: "🛡", singular: "soldado con escudo", label: "soldados con escudo", health: 120, speed: 1.18, armor: 0.55, reward: 12, color: "#789eaa" },
  rider: { icon: "♞", singular: "jinete", label: "jinetes", health: 102, speed: 2.32, armor: 0.25, reward: 10, color: "#b68c68" },
  crow: { icon: "🐦", singular: "cuervo", label: "cuervos", health: 48, speed: 1.75, reward: 8, flying: true, color: "#647bad" },
  monk: { icon: "✚", singular: "monje oscuro", label: "monjes oscuros", health: 82, speed: 1.2, reward: 15, heal: 14, color: "#956fb1" },
  sapper: { icon: "⚒", singular: "zapador", label: "zapadores", health: 94, speed: 1.5, reward: 14, disable: 5, color: "#df9759" },
  ram: { icon: "🪵", singular: "ariete", label: "arietes", health: 540, speed: 0.75, armor: 0.25, steadfast: true, reward: 26, color: "#bb8c56" },
  dragon: { icon: "🐉", singular: "dragón joven", label: "dragones jóvenes", boss: true, flying: true, fireproof: true, health: 1900, speed: 0.95, reward: 70, livesCost: BOSS_LIVES, color: "#db684c",
    // Batida: al 40 % del vuelo se queda casi quieto batiendo las alas (aviso) y después se lanza al doble de velocidad.
    maneuver: { kind: "gust", at: [0.4], windup: 1.5, duration: 2, bonus: 1.2, hover: 0.1 } },
  giant: { icon: "🪨", singular: "gigante", label: "gigantes", boss: true, health: 2250, speed: 0.7, armor: 0.25, pushResist: 0.5, reward: 70, livesCost: BOSS_LIVES, color: "#a3ad80",
    // Embestida: a mitad de camino se afianza (aviso, parado) y después avanza unos segundos sin que le afecten
    // la lentitud ni el empuje. pushResist: el empuje de los cañones solo lo mueve la mitad.
    maneuver: { kind: "brace", at: [0.5], windup: 1.5, duration: 4, bonus: 0 } },
  commander: { icon: "♛", boss: true, singular: "señor de la guerra", label: "señores de la guerra", health: 1200, speed: 0.93, armor: 0.62, pushResist: 0.5, reward: 70,
    livesCost: BOSS_LIVES, color: "#e2ac57",
    // Estandarte: cada cierto tiempo se detiene y lo alza (windup); al terminar, la escolta que esté a su alcance
    // carga un 60 % más rápido durante unos segundos. El aviso da tiempo a frenarla o eliminarla.
    maneuver: { kind: "rally", range: 2.2, bonus: 0.6, windup: 1.6, duration: 4, first: 4, cooldown: 8 } },
};

function enemyCount(type, count) {
  const enemy = ENEMIES[type];
  return count + " " + (count === 1 ? enemy.singular : enemy.label);
}

function finishBreachReport() {
  const lanes = [];
  for (const [path, counts] of state.waveBreaches) {
    const enemies = Array.from(counts, ([type, count]) => enemyCount(type, count));
    lanes.push(level.routeNames[path] + ": " + enemies.join(", "));
  }
  const outcome = lanes.length ? "Fugas por entrada · " + lanes.join(" · ") : "Defensa intacta";
  state.breachReport = "Oleada " + (state.waveIndex + 1) + " · " + outcome;
  state.breachHighlightUntil = performance.now() + 2000;
}

function prepareWave(groups, defaultPath, routeNames) {
  const counts = new Map();
  const spawns = [];
  let nextStart = 0;
  for (const { enemy, count, interval, path = defaultPath, delay = nextStart } of groups) {
    const lane = counts.get(path) ?? new Map();
    lane.set(enemy, (lane.get(enemy) ?? 0) + count);
    counts.set(path, lane);
    for (let i = 0; i < count; i++) spawns.push({ enemy, path, time: delay + i * interval });
    nextStart = Math.max(nextStart, delay + count * interval);
  }
  return {
    lineup: Array.from(counts, ([path, lane]) => {
      const enemies = Array.from(lane, ([enemy, count]) => `${ENEMIES[enemy].icon} ${enemyCount(enemy, count)}`).join(", ");
      return routeNames ? `${routeNames[path]}: ${enemies}` : enemies;
    }).join(" · "),
    spawns: spawns.sort((a, b) => a.time - b.time),
  };
}

function prepareLevel(config) {
  const routes = Object.fromEntries(Object.entries(config.routes).map(([name, coordinates]) => {
    const points = coordinates.map(([x, y]) => ({ x, y }));
    const segments = points.slice(1).map((end, index) => {
      const start = points[index];
      return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
    });
    const start = points[0], end = points.at(-1);
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const flight = { path: name, segments: [{ start, end, length }], length };
    return [name, { path: name, points, segments, flight, length: segments.reduce((sum, part) => sum + part.length, 0) }];
  }));
  const allRoutes = Object.values(routes);
  const segments = allRoutes.flatMap(route => route.segments);
  const blocked = new Set((config.blocked ?? []).map(([column, row]) => `${column},${row}`));
  // Los tramos son horizontales o verticales. Las casillas de todos los senderos quedan reservadas.
  const sites = [];
  for (let row = 0; row < RULES.rows; row++) {
    for (let column = 0; column < RULES.columns; column++) {
      const x = column + 0.5;
      const y = row + 0.5;
      const onPath = segments.some(({ start, end }) =>
        x >= Math.min(start.x, end.x) && x <= Math.max(start.x, end.x) &&
        y >= Math.min(start.y, end.y) && y <= Math.max(start.y, end.y),
      );
      if (!onPath && !blocked.has(`${column + 1},${row + 1}`)) sites.push({ x, y });
    }
  }
  return {
    ...config, routes, sites,
    base: allRoutes[0].points.at(-1),
    waves: config.waves.map(groups => prepareWave(groups, Object.keys(routes)[0], config.routeNames)),
  };
}

const levels = LEVELS.map(prepareLevel);
const canvas = document.querySelector("#board");
const ctx = canvas.getContext("2d");
// Resolución del tablero: 2× por defecto; baja a 1,5× solo si el equipo no sostiene la fluidez.
const RESOLUTIONS = [2, 1.5];
let resolution = RESOLUTIONS[0];
let cell = canvas.width / RULES.columns;
const ui = Object.fromEntries(
  [...Object.keys(TOWERS).map(type => `price-${type}`), "gold", "health", "wave-number", "phase", "remaining", "breach-report", "result-breaches", "lineup", "build-hint",
    "message", "sites", "placement-tools", "placement-selection", "cancel-move",
    "reinforce", "blessings", "bless-damage", "bless-gold", "bless-range", "bless-damage-count", "bless-gold-count", "bless-range-count", "wave-warning", "map-picker", "map-list", "map-picker-close", "change-map", "bless-power", "bless-haste", "bless-mend", "bless-power-count", "bless-haste-count", "bless-mend-count", "tower-menu-icon", "target-mode", "branch-a", "branch-b", "remove-tower", "upgrade-tower", "tower-watch", "tower-catapult", "tower-ballista", "tower-bell", "tower-cannon", "tower-oil", "tower-harpoon", "tower-trebuchet", "balance-harpoon", "balance-trebuchet", "best-score", "start", "start-label", "reset", "strategies-toggle", "strategy-quick", "strategy-status", "strategies-panel",
    "wrath", "resume-overlay", "resume-detail", "resume-continue", "resume-new", "map-title", "entrance-label", "level-tip", "pause", "speed", "frame-rate", "result-overlay", "result-title", "result-detail", "result-retry", "result-new", "balance-watch", "balance-catapult", "balance-ballista", "balance-bell", "balance-cannon", "balance-oil"]
    .map(id => [id, document.getElementById(id)]),
);

// Reserva: casillas fuera del mapa. Sus torres no disparan ni reciben nada, pero conservan nivel, especialización,
// apuntado e inversión, y cuentan para el precio de la siguiente copia. Sirven para tener más torres de las que caben
// y alternarlas con las estrategias. Una «clave» identifica cualquier casilla: 0…n-1 son las del tablero y
// RESERVE_BASE + i las de la reserva; así mover, intercambiar, vender o mejorar funciona igual en ambos sitios.
const RESERVE_SLOTS = 8;
const RESERVE_BASE = 1000;
const isReserve = key => key !== null && key >= RESERVE_BASE;
const towerAt = key => key === null ? undefined : isReserve(key) ? state.reserve.get(key - RESERVE_BASE) : state.towers.get(key);
const validKey = (key, siteCount = level.sites.length) => Number.isSafeInteger(key) &&
  ((key >= 0 && key < siteCount) || (key >= RESERVE_BASE && key < RESERVE_BASE + RESERVE_SLOTS));
function putTower(key, tower) {
  if (isReserve(key)) state.reserve.set(key - RESERVE_BASE, tower);
  else { Object.assign(tower, level.sites[key]); state.towers.set(key, tower); }
}
function takeTower(key) {
  const tower = towerAt(key);
  if (isReserve(key)) state.reserve.delete(key - RESERVE_BASE);
  else state.towers.delete(key);
  return tower;
}
// Todas las torres del jugador con su clave: primero las del tablero y después las de la reserva.
const allPlaces = () => [...state.towers, ...Array.from(state.reserve, ([slot, tower]) => [RESERVE_BASE + slot, tower])];
const ownedTowers = () => [...state.towers.values(), ...state.reserve.values()];
const keyName = key => isReserve(key) ? `reserva, casilla ${key - RESERVE_BASE + 1}` : `columna ${level.sites[key].x + 0.5}, fila ${level.sites[key].y + 0.5}`;

// Estrategias (ver «Estrategias» más abajo): se declaran aquí porque newGame() ya las necesita.
const STRATEGY_DEFAULTS = ["Terrestre", "Aérea", "Jefes"]; // Nombre inicial de cada espacio; se puede cambiar.
const STRATEGY_SLOTS = STRATEGY_DEFAULTS.length;
const STRATEGY_NAME_MAX = 24;
let strategyConflict = null; // { slot, sites }: casillas que impidieron aplicar una estrategia; se señalan en el tablero.
let strategyPanelOpen = false;
let strategyRenaming = null; // Espacio cuyo nombre se está editando.
let strategyConfirm = null;  // Espacio que espera el segundo clic para actualizarse.
let strategyDrawn = "";
let strategyMarked = "";
let strategyIdle = null; // Mapa en el que ya se dibujó el estado «en combate».

for (const id of ["reserve", "reserve-count", "mordor", "mordor-sub", "mordor-status", ...MORDOR_KEYS.map(power => `mordor-${power}`)]) ui[id] = document.getElementById(id);

let level = levels[0];
try { level = levels.find(item => item.id === localStorage.getItem(MAP_KEY)) ?? levels[0]; } catch { /* Mapa por defecto. */ }
let state = newGame();
let endlessBest = readRecord();

// Partida guardada: se escribe sola durante la preparación de cada oleada (fase "ready").
// Si se cierra a mitad de una oleada, al continuar se vuelve al inicio de esa oleada.
let pendingSave = null;
let autosave = false;
let kingCheerStart = -Infinity; // Momento en que el rey empezó a celebrar la última oleada ganada.
const KING_CHEER_MS = 2600;
let checkpoint = null; // Estado al inicio de la oleada en curso: se vuelve a él tras perder.

function readSave(id = level.id) {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey(id)));
    // Una partida sin oleadas ni torres no tiene nada que continuar.
    return validSave(data, id) && (data.waveIndex > 0 || data.towers.length > 0) ? data : null;
  } catch {
    return null;
  }
}

function validSave(data, id = level.id) {
  const siteCount = (levels.find(item => item.id === id) ?? level).sites.length;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  if (!data || data.version !== BALANCE_VERSION || !Array.isArray(data.towers)) return false;
  if (![data.gold, data.seed, data.waveIndex, data.reinforcements].every(count)) return false;
  if (!Number.isSafeInteger(data.health) || data.health < 1 || data.health > RULES.maxHealth) return false;
  const sites = new Set();
  return data.towers.every(t => t && TOWERS[t.type] && Number.isSafeInteger(t.site) && t.site >= 0 &&
    t.site < siteCount && !sites.has(t.site) && sites.add(t.site) &&
    Number.isSafeInteger(t.rank) && t.rank >= 1 && t.rank <= 4 && (t.branch === null || t.branch === 0 || t.branch === 1));
}

function saveGame() {
  if (!autosave || state.phase !== "ready") return;
  const data = {
    version: BALANCE_VERSION, gold: state.gold, seed: state.seed, health: state.health, waveIndex: state.waveIndex,
    reinforcements: state.reinforcements, blessings: state.blessings, blessingDue: state.blessingDue, breaches: state.breaches, breachReport: state.breachReport,
    towers: Array.from(state.towers, ([site, t]) => ({
      id: towerId(t), site, type: t.type, rank: t.rank, invested: t.invested, mode: t.mode ?? "first",
      branch: t.branch ? BRANCHES[t.type].indexOf(t.branch) : null, disabledTime: t.disabledTime ?? 0,
    })),
  };
  data.reserve = Array.from(state.reserve, ([slot, t]) => ({
    id: towerId(t), slot, type: t.type, rank: t.rank, invested: t.invested, mode: t.mode ?? "first",
    branch: t.branch ? BRANCHES[t.type].indexOf(t.branch) : null,
  }));
  data.nextTowerId = state.nextTowerId;
  data.mordor = { ...state.mordor, used: state.mordor.used.slice() };
  data.strategies = state.strategies.map(strategy => strategy && { name: strategy.name, places: strategy.places.map(pair => pair.slice()) });
  checkpoint = data;
  try { localStorage.setItem(saveKey(), JSON.stringify(data)); } catch { /* Sin almacenamiento, no se guarda. */ }
}

function clearSave() {
  checkpoint = null;
  try { localStorage.removeItem(saveKey()); } catch { /* Nada que borrar. */ }
}

function restoreGame(data) {
  clearDrag();
  fx.reset();
  state = newGame();
  Object.assign(state, {
    gold: data.gold, seed: data.seed, health: data.health, waveIndex: data.waveIndex, reinforcements: data.reinforcements,
    blessings: { ...newBlessings(), ...data.blessings }, blessingDue: Boolean(data.blessingDue), breaches: data.breaches ?? 0,
    breachReport: typeof data.breachReport === "string" ? data.breachReport : "",
  });
  state.currentWave = endlessWave(state.waveIndex);
  state.nextWave = endlessWave(state.waveIndex + 1);
  // Las partidas anteriores a las estrategias no traen número de torre: se reparte uno nuevo a cada una.
  const ids = new Set();
  const savedId = t => Number.isSafeInteger(t.id) && t.id > 0 && !ids.has(t.id) && ids.add(t.id) ? t.id : null;
  const known = data.towers.map(savedId);
  // Reserva: las partidas anteriores no la traen; una entrada dañada se descarta.
  const stored = (Array.isArray(data.reserve) ? data.reserve : []).filter((t, order, all) => t && TOWERS[t.type] &&
    Number.isSafeInteger(t.slot) && t.slot >= 0 && t.slot < RESERVE_SLOTS && all.findIndex(other => other?.slot === t.slot) === order &&
    Number.isSafeInteger(t.rank) && t.rank >= 1 && t.rank <= 4 && Number.isSafeInteger(t.invested) && (t.branch === null || t.branch === 0 || t.branch === 1));
  const storedIds = stored.map(savedId);
  let nextId = Math.max(0, ...ids, Number.isSafeInteger(data.nextTowerId) ? data.nextTowerId - 1 : 0) + 1;
  data.towers.forEach((t, order) => {
    const branch = t.branch === null ? undefined : BRANCHES[t.type][t.branch];
    state.towers.set(t.site, {
      ...level.sites[t.site], id: known[order] ?? nextId++, type: t.type, rank: t.rank, invested: t.invested, cooldown: 0, angle: -Math.PI / 2,
      mode: t.mode, disabledTime: t.disabledTime || 0, ...(branch ? { branch, stats: { ...TOWERS[t.type], ...branch } } : {}),
    });
  });
  stored.forEach((t, order) => {
    const branch = t.branch === null ? undefined : BRANCHES[t.type][t.branch];
    state.reserve.set(t.slot, {
      x: 0, y: 0, id: storedIds[order] ?? nextId++, type: t.type, rank: t.rank, invested: t.invested, cooldown: 0, angle: -Math.PI / 2,
      mode: TARGET_MODES[t.mode] ? t.mode : "first", disabledTime: 0, ...(branch ? { branch, stats: { ...TOWERS[t.type], ...branch } } : {}),
    });
  });
  state.nextTowerId = nextId;
  state.mordor = cleanMordor(data.mordor);
  state.strategies = cleanStrategies(data.strategies, level.sites.length);
  strategyConflict = null;
  selectedTower = null;
  preview = null;
  ui.message.textContent = `Partida recuperada en la oleada ${state.waveIndex + 1}.`;
}

function chooseResume(resume) {
  const data = pendingSave;
  pendingSave = null;
  ui["resume-overlay"].hidden = true;
  autosave = true;
  if (resume && data) restoreGame(data);
  else clearSave();
  refreshInterface();
  refreshBoardControls();
}
ui["resume-continue"].addEventListener("click", () => chooseResume(true));
ui["resume-new"].addEventListener("click", () => chooseResume(false));
let siteButtons = [];
let reserveButtons = [];
let preview = null;
let selectedTower = null;
let towerType = "watch";
let towerDrag = null;
let ignoreDragClick = false;
let speedMultiplier = 1;

function newGame() {
  return {
    gold: level.initialGold,
    seed: Math.floor(Math.random() * 0x100000000),
    health: RULES.baseHealth,
    phase: "ready",
    paused: false,
    waveIndex: 0,
    spawned: 0,
    waveTime: 0,
    enemies: [],
    breaches: 0,
    waveBreaches: new Map(),
    breachReport: "",
    breachHighlightUntil: 0,
    reinforcements: 0,
    wrath: false,
    wrathFlash: 0,
    wrathSlain: 0,
    blessings: newBlessings(),
    blessingDue: false,
    mordor: newMordor(),
    towers: new Map(),
    reserve: new Map(), // Casilla de la reserva (0…7) → torre guardada fuera del mapa.
    nextTowerId: 1, // Cada torre tiene un número propio: las estrategias guardan «qué torre va en qué casilla».
    strategies: newStrategies(),
  };
}

function readRecord(id = level.id) {
  try {
    const saved = Number(localStorage.getItem(recordKey(id)));
    return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0; // Si el navegador restringe el almacenamiento, el récord dura esta sesión.
  }
}

function positionAt(route, distance) {
  for (const { start, end, length } of route.segments) {
    if (distance <= length) {
      const fraction = distance / length;
      return {
        x: start.x + (end.x - start.x) * fraction,
        y: start.y + (end.y - start.y) * fraction,
      };
    }
    distance -= length;
  }
  return level.base;
}

ui.sites.style.gridTemplateColumns = `repeat(${RULES.columns}, minmax(0, 1fr))`;
ui.sites.style.gridTemplateRows = `repeat(${RULES.rows}, minmax(0, 1fr))`;

function makeSiteButton({ x, y }, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "site";
  button.style.gridColumn = x + 0.5;
  button.style.gridRow = y + 0.5;
  button.addEventListener("click", event => {
    if (ignoreDragClick && event.detail > 0) return;
    useSite(index);
  });
  button.addEventListener("pointerdown", event => {
    ignoreDragClick = false;
    if (!event.isPrimary || event.button !== 0 || !canMoveTowers() || !state.towers.has(index)) return;
    towerDrag = { origin: index, id: event.pointerId, x: event.clientX, y: event.clientY, active: false, target: null };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("contextmenu", event => {
    event.preventDefault();
    if (!canMoveTowers()) return;
    if (state.towers.has(index)) selectTower(index);
    else cancelMove();
  });
  button.addEventListener("pointerenter", () => { preview = index; });
  button.addEventListener("pointerleave", () => { preview = null; });
  button.addEventListener("focus", () => { preview = index; });
  button.addEventListener("blur", () => { preview = null; });
  return button;
}

const THEMES = [
  ["Carrera de lobos", "wolf", "raider", "rider"],
  ["Muro de escudos", "guard", "raider", "monk"],
  ["Ataque aéreo", "crow", "wolf", "crow"],
  ["Asedio", "raider", "rider", "ram"],
];

function themeFor(index, seed) {
  if (index < 2) return index;
  // Cada bloque reparte los cuatro temas y empieza y termina con paridad distinta.
  const slot = (index - 2) % 4;
  let bits = Math.imul(seed ^ Math.floor((index - 2) / 4), 0x45d9f3b);
  bits ^= bits >>> 16;
  return (slot + 2 * ((bits >>> (slot % 2)) & 1)) % 4;
}

function endlessWave(index) {
  const main = index % 2 ? "south" : "north";
  const flank = index % 2 ? "north" : "south";
  const themeIndex = themeFor(index, state.seed);
  const [theme, front, side, escort] = THEMES[themeIndex];
  const growth = Math.floor(index * 0.7);
  const groups = [
    { path: main, enemy: front, count: (index === 1 ? 3 : 7) + Math.min(growth, 30), interval: 0.61, delay: 0 },
    { path: flank, enemy: side, count: 6 + Math.min(growth, 20), interval: 0.69, delay: 1 },
    { path: main, enemy: index === 1 ? "raider" : escort, count: Math.min(1 + Math.floor(index / 4), ESCORT_MAX[escort] ?? ESCORT_MAX.other), interval: 1, delay: 4 },
  ];
  // En mapas con un tercer paso entra por él un grupo extra, tan grande como el de flanco.
  const third = Object.keys(level.routes).find(name => name !== "north" && name !== "south");
  if (third) groups.push({ path: third, enemy: side, count: groups[1].count, interval: 0.69, delay: 2 });
  if (theme === "Asedio" && index >= 6) groups.push({ path: flank, enemy: "sapper", count: Math.min(3, Math.floor(index / 6)), interval: 1.4, delay: 3 });
  if ((index + 1) % 5 === 0) {
    const boss = ["commander", "dragon", "giant"][Math.floor(index / 5) % 3];
    groups.push({ path: flank, enemy: boss, count: 1, interval: 1, delay: 8 });
    // La escolta del Señor de la Guerra sale justo tras él: soldados con escudo que lo alcanzan y marchan a su lado.
    if (boss === "commander") groups.push({ path: flank, enemy: "guard", count: 4 + Math.min(6, Math.floor(index / 10)), interval: 0.45, delay: 8.6 });
  }
  const wave = prepareWave(groups, main, level.routeNames);
  wave.lineup = theme + " · " + wave.lineup;
  wave.family = ["wolves", "shields", "air", "siege"][themeIndex]; // Para la música y las señales de sonido.
  return wave;
}

function canMoveTowers() {
  return state.phase === "ready";
}

function selectTower(index) {
  if (selectedTower !== index) gameAudio.play("select");
  selectedTower = index;
  ui.message.textContent = "";
  refreshBoardControls();
}

for (const type of Object.keys(TOWERS)) {
  ui[`tower-${type}`].addEventListener("click", () => selectTowerType(type));
}

function buildCost(type) {
  let copies = 0;
  for (const tower of ownedTowers()) if (tower.type === type) copies++; // Las de la reserva también encarecen.
  return Math.ceil(TOWERS[type].cost * 1.12 ** copies);
}

function selectTowerType(type) {
  const button = ui[`tower-${type}`];
  if (button.hidden || button.disabled) return;
  gameAudio.unlock();
  cancelMove();
  towerType = type;
  const tower = TOWERS[type];
  const needed = buildCost(type) - state.gold;
  ui.message.textContent = needed > 0
    ? `Te faltan ${needed} de oro para construir ${tower.name.toLowerCase()}.`
    : `${tower.name} seleccionada. Elige una casilla libre.`;
  refreshShop();
}

function refreshShop() {
  const ended = state.phase === "lost";
  Object.entries(TOWERS).forEach(([type, tower], index) => {
    const button = ui[`tower-${type}`];
    ui[`price-${type}`].textContent = `${buildCost(type)} oro`;
    const missingGold = Math.max(0, buildCost(type) - state.gold);
    ui[`balance-${type}`].textContent = missingGold ? `Faltan ${missingGold} de oro` : `Quedan ${state.gold - buildCost(type)} de oro`;
    const locked = !available(type);
    button.hidden = false;
    button.disabled = ended || locked;
    button.classList.toggle("locked", locked);
    if (locked) {
      ui[`price-${type}`].textContent = `Oleada ${UNLOCK_WAVE[type]}`;
      ui[`balance-${type}`].textContent = "Bloqueada";
    }
    button.setAttribute("aria-pressed", String(type === towerType));
    button.classList.toggle("unaffordable", missingGold > 0);
    const shortcut = String(index + 1);
    button.setAttribute("aria-keyshortcuts", shortcut);
    const note = button.querySelector("small")?.textContent;
    button.title = locked ? `Se desbloquea en la oleada ${UNLOCK_WAVE[type]}`
      : `${note ? note + " · " : ""}${missingGold ? `Faltan ${missingGold} de oro · ` : ""}Tecla ${shortcut}`;
  });
}

// Aviso de preparación: compara la oleada que viene con la defensa actual.
function waveWarning(wave) {
  const count = {};
  for (const { enemy } of wave.spawns) count[enemy] = (count[enemy] ?? 0) + 1;
  const towers = {};
  for (const tower of state.towers.values()) towers[tower.type] = (towers[tower.type] ?? 0) + 1;
  const have = (...types) => types.reduce((sum, type) => sum + (towers[type] ?? 0), 0);
  // Las torres de la reserva no defienden, pero conviene recordar que están.
  const benched = (...types) => { const n = [...state.reserve.values()].filter(tower => types.includes(tower.type)).length; return n ? ` y ${n} en la reserva` : ""; };
  const notes = [];
  const flying = Object.keys(count).filter(type => ENEMIES[type].flying).reduce((sum, type) => sum + count[type], 0);
  if (flying >= 6) {
    if (available("harpoon")) {
      const need = Math.min(8, Math.ceil(flying / 6));
      if (have("harpoon") < need) notes.push(`Oleada aérea: ${flying} voladores. Tienes ${have("harpoon")} ${have("harpoon") === 1 ? "arpón" : "arpones"} en el tablero${benched("harpoon")}; conviene tener al menos ${need}. Catapulta, cañón, caldero y trabuquete no atacan al aire.`);
    } else if (have("watch", "ballista") < 3) notes.push(`Oleada aérea: ${flying} voladores. Solo vigías y ballestas los alcanzan por ahora.`);
  }
  const armored = (count.ram ?? 0) + (count.guard ?? 0) + (count.commander ?? 0);
  if (armored >= 6 && available("ballista")) {
    const need = Math.min(8, Math.ceil(armored / 5));
    if (have("ballista", "cannon") < need) notes.push(`Muchos enemigos con armadura (${armored}). Tienes ${have("ballista", "cannon")} torres que la perforan (ballesta o cañón) en el tablero${benched("ballista", "cannon")}; conviene tener al menos ${need}.`);
  }
  const boss = Object.keys(count).find(type => ENEMIES[type].boss);
  if (boss) notes.unshift(`Jefe: ${ENEMIES[boss].singular}. Si alcanza el portón quita ${ENEMIES[boss].livesCost} de integridad. ${BOSS_HINT[boss]}`);
  return notes.map(note => "⚠ " + note).join(" ");
}

// Qué va a hacer cada jefe y cómo prepararse; se muestra en el aviso previo a su oleada.
const BOSS_HINT = {
  commander: "Alzará el estandarte y su escolta cargará: acaba con los escudos o frénalos con un campanario.",
  dragon: "Batirá las alas casi quieto y se lanzará: cubre ese punto con arpones, no solo el portón.",
  giant: "A mitad de camino se afianza y embiste sin que lo frenen campanas ni cañones: castígalo antes y ten daño puro después.",
};

// Maniobra de cada jefe: marcha → aviso ("raise", visible y sonoro) → efecto ("charge"). El aviso dura lo bastante
// para que la colocación y el apuntado de las torres importen.
//  - Señor de la Guerra (rally): alza el estandarte parado; después su escolta cercana carga.
//  - Dragón joven (gust): bate las alas casi quieto; después se lanza a gran velocidad.
//  - Gigante (brace): se afianza parado; después embiste sin que le afecten la lentitud ni el empuje.
// Multiplicadores vigentes. Cada uno junta las bendiciones permanentes y, una sola vez, el poder activo de Mordor.
function mordorActive() {
  const wave = state.waveIndex + 1;
  return state.mordor.power && wave >= state.mordor.chosenAt && wave <= state.mordor.until ? state.mordor.power : null;
}
const mordorBonus = power => mordorActive() === power ? 1 + MORDOR.powers[power].value : 1;
// Daño de impacto y de área de una torre.
function damageFactor(tower) {
  return (tower.type === "catapult" ? 1 + blessingBonus("damage") : 1) * (1 + blessingBonus("power")) * mordorBonus("fury");
}
// Daño por segundo de la quemadura (las mejoras generales de daño también la suben).
const burnFactor = () => (1 + blessingBonus("power")) * mordorBonus("fury");
// Ataques por segundo respecto a lo normal: el intervalo se divide entre este valor.
const attackRate = () => (1 + blessingBonus("haste")) * mordorBonus("haste");
// Oro por baja respecto a la recompensa base.
const goldFactor = () => (1 + blessingBonus("gold")) * lateGold() * mordorBonus("wealth");

// Durante la preparación de la oleada 55, 60, 65… toca elegir poder (una vez por preparación).
function mordorDue() {
  const wave = state.waveIndex + 1;
  return state.phase === "ready" && wave >= MORDOR.from && wave % MORDOR.every === 0 && state.mordor.chosenAt !== wave;
}
// Poderes ya usados en el ciclo en curso; tras la tercera elección empieza un ciclo nuevo.
const mordorUsed = () => state.mordor.used.length >= MORDOR_KEYS.length ? [] : state.mordor.used;

function chooseMordor(power) {
  if (!mordorDue() || !MORDOR.powers[power] || mordorUsed().includes(power)) return false;
  const wave = state.waveIndex + 1;
  state.mordor = { power, until: wave + MORDOR.duration - 1, used: [...mordorUsed(), power], chosenAt: wave };
  gameAudio.play("blessing");
  ui.message.textContent = `${mordorLine()}.`;
  refreshBoardControls();
  refreshInterface();
  return true;
}

function mordorLine() {
  const power = MORDOR.powers[mordorActive()];
  return power ? `${MORDOR.name} · ${power.name} ${power.short(power.value)} · activa hasta terminar la oleada ${state.mordor.until}` : "";
}

// Lee el estado de Mordor de una partida guardada; las partidas anteriores empiezan sin poder ni elecciones.
function cleanMordor(saved) {
  const fresh = newMordor();
  if (!saved || typeof saved !== "object") return fresh;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const used = Array.isArray(saved.used) ? saved.used.filter((power, i, all) => MORDOR.powers[power] && all.indexOf(power) === i) : [];
  if (!count(saved.until) || !count(saved.chosenAt) || (saved.power !== null && !MORDOR.powers[saved.power])) return fresh;
  return { power: saved.power, until: saved.until, used, chosenAt: saved.chosenAt };
}

let mordorDrawn = null;
function refreshMordor() {
  const due = mordorDue() && !state.blessingDue;
  ui.mordor.hidden = !due;
  const line = mordorLine();
  if (line !== mordorDrawn) { // Solo se escribe cuando cambia.
    mordorDrawn = line;
    ui["mordor-status"].hidden = !line;
    ui["mordor-status"].textContent = line;
  }
  if (!due) return;
  const used = mordorUsed(), left = MORDOR_KEYS.filter(power => !used.includes(power));
  const wave = state.waveIndex + 1;
  ui["mordor-sub"].textContent = left.length === 1
    ? `Solo queda ${MORDOR.powers[left[0]].name}: ${used.map(power => MORDOR.powers[power].name).join(" y ")} ya se usaron en este ciclo. ` +
      `Confírmala para las oleadas ${wave}–${wave + MORDOR.duration - 1}; en la ${wave + MORDOR.duration} vuelven las tres.`
    : `Elige un poder para las oleadas ${wave}–${wave + MORDOR.duration - 1}. Cada uno solo se puede usar una vez por ciclo de tres elecciones.`;
  for (const power of MORDOR_KEYS) {
    const card = ui[`mordor-${power}`], spent = used.includes(power), info = MORDOR.powers[power];
    card.disabled = spent;
    card.classList.toggle("spent", spent);
    const set = (selector, text) => { const node = card.querySelector(selector); if (node) node.textContent = text; };
    set("strong", left.length === 1 && !spent ? `Confirmar ${info.name}` : info.name);
    set("small", info.text(info.value));
    set("em", spent ? "Usada en este ciclo" : "");
  }
}

function bossManeuvers(seconds) {
  for (const boss of state.enemies) {
    const plan = ENEMIES[boss.type].maneuver;
    if (!plan || boss.health <= 0) continue;
    if (boss.rallyPhase === "raise") {
      boss.rallyTime += seconds;
      if (boss.rallyTime < plan.windup) continue;
      boss.rallyPhase = "charge";
      boss.rallyTime = 0;
      if (plan.kind === "rally") {
        const charged = escortOf(boss, plan.range);
        for (const ally of charged) { ally.chargeTime = plan.duration; ally.chargeBonus = plan.bonus; }
        gameAudio.play("charge", { x: boss.x });
        ui.message.textContent = charged.length ? `¡La escolta carga! ${charged.length} ${charged.length === 1 ? "enemigo acelera" : "enemigos aceleran"} durante ${plan.duration} s.`
          : "El estandarte cae en vacío: no quedaba escolta a su alcance.";
      } else if (plan.kind === "gust") {
        gameAudio.play("dash", { x: boss.x });
        ui.message.textContent = `¡El dragón se lanza! Vuela a más del doble de velocidad durante ${plan.duration} s.`;
      } else {
        gameAudio.play("stampede", { x: boss.x });
        ui.message.textContent = `¡El gigante embiste! Durante ${plan.duration} s no lo frenan campanas ni cañones.`;
      }
    } else if (boss.rallyPhase === "charge") {
      boss.rallyTime += seconds;
      if (boss.rallyTime >= plan.duration) { boss.rallyPhase = null; boss.rallyClock = 0; }
    } else {
      let ready;
      if (plan.kind === "rally") {
        boss.rallyClock = (boss.rallyClock ?? plan.cooldown - plan.first) + seconds;
        ready = boss.rallyClock >= plan.cooldown && escortOf(boss, plan.range).length > 0;
      } else {
        ready = boss.distance / boss.route.length >= (plan.at[boss.rallyCount ?? 0] ?? Infinity);
      }
      if (!ready) continue;
      boss.rallyPhase = "raise";
      boss.rallyTime = 0;
      boss.rallyCount = (boss.rallyCount ?? 0) + 1;
      if (plan.kind === "rally") {
        gameAudio.play("rally", { x: boss.x });
        ui.message.textContent = "El Señor de la Guerra alza el estandarte: su escolta está a punto de cargar.";
      } else if (plan.kind === "gust") {
        gameAudio.play("gust", { x: boss.x });
        ui.message.textContent = "El dragón bate las alas: está a punto de lanzarse hacia el portón.";
      } else {
        gameAudio.play("brace", { x: boss.x });
        ui.message.textContent = "El gigante se afianza: está a punto de embestir sin que nada lo frene.";
      }
    }
  }
}

function escortOf(leader, range) {
  return state.enemies.filter(ally => ally !== leader && ally.health > 0 && !ENEMIES[ally.type].boss &&
    Math.hypot(ally.x - leader.x, ally.y - leader.y) <= range);
}

// Inmune a la lentitud y al empuje: los arietes siempre, el gigante mientras embiste.
function unstoppable(enemy) {
  const definition = ENEMIES[enemy.type];
  return Boolean(definition.steadfast) || (definition.maneuver?.kind === "brace" && enemy.rallyPhase === "charge");
}

function upgradeCost(tower) {
  if (level.endless && tower.rank === 3) {
    let elite = 0;
    for (const unit of ownedTowers()) if (unit.rank === 4) elite++;
    return TOWERS[tower.type].cost * 3 + ELITE_STEP * elite;
  }
  return Math.ceil(TOWERS[tower.type].cost * (0.65 + tower.rank * 0.25));
}

function towerRange(type, rank = 1, branch) {
  return (type === "bell" ? blessingBonus("range") : 0) + (branch?.extraRange ?? 0) + TOWERS[type].range + (rank - 1) * 0.16;
}

function cancelMove() {
  if (selectedTower === null) return;
  clearDrag();
  selectedTower = null;
  ui.message.textContent = "";
  refreshBoardControls();
}

function clearDrag() {
  if (!towerDrag) return;
  if (towerDrag.target !== null) slotButton(towerDrag.target).classList.remove("drop-target");
  ui.sites.classList.remove("dragging");
  ui.reserve.classList.remove("dragging");
  towerDrag = null;
}

const slotButton = key => isReserve(key) ? reserveButtons[key - RESERVE_BASE] : siteButtons[key];

// Casilla (del tablero o de la reserva) que hay bajo el puntero, o null.
function keyUnderPointer(event) {
  const rect = ui.sites.getBoundingClientRect();
  if (event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom) {
    const x = Math.floor((event.clientX - rect.left) / rect.width * RULES.columns) + 0.5;
    const y = Math.floor((event.clientY - rect.top) / rect.height * RULES.rows) + 0.5;
    const site = level.sites.findIndex(place => place.x === x && place.y === y);
    return site >= 0 ? site : null;
  }
  const slot = reserveButtons.findIndex(button => {
    const box = button.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
  });
  return slot >= 0 ? RESERVE_BASE + slot : null;
}

function dragMove(event) {
  if (towerDrag?.id !== event.pointerId || !canMoveTowers()) return;
  if (!towerDrag.active) {
    if (Math.hypot(event.clientX - towerDrag.x, event.clientY - towerDrag.y) < 8) return;
    towerDrag.active = true;
    selectTower(towerDrag.origin);
    ui.sites.classList.add("dragging");
    ui.reserve.classList.add("dragging");
  }
  const target = keyUnderPointer(event);
  if (towerDrag.target !== null) slotButton(towerDrag.target).classList.remove("drop-target");
  // Se puede soltar en una casilla libre (mover) o sobre otra torre (intercambiar), en el tablero o en la reserva.
  towerDrag.target = target !== null && target !== towerDrag.origin ? target : null;
  if (towerDrag.target !== null) slotButton(target).classList.add("drop-target");
}

function dragEnd(event) {
  if (towerDrag?.id !== event.pointerId) return;
  const { active, target, origin } = towerDrag;
  clearDrag();
  if (!active) return;
  ignoreDragClick = true;
  if (target !== null && towerAt(target)) swapTowers(origin, target);
  else if (target !== null && isReserve(target)) useReserve(target - RESERVE_BASE);
  else if (target !== null) useSite(target);
  else ui.message.textContent = "Suelta la torre en una casilla libre, sobre otra torre para intercambiarlas o en la reserva.";
}

for (const zone of [ui.sites, ui.reserve]) {
  zone.addEventListener("pointermove", dragMove);
  zone.addEventListener("pointerup", dragEnd);
  for (const type of ["pointercancel", "lostpointercapture"]) {
    zone.addEventListener(type, event => {
      if (towerDrag?.id === event.pointerId) clearDrag();
    });
  }
}

// Intercambia dos torres de sitio sin gastar oro (solo durante la preparación). Vale entre tablero y reserva.
function swapTowers(from, to) {
  if (!canMoveTowers() || from === to) return;
  const a = towerAt(from), b = towerAt(to);
  if (!a || !b) return;
  putTower(to, a);
  putTower(from, b);
  selectedTower = null;
  ui.message.textContent = isReserve(from) !== isReserve(to)
    ? `${TOWERS[isReserve(to) ? b.type : a.type].name} entra al tablero y ${TOWERS[isReserve(to) ? a.type : b.type].name.toLowerCase()} pasa a la reserva, sin gastar oro.`
    : "Torres intercambiadas sin gastar oro.";
  gameAudio.play("move");
  refreshBoardControls();
  refreshInterface();
}

// Mueve la torre seleccionada a una casilla libre, del tablero o de la reserva.
function moveSelectedTo(key) {
  const tower = takeTower(selectedTower);
  const from = selectedTower;
  putTower(key, tower);
  selectedTower = null;
  ui.message.textContent = isReserve(key) && !isReserve(from) ? `${TOWERS[tower.type].name} guardada en la reserva: ahí no dispara, pero conserva su nivel.`
    : !isReserve(key) && isReserve(from) ? `${TOWERS[tower.type].name} desplegada desde la reserva sin gastar oro.` : "Torre reubicada sin gastar oro.";
  gameAudio.play("move");
}

// Clic en una casilla de la reserva: seleccionar la torre que guarda, recibir la torre seleccionada o construir ahí.
function useReserve(slot) {
  const key = RESERVE_BASE + slot;
  gameAudio.unlock();
  if (!canMoveTowers()) {
    ui.message.textContent = state.phase === "lost" ? "La partida terminó." : "La reserva solo se puede usar entre oleadas.";
    return;
  }
  if (towerAt(key)) {
    if (selectedTower === key) cancelMove();
    else selectTower(key);
    return;
  }
  if (selectedTower !== null) moveSelectedTo(key);
  else {
    const cost = buildCost(towerType), definition = TOWERS[towerType];
    if (state.gold < cost) {
      ui.message.textContent = `Te faltan ${cost - state.gold} de oro para construir ${definition.name.toLowerCase()}.`;
      return;
    }
    state.gold -= cost;
    putTower(key, { x: 0, y: 0, id: state.nextTowerId++, type: towerType, rank: 1, invested: cost, cooldown: 0, angle: -Math.PI / 2 });
    ui.message.textContent = `${definition.name} construida en la reserva: no dispara hasta que la lleves al tablero.`;
    gameAudio.play("build");
  }
  refreshBoardControls();
  refreshInterface();
}

function makeReserveButton(slot) {
  const key = RESERVE_BASE + slot;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "reserve-slot";
  const icon = document.createElement("canvas");
  icon.width = icon.height = 96;
  button.append(icon);
  button.icon = icon;
  button.addEventListener("click", event => {
    if (ignoreDragClick && event.detail > 0) return;
    useReserve(slot);
  });
  button.addEventListener("pointerdown", event => {
    ignoreDragClick = false;
    if (!event.isPrimary || event.button !== 0 || !canMoveTowers() || !towerAt(key)) return;
    towerDrag = { origin: key, id: event.pointerId, x: event.clientX, y: event.clientY, active: false, target: null };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("contextmenu", event => {
    event.preventDefault();
    if (canMoveTowers() && towerAt(key)) selectTower(key);
  });
  return button;
}

let reserveDrawn = [];
// Dibuja la fila de la reserva: icono de cada torre guardada, selección y estado.
function refreshReserve() {
  const movable = canMoveTowers();
  reserveButtons.forEach((button, slot) => {
    const key = RESERVE_BASE + slot, tower = towerAt(key);
    button.disabled = !movable;
    button.classList.toggle("occupied", Boolean(tower));
    button.setAttribute("aria-label", tower
      ? `Reserva ${slot + 1}: ${TOWERS[tower.type].name} de nivel ${tower.rank}${movable ? ". Seleccionar" : ""}`
      : `Reserva ${slot + 1}: libre. ${selectedTower !== null ? "Guardar aquí la torre seleccionada" : "Construir aquí"}`);
    if (tower && movable) button.setAttribute("aria-pressed", String(selectedTower === key));
    else button.removeAttribute("aria-pressed");
    const drawn = tower ? [tower.id, tower.type, tower.rank, tower.branch ? BRANCHES[tower.type].indexOf(tower.branch) : -1].join() : "";
    if (drawn === reserveDrawn[slot]) return;
    reserveDrawn[slot] = drawn;
    const pen = button.icon.getContext("2d");
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect?.(0, 0, 96, 96);
    if (!tower) return;
    pen.scale(96, 96);
    battlefield.tower(pen, { ...tower, x: 0.5, y: 0.5, angle: -Math.PI / 2, disabledTime: 0 });
  });
  ui["reserve-count"].textContent = `${state.reserve.size} / ${RESERVE_SLOTS}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Estrategias: tres distribuciones guardadas de las torres, para alternar entre ellas con un clic durante la
// preparación. Cada una recuerda «qué torre va en qué casilla» (por el número de la torre, no por su tipo), así
// que una torre mejorada después de guardar ocupa su sitio en ambas con el nivel, la especialización, el apuntado
// y la inversión que tenga ahora. Aplicar una estrategia mueve las torres gratis, igual que arrastrarlas.
// ---------------------------------------------------------------------------------------------------------------
function newStrategies() {
  return Array.from({ length: STRATEGY_SLOTS }, () => null);
}

function towerId(tower) {
  return tower.id ??= state.nextTowerId++;
}

function cleanStrategyName(name) {
  return String(name ?? "").replace(/\s+/g, " ").trim().slice(0, STRATEGY_NAME_MAX);
}

// Lee las estrategias de una partida guardada. Lo que falte o esté dañado queda como espacio vacío.
function cleanStrategies(list, siteCount) {
  return Array.from({ length: STRATEGY_SLOTS }, (_, slot) => {
    const saved = Array.isArray(list) ? list[slot] : null;
    if (!saved || typeof saved.name !== "string" || !Array.isArray(saved.places)) return null;
    const ids = new Set(), sites = new Set(), places = [];
    for (const pair of saved.places) {
      const [id, site] = Array.isArray(pair) ? pair : [];
      if (!Number.isSafeInteger(id) || id < 1 || ids.has(id) || !validKey(site, siteCount) || sites.has(site)) return null;
      ids.add(id);
      sites.add(site);
      places.push([id, site]);
    }
    return { name: cleanStrategyName(saved.name) || STRATEGY_DEFAULTS[slot], places };
  });
}

function strategyLabel(slot) {
  return `${slot + 1} · ${state.strategies[slot]?.name ?? STRATEGY_DEFAULTS[slot]}`;
}

// Qué pasaría al aplicar una estrategia, sin tocar el tablero:
//  - moves: torres guardadas que cambian de casilla; - sold: torres guardadas que ya no existen (se omiten);
//  - extra: torres que la estrategia no conoce (construidas después de guardarla). Se quedan donde están, salvo que
//    ocupen el sitio de una torre guardada: entonces son «displaced» y pasan a la primera casilla libre de la reserva
//    (o, con la reserva llena, a una casilla libre del tablero). Así comprar torres para una estrategia nunca impide
//    volver a otra;
//  - conflicts: solo si no quedara ningún hueco, cosa que no ocurre mientras las torres quepan en tablero + reserva.
function strategyPlan(slot) {
  const strategy = state.strategies[slot];
  const current = new Map();
  for (const [site, tower] of allPlaces()) current.set(towerId(tower), { site, tower });
  const target = new Map(), included = new Set(), moves = [];
  let sold = 0;
  for (const [id, site] of strategy.places) {
    const found = current.get(id);
    if (!found) { sold++; continue; }
    included.add(id);
    target.set(site, found.tower);
    if (found.site !== site) moves.push({ tower: found.tower, from: found.site, to: site });
  }
  const inTheWay = [];
  let extra = 0;
  for (const [site, tower] of allPlaces()) {
    if (included.has(tower.id)) continue;
    extra++;
    if (target.has(site)) inTheWay.push({ tower, from: site });
    else target.set(site, tower);
  }
  const free = [...Array.from({ length: RESERVE_SLOTS }, (_, i) => RESERVE_BASE + i), ...level.sites.map((_, site) => site)];
  const displaced = [], conflicts = [];
  for (const item of inTheWay) {
    const to = free.find(key => !target.has(key));
    if (to === undefined) { conflicts.push({ site: item.from, blocker: item.tower, wanted: target.get(item.from) }); continue; }
    target.set(to, item.tower);
    displaced.push({ ...item, to });
  }
  return { target, moves, displaced, conflicts, sold, extra, saved: included.size };
}

// ¿El tablero ya coincide con la estrategia? (las torres vendidas o nuevas no cuentan como cambio).
function strategyMatches(slot) {
  if (!state.strategies[slot]) return false;
  const plan = strategyPlan(slot);
  return !plan.moves.length && !plan.displaced.length && !plan.conflicts.length;
}

function strategyRefusal(action) {
  ui.message.textContent = state.phase === "lost" ? "La partida terminó." : `Las estrategias solo se pueden ${action} entre oleadas.`;
  return { ok: false, reason: "combat" };
}

// Guarda (o actualiza) la distribución actual en un espacio. Conserva el nombre si ya tenía uno.
function saveStrategy(slot, name) {
  if (!canMoveTowers()) return strategyRefusal("guardar");
  if (!state.towers.size && !state.reserve.size) {
    ui.message.textContent = "Construye alguna torre antes de guardar una distribución.";
    return { ok: false, reason: "empty" };
  }
  const previous = state.strategies[slot];
  state.strategies[slot] = {
    name: cleanStrategyName(name) || previous?.name || STRATEGY_DEFAULTS[slot],
    places: allPlaces().map(([key, tower]) => [towerId(tower), key]), // Tablero y reserva.
  };
  if (strategyConflict?.slot === slot) strategyConflict = null;
  strategyConfirm = null;
  ui.message.textContent = `«${strategyLabel(slot)}» ${previous ? "actualizada" : "guardada"}: ${state.towers.size} torres en el tablero` +
    `${state.reserve.size ? ` y ${state.reserve.size} en la reserva` : ""}.`;
  gameAudio.play("select");
  refreshBoardControls();
  refreshInterface();
  return { ok: true };
}

function renameStrategy(slot, name) {
  const strategy = state.strategies[slot];
  if (!strategy) return { ok: false, reason: "empty" };
  if (!canMoveTowers()) return strategyRefusal("renombrar");
  strategy.name = cleanStrategyName(name) || strategy.name;
  strategyRenaming = null;
  ui.message.textContent = `Estrategia renombrada: «${strategyLabel(slot)}».`;
  refreshInterface();
  return { ok: true };
}

// Aplica una estrategia: todas las torres implicadas cambian de casilla a la vez (intercambios y ciclos incluidos),
// gratis. Si una torre nueva ocupa un destino, no se mueve nada y se señala la casilla.
function applyStrategy(slot) {
  const strategy = state.strategies[slot];
  if (!canMoveTowers()) return strategyRefusal("aplicar");
  if (!strategy) { // Espacio vacío: no hay nada que aplicar; se abre el panel para guardarla (nunca se guarda sola).
    strategyPanelOpen = true;
    ui.message.textContent = `«${strategyLabel(slot)}» está vacía. Coloca las torres como quieras y pulsa «Guardar distribución actual» en su espacio.`;
    refreshInterface();
    return { ok: false, reason: "empty" };
  }
  const plan = strategyPlan(slot);
  if (plan.conflicts.length) {
    strategyConflict = { slot, sites: plan.conflicts.map(conflict => conflict.site) };
    const { site, blocker, wanted } = plan.conflicts[0];
    const more = plan.conflicts.length > 1 ? ` (y ${plan.conflicts.length - 1} casilla${plan.conflicts.length > 2 ? "s" : ""} más)` : "";
    ui.message.textContent = `No se aplicó «${strategyLabel(slot)}»: la casilla de ${keyName(site)}${more} la ocupa una torre nueva ` +
      `(${TOWERS[blocker.type].name.toLowerCase()}) y ahí va ${TOWERS[wanted.type].name.toLowerCase()}. ` +
      "No queda ninguna casilla libre, ni en la reserva, para apartarla. El tablero sigue igual: vende una torre o actualiza la estrategia.";
    refreshBoardControls();
    refreshInterface();
    return { ok: false, reason: "blocked", sites: strategyConflict.sites.slice() };
  }
  strategyConflict = null;
  strategyConfirm = null;
  const omitted = plan.sold ? ` Se ${plan.sold === 1 ? "omitió 1 torre vendida" : `omitieron ${plan.sold} torres vendidas`}.` : "";
  if (!plan.moves.length && !plan.displaced.length) {
    ui.message.textContent = `«${strategyLabel(slot)}» ya está aplicada.${omitted}`;
    refreshBoardControls();
    refreshInterface();
    return { ok: true, moved: 0, sold: plan.sold, displaced: 0 };
  }
  clearDrag();
  selectedTower = null;
  state.towers = new Map();
  state.reserve = new Map();
  for (const key of [...plan.target.keys()].sort((a, b) => a - b)) putTower(key, plan.target.get(key));
  // Torres que la estrategia no conoce y estorbaban: se apartan solas, a la reserva si hay sitio.
  const benched = plan.displaced.filter(item => isReserve(item.to)).length, shifted = plan.displaced.length - benched;
  const aside = [benched ? `${benched === 1 ? "1 torre que no forma parte de ella pasó" : `${benched} torres que no forman parte de ella pasaron`} a la reserva` : "",
    shifted ? `${shifted === 1 ? "1 se movió" : `${shifted} se movieron`} a una casilla libre porque la reserva está llena` : ""].filter(Boolean).join(" y ");
  ui.message.textContent = `«${strategyLabel(slot)}» aplicada: ${plan.moves.length === 1 ? "1 torre cambió" : `${plan.moves.length} torres cambiaron`} de casilla sin gastar oro.` +
    `${aside ? ` ${aside[0].toUpperCase()}${aside.slice(1)}.` : ""}${omitted}`;
  gameAudio.play("move");
  refreshBoardControls();
  refreshInterface();
  return { ok: true, moved: plan.moves.length, sold: plan.sold, displaced: plan.displaced.length };
}

function strategyButton(id, text, action, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.id = id;
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", action);
  return button;
}

// Dibuja el botón «Estrategias», los nombres guardados (botones que aplican) y el panel con los dos espacios.
function refreshStrategies() {
  const ready = canMoveTowers();
  // En combate nada de esto puede cambiar: se dibuja una vez (botones desactivados) y no se recalcula hasta la preparación.
  if (!ready && strategyIdle === level.id) return;
  strategyIdle = ready ? null : level.id;
  if (!ready) { strategyRenaming = null; strategyConfirm = null; strategyConflict = null; }
  const saved = state.strategies.map(Boolean);
  const plans = state.strategies.map((strategy, slot) => strategy && strategyPlan(slot));
  const matches = plans.map(plan => Boolean(plan) && !plan.moves.length && !plan.displaced.length && !plan.conflicts.length);
  // Las casillas en conflicto siguen señaladas hasta que dejan de estorbar.
  let blocked = [];
  if (strategyConflict && state.strategies[strategyConflict.slot]) blocked = strategyPlan(strategyConflict.slot).conflicts.map(conflict => conflict.site);
  if (!blocked.length) strategyConflict = null;
  const marked = level.id + ":" + blocked.join();
  if (marked !== strategyMarked) { // Solo se toca el tablero cuando cambia lo señalado.
    strategyMarked = marked;
    siteButtons.forEach((button, site) => button.classList.toggle("conflict", blocked.includes(site)));
    reserveButtons.forEach((button, slot) => button.classList.toggle("conflict", blocked.includes(RESERVE_BASE + slot)));
  }

  const status = !saved.some(Boolean) ? "Guarda una distribución en cada espacio para alternar con un clic."
    : blocked.length ? `«${strategyLabel(strategyConflict.slot)}» no se aplicó: ${keyName(blocked[0])}${blocked.length > 1 ? ` y ${blocked.length - 1} más` : ""} ` +
      "la ocupa una torre nueva y no queda sitio para apartarla. Vende una torre o actualiza la estrategia."
    : matches.some(Boolean) ? `Distribución actual: ${state.strategies.map((s, slot) => matches[slot] ? strategyLabel(slot) : null).filter(Boolean).join(" y ")}`
    : "Distribución modificada";
  const signature = JSON.stringify([ready, strategyPanelOpen, strategyRenaming, strategyConfirm, state.strategies.map(s => s && s.name), plans.map(plan => plan && [plan.saved, plan.moves.length, plan.displaced.length, plan.conflicts.length, plan.extra]), state.strategies.map(s => s && s.places.filter(pair => isReserve(pair[1])).length), level.id]);
  if (signature + status === strategyDrawn) return; // Sin cambios: no se rehace (se perdería lo que se esté escribiendo).
  strategyDrawn = signature + status;
  ui["strategy-status"].hidden = !status;
  ui["strategy-status"].textContent = status;
  ui["strategy-status"].classList.toggle("modified", status === "Distribución modificada");
  ui["strategy-status"].classList.toggle("blocked", blocked.length > 0);
  ui["strategies-toggle"].setAttribute("aria-expanded", String(strategyPanelOpen));
  ui["strategies-panel"].hidden = !strategyPanelOpen;

  // Los tres nombres siempre a la vista: pulsar uno aplica esa distribución (o, si está vacía, abre el panel).
  ui["strategy-quick"].replaceChildren(...state.strategies.map((strategy, slot) => {
    const button = strategyButton(`strategy-apply-${slot + 1}`, strategyLabel(slot), () => applyStrategy(slot),
      "strategy-apply" + (matches[slot] ? " active" : "") + (strategy ? "" : " empty"));
    button.disabled = !ready;
    button.title = !ready ? "Solo entre oleadas" : strategy ? "Aplicar esta distribución (las torres se mueven gratis)" : "Espacio vacío: guarda aquí la distribución actual";
    button.setAttribute("aria-pressed", String(matches[slot]));
    if (!strategy) {
      const tag = document.createElement("small");
      tag.textContent = "vacía";
      button.append(tag);
    }
    return button;
  }));

  ui["strategies-panel"].replaceChildren(...state.strategies.map((strategy, slot) => {
    const row = document.createElement("div");
    row.className = "strategy-slot";
    const label = document.createElement("span");
    label.className = "strategy-slot-name";
    const parts = [label];
    if (!strategy) {
      label.textContent = `${strategyLabel(slot)} · vacía`;
      const save = strategyButton(`strategy-save-${slot + 1}`, "Guardar distribución actual", () => saveStrategy(slot));
      save.disabled = !ready;
      parts.push(save);
    } else if (strategyRenaming === slot) {
      label.textContent = `${slot + 1} ·`;
      const input = document.createElement("input");
      input.type = "text";
      input.id = `strategy-name-${slot + 1}`;
      input.maxLength = STRATEGY_NAME_MAX;
      input.value = strategy.name;
      input.setAttribute("aria-label", `Nombre de la estrategia ${slot + 1}`);
      const confirm = () => renameStrategy(slot, input.value);
      input.addEventListener("keydown", event => {
        if (event.key === "Enter") confirm();
        if (event.key === "Escape") { event.stopPropagation(); strategyRenaming = null; refreshStrategies(); }
      });
      parts.push(input, strategyButton(`strategy-name-save-${slot + 1}`, "Guardar nombre", confirm));
      Promise.resolve().then(() => { input.focus(); input.select?.(); }); // Cuando ya esté en la página.
    } else {
      const plan = plans[slot];
      label.textContent = strategyLabel(slot);
      const detail = document.createElement("span");
      detail.className = "strategy-slot-detail";
      const benched = strategy.places.filter(([id, key]) => isReserve(key)).length;
      const count = `${plan.saved} torres${benched ? ` (${benched} en reserva)` : ""}`;
      detail.textContent = matches[slot] ? `${count} · en uso`
        : `${count} · ${plan.conflicts.length ? "destino bloqueado" : `${plan.moves.length + plan.displaced.length} por mover`}`;
      const rename = strategyButton(`strategy-rename-${slot + 1}`, "Renombrar", () => { strategyRenaming = slot; strategyConfirm = null; refreshStrategies(); });
      const pending = strategyConfirm === slot;
      const update = strategyButton(`strategy-update-${slot + 1}`, pending ? "Confirmar: sustituir" : "Actualizar", () => {
        if (strategyConfirm === slot) saveStrategy(slot);
        else { strategyConfirm = slot; strategyRenaming = null; ui.message.textContent = `Pulsa otra vez para sustituir «${strategyLabel(slot)}» por la distribución actual.`; refreshStrategies(); }
      }, pending ? "confirm" : "");
      update.title = "Sustituye esta estrategia por la distribución que hay ahora en el tablero";
      rename.disabled = !ready;
      update.disabled = !ready || (matches[slot] && plan.extra === 0);
      parts.push(detail, rename, update);
    }
    row.append(...parts);
    return row;
  }));
}

ui["strategies-toggle"].addEventListener("click", () => {
  strategyPanelOpen = !strategyPanelOpen;
  strategyRenaming = null;
  strategyConfirm = null;
  refreshStrategies();
});

function useSite(index) {
  if (siteButtons[index].disabled) return;

  gameAudio.unlock();
  const definition = TOWERS[towerType];
  const cost = buildCost(towerType);
  if (state.towers.has(index)) {
    if (selectedTower === index) cancelMove();
    else selectTower(index);
    return;
  } else if (selectedTower !== null && canMoveTowers()) {
    moveSelectedTo(index);
  } else if (state.gold >= cost) {
    state.gold -= cost;
    state.towers.set(index, {
      ...level.sites[index], id: state.nextTowerId++, type: towerType, rank: 1, invested: cost, cooldown: 0, angle: -Math.PI / 2,
    });
    ui.message.textContent = `${definition.name} construida.`;
    gameAudio.play("build");
  } else {
    ui.message.textContent = `Te faltan ${cost - state.gold} de oro para construir ${definition.name.toLowerCase()}.`;
    return;
  }
  refreshBoardControls();
  refreshInterface();
}

function refreshBoardControls() {
  const ended = state.phase === "lost";
  const movable = canMoveTowers();
  ui["build-hint"].textContent = movable
    ? "Elige torre (teclas 1–8) y casilla. Haz clic o clic derecho en una torre para mejorarla, venderla o moverla. La partida se guarda sola entre oleadas."
    : "Construye en cualquier casilla libre fuera del camino.";
  const menu = ui["placement-tools"];
  menu.hidden = !movable || selectedTower === null || Boolean(towerDrag?.active);
  if (!menu.hidden && isReserve(selectedTower)) { // Torre de la reserva: el menú sale abajo, sobre su casilla.
    const slot = selectedTower - RESERVE_BASE, right = slot >= RESERVE_SLOTS / 2;
    menu.style.left = right ? "auto" : `${slot / RESERVE_SLOTS * 100}%`;
    menu.style.right = right ? `${(RESERVE_SLOTS - 1 - slot) / RESERVE_SLOTS * 100}%` : "auto";
    menu.style.top = "auto";
    menu.style.bottom = "6px";
  } else if (!menu.hidden) {
    const { x, y } = level.sites[selectedTower];
    const right = x > RULES.columns / 2;
    const low = y > RULES.rows / 2;
    menu.style.left = right ? "auto" : `calc(${(x + 0.5) / RULES.columns * 100}% + 8px)`;
    menu.style.right = right ? `calc(${(RULES.columns - x + 0.5) / RULES.columns * 100}% + 8px)` : "auto";
    menu.style.top = low ? "auto" : `${Math.max(0, (y - 0.5) / RULES.rows * 100)}%`;
    menu.style.bottom = low ? `${Math.max(0, (RULES.rows - y - 0.5) / RULES.rows * 100)}%` : "auto";
  }
  ui["cancel-move"].disabled = selectedTower === null;
  ui["remove-tower"].disabled = selectedTower === null;
  const tower = towerAt(selectedTower);
  const selected = Boolean(tower);
  const cost = tower && tower.rank < 4 && (tower.rank < 3 || tower.branch) ? upgradeCost(tower) : 0;
  ui["target-mode"].hidden = !tower;
  ui["target-mode"].textContent = `Objetivo · ${TARGET_MODES[tower?.mode ?? "first"]}`;
  ["branch-a", "branch-b"].forEach((id, index) => {
    ui[id].hidden = !tower || tower.rank < 3 || Boolean(tower.branch);
    if (tower) ui[id].textContent = BRANCHES[tower.type][index].name;
  });
  const upgrade = ui["upgrade-tower"];
  upgrade.hidden = !level.upgrades;
  upgrade.disabled = !movable || !cost || state.gold < cost;
  upgrade.textContent = tower?.rank === 4 ? "Nivel máximo" : tower?.rank === 3 && !tower.branch ? "Elige una especialización abajo" :
    cost ? `Mejorar a nivel ${tower.rank + 1} · ${cost} oro` : "Mejorar torre";
  if (selected) {
    const title = document.createElement("strong");
    title.textContent = TOWERS[tower.type].name;
    const detail = document.createElement("span");
    detail.textContent = `nivel ${tower.rank}${tower.branch ? " · " + tower.branch.name : ""}`;
    ui["placement-selection"].replaceChildren?.(title, detail);
    if (!ui["placement-selection"].replaceChildren) ui["placement-selection"].textContent = `${title.textContent} · ${detail.textContent}`;
    const pen = ui["tower-menu-icon"].getContext("2d");
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect?.(0, 0, 72, 72);
    pen.scale(72, 72);
    battlefield.tower(pen, { ...tower, x: 0.5, y: 0.5, angle: -Math.PI / 4, disabledTime: 0 });
  }
  ui["remove-tower"].textContent = tower ? `Vender · +${Math.round(tower.invested * SELL_REFUND)} oro` : "Vender torre";
  ui.sites.classList.toggle("moving", selectedTower !== null);
  siteButtons.forEach((button, index) => {
    const occupied = state.towers.has(index);
    const { x, y } = level.sites[index];
    const action = occupied ? (movable ? "Seleccionar torre" : "Torre")
      : selectedTower !== null ? "Mover torre" : "Construir torre";
    button.disabled = ended || (occupied && !movable);
    button.classList.toggle("occupied", occupied);
    button.setAttribute("aria-label", `${action} en columna ${x + 0.5}, fila ${y + 0.5}`);
    if (occupied && movable) {
      button.setAttribute("aria-pressed", String(index === selectedTower));
    } else {
      button.removeAttribute("aria-pressed");
    }
  });
  refreshReserve();
  saveGame();
}

ui["target-mode"].addEventListener("click", () => {
  const tower = towerAt(selectedTower);
  if (!tower || !canMoveTowers()) return;
  const modes = Object.keys(TARGET_MODES);
  tower.mode = modes[(modes.indexOf(tower.mode ?? "first") + 1) % modes.length];
  refreshBoardControls();
});
["branch-a", "branch-b"].forEach((id, index) => ui[id].addEventListener("click", () => {
  const tower = towerAt(selectedTower);
  if (!tower || !canMoveTowers() || tower.rank < 3 || tower.branch) return;
  tower.branch = BRANCHES[tower.type][index];
  tower.stats = { ...TOWERS[tower.type], ...tower.branch };
  refreshBoardControls();
}));

ui["cancel-move"].addEventListener("click", cancelMove);
ui["upgrade-tower"].addEventListener("click", () => {
  const tower = towerAt(selectedTower);
  if (!level.upgrades || !canMoveTowers() || !tower || tower.rank >= 4 || (tower.rank === 3 && !tower.branch)) return;
  const cost = upgradeCost(tower);
  if (state.gold < cost) return;
  state.gold -= cost;
  tower.invested += cost;
  tower.rank++;
  gameAudio.play("upgrade");
  ui.message.textContent = `${TOWERS[tower.type].name} mejorada a nivel ${tower.rank}.`;
  refreshBoardControls();
  refreshInterface();
});
ui["remove-tower"].addEventListener("click", () => {
  if (!canMoveTowers() || selectedTower === null) return;
  clearDrag();
  const cost = towerAt(selectedTower).invested;
  const refund = Math.round(cost * SELL_REFUND);
  takeTower(selectedTower);
  selectedTower = null;
  state.gold += refund;
  gameAudio.play("sell");
  ui.message.textContent = `Torre retirada. Recuperaste ${refund} de oro.`;
  refreshBoardControls();
  refreshInterface();
});

function wrathCost() {
  return Math.round(WRATH.cost * (1 + WRATH.growth) ** Math.max(0, state.waveIndex + 1 - WRATH.from));
}

function wrathUnlocked() {
  return state.waveIndex + 1 >= WRATH.from;
}

function canCastWrath() {
  return state.phase === "running" && !state.paused && wrathUnlocked() && !state.wrath && state.gold >= wrathCost();
}

function castWrath() {
  if (!canCastWrath()) return;
  state.gold -= wrathCost();
  state.wrath = true;
  state.wrathFlash = WRATH_FLASH;
  let slain = 0;
  for (const enemy of state.enemies) {
    if (enemy.health <= 0) continue;
    const killed = enemy.health <= enemy.maxHealth * WRATH.factor;
    if (killed) { enemy.health = 0; slain++; }
    else { enemy.health *= WRATH.factor; enemy.healCap = enemy.health; }
    fx.smite(enemy, killed);
  }
  state.wrathSlain = slain;
  gameAudio.play("wrath");
  ui.message.textContent = `Ira del Rey: ${slain} enemigos aniquilados; el resto de la oleada pierde la mitad de su vida.`;
  refreshInterface();
}

function refreshInterface() {
  const ended = state.phase === "lost";
  const wave = state.currentWave;
  const nextWave = state.nextWave;
  const unresolved = wave.spawns.length - state.spawned + state.enemies.length;
  const maxed = state.health >= RULES.maxHealth;
  ui.gold.textContent = state.gold;
  ui.health.textContent = `${state.health} / ${RULES.maxHealth}`;
  ui.reinforce.disabled = state.phase !== "ready" || maxed || state.gold < reinforcementCost();
  ui.reinforce.textContent = maxed ? "Integridad máxima" : `Reforzar la base (+1) · ${reinforcementCost()} oro`;
  const danger = state.health <= 2 && state.phase !== "lost";
  ui.reinforce.classList.toggle("urgent", danger && !ui.reinforce.disabled);
  ui.health.closest?.(".resource")?.classList.toggle("danger", danger);
  ui.wrath.hidden = !wrathUnlocked();
  ui.wrath.disabled = !canCastWrath();
  ui.wrath.textContent = state.wrath ? "Ira del Rey · ya usada en esta oleada" : `Ira del Rey · ${wrathCost()} oro`;
  ui["wave-number"].textContent = `${state.waveIndex + 1} · Infinito`;
  ui.phase.textContent = {
    ready: state.waveIndex === 0 ? "Prepara la defensa" : "Reorganiza la defensa",
    running: state.paused ? "Partida en pausa" : "Oleada en curso",
    lost: "La base ha caído",
  }[state.phase];
  ui.remaining.textContent = {
    ready: `${unresolved} enemigos por llegar`,
    running: unresolved === 1 ? "1 enemigo restante" : `${unresolved} enemigos restantes`,
    lost: `${state.breaches} ${state.breaches === 1 ? "enemigo llegó" : "enemigos llegaron"} a la base. Perdiste toda la integridad.`,
  }[state.phase];
  ui["best-score"].hidden = false;
  ui["best-score"].textContent = `Oleadas defendidas: ${state.waveIndex} · Récord: ${endlessBest}` +
    (lateGold() > 1 ? ` · Oro por baja +${Math.round((lateGold() - 1) * 100)} %` : "");
  ui["level-tip"].hidden = !level.tip || state.phase !== "ready" || state.waveIndex > 0;
  ui["breach-report"].hidden = state.phase !== "ready" || !state.breachReport;
  ui["breach-report"].textContent = state.breachReport;
  ui["result-breaches"].textContent = ended ? state.breachReport : "";
  ui.lineup.hidden = ended;
  ui.lineup.textContent = state.phase === "ready" ? wave.lineup : `Siguiente oleada · ${nextWave.lineup}`;
  const warning = state.phase === "ready" ? waveWarning(wave) : "";
  ui["wave-warning"].textContent = warning;
  ui["wave-warning"].hidden = !warning;
  ui.blessings.hidden = state.phase !== "ready" || !state.blessingDue;
  for (const key of BLESSING_KEYS) {
    const full = state.blessings[key] >= (BLESSINGS[key].max ?? Infinity);
    ui[`bless-${key}-count`].textContent = full ? `×${blessingCount(key)} · máximo` : state.blessings[key] ? `×${state.blessings[key]}` : "";
    ui[`bless-${key}`].disabled = full;
  }
  refreshMordor();
  ui.start.disabled = state.phase !== "ready" || state.blessingDue || mordorDue();
  ui.pause.disabled = state.phase !== "running";
  ui.speed.disabled = ended;
  ui["result-overlay"].hidden = !ended;
  ui["result-title"].textContent = "La base ha caído";
  ui["result-detail"].textContent = `Oleadas defendidas: ${state.waveIndex} · Récord: ${endlessBest}`;
  ui["result-retry"].textContent = checkpoint ? `Reintentar la oleada ${checkpoint.waveIndex + 1}` : "Reintentar";
  ui["result-new"].hidden = !checkpoint;
  ui.pause.textContent = state.paused ? "Reanudar" : "Pausar";
  ui["start-label"].textContent = state.waveIndex === 0 ? "Enviar oleada" : "Enviar siguiente oleada";
  refreshShop();
  refreshStrategies();
  saveGame();
}

function reinforcementCost() {
  return 80 + 60 * state.reinforcements;
}
ui.wrath.addEventListener("click", castWrath);
const effectsButton = document.getElementById("effects-toggle");
function refreshEffectsButton() {
  effectsButton.textContent = fx.reduced ? "Efectos: reducidos" : "Efectos: completos";
  effectsButton.setAttribute("aria-pressed", String(fx.reduced));
}
effectsButton.addEventListener("click", () => { fx.setReduced(!fx.reduced); refreshEffectsButton(); });
refreshEffectsButton();
ui.reinforce.addEventListener("click", () => {
  if (!canMoveTowers() || state.health >= RULES.maxHealth || state.gold < reinforcementCost()) return;
  state.gold -= reinforcementCost();
  state.health++;
  state.reinforcements++;
  gameAudio.play("reinforce");
  refreshInterface();
  refreshBoardControls();
});

// Nombre y efecto de cada tarjeta salen de BLESSINGS: la pantalla no puede decir otra cosa que lo que ocurre.
for (const key of BLESSING_KEYS) {
  const set = (selector, text) => { const node = ui[`bless-${key}`].querySelector(selector); if (node) node.textContent = text; };
  set("strong", BLESSINGS[key].name);
  set("small", BLESSINGS[key].text(BLESSINGS[key].value) + (BLESSINGS[key].max ? ` (máx. ${BLESSINGS[key].max})` : ""));
}
for (const power of MORDOR_KEYS) ui[`mordor-${power}`].addEventListener("click", () => chooseMordor(power));
for (const key of BLESSING_KEYS) {
  ui[`bless-${key}`].addEventListener("click", () => {
    if (state.phase !== "ready" || !state.blessingDue || state.blessings[key] >= (BLESSINGS[key].max ?? Infinity)) return;
    state.blessings[key]++;
    if (key === "mend") state.health = Math.min(RULES.maxHealth, state.health + BLESSINGS.mend.value);
    state.blessingDue = false;
    gameAudio.play("blessing");
    refreshInterface();
  });
}

ui.start.addEventListener("click", () => {
  if (state.phase !== "ready" || state.blessingDue || mordorDue()) return;
  clearDrag();
  selectedTower = null;
  gameAudio.unlock();
  gameAudio.play("wave", { air: state.currentWave.family === "air",
    wolves: state.currentWave.spawns.filter(spawn => spawn.enemy === "wolf").length >= 6 });
  state.waveBreaches.clear();
  state.breachReport = "";
  state.breachHighlightUntil = 0;
  state.phase = "running";
  for (const tower of state.towers.values()) tower.cooldown = 0;
  ui.message.textContent = "Puedes seguir construyendo durante la oleada.";
  refreshInterface();
  refreshBoardControls();
});

function resetMatch() {
  clearDrag();
  fx.reset();
  state = newGame();
  state.currentWave = endlessWave(0);
  state.nextWave = endlessWave(1);
  strategyConflict = strategyRenaming = strategyConfirm = null;
  preview = null;
  selectedTower = null;
  towerType = "watch";
  ignoreDragClick = false;
  ui.message.textContent = "";
  refreshInterface();
  refreshBoardControls();
}

let resetArmed = 0;
ui.reset.addEventListener("click", () => {
  const progress = state.waveIndex > 0 || state.towers.size > 0;
  if (progress && performance.now() - resetArmed > 3000) {
    resetArmed = performance.now();
    ui.reset.textContent = "¿Seguro? Pulsa otra vez";
    setTimeout(() => { ui.reset.textContent = "Reiniciar partida"; }, 3000);
    return;
  }
  resetArmed = 0;
  ui.reset.textContent = "Reiniciar partida";
  resetMatch();
});
// Tras perder: volver al inicio de la oleada perdida (mismas torres, oro e integridad) o empezar de cero.
ui["result-retry"].addEventListener("click", () => {
  if (!checkpoint) return resetMatch();
  restoreGame(checkpoint);
  ui.message.textContent = `De vuelta al inicio de la oleada ${state.waveIndex + 1}. Reorganiza la defensa.`;
  refreshInterface();
  refreshBoardControls();
});
ui["result-new"].addEventListener("click", () => { clearSave(); resetMatch(); });

document.addEventListener("pointerdown", event => {
  if (selectedTower === null || !event.target?.closest) return;
  if (event.target.closest(".tower-menu, .site, .tower-card, .reserve-slot")) return;
  cancelMove();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") cancelMove();
  if (event.repeat) return;
  const typing = Boolean(event.target?.closest?.("input, textarea")); // Escribiendo un nombre: las letras no son atajos.
  if (!typing && !event.ctrlKey && !event.altKey && !event.metaKey) {
    if (event.key.toLowerCase() === "f") changeSpeed();
    const type = Object.keys(TOWERS)[Number(event.key) - 1];
    if (type) selectTowerType(type);
  }
  if (event.key === " " && state.phase === "running" && !event.target.closest("button, input")) {
    event.preventDefault();
    togglePause();
  }
  if (event.key === "F3") {
    event.preventDefault();
    ui["frame-rate"].hidden = !ui["frame-rate"].hidden;
  }
});

function togglePause() {
  if (state.phase !== "running") return;
  state.paused = !state.paused;
  refreshInterface();
}

function changeSpeed() {
  if (state.phase === "lost") return;
  speedMultiplier = speedMultiplier % 3 + 1;
  ui.speed.textContent = `Velocidad ×${speedMultiplier}`;
}

ui.pause.addEventListener("click", togglePause);
ui.speed.addEventListener("click", changeSpeed);

function pickTarget(tower, stats) {
  const range = towerRange(tower.type, tower.rank, tower.branch);
  let target, best = Infinity;
  for (const enemy of state.enemies) {
    const flying = ENEMIES[enemy.type].flying;
    if (enemy.health <= 0 || (stats.slow && unstoppable(enemy)) || (stats.groundOnly && flying) || (stats.airOnly && !flying)) continue;
    if (Math.hypot(enemy.x - tower.x, enemy.y - tower.y) > range) continue;
    const remaining = enemy.route.length - enemy.distance;
    let priority = remaining;
    if (tower.mode === "last") priority = -remaining;
    if (tower.mode === "weak") priority = enemy.health;
    if (tower.mode === "strong") priority = -enemy.health;
    if (priority < best) { target = enemy; best = priority; }
  }
  return target;
}

// La simulación avanza en segundos, independientemente de la frecuencia de pantalla.
function update(seconds) {
  if (state.wrathFlash > 0) state.wrathFlash = Math.max(0, state.wrathFlash - seconds);
  if (state.paused) return;
  fx.step(seconds);
  if (state.phase !== "running") return;

  const wave = state.currentWave;
  const previousSpawned = state.spawned;
  state.waveTime += seconds;
  while (state.spawned < wave.spawns.length && wave.spawns[state.spawned].time <= state.waveTime) {
    const { enemy, path } = wave.spawns[state.spawned];
    const late = Math.max(0, state.waveIndex - 19) ** 2;
    const strength = ENEMIES[enemy].boss
      ? bossStrength(state.waveIndex) : 1 + state.waveIndex * 0.11 + 0.025 * late;
    const maxHealth = Math.round(ENEMIES[enemy].health * strength);
    const health = state.wrath ? maxHealth * WRATH.factor : maxHealth;
    const route = ENEMIES[enemy].flying ? level.routes[path].flight : level.routes[path];
    state.enemies.push({ type: enemy, route, ...positionAt(route, 0), distance: 0, health, maxHealth,
      ...(state.wrath ? { healCap: health } : {}) });
    if (ENEMIES[enemy].boss) gameAudio.play("boss", { enemy });
    if (enemy === "crow" && state.enemies.filter(unit => unit.type === "crow").length === 1) gameAudio.play("flock", { x: 6 });
    state.spawned++;
  }

  for (const tower of state.towers.values()) {
    if (tower.disabledTime > 0) {
      tower.disabledTime = Math.max(0, tower.disabledTime - seconds);
      if (tower.disabledTime === 0) gameAudio.play("recover", { x: tower.x });
    }
  }
  bossManeuvers(seconds);
  const bells = Array.from(state.towers.values()).filter(tower => TOWERS[tower.type].slow && !tower.disabledTime);
  for (const bell of bells) {
    bell.focus = pickTarget(bell, TOWERS.bell);
    if (bell.focus) {
      fx.bell(bell, towerRange(bell.type, bell.rank, bell.branch));
      gameAudio.play("shot", { type: "bell", x: bell.x, rank: bell.rank, branch: bell.branch ? BRANCHES.bell.indexOf(bell.branch) : null });
    }
  }
  for (const enemy of state.enemies) {
    const definition = ENEMIES[enemy.type];
    if (!definition.fireproof && enemy.burnTime > 0) {
      const duration = Math.min(seconds, enemy.burnTime);
      enemy.health -= enemy.burnDamage * duration;
      enemy.burnTime -= duration;
    }
    if (enemy.health <= 0) continue;
    if (definition.heal) {
      for (const ally of state.enemies) {
        if (ally !== enemy && ally.health > 0 && Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= 1.8) {
          const cap = ally.healCap ?? ally.maxHealth;
          if (ally.health < cap - 1) gameAudio.play("heal", { x: enemy.x }); // Aviso táctico: alguien está recuperando vida.
          ally.health = Math.min(cap, ally.health + definition.heal * seconds);
        }
      }
    }
    let rally = 1;
    if (enemy.chargeTime > 0) { rally += enemy.chargeBonus; enemy.chargeTime = Math.max(0, enemy.chargeTime - seconds); }
    const plan = definition.maneuver;
    if (plan && enemy.rallyPhase === "raise") rally = plan.hover ?? 0; // Casi parado mientras dura el aviso.
    else if (plan && plan.kind !== "rally" && enemy.rallyPhase === "charge") rally *= 1 + plan.bonus;
    let slow = 0;
    for (const bell of bells) {
      if (Math.hypot(enemy.x - bell.x, enemy.y - bell.y) <= towerRange(bell.type, bell.rank, bell.branch)) {
        slow = Math.max(slow, TOWERS.bell.slow + (bell.branch?.slowBonus ?? 0) + (bell.focus === enemy ? 0.04 : 0) + (bell.rank - 1) * 0.04);
      }
    }
    if (unstoppable(enemy)) slow = 0;
    enemy.slowed = slow > 0;
    enemy.distance += definition.speed * rally * (1 - slow) * seconds;
    Object.assign(enemy, positionAt(enemy.route, enemy.distance));
  }
  const escaped = state.enemies.filter(enemy => enemy.health > 0 && enemy.distance >= enemy.route.length);
  state.enemies = state.enemies.filter(enemy => enemy.health <= 0 || enemy.distance < enemy.route.length);
  state.breaches += escaped.length;
  for (const enemy of escaped) {
    const path = enemy.route.path;
    if (!state.waveBreaches.has(path)) state.waveBreaches.set(path, new Map());
    const counts = state.waveBreaches.get(path);
    counts.set(enemy.type, (counts.get(enemy.type) ?? 0) + 1);
    state.health = Math.max(0, state.health - (ENEMIES[enemy.type].livesCost ?? 1));
  }
  if (state.health === 0) {
    finishBreachReport();
    state.phase = "lost";
    gameAudio.play("lost");
    ui.message.textContent = "Reintenta la oleada con otra defensa o empieza una partida nueva.";
    refreshInterface();
    refreshBoardControls();
    return;
  }
  if (escaped.length) gameAudio.play("escape", { count: escaped.length });

  for (const tower of state.towers.values()) {
    const stats = tower.stats ?? TOWERS[tower.type];
    if (stats.slow || tower.disabledTime) continue;
    tower.cooldown = Math.max(0, tower.cooldown - seconds);
    if (tower.cooldown > 0) continue;
    const damage = damageFactor(tower) * stats.damage * (stats.damageScale ?? 1) * (1 + (tower.rank - 1) * 0.32);
    const target = pickTarget(tower, stats);
    if (!target) continue;
    tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
    tower.cooldown = stats.interval * (stats.intervalScale ?? 1) * (1 - (tower.rank - 1) * 0.08) / attackRate();
    const hits = [];
    if (stats.splash) {
      for (const enemy of state.enemies) {
        if ((!stats.groundOnly || !ENEMIES[enemy.type].flying) && Math.hypot(enemy.x - target.x, enemy.y - target.y) <= stats.splash) {
          hits.push([enemy, hitEnemy(enemy, damage, stats.armorPierce)]);
          if (stats.burnDamage && !ENEMIES[enemy.type].fireproof) {
            enemy.burnTime = stats.burnDuration;
            enemy.burnDamage = burnFactor() * stats.burnDamage * (1 + (tower.rank - 1) * 0.32);
          }
        }
      }
    } else {
      hits.push([target, hitEnemy(target, damage, stats.armorPierce)]);
    }
    if (stats.push && !unstoppable(target)) {
      target.distance = Math.max(0, target.distance - stats.push * (1 - (ENEMIES[target.type].pushResist ?? 0)));
      Object.assign(target, positionAt(target.route, target.distance));
    }
    fx.shot(tower, target, stats, hits);
    gameAudio.play("shot", { type: tower.type, x: tower.x, tx: target.x, speed: speedMultiplier, rank: tower.rank,
      branch: tower.branch ? BRANCHES[tower.type].indexOf(tower.branch) : null,
      armored: (ENEMIES[target.type].armor ?? 0) >= 0.5, target: target.type });
  }
  const defeated = state.enemies.filter(enemy => enemy.health <= 0);
  for (const enemy of defeated) {
    fx.death(enemy, ENEMIES[enemy.type].color);
    gameAudio.play(ENEMIES[enemy.type].boss ? "bossDown" : "death", { enemy: enemy.type, x: enemy.x });
    state.gold += Math.round(ENEMIES[enemy.type].reward * (level.rewardScale ?? 1) * goldFactor());
    if (ENEMIES[enemy.type].disable) {
      let closest, best = Infinity;
      for (const tower of state.towers.values()) {
        const distance = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
        if (distance < best) { closest = tower; best = distance; }
      }
      if (closest) {
        closest.disabledTime = ENEMIES[enemy.type].disable;
        gameAudio.play("disable", { x: closest.x });
      }
    }
    if (ENEMIES[enemy.type].boss) {
      state.gold += 75; // Premio fijo: no lo multiplican el botín ni la Riqueza.
      state.blessingDue = true;
    }
  }
  state.enemies = state.enemies.filter(enemy => enemy.health > 0);

  if (state.spawned === wave.spawns.length && state.enemies.length === 0) {
    finishBreachReport();
    state.waveIndex++;
    state.currentWave = state.nextWave;
    state.nextWave = endlessWave(state.waveIndex + 1);
    if (state.waveIndex > endlessBest) {
      endlessBest = state.waveIndex;
      try { localStorage.setItem(recordKey(), String(endlessBest)); } catch { /* Récord en memoria. */ }
    }
    state.phase = "ready";
    state.spawned = 0;
    state.waveTime = 0;
    state.wrath = false;
    kingCheerStart = performance.now();
    gameAudio.play("won", { boss: state.blessingDue });
    const unlock = Object.keys(TOWERS).find(type => UNLOCK_WAVE[type] === state.waveIndex + 1);
    ui.message.textContent = unlock ? `Nueva torre disponible · ${TOWERS[unlock].name}`
      : state.waveIndex + 1 === WRATH.from ? "Poder desbloqueado · Ira del Rey: reduce a la mitad la vida de toda la oleada."
        : "Antes de la siguiente oleada puedes mover torres o construir refuerzos.";
    refreshBoardControls();
    refreshInterface();
  } else if (escaped.length || defeated.length || state.spawned !== previousSpawned) {
    refreshInterface();
  }
}

function hitEnemy(enemy, damage, armorPierce = 0) {
  const armor = ENEMIES[enemy.type].armor ?? 0;
  const dealt = damage * (1 - Math.max(0, armor - armorPierce));
  enemy.health -= dealt;
  return dealt;
}

// El terreno se dibuja una vez y se reutiliza durante la partida.
const terrain = document.createElement("canvas");
terrain.width = canvas.width;
terrain.height = canvas.height;

function paintTerrain() {
  const paths = Object.values(level.routes).map(route => route.points);
  battlefield.terrain(terrain.getContext("2d"), cell, RULES.columns, RULES.rows, paths, level.theme, level.blocked);
}

function setResolution(factor) {
  if (factor === resolution) return;
  resolution = factor;
  canvas.width = Math.round(RULES.columns * 72 * factor);
  canvas.height = Math.round(RULES.rows * 72 * factor);
  terrain.width = canvas.width;
  terrain.height = canvas.height;
  cell = canvas.width / RULES.columns;
  paintTerrain();
}

// Si durante una oleada la media baja de 45 FPS dos tramos seguidos de 3 s, se reduce la resolución.
let slowWindows = 0, windowTime = 0, windowFrames = 0;
function watchFluency(seconds) {
  if (state.phase !== "running" || state.paused || resolution === RESOLUTIONS.at(-1) || !seconds) return;
  windowTime += seconds;
  windowFrames++;
  if (windowTime < 3) return;
  slowWindows = windowFrames / windowTime < 45 ? slowWindows + 1 : 0;
  windowTime = windowFrames = 0;
  if (slowWindows >= 2) {
    setResolution(RESOLUTIONS.at(-1));
    ui.message.textContent = "Se redujo la resolución del tablero para mantener la fluidez.";
  }
}

function loadLevel(id = level.id) {
  clearDrag();
  level = levels.find(item => item.id === id) ?? levels[0];
  endlessBest = readRecord();
  pendingSave = readSave();
  autosave = false;
  checkpoint = null;
  ui["resume-overlay"].hidden = true;
  try { localStorage.setItem(MAP_KEY, level.id); } catch { /* Sin almacenamiento. */ }
  siteButtons = level.sites.map(makeSiteButton);
  ui.sites.replaceChildren(...siteButtons);
  reserveButtons = Array.from({ length: RESERVE_SLOTS }, (_, slot) => makeReserveButton(slot));
  reserveDrawn = [];
  ui.reserve.replaceChildren(...reserveButtons);
  ui["map-title"].textContent = level.name;
  ui["entrance-label"].textContent = level.entranceLabel;
  ui["level-tip"].textContent = level.tip ?? "";
  canvas.setAttribute("aria-label", level.routeLabel);
  paintTerrain();
  resetMatch();
  if (pendingSave) {
    ui["resume-detail"].textContent = `Oleada ${pendingSave.waveIndex + 1} · ${pendingSave.gold} de oro · ` +
      `${pendingSave.towers.length} torres · integridad ${pendingSave.health} / ${RULES.maxHealth}`;
    ui["resume-overlay"].hidden = false;
  } else {
    autosave = true;
    saveGame();
  }
  draw();
}

// Destello, temblor y rótulo de la Ira del Rey.
function drawWrath() {
  const t = 1 - state.wrathFlash / WRATH_FLASH;
  const w = canvas.width, h = canvas.height;
  const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
  const a = t < 0.12 ? 0.75 : 0.75 * (1 - (t - 0.12) / 0.88);
  glow.addColorStop(0, `rgba(255, 246, 210, ${a.toFixed(3)})`);
  glow.addColorStop(0.5, `rgba(255, 200, 90, ${(a * 0.55).toFixed(3)})`);
  glow.addColorStop(1, `rgba(120, 60, 10, ${(a * 0.5).toFixed(3)})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const fade = t < 0.1 ? t / 0.1 : t > 0.7 ? (1 - t) / 0.3 : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = Math.round(cell * 0.95 * (1 + 0.08 * (1 - fade)));
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  ctx.lineWidth = cell * 0.09;
  ctx.strokeStyle = "#3a1d05";
  ctx.strokeText("⚜ IRA DEL REY ⚜", w / 2, h * 0.42);
  ctx.fillStyle = "#ffe08a";
  ctx.fillText("⚜ IRA DEL REY ⚜", w / 2, h * 0.42);
  if (state.wrathSlain) {
    ctx.font = `600 ${Math.round(cell * 0.38)}px Georgia, serif`;
    ctx.lineWidth = cell * 0.06;
    const label = `${state.wrathSlain} ${state.wrathSlain === 1 ? "enemigo aniquilado" : "enemigos aniquilados"}`;
    ctx.strokeText(label, w / 2, h * 0.42 + cell * 0.8);
    ctx.fillStyle = "#fff4d0";
    ctx.fillText(label, w / 2, h * 0.42 + cell * 0.8);
  }
  ctx.restore();
}

function draw() {
  const shake = state.wrathFlash > WRATH_FLASH * 0.6 && !fx.reduced ? cell * 0.09 * (state.wrathFlash / WRATH_FLASH) : 0;
  ctx.save();
  if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.drawImage(terrain, 0, 0);
  ctx.save();
  ctx.scale(cell, cell);
  const clock = performance.now() / 1000;
  battlefield.water(ctx, level.blocked, fx.reduced ? 0 : clock);
  if (state.waveBreaches.size && performance.now() < state.breachHighlightUntil) {
    ctx.save();
    ctx.strokeStyle = "#ffcb78";
    ctx.lineWidth = 0.075;
    for (const [path, counts] of state.waveBreaches) {
      const flights = new Set(Array.from(counts.keys(), type => Boolean(ENEMIES[type].flying)));
      for (const flying of flights) {
        const route = flying ? level.routes[path].flight : level.routes[path];
        ctx.setLineDash(flying ? [0.17, 0.12] : []);
        ctx.beginPath();
        ctx.moveTo(route.segments[0].start.x, route.segments[0].start.y);
        for (const { end } of route.segments) ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  const rangeSite = towerDrag?.active ? (towerDrag.target ?? selectedTower) :
    preview !== null && !siteButtons[preview].disabled ? preview : selectedTower;
  if (rangeSite !== null && !isReserve(rangeSite)) {
    const point = level.sites[rangeSite];
    const tower = towerDrag?.active ? towerAt(towerDrag.origin)
      : state.towers.get(rangeSite) ?? towerAt(selectedTower);
    const type = tower?.type ?? towerType;
    battlefield.coverage(ctx, point, towerRange(type, tower?.rank, tower?.branch), TOWERS[type], level.routes);
  }

  const base = level.base;
  battlefield.gate(ctx, base.x, base.y);
  {
    const cheer = (performance.now() - kingCheerStart) / KING_CHEER_MS;
    const mood = state.phase === "lost" ? "lost" : cheer >= 0 && cheer < 1 ? "cheer" : state.phase === "running" ? "battle" : "idle";
    battlefield.king(ctx, base.x - 0.72, base.y + 0.2, fx.reduced ? 0 : clock, mood, Math.min(1, Math.max(0, cheer)));
  }
  for (const tower of state.towers.values()) battlefield.tower(ctx, tower);
  // Orden: efectos de suelo, enemigos encima, luego proyectiles y números, y al final las barras de vida.
  fx.draw(ctx, "ground");
  for (const enemy of state.enemies) battlefield.enemy(ctx, enemy, ENEMIES[enemy.type], false);
  fx.draw(ctx, "air");
  // Las barras de vida van al final para que ningún proyectil ni explosión las tape.
  for (const enemy of state.enemies) battlefield.healthBar(ctx, enemy, ENEMIES[enemy.type]);
  ctx.restore();
  ctx.restore();
  if (state.wrathFlash > 0) drawWrath();
}

for (const icon of document.querySelectorAll?.("canvas[data-tower]") ?? []) {
  const pen = icon.getContext("2d");
  pen.scale(icon.width, icon.height);
  battlefield.tower(pen, { type: icon.dataset.tower, rank: 1, x: 0.5, y: 0.5, angle: -Math.PI / 4 });
}

// Los iconos de la tienda usan el mismo dibujo que la torre en el mapa.
for (const type of Object.keys(TOWERS)) {
  const holder = ui[`tower-${type}`].querySelector?.(".tower-icon");
  if (!holder) continue;
  const icon = document.createElement("canvas");
  icon.width = icon.height = 96;
  const pen = icon.getContext("2d");
  pen.scale(96, 96);
  battlefield.tower(pen, { type, rank: 1, x: 0.5, y: 0.5, angle: -Math.PI / 4 });
  holder.className = "tower-icon sprite";
  holder.replaceChildren(icon);
}

// ---------- Selector de mapa ----------
let pausedByPicker = false;

function mapCard(item) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "map-card" + (item.id === level.id ? " current" : "");
  const thumb = document.createElement("canvas");
  thumb.width = 360;
  thumb.height = 240;
  const pen = thumb.getContext?.("2d");
  if (pen) {
    battlefield.terrain(pen, thumb.width / RULES.columns, RULES.columns, RULES.rows,
      Object.values(item.routes).map(route => route.points), item.theme, item.blocked);
    pen.save();
    pen.scale(thumb.width / RULES.columns, thumb.width / RULES.columns);
    battlefield.water(pen, item.blocked, 0);
    battlefield.gate(pen, item.base.x, item.base.y);
    pen.restore();
  }
  const record = readRecord(item.id);
  const saved = readSave(item.id);
  const text = document.createElement("span");
  text.className = "map-card-text";
  text.innerHTML = `<strong>${item.name}</strong><em class="map-level map-${item.difficulty === "Fácil" ? "easy" : item.difficulty === "Difícil" ? "hard" : "normal"}">${item.difficulty}</em>` +
    `<small>${item.summary}</small><small class="map-record">Récord: ${record ? record + " oleadas" : "sin jugar"}` +
    (saved ? ` · Partida guardada en la oleada ${saved.waveIndex + 1}` : "") + "</small>";
  card.append(thumb, text);
  card.addEventListener("click", () => chooseMap(item.id));
  return card;
}

function openMapPicker(initial = false) {
  cancelMove();
  ui["map-list"].replaceChildren(...levels.map(mapCard));
  ui["map-picker-close"].hidden = initial;
  ui["map-picker"].hidden = false;
  if (state.phase === "running" && !state.paused) { togglePause(); pausedByPicker = true; }
}

function closeMapPicker() {
  ui["map-picker"].hidden = true;
  if (pausedByPicker && state.phase === "running" && state.paused) togglePause();
  pausedByPicker = false;
}

function chooseMap(id) {
  gameAudio.unlock();
  if (id === level.id && state.phase !== "lost") return closeMapPicker();
  pausedByPicker = false;
  ui["map-picker"].hidden = true;
  loadLevel(id);
}

ui["change-map"].addEventListener("click", () => openMapPicker());
ui["map-picker-close"].addEventListener("click", closeMapPicker);

loadLevel();
openMapPicker(true);
let previousTime = performance.now();
let accumulator = 0;
let sampledTime = 0;
let sampledFrames = 0;
// Describe el combate al audio unas cuatro veces por segundo: fase, jefe, presión, familia de oleada y tropas en el campo.
let sceneTime = -Infinity;
function describeScene(now) {
  if (now - sceneTime < 250) return;
  sceneTime = now;
  const running = state.phase === "running";
  const counts = {};
  let near = 0, close = 0, boss = null;
  if (running) {
    for (const enemy of state.enemies) {
      const entry = counts[enemy.type] ??= [0, 0];
      entry[0]++;
      entry[1] += enemy.x;
      const progress = enemy.distance / enemy.route.length;
      if (progress > 0.6) near++;
      if (progress > 0.85) close++;
      if (ENEMIES[enemy.type].boss) boss = enemy.type;
    }
    for (const entry of Object.values(counts)) entry[1] /= entry[0];
    let watches = 0;
    for (const tower of state.towers.values()) if (tower.type === "watch") watches++;
    counts.watchTowers = watches;
  }
  gameAudio.scene({
    phase: state.phase === "lost" ? "lost" : running ? "battle" : "calm",
    boss, counts, water: level.blocked.length > 0,
    family: running ? state.currentWave.family ?? null : null,
    // Presión alta: varios enemigos pasada la mitad larga del camino, o alguno ya ante el portón.
    pressure: running && (near >= 4 || close >= 1),
  });
}

let devFrameTimes = [];
let devFrameCount = 0;
const step = 1 / 60;
function frame(time) {
  const seconds = Math.max(0, (time - previousTime) / 1000);
  previousTime = time;
  if (devMode && seconds > 0 && ++devFrameCount > 30) {
    devFrameTimes.push(seconds);
    if (devFrameTimes.length > 6000) devFrameTimes.shift();
  }
  watchFluency(seconds);
  describeScene(time);
  accumulator += Math.min(seconds, 0.05) * speedMultiplier;
  while (accumulator >= step) {
    update(step);
    accumulator -= step;
  }
  draw();
  if (!ui["frame-rate"].hidden) {
    sampledTime += seconds;
    sampledFrames++;
    if (sampledTime >= 1) {
      const value = Math.round(sampledFrames / sampledTime);
      ui["frame-rate"].textContent = `${value} FPS · velocidad ×${speedMultiplier}`;
      sampledTime = 0;
      sampledFrames = 0;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// La API solo existe cuando se abre explícitamente con ?dev=1.
const devMode = typeof location !== "undefined" && new URLSearchParams(location.search).get("dev") === "1";
if (devMode) {
  window.__bastion = Object.freeze({
    startLevel(id = "infinito", difficulty = "normal") {
      if (difficulty !== "normal") throw new Error("Solo existe la dificultad normal");
      if (!levels.some(item => item.id === id)) throw new Error(`Nivel desconocido: ${id}`);
      ui["map-picker"].hidden = true;
      loadLevel(id);
      if (pendingSave) chooseResume(false); // En pruebas siempre se empieza una partida nueva.
      devFrameTimes = [];
      devFrameCount = 0;
    },
    setSpeed(n) {
      if (![1, 2, 3].includes(n)) throw new Error("Velocidad inválida");
      speedMultiplier = n;
      ui.speed.textContent = `Velocidad ×${n}`;
    },
    placeTower(type, col, row) {
      const index = level.sites.findIndex(site => site.x === col - 0.5 && site.y === row - 0.5);
      if (!TOWERS[type]) throw new Error(`Torre desconocida: ${type}`);
      if (index < 0) throw new Error(`La casilla ${col},${row} está en el camino o bloqueada`);
      if (state.towers.has(index)) throw new Error(`La casilla ${col},${row} ya tiene torre`);
      if (!available(type)) throw new Error(`${TOWERS[type].name} se desbloquea en la oleada ${UNLOCK_WAVE[type]}`);
      if (state.gold < buildCost(type)) throw new Error(`Faltan ${buildCost(type) - state.gold} de oro`);
      if (!["ready", "running"].includes(state.phase)) throw new Error("La partida terminó");
      selectTowerType(type);
      useSite(index);
      if (!state.towers.has(index)) throw new Error("No se pudo construir la torre");
    },
    skipToWave(n) {
      if (state.phase !== "ready" || !Number.isSafeInteger(n) || n < 1) throw new Error("Oleada inválida");
      state.waveIndex = n - 1;
      state.currentWave = endlessWave(state.waveIndex);
      state.nextWave = endlessWave(state.waveIndex + 1);
      state.spawned = 0;
      state.waveTime = 0;
      refreshInterface();
      refreshBoardControls();
    },
    startWave() { if (state.phase !== "ready" || state.blessingDue || mordorDue()) throw new Error("La partida no está preparada"); ui.start.click(); },
    chooseMordor(power) { if (!chooseMordor(power)) throw new Error("No se puede elegir ese poder de Mordor ahora"); },
    chooseBlessing(key) { if (!state.blessingDue || !BLESSINGS[key]) throw new Error("No hay bendición pendiente"); ui[`bless-${key}`].click(); },
    upgradeTower(col, row) {
      const index = level.sites.findIndex(site => site.x === col - 0.5 && site.y === row - 0.5);
      if (index < 0 || !state.towers.has(index)) throw new Error("No existe la torre");
      selectTower(index);
      const rank = state.towers.get(index).rank;
      ui["upgrade-tower"].click();
      cancelMove();
      if (state.towers.get(index).rank === rank) throw new Error("No se pudo mejorar la torre");
    },
    getSave() { return localStorage.getItem(saveKey()); },
    // Estrategias (espacios 1 y 2). Devuelven { ok, reason?, moved?, sold?, sites? } sin lanzar errores.
    saveStrategy(slot, name) { return saveStrategy(slot - 1, name); },
    applyStrategy(slot) { return applyStrategy(slot - 1); },
    // Cada torre con su clave: «site» es la casilla del tablero o 1000 + casilla de la reserva (reserve: true).
    useReserve(slot) { useReserve(slot - 1); },
    getLayout() {
      return allPlaces().map(([site, tower]) => ({ id: towerId(tower), site, reserve: isReserve(site), col: isReserve(site) ? null : tower.x + 0.5, row: isReserve(site) ? null : tower.y + 0.5, type: tower.type,
        rank: tower.rank, mode: tower.mode ?? "first", invested: tower.invested, branch: tower.branch ? BRANCHES[tower.type].indexOf(tower.branch) : null }));
    },
    renameStrategy(slot, name) { return renameStrategy(slot - 1, name); },
    getStrategies() { return state.strategies.map((strategy, slot) => strategy && { name: strategy.name, label: strategyLabel(slot), places: strategy.places.map(pair => pair.slice()), active: strategyMatches(slot) }); },
    setResolution(factor) {
      if (!RESOLUTIONS.includes(factor)) throw new Error("Resolución inválida");
      setResolution(factor);
    },
    setGold(n) {
      if (!Number.isSafeInteger(n) || n < 0) throw new Error("Oro inválido");
      state.gold = n;
      refreshInterface();
      refreshBoardControls();
    },
    castWrath() {
      if (!canCastWrath()) throw new Error("No se puede usar la Ira del Rey");
      castWrath();
    },
    getState() {
      const elapsed = devFrameTimes.reduce((sum, seconds) => sum + seconds, 0);
      const ordered = devFrameTimes.map(seconds => 1 / seconds).sort((a, b) => a - b);
      return { gold: state.gold, lives: state.health, wave: state.waveIndex + 1, enemiesAlive: state.enemies.length,
        fps: { min: ordered.length ? ordered[0] : null, p1: ordered.length ? ordered[Math.ceil(ordered.length * 0.01) - 1] : null, average: elapsed ? devFrameTimes.length / elapsed : null },
        wrath: { cost: wrathCost(), used: state.wrath }, effects: fx.counts(), result: state.phase, level: level.id,
        resolution, towers: state.towers.size, reserve: state.reserve.size, blessings: { ...state.blessings },
        mordor: { active: mordorActive(), until: state.mordor.until, used: mordorUsed().slice(), due: mordorDue(), line: mordorLine() },
        factors: { gold: goldFactor(), attackRate: attackRate(), burn: burnFactor() } };
    },
  });
}
