"use strict";

// Efectos visuales: proyectiles, impactos, partículas y números de daño.
// No afectan a la simulación: el daño se aplica en game.js al disparar; aquí solo se dibuja.
// Todas las medidas están en casillas (el contexto ya viene escalado por el tamaño de casilla).
const fx = (() => {
  // Color y forma del proyectil de cada torre. Cambia aquí el aspecto de los disparos.
  const STYLE = {
    watch: { kind: "arrow", color: "#f4e3b5", trail: "#ffd98a", flight: 0.13, impact: "#ffe2a0" },
    catapult: { kind: "stone", color: "#b9a487", trail: "#8c7a63", flight: 0.5, arc: 0.45, size: 0.09, impact: "#c9a77a" },
    ballista: { kind: "bolt", color: "#a9ecf2", trail: "#6fd6e3", flight: 0.15, impact: "#c4f6ff" },
    cannon: { kind: "ball", color: "#23282c", trail: "#9a9a96", flight: 0.26, arc: 0.12, size: 0.085, impact: "#ff9a3c", smoke: true },
    oil: { kind: "flask", color: "#ff8a24", trail: "#ffb347", flight: 0.38, arc: 0.4, size: 0.075, impact: "#ff6a12", fire: true },
    trebuchet: { kind: "stone", color: "#9d9180", trail: "#776c5e", flight: 0.85, arc: 0.9, size: 0.15, impact: "#d7b88a" },
    harpoon: { kind: "harpoon", color: "#7fe3d6", trail: "#3fb3a6", flight: 0.2, impact: "#b8fff4" },
    bell: { color: "#c9a9f2" },
  };
  const LIMIT = { projectiles: 260, particles: 700, numbers: 70, puddles: 40, rings: 120 };

  let reduced = false;
  try { reduced = localStorage.getItem("bastion.efectos") === "reducidos"; } catch { /* Sin almacenamiento. */ }

  let projectiles = [];
  let particles = [];
  let numbers = [];
  let puddles = [];
  let rings = [];
  let bolts = [];
  const flashing = new Set();
  const lastPulse = new WeakMap();
  let clock = 0;

  function push(list, item, max) {
    if (list.length >= max) list.shift();
    list.push(item);
  }

  function burst(x, y, color, count, speed, life, size = 0.035, gravity = 0) {
    if (reduced) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      push(particles, { x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life, max: life, size, color, gravity },
        LIMIT.particles);
    }
  }

  function shot(tower, target, stats, hits) {
    const style = STYLE[tower.type];
    if (!style) return;
    push(projectiles, {
      style, type: tower.type, sx: tower.x, sy: tower.y, tx: target.x, ty: target.y, target: stats.splash ? null : target,
      time: 0, flight: style.flight * Math.min(1.6, 0.7 + Math.hypot(target.x - tower.x, target.y - tower.y) / 6),
      radius: stats.splash ?? 0, burn: stats.burnDuration ?? 0, hits,
    }, LIMIT.projectiles);
  }

  function land(p, x, y) {
    const { style } = p;
    for (const [enemy, amount] of p.hits) {
      enemy.flash = 0.12;
      flashing.add(enemy);
      if (!reduced && amount >= 1) push(numbers, { x: enemy.x + (Math.random() - 0.5) * 0.2, y: enemy.y - 0.3, text: String(Math.round(amount)),
        life: 0.7, color: style.impact }, LIMIT.numbers);
    }
    if (p.radius) {
      push(rings, { x, y, radius: p.radius, life: 0.35, max: 0.35, color: style.impact, fill: true }, LIMIT.rings);
      burst(x, y, style.trail, p.type === "trebuchet" ? 26 : 14, p.radius * 2.6, 0.45, 0.045, 1.5);
    } else {
      push(rings, { x, y, radius: 0.22, life: 0.16, max: 0.16, color: style.impact }, LIMIT.rings);
      burst(x, y, style.impact, 5, 1.6, 0.22, 0.025);
    }
    if (style.smoke) {
      burst(x, y, "#ffcf6a", 10, 2.4, 0.25, 0.05);
      burst(x, y, "#5d605f", 8, 0.7, 0.9, 0.09, -0.4);
    }
    if (style.fire) push(puddles, { x, y, radius: p.radius || 0.6, life: Math.min(3, p.burn || 2), max: Math.min(3, p.burn || 2) }, LIMIT.puddles);
  }

  function bell(tower, range) {
    const last = lastPulse.get(tower) ?? -Infinity;
    if (clock - last < 1.1) return;
    lastPulse.set(tower, clock);
    push(rings, { x: tower.x, y: tower.y, radius: range, life: 0.9, max: 0.9, color: STYLE.bell.color, grow: true }, LIMIT.rings);
  }

  // Ira del Rey: rayo dorado desde el cielo sobre cada enemigo; los aniquilados estallan.
  function smite(enemy, killed) {
    const points = [];
    let x = enemy.x + (Math.random() - 0.5) * 1.2;
    const top = -0.6, steps = 9;
    for (let i = 0; i <= steps; i++) {
      const y = top + ((enemy.y - top) * i) / steps;
      const pull = i / steps;
      x = x * (1 - pull) + enemy.x * pull + (i < steps ? (Math.random() - 0.5) * 0.35 : 0);
      points.push(i === steps ? enemy.x : x, y);
    }
    push(bolts, { points, life: 0.6, max: 0.6, delay: Math.random() * 0.25, killed }, 80);
    push(rings, { x: enemy.x, y: enemy.y, radius: killed ? 0.75 : 0.45, life: 0.6, max: 0.6, color: "#ffe08a", fill: killed }, LIMIT.rings);
    burst(enemy.x, enemy.y, killed ? "#fff1b0" : "#ffcf5a", killed ? 26 : 10, killed ? 3.2 : 1.8, 0.7, 0.06, 0.6);
    enemy.flash = 0.5;
    flashing.add(enemy);
  }

  function death(enemy, color) {
    push(rings, { x: enemy.x, y: enemy.y, radius: 0.32, life: 0.3, max: 0.3, color: "#f6e7c8" }, LIMIT.rings);
    burst(enemy.x, enemy.y, color, 12, 1.8, 0.5, 0.045, 1.2);
  }

  function step(dt) {
    clock += dt;
    for (const enemy of flashing) {
      enemy.flash -= dt;
      if (enemy.flash <= 0 || enemy.health <= 0) { enemy.flash = 0; flashing.delete(enemy); }
    }
    projectiles = projectiles.filter(p => {
      p.time += dt;
      if (p.target && p.target.health > 0) { p.tx = p.target.x; p.ty = p.target.y; }
      if (p.time < p.flight) {
        if (!reduced && (p.style.smoke || p.style.fire) && Math.random() < 0.5) {
          const [x, y] = position(p);
          push(particles, { x, y, vx: 0, vy: -0.2, life: 0.35, max: 0.35, size: 0.04, color: p.style.trail, gravity: 0 }, LIMIT.particles);
        }
        return true;
      }
      land(p, p.tx, p.ty);
      return false;
    });
    particles = particles.filter(q => {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += q.gravity * dt;
      q.vx *= 0.96;
      return q.life > 0;
    });
    for (const list of [numbers, rings, puddles]) for (const item of list) item.life -= dt;
    for (const b of bolts) { if (b.delay > 0) b.delay -= dt; else b.life -= dt; }
    bolts = bolts.filter(b => b.life > 0);
    numbers = numbers.filter(n => n.life > 0);
    rings = rings.filter(r => r.life > 0);
    puddles = puddles.filter(r => r.life > 0);
  }

  function position(p) {
    const t = Math.min(1, p.time / p.flight);
    const x = p.sx + (p.tx - p.sx) * t;
    const y = p.sy + (p.ty - p.sy) * t;
    const lift = (p.style.arc ?? 0) * Math.hypot(p.tx - p.sx, p.ty - p.sy) * 0.35 * 4 * t * (1 - t);
    return [x, y - lift, t];
  }

  function drawProjectile(ctx, p) {
    const { style } = p;
    const [x, y, t] = position(p);
    const angle = Math.atan2(p.ty - p.sy, p.tx - p.sx);
    ctx.save();
    if (style.kind === "arrow" || style.kind === "bolt" || style.kind === "harpoon") {
      const length = style.kind === "arrow" ? 0.28 : style.kind === "bolt" ? 0.36 : 0.42;
      if (style.kind === "harpoon") {
        ctx.strokeStyle = "#3a4f4c";
        ctx.lineWidth = 0.018;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = style.trail;
      ctx.lineWidth = style.kind === "arrow" ? 0.03 : 0.045;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(angle) * length * 1.8, y - Math.sin(angle) * length * 1.8);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.kind === "arrow" ? 0.035 : 0.055;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.moveTo(0.09, 0);
      ctx.lineTo(-0.02, -0.06);
      ctx.lineTo(-0.02, 0.06);
      ctx.closePath();
      ctx.fill();
      if (style.kind === "arrow") {
        ctx.fillStyle = "#e05a45";
        ctx.fillRect(-length, -0.04, 0.07, 0.08);
      }
    } else {
      // Sombra en el suelo para que se lea la trayectoria en arco.
      const gx = p.sx + (p.tx - p.sx) * t;
      const gy = p.sy + (p.ty - p.sy) * t;
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(gx, gy + 0.05, style.size, style.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.arc(x, y, style.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = style.kind === "flask" ? "#ffe0a0" : "#00000066";
      ctx.lineWidth = 0.02;
      ctx.stroke();
      if (style.kind === "flask") {
        ctx.fillStyle = "#ffd36b";
        ctx.beginPath();
        ctx.arc(x, y - style.size * 1.2, style.size * 0.45 * (0.8 + Math.random() * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // layer: "ground" (charcos, ondas y partículas, bajo los enemigos), "air" (proyectiles, rayos y números, encima) o todo.
  function draw(ctx, layer = "all") {
    const ground = layer !== "air", air = layer !== "ground";
    ctx.save();
    for (const pool of ground ? puddles : []) {
      const fade = Math.min(1, pool.life / 0.6);
      ctx.globalAlpha = 0.22 * fade;
      ctx.fillStyle = "#1c1410";
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = (0.16 + 0.07 * Math.sin(clock * 18 + pool.x * 7)) * fade;
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius * 0.82, 0, Math.PI * 2);
      ctx.fill();
      if (!reduced) {
        for (let i = 0; i < 4; i++) {
          const a = clock * 3 + i * 1.6 + pool.x;
          ctx.globalAlpha = 0.45 * fade;
          ctx.fillStyle = i % 2 ? "#ffd36b" : "#ff9a3c";
          ctx.beginPath();
          ctx.arc(pool.x + Math.cos(a) * pool.radius * 0.5, pool.y + Math.sin(a * 1.3) * pool.radius * 0.4, 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (const ring of ground ? rings : []) {
      const progress = 1 - ring.life / ring.max;
      const radius = ring.grow ? ring.radius * (0.2 + 0.8 * progress) : ring.radius * (0.35 + 0.65 * progress);
      ctx.globalAlpha = (1 - progress) * (ring.grow ? 0.55 : 0.9);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      if (ring.fill) {
        ctx.fillStyle = ring.color;
        ctx.globalAlpha *= 0.35;
        ctx.fill();
        ctx.globalAlpha /= 0.35;
      }
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.grow ? 0.05 : 0.06;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of air ? projectiles : []) drawProjectile(ctx, p);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const b of air ? bolts : []) {
      if (b.delay > 0) continue;
      const alpha = Math.min(1, b.life / (b.max * 0.6));
      ctx.beginPath();
      ctx.moveTo(b.points[0], b.points[1]);
      for (let i = 2; i < b.points.length; i += 2) ctx.lineTo(b.points[i], b.points[i + 1]);
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = "#ffb43c";
      ctx.lineWidth = b.killed ? 0.2 : 0.14;
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#fffbe6";
      ctx.lineWidth = b.killed ? 0.06 : 0.04;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const q of ground ? particles : []) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.textAlign = "center";
    ctx.font = "700 0.24px system-ui, sans-serif";
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = "#141a18";
    for (const n of air ? numbers : []) {
      ctx.globalAlpha = Math.min(1, n.life / 0.35);
      const y = n.y - (0.7 - n.life) * 0.6;
      ctx.strokeText(n.text, n.x, y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, y);
    }
    ctx.restore();
  }

  function reset() {
    projectiles = [];
    particles = [];
    numbers = [];
    bolts = [];
    puddles = [];
    rings = [];
    flashing.clear();
  }

  function setReduced(value) {
    reduced = Boolean(value);
    if (reduced) { particles = []; numbers = []; }
    try { localStorage.setItem("bastion.efectos", reduced ? "reducidos" : "completos"); } catch { /* Sin almacenamiento. */ }
  }

  function counts() {
    return { projectiles: projectiles.length, particles: particles.length, numbers: numbers.length, puddles: puddles.length, rings: rings.length };
  }

  // Dibuja un proyectil suelto (para la galería) sin tocar los efectos de la partida.
  function preview(ctx, p) {
    drawProjectile(ctx, p);
    if (p.time > 0.85) {
      ctx.save();
      ctx.globalAlpha = (1 - p.time) / 0.15;
      ctx.strokeStyle = p.style.impact;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.arc(p.tx, p.ty, 0.06 + (p.time - 0.85) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  return { STYLE, preview, shot, bell, smite, death, step, draw, reset, setReduced, get reduced() { return reduced; }, counts };
})();
