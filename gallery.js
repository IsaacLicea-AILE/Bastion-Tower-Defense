"use strict";

// Galería de arte: abre index.html?gallery=1 para revisar torres, enemigos y proyectiles sin jugar.
(() => {
  if (typeof location === "undefined" || new URLSearchParams(location.search).get("gallery") !== "1") return;
  const page = document.createElement("div");
  page.className = "gallery";
  page.innerHTML = "<h2>Galería de Bastión</h2><p>Torres en nivel 1 y 4, enemigos caminando y el proyectil de cada torre. Cierra con Esc o el botón.</p>";
  const close = document.createElement("button");
  close.textContent = "Cerrar galería";
  close.addEventListener("click", () => page.remove());
  document.addEventListener("keydown", event => { if (event.key === "Escape") page.remove(); });
  page.prepend(close);
  const animated = [];

  function section(title) {
    const heading = document.createElement("h3");
    heading.textContent = title;
    const grid = document.createElement("div");
    grid.className = "gallery-grid";
    page.append(heading, grid);
    return grid;
  }
  function card(grid, label, size, paint) {
    const item = document.createElement("figure");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size * 2;
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    item.append(canvas, caption);
    grid.append(item);
    const ctx = canvas.getContext("2d");
    const draw = t => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#4e413e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(canvas.width, canvas.height);
      paint(ctx, t);
    };
    animated.push(draw);
  }

  const towers = section("Torres");
  for (const [type, tower] of Object.entries(TOWERS)) {
    for (const rank of [1, 4]) {
      card(towers, `${tower.name} · nivel ${rank}`, 120, (ctx, t) => {
        ctx.translate(0.5, 0.5);
        ctx.scale(0.85, 0.85);
        battlefield.tower(ctx, { type, rank, x: 0, y: 0, angle: Math.sin(t * 0.6) * 1.2 - 0.6, focus: true });
      });
    }
  }

  const unit_scale = type => (["ram", "rider"].includes(type) ? 0.62 : 0.9);
  const enemies = section("Enemigos");
  for (const [type, stats] of Object.entries(ENEMIES)) {
    const scale = stats.boss ? 0.62 : unit_scale(type);
    const units = [0, Math.PI / 2].map((facing, index) => ({ type, health: 0.7, maxHealth: 1, distance: 0, x: (index ? 0.72 : 0.3) / scale, y: 0.55 / scale, facing }));
    card(enemies, stats.label, 150, (ctx, t) => {
      ctx.scale(scale, scale);
      for (const unit of units) {
        unit.distance = t * stats.speed;
        battlefield.enemy(ctx, unit, stats);
      }
    });
  }

  const shots = section("Proyectiles e impactos");
  for (const [type, style] of Object.entries(fx.STYLE)) {
    if (!style.kind) continue;
    card(shots, `${TOWERS[type].name} · ${style.kind}`, 120, (ctx, t) => {
      const phase = (t % 1.2) / 1.2;
      const fake = { style, type, sx: 0.15, sy: 0.75, tx: 0.85, ty: 0.3, time: phase, flight: 1, target: null };
      fx.preview(ctx, fake);
    });
  }

  document.body.append(page);
  const start = performance.now();
  (function loop(time) {
    if (!page.isConnected) return;
    const t = (time - start) / 1000;
    for (const draw of animated) draw(t);
    requestAnimationFrame(loop);
  })(start);
})();
