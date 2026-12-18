"use strict";

// Guía de enemigos y torres: qué hace cada uno y qué torres conviene usar.
// Los números (vida, armadura, daño…) se leen de ENEMIES y TOWERS en game.js; aquí solo va el texto.
const guide = (() => {
  if (new URLSearchParams(location.search).has("gallery")) return null;

  const ENEMY_TIPS = {
    raider: {
      name: "Saqueador",
      traits: "Enemigo básico, sin armadura. Llega en grupos numerosos.",
      best: ["watch", "catapult", "oil"],
      worst: ["trebuchet"],
      tip: "Cualquier torre lo detiene. El daño en área (catapulta, caldero) limpia los grupos grandes.",
    },
    wolf: {
      name: "Lobo",
      traits: "El más rápido del juego y con poca vida. Llega en manada.",
      best: ["bell", "watch", "catapult"],
      worst: ["trebuchet", "cannon"],
      tip: "El campanario los frena para que el resto de torres alcance a dispararles. Las torres lentas fallan su ritmo.",
    },
    guard: {
      name: "Soldado con escudo",
      traits: "Armadura del 55 %: las flechas y piedras normales hacen menos de la mitad de daño.",
      best: ["ballista", "cannon", "oil"],
      worst: ["watch", "catapult"],
      tip: "La ballesta y el cañón perforan casi toda la armadura. La quemadura del caldero ignora la armadura.",
    },
    rider: {
      name: "Jinete",
      traits: "Rápido y con armadura ligera (25 %).",
      best: ["bell", "ballista", "cannon"],
      worst: ["trebuchet"],
      tip: "Frénalo con el campanario y remátalo con ballesta. El cañón además lo empuja hacia atrás.",
    },
    crow: {
      name: "Cuervo",
      traits: "Vuela: ignora el camino y solo lo alcanzan algunas torres.",
      best: ["harpoon", "watch", "ballista"],
      worst: ["catapult", "cannon", "oil", "trebuchet"],
      tip: "Catapulta, cañón, caldero y trabuquete no pueden atacarlo. El campanario sí lo frena.",
    },
    monk: {
      name: "Monje oscuro",
      traits: "Cura poco a poco a los enemigos cercanos. Contra la Ira del Rey no puede curar más allá de lo que dejó el rayo.",
      best: ["ballista", "trebuchet", "watch"],
      worst: [],
      tip: "Mátalo primero: pon una ballesta en modo «Más débil» o «Primero» cerca de donde entran.",
    },
    sapper: {
      name: "Zapador",
      traits: "Al morir inutiliza 5 s la torre más cercana.",
      best: ["trebuchet", "ballista", "catapult"],
      worst: [],
      tip: "Mátalo lejos de tus torres clave: el trabuquete y la ballesta lo alcanzan desde lejos. No amontones todo en un punto.",
    },
    ram: {
      name: "Ariete",
      traits: "Mucha vida, armadura del 25 % e imparable: no le afectan la lentitud del campanario ni el empuje del cañón. Es lento, llegan como mucho 6 por oleada y cada uno quita 1 de integridad.",
      best: ["ballista", "cannon", "trebuchet", "oil"],
      worst: ["watch", "catapult", "bell"],
      tip: "La ballesta y el cañón perforan casi toda su armadura. Como es lento, el trabuquete acierta siempre y el fuego del caldero le dura mucho.",
    },
    dragon: {
      name: "Dragón joven (jefe)",
      traits: `Vuela y es inmune al fuego. Al 40 % del vuelo se queda casi quieto batiendo las alas durante 1,5 s (anillo azul) y después se lanza al doble de velocidad durante 2 s. Quita ${BOSS_LIVES} de integridad si llega.`,
      best: ["harpoon", "ballista", "watch"],
      worst: ["oil", "catapult", "cannon", "trebuchet"],
      tip: "Coloca los arpones de forma que cubran el punto donde se detiene a batir las alas: es cuando más daño recibe. Si los pones junto al portón, pasará por delante lanzado y apenas dispararán. Un campanario en el tramo siguiente acorta lo que avanza. El arpón Cazadragones es la mejor respuesta.",
    },
    giant: {
      name: "Gigante (jefe)",
      traits: `Muchísima vida, lento y con armadura ligera. El empuje del cañón solo lo mueve la mitad. A mitad de camino se afianza durante 1,5 s (anillo de polvo) y después embiste 4 s sin que lo frenen campanas ni cañones. Quita ${BOSS_LIVES} de integridad si llega.`,
      best: ["trebuchet", "cannon", "ballista"],
      worst: ["watch"],
      tip: "Campanas y cañones sirven antes de la mitad del camino: ahí lo retienen bajo fuego. Para el tramo de la embestida necesitas daño puro (trabuquete, ballesta en «Más fuerte», caldero). Si todo tu freno está junto al portón, lo cruzará sin enterarse.",
    },
    commander: {
      name: "Señor de la guerra (jefe)",
      traits: `Armadura del 62 %. Cada cierto tiempo se detiene y alza el estandarte; un instante después, la escolta que tenga cerca carga un 60 % más rápido durante 4 s. El empuje del cañón solo lo mueve la mitad. Quita ${BOSS_LIVES} de integridad si llega.`,
      best: ["ballista", "cannon", "oil"],
      worst: ["watch", "catapult"],
      tip: "Cuando veas el estandarte en alto y el anillo dorado, tienes poco más de un segundo: frena a la escolta con un campanario o elimínala antes de que cargue. A él solo le hacen daño de verdad las torres que perforan armadura.",
    },
  };

  const TOWER_TIPS = {
    watch: { role: "Disparo rápido y barato a tierra y aire.", best: ["raider", "wolf", "crow"], worst: ["guard", "ram", "commander"] },
    catapult: { role: "Piedras con daño en área, solo a tierra.", best: ["raider", "wolf"], worst: ["crow", "guard", "ram"] },
    ballista: { role: "Virotes potentes que perforan el 70 % de la armadura. Tierra y aire.", best: ["guard", "ram", "commander", "monk"], worst: [] },
    bell: { role: "No hace daño: frena a todos los enemigos en su alcance, también a los voladores.", best: ["wolf", "rider", "giant"], worst: ["ram"] },
    cannon: { role: "Gran daño, perfora armadura y empuja hacia atrás. Solo a tierra.", best: ["guard", "ram", "rider", "commander"], worst: ["crow", "dragon"] },
    oil: { role: "Fuego en área que sigue quemando e ignora la armadura. Corto alcance, solo a tierra.", best: ["guard", "ram", "raider"], worst: ["dragon", "crow"] },
    trebuchet: { role: "Alcance enorme y daño altísimo en área, pero muy lento. Solo a tierra.", best: ["giant", "ram", "sapper"], worst: ["wolf", "crow", "dragon"] },
    harpoon: { role: "Solo ataca a voladores, con mucho daño.", best: ["crow", "dragon"], worst: ["raider", "guard", "ram"] },
  };

  const button = document.getElementById("guide-toggle");
  const dialog = document.getElementById("guide");
  if (!button || !dialog) return null;
  const list = dialog.querySelector(".guide-list");
  const tabs = dialog.querySelectorAll("[data-guide-tab]");
  let pausedByGuide = false;
  let current = "enemies";

  const towerName = type => TOWERS[type].name;
  const enemyName = type => ENEMY_TIPS[type].name;
  const percent = value => `${Math.round(value * 100)} %`;

  function chips(types, nameOf, kind) {
    if (!types.length) return "";
    return types.map(type => `<span class="chip ${kind}">${nameOf(type)}</span>`).join("");
  }

  function icon(draw) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 112;
    canvas.className = "guide-icon";
    const pen = canvas.getContext("2d");
    pen.scale(112, 112);
    pen.translate(0.5, 0.52);
    draw(pen);
    return canvas;
  }

  function enemyCard(type) {
    const stats = ENEMIES[type];
    const tips = ENEMY_TIPS[type];
    const facts = [`Vida base ${stats.health}`, `Velocidad ${stats.speed}`];
    if (stats.armor) facts.push(`Armadura ${percent(stats.armor)}`);
    if (stats.flying) facts.push("Volador");
    if (stats.boss) facts.push("Jefe");
    const card = document.createElement("article");
    card.className = "guide-card";
    card.innerHTML = `
      <div class="guide-body">
        <h4>${tips.name}</h4>
        <p class="guide-facts">${facts.join(" · ")}</p>
        <p>${tips.traits}</p>
        <p class="guide-row"><b>Mejores torres:</b> ${chips(tips.best, towerName, "good")}</p>
        ${tips.worst.length ? `<p class="guide-row"><b>Poco eficaces:</b> ${chips(tips.worst, towerName, "bad")}</p>` : ""}
        <p class="guide-tip">${tips.tip}</p>
      </div>`;
    const scale = stats.boss ? 1 : type === "ram" ? 1.15 : 1.7;
    card.prepend(icon(pen => {
      pen.scale(scale, scale);
      battlefield.enemy(pen, { type, x: 0, y: 0, health: 1, maxHealth: 1, distance: 0.3, facing: 0 }, stats);
    }));
    return card;
  }

  function towerCard(type) {
    const stats = TOWERS[type];
    const tips = TOWER_TIPS[type];
    const facts = [`Coste base ${stats.cost}`, `Alcance ${stats.range}`];
    if (stats.damage) facts.push(`Daño ${stats.damage} cada ${stats.interval} s`);
    if (stats.armorPierce) facts.push(`Perfora ${percent(stats.armorPierce)}`);
    facts.push(stats.airOnly ? "Solo aire" : stats.groundOnly ? "Solo tierra" : "Tierra y aire");
    facts.push(`Desde la oleada ${UNLOCK_WAVE[type]}`);
    const card = document.createElement("article");
    card.className = "guide-card";
    card.innerHTML = `
      <div class="guide-body">
        <h4>${stats.name}</h4>
        <p class="guide-facts">${facts.join(" · ")}</p>
        <p>${tips.role}</p>
        <p class="guide-row"><b>Fuerte contra:</b> ${chips(tips.best, enemyName, "good")}</p>
        ${tips.worst.length ? `<p class="guide-row"><b>Débil contra:</b> ${chips(tips.worst, enemyName, "bad")}</p>` : ""}
        <p class="guide-tip">Especializaciones: ${BRANCHES[type].map(branch => branch.name).join(" o ")}.</p>
      </div>`;
    card.prepend(icon(pen => {
      pen.scale(0.85, 0.85);
      battlefield.tower(pen, { type, rank: 1, x: 0, y: 0, angle: -0.6 });
    }));
    return card;
  }

  // Bendiciones: los textos de efecto salen de BLESSINGS y MORDOR (game.js), los mismos valores que aplica el juego.
  function plainCard(title, facts, paragraphs) {
    const card = document.createElement("article");
    card.className = "guide-card";
    card.innerHTML = `
      <div class="guide-body">
        <h4>${title}</h4>
        <p class="guide-facts effect">${facts}</p>
        ${paragraphs.map(text => `<p>${text}</p>`).join("")}
      </div>`;
    return card;
  }

  function blessingCard(key) {
    const info = BLESSINGS[key];
    const limit = info.max ? `Cuenta hasta ${info.max} veces (máximo ${key === "range" ? "+" + String(info.value * info.max).replace(".", ",") : "+" + percent(info.value * info.max)})` : key === "mend" ? "Efecto inmediato" : "Se acumula sin tope";
    return plainCard(info.name, `${info.text(info.value)} · ${limit}`, [info.tip]);
  }

  function mordorCard() {
    const powers = Object.values(MORDOR.powers).map(power => `<b>${power.name}:</b> ${power.text(power.value)}.`);
    return plainCard(`${MORDOR.name} (bendición temporal)`,
      `Desde la preparación de la oleada ${MORDOR.from} · una elección cada ${MORDOR.every} oleadas · dura ${MORDOR.duration} oleadas`,
      [...powers, "Eliges el orden. Cada poder solo puede usarse una vez por ciclo de tres elecciones; después vuelven los tres. " +
        "Se suma a las bendiciones del Rey, vale también para las torres que construyas o mejores mientras dura y se conserva al recargar o reintentar la oleada."]);
  }

  function blessingCards() {
    const intro = plainCard("Bendiciones del Rey", "Una por cada jefe derrotado · duran toda la partida",
      ["Las especializadas (catapultas, campanarios) dan más a su torre que las generales a todas. Las que tienen máximo dejan de ofrecerse al alcanzarlo."]);
    return [intro, ...Object.keys(BLESSINGS).map(blessingCard), mordorCard()];
  }

  function render() {
    list.replaceChildren(...(current === "enemies" ? Object.keys(ENEMIES).map(enemyCard)
      : current === "towers" ? Object.keys(TOWERS).map(towerCard) : blessingCards()));
    for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.guideTab === current));
  }

  function open(tab = current) {
    current = tab;
    render();
    dialog.hidden = false;
    button.setAttribute("aria-expanded", "true");
    // Si hay una oleada en curso, se pausa mientras lees y se reanuda al cerrar.
    if (state.phase === "running" && !state.paused) { togglePause(); pausedByGuide = true; }
    dialog.querySelector(".guide-close").focus();
  }

  function close() {
    if (dialog.hidden) return;
    dialog.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (pausedByGuide && state.phase === "running" && state.paused) togglePause();
    pausedByGuide = false;
    button.focus();
  }

  button.addEventListener("click", () => (dialog.hidden ? open() : close()));
  dialog.querySelector(".guide-close").addEventListener("click", close);
  dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
  for (const tab of tabs) tab.addEventListener("click", () => { current = tab.dataset.guideTab; render(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !dialog.hidden) close();
    if ((event.key === "g" || event.key === "G") && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !event.target.closest?.("input, textarea")) dialog.hidden ? open() : close();
  });

  return { open, close, ENEMY_TIPS, TOWER_TIPS };
})();
