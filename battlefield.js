"use strict";

const battlefield = (() => {
  function circle(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function terrain(ctx, cellSize, columns, rows, routes, theme, blocked = []) {
    ctx.save();
    ctx.scale(cellSize, cellSize);
    const forest = theme === "forest";
    const ground = ctx.createLinearGradient(0, 0, columns, rows);
    const colors = {
      valley: ["#355542", "#2c493d", "#172f2a"],
      forest: ["#264847", "#203b43", "#152730"],
      river: ["#3b5447", "#344e46", "#1a3033"],
      mountain: ["#505b59", "#444f50", "#273739"],
      castle: ["#614a46", "#4e413e", "#2d3035"],
    }[theme];
    colors.forEach((color, index) => ground.addColorStop(index * 0.5, color));
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, columns, rows);

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const variation = (column * 17 + row * 23 + column * row) % 5;
        ctx.fillStyle = variation < 2 ? "#111c1866" : "#75966514";
        ctx.fillRect(column, row, 1, 1);
        ctx.strokeStyle = "#a4b59c25";
        ctx.lineWidth = 0.012;
        ctx.strokeRect(column, row, 1, 1);
        for (let fleck = 0; fleck < 8; fleck++) {
          const x = column + ((column * 29 + row * 17 + fleck * 37) % 95 + 3) / 100;
          const y = row + ((column * 13 + row * 29 + fleck * 57) % 95 + 3) / 100;
          circle(ctx, x, y, fleck % 3 === 0 ? 0.024 : 0.011, fleck % 2 ? "#91aa6570" : "#101f1b99");
        }
      }
    }

    drawWater(ctx, blocked);

    ctx.beginPath();
    for (const route of routes) {
      ctx.moveTo(route[0].x, route[0].y);
      for (const point of route.slice(1)) ctx.lineTo(point.x, point.y);
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const [width, color] of [[0.98, "#152c24"], [0.88, "#6b6149"], [0.74, "#a18a64"], [0.61, "#b39a71"]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.setLineDash([0.02, 0.13]);
    ctx.strokeStyle = "#69593d60";
    ctx.lineWidth = 0.055;
    ctx.stroke();
    ctx.setLineDash([]);

    if (theme === "river") {
      ctx.fillStyle = "#694d32";
      ctx.fillRect(5.94, 3.08, 1.12, 0.84);
      ctx.fillStyle = "#a38153";
      for (let plank = 0; plank < 8; plank++) ctx.fillRect(5.98 + plank * 0.14, 3.16, 0.115, 0.68);
      ctx.fillStyle = "#d7b386";
      ctx.fillRect(5.90, 3.10, 1.20, 0.06);
      ctx.fillRect(5.90, 3.84, 1.20, 0.06);
    }

    const greenery = theme === "river" ? [[.23,.25],[1.9,3.8],[3.6,.38],[2.7,7.67],[5.65,6.2],[8.7,.7],[11.3,6.55]] : forest
      ? [[.23,.25],[2.83,.31],[4.51,.31],[7.33,.56],[8.08,.47],[11.6,.36],[.23,3.42],[.51,3.68],
        [1.61,4.27],[3.03,3.62],[5.85,4.63],[7.37,4.63],[.33,7.62],[3.82,7.52],[8.52,7.65],[11.59,6.83]]
      : [[.25,.32],[2.96,.34],[5.88,1.28],[6.75,1.85],[11.7,.32],[.27,5.23],
        [1.4,7.61],[4.68,7.74],[7.58,7.6],[9.78,6.69],[11.57,5.86],[11.6,4.45]];
    for (const [x, y] of greenery) {
      if (theme === "mountain" || theme === "castle") break;
      circle(ctx, x + 0.07, y + 0.08, 0.23, "#14271f");
      circle(ctx, x, y, 0.21, forest ? "#244747" : "#294736");
      circle(ctx, x - 0.055, y - 0.048, 0.13, forest ? "#447065" : "#496a47");
      circle(ctx, x - 0.115, y - 0.092, 0.048, "#6a8651");
    }
    ctx.restore();
  }

  // Agua: las casillas bloqueadas vecinas se funden en estanques con orilla, reflejos, ondas y nenúfares.
  function drawWater(ctx, blocked) {
    const wet = new Set(blocked.map(([column, row]) => `${column},${row}`));
    const has = (column, row) => wet.has(`${column},${row}`);
    const outline = (column, row, grow) => {
      const up = has(column, row - 1), down = has(column, row + 1), left = has(column - 1, row), right = has(column + 1, row);
      const r = 0.3 + grow;
      const x = column - 1 - (left ? 0 : grow), y = row - 1 - (up ? 0 : grow);
      const w = 1 + (left ? 0 : grow) + (right ? 0 : grow), h = 1 + (up ? 0 : grow) + (down ? 0 : grow);
      const radii = [up || left ? 0 : r, up || right ? 0 : r, down || right ? 0 : r, down || left ? 0 : r];
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, radii); else ctx.rect(x, y, w, h);
    };
    // Orilla: tierra oscura húmeda y un borde de arena clara.
    for (const [grow, color] of [[0.09, "#141d18"], [0.055, "#8c8263"], [0.02, "#c9bc8f"]]) {
      ctx.fillStyle = color;
      for (const [column, row] of blocked) { outline(column, row, grow); ctx.fill(); }
    }
    // Un solo degradado para todo el tablero: las casillas vecinas no muestran costura.
    const depth = ctx.createLinearGradient(0, 0, 12, 8);
    depth.addColorStop(0, "#3f8fb3");
    depth.addColorStop(1, "#286a96");
    ctx.fillStyle = depth;
    for (const [column, row] of blocked) {
      outline(column, row, -0.035);
      ctx.fill();
      if (has(column + 1, row)) ctx.fillRect(column - 0.06, row - 0.965, 0.12, 0.93);
      if (has(column, row + 1)) ctx.fillRect(column - 0.965, row - 0.06, 0.93, 0.12);
    }
    ctx.lineCap = "round";
    for (const [column, row] of blocked) {
      const seed = column * 31 + row * 17;
      // Zona profunda y reflejo del cielo.
      ctx.fillStyle = "#163f6340";
      ctx.beginPath(); ctx.ellipse(column - 0.45, row - 0.42, 0.3, 0.2, 0.3, 0, Math.PI * 2); ctx.fill();
      // Nenúfar con flor en algunas casillas.
      if (seed % 3 === 0) {
        const x = column - 0.7 + (seed % 40) / 100, y = row - 0.3 - (seed % 30) / 100;
        ctx.fillStyle = "#1c3f2c";
        ctx.beginPath(); ctx.arc(x + 0.01, y + 0.012, 0.085, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#4f9a52";
        ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 0.08, 0.5, Math.PI * 2 + 0.05); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#2f6e3a"; ctx.lineWidth = 0.012;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.06, y - 0.03); ctx.stroke();
        if (seed % 2 === 0) { circle(ctx, x - 0.02, y - 0.01, 0.028, "#f6d7e6"); circle(ctx, x - 0.02, y - 0.01, 0.012, "#f2c14e"); }
      }
      // Juncos en la orilla de algunas casillas.
      if (seed % 4 === 1 && !has(column, row + 1)) {
        for (let i = 0; i < 3; i++) {
          const x = column - 0.3 + i * 0.07, top = row - 0.2 - i % 2 * 0.06;
          ctx.strokeStyle = "#5c7a3a"; ctx.lineWidth = 0.02;
          ctx.beginPath(); ctx.moveTo(x, row - 0.03); ctx.quadraticCurveTo(x + 0.02, row - 0.12, x + 0.01, top); ctx.stroke();
          ctx.strokeStyle = "#6b4a2b"; ctx.lineWidth = 0.035;
          ctx.beginPath(); ctx.moveTo(x + 0.01, top); ctx.lineTo(x + 0.012, top + 0.06); ctx.stroke();
        }
      }
    }
  }

  // Ondas y destellos animados sobre el agua; se dibujan en cada fotograma encima del terreno.
  function water(ctx, blocked, time = 0) {
    ctx.save();
    ctx.lineCap = "round";
    for (const [column, row] of blocked) {
      const seed = column * 31 + row * 17;
      for (let i = 0; i < 4; i++) {
        // Cada onda deriva despacio hacia la derecha, sube y baja, y se desvanece al entrar y salir.
        const speed = 0.05 + ((seed + i * 7) % 5) / 100;
        const travel = (((seed * (i + 3) * 7) % 100) / 100 + time * speed) % 1;
        const x = column - 0.93 + travel * 0.58; // La onda nunca sale de su casilla (sin recorte, que es caro).
        const y = row - 0.84 + ((seed * (i + 5) * 11) % 66) / 100 + Math.sin(time * 0.9 + seed + i * 1.7) * 0.018;
        const w = 0.09 + ((seed + i * 13) % 7) / 100;
        const fade = Math.sin(travel * Math.PI);
        ctx.strokeStyle = `rgba(${i % 2 ? "217, 243, 255" : "169, 220, 240"}, ${(0.6 * fade).toFixed(3)})`;
        ctx.lineWidth = 0.022;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w / 2, y - 0.045, x + w, y);
        ctx.quadraticCurveTo(x + w * 1.5, y + 0.045, x + w * 2, y);
        ctx.stroke();
      }
      // Destellos del sol que parpadean.
      for (let i = 0; i < 3; i++) {
        const twinkle = Math.max(0, Math.sin(time * (1.3 + i * 0.4) + seed * (i + 1)));
        if (twinkle < 0.05) continue;
        const x = column - 0.82 + ((seed * (i + 2) * 13) % 64) / 100, y = row - 0.82 + ((seed * (i + 4) * 5) % 64) / 100;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.85 * twinkle).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, 0.012 + 0.01 * twinkle, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // El rey, de pie junto al castillo. mood: "idle", "battle" (atento), "cheer" (celebra) o "lost" (abatido).
  // cheer va de 0 a 1 a lo largo de la celebración.
  function king(ctx, x, y, time = 0, mood = "idle", cheer = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.9, 0.9);
    const celebrating = mood === "cheer";
    const jump = celebrating ? Math.abs(Math.sin(cheer * Math.PI * 5)) * 0.16 * (1 - cheer * 0.4) : 0;
    const breathe = Math.sin(time * 2.2) * 0.008;
    const sway = Math.sin(time * 1.6) * 0.03;
    const lost = mood === "lost";
    // Confeti durante la celebración.
    if (celebrating) {
      const colors = ["#f2c14e", "#c2443a", "#4f9a52", "#3f8fb3", "#f6d7e6"];
      for (let i = 0; i < 16; i++) {
        const angle = -Math.PI / 2 + (i - 7.5) * 0.19;
        const speed = 0.9 + (i % 4) * 0.22;
        const px = Math.cos(angle) * speed * cheer * 0.9;
        const py = -0.45 + Math.sin(angle) * speed * cheer * 0.9 + 1.5 * cheer * cheer;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(cheer * 9 + i);
        ctx.globalAlpha = Math.max(0, 1 - cheer * 1.05);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(-0.03, -0.018, 0.06, 0.036);
        ctx.restore();
      }
    }
    ctx.fillStyle = "#0b100e70";
    ctx.beginPath(); ctx.ellipse(0, 0.3, 0.2 - jump * 0.3, 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -jump + (lost ? 0.05 : 0));
    // Capa.
    shape(ctx, "#a8322c", () => { ctx.moveTo(-0.15, -0.14); ctx.quadraticCurveTo(-0.27 + sway, 0.1, -0.22 + sway * 1.5, 0.3); ctx.lineTo(0.22 + sway * 1.5, 0.3); ctx.quadraticCurveTo(0.27 + sway, 0.1, 0.15, -0.14); ctx.closePath(); }, OUT, 0.022);
    // Piernas y botas.
    box(ctx, -0.085, 0.16, 0.07, 0.13, "#3a2f2a", OUT, 0.016);
    box(ctx, 0.015, 0.16, 0.07, 0.13, "#3a2f2a", OUT, 0.016);
    // Túnica con cinturón y ribete de armiño.
    shape(ctx, "#3b4fa0", () => { ctx.moveTo(-0.13, -0.15 + breathe); ctx.lineTo(0.13, -0.15 + breathe); ctx.lineTo(0.15, 0.2); ctx.lineTo(-0.15, 0.2); ctx.closePath(); }, OUT, 0.022);
    box(ctx, -0.15, 0.17, 0.3, 0.045, "#f4efe2", OUT, 0.012);
    box(ctx, -0.14, 0.02, 0.28, 0.035, "#d9b45a", OUT, 0.012);
    box(ctx, -0.16, -0.17 + breathe, 0.32, 0.055, "#f4efe2", OUT, 0.012);
    for (const dot of [-0.1, 0, 0.1]) disc(ctx, dot, -0.142 + breathe, 0.01, "#1b1714", null);
    // Brazos: en reposo sostiene el cetro; al celebrar los levanta; abatido, caen.
    // Ángulo del brazo: 0 cuelga, valores negativos lo levantan hacia fuera (−π apunta al cielo).
    const wave = Math.sin(cheer * Math.PI * 10) * 0.3;
    const rightArm = celebrating ? -2.55 - wave : lost ? -0.12 : mood === "battle" ? -2.2 : -2.75 + Math.sin(time * 1.1) * 0.08;
    const leftArm = celebrating ? -2.55 + wave : lost ? -0.12 : 0.3;
    const arm = (side, angle) => {
      ctx.save();
      ctx.translate(side * 0.14, -0.1 + breathe);
      ctx.rotate(side * angle);
      if (side > 0) { // Cetro en la mano derecha: la bola queda en el extremo alejado del cuerpo.
        line(ctx, 0, 0.1, 0, 0.44, "#d9b45a", 0.03);
        disc(ctx, 0, 0.46, 0.042, "#c2443a", OUT, 0.012);
        disc(ctx, -0.012, 0.448, 0.012, "#ffd9d2", null);
      }
      box(ctx, -0.035, 0, 0.07, 0.19, "#3b4fa0", OUT, 0.016);
      disc(ctx, 0, 0.2, 0.035, "#e9c39a", OUT, 0.012);
      ctx.restore();
    };
    arm(-1, leftArm);
    arm(1, rightArm);
    // Cabeza, barba y corona.
    const headY = -0.27 + breathe + (lost ? 0.03 : 0);
    disc(ctx, 0, headY, 0.095, "#e9c39a", OUT, 0.02);
    shape(ctx, "#e8e4da", () => { ctx.moveTo(-0.09, headY + 0.01); ctx.quadraticCurveTo(0, headY + 0.2, 0.09, headY + 0.01); ctx.quadraticCurveTo(0, headY + 0.07, -0.09, headY + 0.01); }, OUT, 0.014);
    const blink = Math.sin(time * 0.9) > 0.985;
    for (const eye of [-0.035, 0.035]) {
      if (celebrating) line(ctx, eye - 0.016, headY - 0.012, eye + 0.016, headY - 0.012, OUT, 0.014);
      else if (blink) line(ctx, eye - 0.012, headY - 0.01, eye + 0.012, headY - 0.01, OUT, 0.01);
      else disc(ctx, eye, headY - 0.01 + (lost ? 0.012 : 0), 0.012, OUT, null);
    }
    if (celebrating) shape(ctx, "#7a2a22", () => ctx.arc(0, headY + 0.035, 0.03, 0, Math.PI), OUT, 0.01);
    const crownY = headY - 0.085 - (celebrating ? jump * 0.35 : 0);
    poly(ctx, [-0.085, crownY, -0.095, crownY - 0.09, -0.045, crownY - 0.045, 0, crownY - 0.11, 0.045, crownY - 0.045, 0.095, crownY - 0.09, 0.085, crownY], "#f2c14e", OUT, 0.016);
    disc(ctx, 0, crownY - 0.03, 0.014, "#c2443a", null);
    disc(ctx, -0.05, crownY - 0.022, 0.009, "#3f8fb3", null);
    disc(ctx, 0.05, crownY - 0.022, 0.009, "#3f8fb3", null);
    ctx.restore();
  }

  // Castillo visto de frente: dos torreones con tejado, muralla almenada, torre del homenaje con estandarte y portón con rastrillo.
  function gate(ctx, x, y) {
    ctx.save();
    ctx.translate(x - 0.09, y + 0.02);
    ctx.scale(1.18, 1.18);
    const STONE = "#a9a394", STONE_DARK = "#7f7a6e", STONE_LIGHT = "#c9c3b2", ROOF = "#a8402f", ROOF_DARK = "#7c2c22";
    ctx.fillStyle = "#0b100e88";
    ctx.beginPath(); ctx.ellipse(0, 0.44, 0.52, 0.09, 0, 0, Math.PI * 2); ctx.fill();
    const battlements = (left, top, width, count, height, fill) => {
      const step = width / (count * 2 - 1);
      for (let i = 0; i < count; i++) box(ctx, left + i * step * 2, top - height, step, height + 0.01, fill, OUT, 0.016);
    };
    const bricks = (left, top, width, height) => {
      ctx.strokeStyle = "#5d584e70"; ctx.lineWidth = 0.008;
      for (let row = 1; row * 0.075 < height; row++) {
        const yy = top + row * 0.075;
        ctx.beginPath(); ctx.moveTo(left + 0.01, yy); ctx.lineTo(left + width - 0.01, yy); ctx.stroke();
        for (let xx = left + (row % 2 ? 0.05 : 0.1); xx < left + width - 0.02; xx += 0.1) {
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy - 0.075); ctx.stroke();
        }
      }
    };
    // Torre del homenaje, detrás de la muralla.
    box(ctx, -0.15, -0.4, 0.3, 0.34, STONE_DARK, OUT, 0.02);
    bricks(-0.15, -0.4, 0.3, 0.34);
    battlements(-0.17, -0.4, 0.34, 3, 0.06, STONE_DARK);
    box(ctx, -0.025, -0.3, 0.05, 0.1, "#1c1a17", null);
    line(ctx, 0, -0.46, 0, -0.68, "#4a3a28", 0.022);
    poly(ctx, [0.01, -0.68, 0.2, -0.635, 0.13, -0.6, 0.2, -0.555, 0.01, -0.56], "#c2443a", OUT, 0.014);
    disc(ctx, 0.075, -0.618, 0.022, "#f2c14e", null);
    // Muralla con almenas.
    box(ctx, -0.3, -0.1, 0.6, 0.55, STONE, OUT, 0.022);
    bricks(-0.3, -0.1, 0.6, 0.55);
    battlements(-0.3, -0.1, 0.6, 5, 0.065, STONE);
    // Portón: arco de piedra, hueco oscuro, puertas de madera y rastrillo.
    shape(ctx, STONE_LIGHT, () => { ctx.moveTo(-0.17, 0.45); ctx.lineTo(-0.17, 0.16); ctx.arc(0, 0.16, 0.17, Math.PI, 0); ctx.lineTo(0.17, 0.45); ctx.closePath(); }, OUT, 0.018);
    shape(ctx, "#1a1512", () => { ctx.moveTo(-0.125, 0.45); ctx.lineTo(-0.125, 0.17); ctx.arc(0, 0.17, 0.125, Math.PI, 0); ctx.lineTo(0.125, 0.45); ctx.closePath(); }, null);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-0.125, 0.45); ctx.lineTo(-0.125, 0.17); ctx.arc(0, 0.17, 0.125, Math.PI, 0); ctx.lineTo(0.125, 0.45); ctx.closePath(); ctx.clip();
    box(ctx, -0.125, 0.2, 0.25, 0.25, "#6b4a2b", null);
    for (let i = -2; i <= 2; i++) line(ctx, i * 0.05, 0.04, i * 0.05, 0.45, i === 0 ? "#2a1c10" : "#4a321c", i === 0 ? 0.016 : 0.008);
    for (let i = -2; i <= 2; i++) line(ctx, i * 0.05 + 0.025, 0.04, i * 0.05 + 0.025, 0.25, "#3b3f42", 0.014);
    for (const yy of [0.1, 0.17, 0.24]) line(ctx, -0.13, yy, 0.13, yy, "#3b3f42", 0.014);
    ctx.restore();
    disc(ctx, -0.03, 0.34, 0.012, "#d9b45a", null);
    disc(ctx, 0.03, 0.34, 0.012, "#d9b45a", null);
    // Torreones laterales con tejado cónico y banderín.
    for (const side of [-1, 1]) {
      const left = side < 0 ? -0.5 : 0.27;
      box(ctx, left, -0.26, 0.23, 0.71, STONE_LIGHT, OUT, 0.022);
      bricks(left, -0.26, 0.23, 0.71);
      box(ctx, left + (side < 0 ? 0.17 : 0), -0.26, 0.06, 0.71, "#00000022", null);
      battlements(left - 0.02, -0.26, 0.27, 3, 0.06, STONE_LIGHT);
      poly(ctx, [left - 0.035, -0.31, left + 0.115, -0.58, left + 0.265, -0.31], ROOF, OUT, 0.02);
      poly(ctx, [left + 0.115, -0.58, left + 0.265, -0.31, left + 0.16, -0.31], ROOF_DARK, null);
      line(ctx, left + 0.115, -0.58, left + 0.115, -0.7, "#4a3a28", 0.016);
      poly(ctx, [left + 0.12, -0.7, left + 0.12 + side * 0.11, -0.675, left + 0.12, -0.65], "#f2c14e", OUT, 0.012);
      shape(ctx, "#1c1a17", () => { ctx.moveTo(left + 0.09, 0.02); ctx.lineTo(left + 0.09, -0.07); ctx.arc(left + 0.115, -0.07, 0.025, Math.PI, 0); ctx.lineTo(left + 0.14, 0.02); ctx.closePath(); }, null);
      box(ctx, left + 0.1, 0.2, 0.03, 0.1, "#1c1a17", null);
    }
    ctx.restore();
  }

  // ---------- Arte de torres y enemigos (todo dibujado con Canvas, sin imágenes) ----------
  const OUT = "#1b1714";
  const C = {
    stone: "#9c968a", stoneLight: "#c2bcae", stoneDark: "#5f5a52",
    wood: "#8e6236", woodLight: "#b98b55", woodDark: "#5a3a20",
    iron: "#3b4045", ironLight: "#727b83", gold: "#e8c36a", skin: "#e2b98f",
  };

  function shape(ctx, fill, build, stroke = OUT, width = 0.028) {
    ctx.beginPath();
    build();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  const disc = (ctx, x, y, r, fill, stroke = OUT, width) => shape(ctx, fill, () => ctx.arc(x, y, r, 0, Math.PI * 2), stroke, width);
  const oval = (ctx, x, y, rx, ry, fill, stroke = OUT, width) => shape(ctx, fill, () => ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), stroke, width);
  const box = (ctx, x, y, w, h, fill, stroke = OUT, width) => shape(ctx, fill, () => ctx.rect(x, y, w, h), stroke, width);
  function poly(ctx, points, fill, stroke = OUT, width) {
    shape(ctx, fill, () => { ctx.moveTo(points[0], points[1]); for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]); ctx.closePath(); }, stroke, width);
  }
  function line(ctx, x1, y1, x2, y2, color, width) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  const now = () => (typeof performance !== "undefined" ? performance.now() : 0) / 1000;

  function shadow(ctx, r) {
    ctx.fillStyle = "#0000004d";
    ctx.beginPath();
    ctx.ellipse(0.05, 0.08, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function stoneRing(ctx, r, merlons) {
    disc(ctx, 0, 0, r, C.stone);
    disc(ctx, 0, 0, r * 0.78, C.stoneDark, null);
    for (let i = 0; i < merlons; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI * 2 / merlons);
      box(ctx, r * 0.72, -0.045, r * 0.3, 0.09, C.stoneLight, OUT, 0.02);
      ctx.restore();
    }
  }

  function planks(ctx, r, color) {
    disc(ctx, 0, 0, r, color, OUT, 0.02);
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    for (let x = -r; x < r; x += 0.075) line(ctx, x, -r, x, r, "#00000030", 0.012);
    ctx.restore();
  }

  // Cada torre tiene una base fija (se dibuja una vez y se guarda) y una parte superior animada o que gira.
  const TOWER_ART = {
    watch: {
      base(ctx, unit) {
      shadow(ctx, 0.41);
      stoneRing(ctx, 0.4, 8);
      planks(ctx, 0.25, C.wood);
      poly(ctx, [-0.31, -0.33, -0.31, -0.5, -0.16, -0.44], "#c2443a", OUT, 0.02);
      line(ctx, -0.31, -0.33, -0.31, -0.52, C.woodDark, 0.025);
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      oval(ctx, -0.02, 0, 0.09, 0.12, "#3f6b3a");
      disc(ctx, 0.0, 0, 0.065, "#5b4630");
      shape(ctx, null, () => ctx.arc(0.07, 0, 0.16, -1.15, 1.15), C.woodLight, 0.035);
      line(ctx, 0.07 + Math.cos(-1.15) * 0.16, Math.sin(-1.15) * 0.16, 0.07 + Math.cos(1.15) * 0.16, Math.sin(1.15) * 0.16, "#efe6cf", 0.012);
      line(ctx, 0.0, 0, 0.24, 0, "#efe6cf", 0.018);
      },
    },
    catapult: {
      base(ctx, unit) {
      shadow(ctx, 0.4);
      for (const [x, y] of [[-0.25, -0.31], [0.25, -0.31], [-0.25, 0.31], [0.25, 0.31]]) disc(ctx, x, y, 0.075, C.iron);
      box(ctx, -0.34, -0.27, 0.68, 0.54, C.wood);
      line(ctx, -0.34, -0.27, 0.34, 0.27, C.woodDark, 0.04);
      line(ctx, -0.34, 0.27, 0.34, -0.27, C.woodDark, 0.04);
      box(ctx, -0.3, -0.23, 0.6, 0.46, null, C.woodDark, 0.03);
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      box(ctx, -0.12, -0.045, 0.46, 0.09, C.woodLight);
      disc(ctx, 0.36, 0, 0.1, C.woodDark);
      disc(ctx, 0.36, 0, 0.06, "#a59c8c", OUT, 0.015);
      disc(ctx, -0.08, 0, 0.06, C.ironLight);
      },
    },
    ballista: {
      base(ctx, unit) {
      shadow(ctx, 0.38);
      poly(ctx, [0.32, 0, 0.23, 0.23, 0, 0.32, -0.23, 0.23, -0.32, 0, -0.23, -0.23, 0, -0.32, 0.23, -0.23], C.woodDark);
      disc(ctx, 0, 0, 0.12, C.wood, OUT, 0.02);
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      box(ctx, -0.24, -0.05, 0.56, 0.1, C.woodLight);
      shape(ctx, null, () => { ctx.moveTo(0.1, -0.34); ctx.quadraticCurveTo(0.27, 0, 0.1, 0.34); }, OUT, 0.075);
      shape(ctx, null, () => { ctx.moveTo(0.1, -0.34); ctx.quadraticCurveTo(0.27, 0, 0.1, 0.34); }, "#86b9c4", 0.045);
      ctx.beginPath(); ctx.moveTo(0.1, -0.34); ctx.lineTo(-0.12, 0); ctx.lineTo(0.1, 0.34); ctx.strokeStyle = "#e9e2cf"; ctx.lineWidth = 0.012; ctx.stroke();
      line(ctx, -0.12, 0, 0.38, 0, "#d9f4f7", 0.03);
      poly(ctx, [0.45, 0, 0.37, -0.045, 0.37, 0.045], "#d9f4f7", OUT, 0.012);
      },
    },
    bell: {
      base(ctx, unit) {
      shadow(ctx, 0.41);
      box(ctx, -0.38, -0.38, 0.76, 0.76, C.stone);
      box(ctx, -0.27, -0.27, 0.54, 0.54, "#2a2430", OUT, 0.02);
      for (const [x, y] of [[-0.38, -0.38], [0.24, -0.38], [-0.38, 0.24], [0.24, 0.24]]) box(ctx, x, y, 0.14, 0.14, C.stoneLight, OUT, 0.02);
      box(ctx, -0.27, -0.035, 0.54, 0.07, C.woodDark, OUT, 0.015);
      },
      top(ctx, unit) {
      const swing = Math.sin(now() * 3 + unit.x * 2) * (unit.focus ? 0.05 : 0.01);
      disc(ctx, swing, 0, 0.17, "#7a5520");
      disc(ctx, swing, 0, 0.14, "#d6a14a", "#7a5520", 0.02);
      disc(ctx, swing - 0.04, -0.04, 0.045, "#f6dc9a", null);
      disc(ctx, swing, 0, 0.035, "#4b3416", null);
      poly(ctx, [0.3, -0.38, 0.3, -0.56, 0.46, -0.5], "#8d6fc4", OUT, 0.02);
      line(ctx, 0.3, -0.38, 0.3, -0.58, C.woodDark, 0.025);
      },
    },
    cannon: {
      base(ctx, unit) {
      shadow(ctx, 0.41);
      disc(ctx, 0, 0, 0.39, C.stoneDark);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.2;
        oval(ctx, Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.09, 0.07, "#c4b083", OUT, 0.018);
      }
      disc(ctx, 0, 0, 0.22, "#4a453f", null);
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      box(ctx, -0.18, -0.15, 0.28, 0.3, C.wood);
      for (const y of [-0.17, 0.17]) disc(ctx, -0.05, y, 0.06, C.woodDark, OUT, 0.018);
      shape(ctx, C.iron, () => { ctx.moveTo(-0.16, -0.085); ctx.lineTo(0.38, -0.065); ctx.lineTo(0.38, 0.065); ctx.lineTo(-0.16, 0.085); ctx.closePath(); });
      for (const x of [0.02, 0.2]) box(ctx, x, -0.08, 0.035, 0.16, C.ironLight, null);
      disc(ctx, -0.17, 0, 0.065, C.iron);
      disc(ctx, 0.39, 0, 0.085, C.ironLight);
      disc(ctx, 0.39, 0, 0.05, "#0b0d0e", null);
      },
    },
    oil: {
      base(ctx, unit) {
      shadow(ctx, 0.41);
      stoneRing(ctx, 0.39, 10);
      const glow = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.3);
      glow.addColorStop(0, "#ffb347aa"); glow.addColorStop(1, "#ff5a0000");
      disc(ctx, 0, 0, 0.3, glow, null);
      disc(ctx, 0, 0, 0.23, "#24282b");
      for (const s of [-1, 1]) shape(ctx, null, () => ctx.arc(s * 0.23, 0, 0.06, s > 0 ? -1.4 : 1.7, s > 0 ? 1.4 : 4.6), C.ironLight, 0.025);
      const oilFill = ctx.createRadialGradient(-0.04, -0.04, 0.02, 0, 0, 0.18);
      oilFill.addColorStop(0, "#ffd36b"); oilFill.addColorStop(0.5, "#ff8a24"); oilFill.addColorStop(1, "#b2380c");
      disc(ctx, 0, 0, 0.18, oilFill, null);
      },
      top(ctx, unit) {
      const t = now();
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.9 + i / 3 + unit.x) % 1;
        disc(ctx, Math.cos(i * 2.1) * 0.08, Math.sin(i * 2.1) * 0.08, 0.02 + 0.03 * p, `rgba(255, 230, 150, ${(1 - p).toFixed(2)})`, null);
      }
      },
    },
    trebuchet: {
      base(ctx, unit) {
      shadow(ctx, 0.45);
      box(ctx, -0.42, -0.3, 0.84, 0.6, null, C.woodDark, 0.09);
      box(ctx, -0.42, -0.3, 0.84, 0.6, null, C.wood, 0.05);
      line(ctx, -0.42, 0, 0.42, 0, C.woodDark, 0.05);
      for (const y of [-0.3, 0.3]) { disc(ctx, 0, y, 0.07, C.woodLight); }
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      box(ctx, -0.3, -0.04, 0.78, 0.08, C.woodLight);
      box(ctx, -0.44, -0.15, 0.19, 0.3, C.stoneDark);
      line(ctx, -0.44, -0.05, -0.25, -0.05, C.stoneLight, 0.015);
      line(ctx, -0.44, 0.05, -0.25, 0.05, C.stoneLight, 0.015);
      line(ctx, 0.48, 0, 0.42, 0.16, "#d8c9a6", 0.015);
      disc(ctx, 0.42, 0.18, 0.07, "#8d8474");
      disc(ctx, 0, 0, 0.05, C.ironLight);
      },
    },
    harpoon: {
      base(ctx, unit) {
      shadow(ctx, 0.38);
      disc(ctx, 0, 0, 0.36, "#4d6670");
      disc(ctx, 0, 0, 0.28, "#3a505a", null);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; disc(ctx, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.022, C.ironLight, null); }
      },
      top(ctx, unit) {
      ctx.rotate(unit.angle);
      shape(ctx, null, () => ctx.arc(-0.17, 0.16, 0.07, 0, Math.PI * 2), "#cdb98a", 0.03);
      box(ctx, -0.2, -0.1, 0.32, 0.2, "#2f8f86");
      box(ctx, 0.08, -0.045, 0.32, 0.09, "#9fb3ba");
      line(ctx, 0.1, 0, 0.46, 0, "#e2f6f2", 0.025);
      poly(ctx, [0.54, 0, 0.44, -0.06, 0.47, 0, 0.44, 0.06], "#e2f6f2", OUT, 0.015);
      },
    },
  };

  const sprites = new Map();
  function baseSprite(type, art, scale) {
    const key = type + "|" + scale;
    let sprite = sprites.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = sprite.height = Math.ceil(scale * 1.2);
      const pen = sprite.getContext("2d");
      pen.scale(sprite.width / 1.2, sprite.height / 1.2);
      pen.translate(0.6, 0.6);
      art.base(pen, { type, rank: 1, x: 0, y: 0, angle: 0 });
      sprites.set(key, sprite);
    }
    return sprite;
  }

  function tower(ctx, unit) {
    ctx.save();
    ctx.translate(unit.x, unit.y);
    const art = TOWER_ART[unit.type] ?? TOWER_ART.watch;
    const scale = Math.round(Math.abs(ctx.getTransform?.().a ?? 0));
    const sprite = scale >= 16 && typeof document !== "undefined" ? baseSprite(unit.type, art, scale) : null;
    if (sprite) ctx.drawImage(sprite, -0.6, -0.6, 1.2, 1.2);
    else { ctx.save(); art.base(ctx, unit); ctx.restore(); }
    ctx.save();
    art.top(ctx, unit);
    ctx.restore();
    const rank = unit.rank ?? 1;
    if (rank > 1) {
      const pips = Math.min(3, rank - 1), gap = 0.22, y = 0.41, r = 0.1;
      for (let i = 0; i < pips; i++) {
        const x = (i - (pips - 1) / 2) * gap;
        poly(ctx, [x, y - r, x + r, y, x, y + r, x - r, y], "#ffcf3f", "#4a2c06", 0.022);
        poly(ctx, [x, y - r * 0.45, x + r * 0.45, y, x, y + r * 0.45, x - r * 0.45, y], "#fff3b8", null);
      }
    }
    if (rank >= 4) disc(ctx, 0, 0, 0.44, null, C.gold, 0.03);
    if (unit.disabledTime > 0) {
      disc(ctx, 0, -0.3, 0.11, "#e0533e", "#fff3", 0.02);
      line(ctx, -0.05, -0.35, 0.05, -0.25, "#fff", 0.03);
      line(ctx, 0.05, -0.35, -0.05, -0.25, "#fff", 0.03);
    }
    ctx.restore();
  }

  // Persona vista desde arriba mirando hacia +x. phase anima los pies.
  function person(ctx, o, phase) {
    const step = Math.sin(phase) * 0.07;
    disc(ctx, step, -0.065, 0.04, "#3b2c1f", OUT, 0.015);
    disc(ctx, -step, 0.065, 0.04, "#3b2c1f", OUT, 0.015);
    if (o.cape) poly(ctx, [-0.02, -0.15, -0.02, 0.15, -0.2 - Math.abs(step), 0.1, -0.2 - Math.abs(step), -0.1], o.cape);
    oval(ctx, 0, 0, 0.09, 0.15, o.body);
    disc(ctx, 0.02, -0.13, 0.04, o.arm ?? o.body, OUT, 0.015);
    disc(ctx, 0.02, 0.13, 0.04, o.arm ?? o.body, OUT, 0.015);
    disc(ctx, 0.01, 0, 0.07, o.head ?? C.skin);
    if (o.helmet) shape(ctx, o.helmet, () => ctx.arc(0.01, 0, 0.07, Math.PI * 0.5, Math.PI * 1.5));
  }

  function quadruped(ctx, o, phase) {
    const s = Math.sin(phase) * 0.06;
    for (const [x, y, k] of [[0.12, -0.08, 1], [0.12, 0.08, -1], [-0.12, -0.08, -1], [-0.12, 0.08, 1]]) disc(ctx, x + s * k, y, 0.035, o.leg, OUT, 0.015);
    shape(ctx, null, () => { ctx.moveTo(-o.len, 0); ctx.quadraticCurveTo(-o.len - 0.12, s * 1.5, -o.len - 0.16, 0.06 * Math.sign(s || 1)); }, o.body, 0.05);
    oval(ctx, 0, 0, o.len, o.wid, o.body);
    oval(ctx, o.len + 0.04, 0, o.head, o.head * 0.75, o.body);
    poly(ctx, [o.len + o.head + 0.02, -0.03, o.len + o.head + 0.11, 0, o.len + o.head + 0.02, 0.03], o.snout ?? o.body, OUT, 0.015);
  }

  const ENEMY_ART = {
    raider(ctx, u, p) {
      person(ctx, { body: "#b0442f", helmet: "#6b4a2b" }, p);
      line(ctx, 0.02, 0.13, 0.2, 0.17, C.woodDark, 0.03);
      poly(ctx, [0.18, 0.1, 0.26, 0.12, 0.24, 0.23, 0.17, 0.2], "#c9ced1", OUT, 0.015);
    },
    guard(ctx, u, p) {
      line(ctx, -0.1, 0.13, 0.32, 0.13, C.woodDark, 0.025);
      poly(ctx, [0.32, 0.13, 0.26, 0.1, 0.26, 0.16], "#d7dde0", OUT, 0.01);
      person(ctx, { body: "#4f6f86", helmet: "#a6b2ba", arm: "#3d5a6e" }, p);
      box(ctx, 0.1, -0.19, 0.07, 0.3, "#7d9bb0");
      disc(ctx, 0.135, -0.04, 0.035, C.gold, OUT, 0.012);
    },
    monk(ctx, u, p) {
      oval(ctx, -0.02, 0, 0.12, 0.17, "#4b2f63");
      person(ctx, { body: "#5e3f7a", head: "#3d2650", helmet: "#5e3f7a", arm: "#4b2f63" }, p);
      line(ctx, -0.12, 0.15, 0.22, 0.15, C.woodLight, 0.025);
      const pulse = 0.5 + 0.5 * Math.sin(now() * 5 + u.distance);
      disc(ctx, 0.23, 0.15, 0.08 + 0.02 * pulse, `rgba(125, 255, 154, ${(0.25 + 0.2 * pulse).toFixed(2)})`, null);
      disc(ctx, 0.23, 0.15, 0.04, "#9dffb3", OUT, 0.012);
    },
    sapper(ctx, u, p) {
      person(ctx, { body: "#9a6a33", helmet: "#4d3a24" }, p);
      disc(ctx, 0.12, 0.17, 0.075, "#202326");
      line(ctx, 0.15, 0.11, 0.19, 0.06, "#c9b27a", 0.015);
      const spark = 0.5 + 0.5 * Math.sin(now() * 20 + u.distance * 3);
      disc(ctx, 0.2, 0.05, 0.025 + 0.015 * spark, "#ffd36b", null);
    },
    commander(ctx, u, p) {
      ctx.scale(1.4, 1.4);
      line(ctx, 0.02, 0.13, 0.3, 0.13, "#dfe5e8", 0.03);
      person(ctx, { body: "#8d969c", helmet: "#c7ced2", cape: "#a0302f", arm: "#6f787e" }, p);
      poly(ctx, [-0.03, -0.07, 0.0, -0.11, 0.02, -0.06, 0.05, -0.1, 0.06, -0.04, 0.0, -0.03], C.gold, OUT, 0.012);
      poly(ctx, [-0.03, 0.07, 0.0, 0.11, 0.02, 0.06, 0.05, 0.1, 0.06, 0.04, 0.0, 0.03], C.gold, OUT, 0.012);
    },
    giant(ctx, u, p) {
      if (u.rallyPhase === "raise") { const shake = Math.sin(now() * 40) * 0.008; ctx.translate(shake, 0); ctx.scale(2.05, 1.7); }
      else if (u.rallyPhase === "charge") ctx.scale(2.05, 2.05);
      else ctx.scale(1.9, 1.9);
      person(ctx, { body: "#7c6a4a", head: "#9aa572", arm: "#9aa572" }, p * 0.7);
      line(ctx, 0.0, 0.13, 0.24, 0.2, C.woodDark, 0.05);
      disc(ctx, 0.25, 0.21, 0.06, C.wood);
      for (const a of [0, 2, 4]) disc(ctx, 0.25 + Math.cos(a) * 0.06, 0.21 + Math.sin(a) * 0.06, 0.015, C.stoneLight, null);
    },
    // Lobo de perfil: hocico largo, orejas en punta, cola espesa y patas al galope.
    wolf: Object.assign((ctx, u, p) => {
      const g = p * 1.4, bob = Math.abs(Math.sin(g)) * 0.015;
      const leg = (x, phase, color) => {
        const swing = Math.sin(g + phase) * 0.06;
        line(ctx, x, 0.0, x + swing, 0.075, color, 0.032);
        line(ctx, x + swing, 0.075, x + swing * 1.4, 0.13, color, 0.028);
      };
      leg(0.13, Math.PI, "#3e414c"); leg(-0.14, 0, "#3e414c");
      ctx.save(); ctx.translate(0, -bob);
      shape(ctx, "#6b6f7d", () => { ctx.moveTo(-0.17, -0.06); ctx.quadraticCurveTo(-0.3, -0.07, -0.36, 0.04); ctx.quadraticCurveTo(-0.3, 0.0, -0.2, 0.0); ctx.closePath(); }, OUT, 0.02);
      oval(ctx, 0, -0.02, 0.2, 0.075, "#7b7f8c");
      oval(ctx, 0.0, 0.025, 0.14, 0.03, "#b7b9c2", null);
      poly(ctx, [-0.16, -0.08, -0.1, -0.11, -0.04, -0.08, 0.02, -0.11, 0.08, -0.08, 0.14, -0.1, 0.16, -0.06], "#555866", null);
      poly(ctx, [0.12, -0.05, 0.17, -0.13, 0.24, -0.15, 0.27, -0.12, 0.38, -0.085, 0.38, -0.055, 0.27, -0.04, 0.16, 0.01], "#7b7f8c", OUT, 0.02);
      poly(ctx, [0.27, -0.06, 0.37, -0.06, 0.37, -0.045, 0.27, -0.035], "#c9cbd2", null);
      poly(ctx, [0.19, -0.135, 0.2, -0.235, 0.245, -0.145], "#5d606e", OUT, 0.016);
      poly(ctx, [0.23, -0.14, 0.25, -0.22, 0.27, -0.13], "#5d606e", OUT, 0.014);
      disc(ctx, 0.38, -0.072, 0.017, "#141414", null);
      disc(ctx, 0.275, -0.105, 0.014, "#ffd36b", null);
      disc(ctx, 0.279, -0.105, 0.006, "#141414", null);
      ctx.restore();
      leg(0.17, 0, "#5a5d6a"); leg(-0.1, Math.PI, "#5a5d6a");
    }, { side: true }),
    // Jinete de perfil: caballo al galope, caballero con yelmo, escudo y lanza con banderín.
    rider: Object.assign((ctx, u, p) => {
      ctx.scale(0.88, 0.88);
      const g = p * 1.2, bob = Math.abs(Math.sin(g)) * 0.02;
      const leg = (x, phase, color) => {
        const swing = Math.sin(g + phase) * 0.07;
        line(ctx, x, 0.02, x + swing, 0.1, color, 0.034);
        line(ctx, x + swing, 0.1, x + swing * 0.6, 0.17, color, 0.03);
        box(ctx, x + swing * 0.6 - 0.02, 0.165, 0.04, 0.02, "#1e1610", null);
      };
      leg(0.15, Math.PI, "#4b311d"); leg(-0.16, 0, "#4b311d");
      ctx.save(); ctx.translate(0, -bob);
      shape(ctx, "#2e1f14", () => { ctx.moveTo(-0.22, -0.05); ctx.quadraticCurveTo(-0.34, -0.02, -0.33, 0.12); ctx.quadraticCurveTo(-0.27, 0.03, -0.2, 0.0); ctx.closePath(); }, OUT, 0.018);
      oval(ctx, 0, -0.01, 0.25, 0.095, "#7a5233");
      poly(ctx, [0.13, -0.07, 0.22, -0.2, 0.28, -0.22, 0.27, -0.13, 0.2, -0.02], "#7a5233", OUT, 0.02);
      poly(ctx, [0.24, -0.24, 0.3, -0.25, 0.42, -0.17, 0.41, -0.13, 0.33, -0.13, 0.26, -0.15], "#7a5233", OUT, 0.02);
      poly(ctx, [0.15, -0.08, 0.2, -0.19, 0.25, -0.235, 0.23, -0.17, 0.19, -0.07], "#2e1f14", null);
      poly(ctx, [0.255, -0.24, 0.265, -0.3, 0.285, -0.24], "#5c3c24", OUT, 0.014);
      disc(ctx, 0.32, -0.2, 0.012, "#141414", null);
      // Manta del caballo y jinete.
      poly(ctx, [-0.13, -0.09, 0.08, -0.09, 0.06, 0.04, -0.11, 0.04], "#9a2f2a", OUT, 0.018);
      line(ctx, -0.12, 0.0, 0.05, 0.0, C.gold, 0.012);
      line(ctx, -0.01, -0.12, 0.04, 0.03, "#3a2f2a", 0.035);
      poly(ctx, [-0.07, -0.11, 0.05, -0.11, 0.04, -0.27, -0.05, -0.27], "#8b9aa6", OUT, 0.02);
      disc(ctx, 0.0, -0.32, 0.05, "#9aa7b0");
      box(ctx, -0.05, -0.32, 0.1, 0.018, "#3b4045", null);
      line(ctx, 0.035, -0.33, 0.035, -0.29, "#3b4045", 0.014);
      line(ctx, -0.12, -0.17, 0.5, -0.27, C.woodLight, 0.022);
      poly(ctx, [0.5, -0.27, 0.44, -0.29, 0.445, -0.25], "#d7dde0", OUT, 0.01);
      poly(ctx, [0.38, -0.26, 0.31, -0.3, 0.32, -0.245], "#c2443a", OUT, 0.01);
      disc(ctx, -0.05, -0.18, 0.07, "#c2443a");
      disc(ctx, -0.05, -0.18, 0.045, null, C.gold, 0.012);
      line(ctx, -0.05, -0.215, -0.05, -0.145, C.gold, 0.014);
      ctx.restore();
      leg(0.2, 0, "#6a4529"); leg(-0.12, Math.PI, "#6a4529");
    }, { side: true }),
    crow(ctx, u) {
      const flap = Math.sin(now() * 14 + u.distance * 3);
      for (const s of [-1, 1]) poly(ctx, [0.04, 0, -0.06, s * (0.18 + 0.12 * flap), -0.14, s * (0.1 + 0.08 * flap), -0.06, s * 0.03], "#2c3142");
      oval(ctx, 0, 0, 0.14, 0.055, "#22263a");
      disc(ctx, 0.12, 0, 0.05, "#22263a");
      poly(ctx, [0.16, -0.02, 0.24, 0, 0.16, 0.02], "#e0a23a", OUT, 0.01);
      poly(ctx, [-0.13, 0, -0.22, -0.05, -0.22, 0.05], "#22263a");
    },
    dragon(ctx, u) {
      ctx.scale(1.6, 1.6);
      const gust = u.rallyPhase === "raise";
      const flap = gust ? Math.sin(now() * 13) * 1.9 : Math.sin(now() * (u.rallyPhase === "charge" ? 3 : 6) + u.distance);
      for (const s of [-1, 1]) {
        poly(ctx, [0.06, s * 0.04, -0.02, s * (0.34 + 0.08 * flap), -0.14, s * (0.3 + 0.06 * flap), -0.2, s * (0.18 + 0.04 * flap), -0.12, s * 0.05], "#8f2b22");
        line(ctx, 0.04, s * 0.05, -0.02, s * (0.33 + 0.08 * flap), "#5d1a14", 0.015);
      }
      shape(ctx, null, () => { ctx.moveTo(-0.12, 0); ctx.quadraticCurveTo(-0.3, 0.08 * flap, -0.38, 0); }, "#c0442f", 0.05);
      poly(ctx, [-0.4, 0, -0.34, -0.04, -0.34, 0.04], "#e8c36a", OUT, 0.01);
      oval(ctx, 0, 0, 0.15, 0.08, "#c0442f");
      oval(ctx, 0.02, 0, 0.09, 0.04, "#f0b25a", null);
      oval(ctx, 0.2, 0, 0.08, 0.055, "#c0442f");
      disc(ctx, 0.23, -0.025, 0.012, "#ffe066", null);
      disc(ctx, 0.23, 0.025, 0.012, "#ffe066", null);
      poly(ctx, [0.15, -0.05, 0.1, -0.11, 0.18, -0.06], "#e8c36a", OUT, 0.01);
      poly(ctx, [0.15, 0.05, 0.1, 0.11, 0.18, 0.06], "#e8c36a", OUT, 0.01);
    },
    ram(ctx, u, p) {
      const step = Math.sin(p) * 0.05;
      for (const x of [-0.2, 0, 0.2]) for (const s of [-1, 1]) disc(ctx, x + step * s, s * 0.21, 0.035, "#3b2c1f", OUT, 0.012);
      for (const [x, y] of [[-0.24, -0.19], [0.24, -0.19], [-0.24, 0.19], [0.24, 0.19]]) box(ctx, x - 0.06, y - 0.035, 0.12, 0.07, C.iron, OUT, 0.015);
      box(ctx, 0.3, -0.05, 0.16, 0.1, C.woodDark);
      poly(ctx, [0.46, -0.08, 0.54, -0.05, 0.54, 0.05, 0.46, 0.08], C.ironLight);
      poly(ctx, [-0.34, -0.18, 0.32, -0.18, 0.32, 0.18, -0.34, 0.18], "#8a6a4a");
      poly(ctx, [-0.34, -0.18, 0.32, -0.18, 0.32, 0, -0.34, 0], "#9f7c56", null);
      line(ctx, -0.34, 0, 0.32, 0, "#5a3a20", 0.03);
      for (const x of [-0.2, 0, 0.2]) line(ctx, x, -0.18, x, 0.18, "#5a3a2088", 0.015);
    },
  };

  const facing = new WeakMap();

  // bar = false dibuja el enemigo sin barra; game.js las pinta todas al final con healthBar().
  function enemy(ctx, unit, stats, bar = true) {
    const last = facing.get(unit);
    let angle = last?.angle ?? 0;
    if (last) {
      const dx = unit.x - last.x, dy = unit.y - last.y;
      if (dx * dx + dy * dy > 1e-6) {
        const target = Math.atan2(dy, dx);
        let delta = target - angle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        angle += delta * 0.35;
      }
    }
    if (unit.facing !== undefined) angle = unit.facing;
    const cos = Math.cos(angle);
    const flip = cos < -0.15 ? -1 : cos > 0.15 ? 1 : last?.flip ?? 1;
    facing.set(unit, { x: unit.x, y: unit.y, angle, flip });

    ctx.save();
    ctx.translate(unit.x, unit.y);
    const big = stats.boss ? 1.6 : unit.type === "ram" ? 1.3 : 1;
    ctx.fillStyle = stats.flying ? "#00000033" : "#00000055";
    ctx.beginPath();
    ctx.ellipse(stats.flying ? 0.1 : 0.03, stats.flying ? 0.22 : 0.06, 0.2 * big, 0.12 * big, 0, 0, Math.PI * 2);
    ctx.fill();
    if (unit.slowed) disc(ctx, 0, 0, 0.27 * big, "#b49bd54d", "#c9b2ee", 0.02);
    if (unit.burnTime > 0 && !stats.fireproof) {
      const flicker = 0.5 + 0.5 * Math.sin(now() * 14 + unit.distance * 9);
      disc(ctx, 0, 0, (0.25 + 0.03 * flicker) * big, `rgba(255, 120, 30, ${(0.25 + 0.2 * flicker).toFixed(2)})`, null);
    }
    const plan = stats.maneuver;
    if (plan?.kind === "rally") rallyRing(ctx, unit, plan);
    else if (plan) maneuverRing(ctx, unit, plan);
    if (unit.chargeTime > 0) { // Escolta en plena carga: resplandor dorado bajo los pies.
      const pulse = 0.5 + 0.5 * Math.sin(now() * 16);
      disc(ctx, 0, 0.02, (0.26 + 0.03 * pulse) * big, `rgba(255, 205, 90, ${(0.3 + 0.2 * pulse).toFixed(2)})`, "#ffd76a", 0.02);
    }
    ctx.save();
    if (stats.flying) ctx.translate(0, -0.08);
    const art = ENEMY_ART[unit.type] ?? ENEMY_ART.raider;
    // Los dibujados de perfil no giran: se voltean según vayan a la izquierda o a la derecha.
    if (art.side) ctx.scale(flip, 1);
    else ctx.rotate(angle);
    art(ctx, unit, (unit.distance ?? 0) * 9);
    ctx.restore();
    if (unit.flash > 0) disc(ctx, 0, 0, 0.24 * big, `rgba(255, 255, 255, ${Math.min(0.7, unit.flash * 6).toFixed(2)})`, null);
    if (unit.chargeTime > 0) { // Galones de velocidad detrás del que carga.
      ctx.save();
      ctx.rotate(angle);
      const slide = (now() * 2.4) % 1;
      for (let i = 0; i < 3; i++) {
        const x = -0.2 - (i + slide) * 0.09;
        ctx.globalAlpha = Math.max(0, 0.9 - (i + slide) * 0.3);
        poly(ctx, [x, -0.09, x + 0.07, 0, x, 0.09, x + 0.03, 0], "#ffd76a", null);
      }
      ctx.restore();
    }
    if (plan?.kind === "rally") { ctx.save(); ctx.scale(1.3, 1.3); standard(ctx, unit, plan); ctx.restore(); }
    else if (plan && unit.rallyPhase === "charge") { // Dragón lanzado o gigante embistiendo: estela tras él.
      ctx.save();
      ctx.rotate(angle);
      const slide = (now() * 3) % 1, tint = MANEUVER_TINT[plan.kind];
      for (let i = 0; i < 4; i++) {
        const x = -0.34 - (i + slide) * 0.13;
        ctx.globalAlpha = Math.max(0, 0.9 - (i + slide) * 0.24);
        poly(ctx, [x, -0.17, x + 0.1, 0, x, 0.17, x + 0.04, 0], tint.trail, null);
      }
      ctx.restore();
    }
    ctx.restore();
    if (bar) healthBar(ctx, unit, stats);
  }

  // Cuánto está alzado el estandarte: 0 en marcha, sube durante el aviso y se mantiene en alto durante la carga.
  function rallyLift(unit, rally) {
    if (unit.rallyPhase === "raise") return Math.min(1, unit.rallyTime / (rally.windup * 0.55));
    if (unit.rallyPhase === "charge") return Math.max(0, 1 - Math.max(0, unit.rallyTime - (rally.duration - 0.5)) / 0.5);
    return 0;
  }

  const MANEUVER_TINT = {
    gust: { fill: "170, 215, 255", line: "215, 238, 255", trail: "#cfe8ff", radius: 0.95 },
    brace: { fill: "224, 150, 80", line: "255, 206, 150", trail: "#ffb066", radius: 0.8 },
  };

  // Aviso del dragón (batida) y del gigante (se afianza): anillos que laten y una cuenta atrás que se cierra sobre
  // el jefe; al terminar, una onda marca el arranque. Durante la embestida, el gigante lleva un cerco fijo: nada lo frena.
  function maneuverRing(ctx, unit, plan) {
    const tint = MANEUVER_TINT[plan.kind], radius = tint.radius;
    if (unit.rallyPhase === "raise") {
      const t = Math.min(1, unit.rallyTime / plan.windup);
      ctx.save();
      ctx.fillStyle = `rgba(${tint.fill}, ${(0.1 + 0.2 * t).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) { // Ráfagas (dragón) o polvo (gigante) que salen del centro.
        const wave = (now() * 1.6 + i / 3) % 1;
        ctx.strokeStyle = `rgba(${tint.line}, ${(0.75 * (1 - wave)).toFixed(2)})`;
        ctx.lineWidth = 0.05 * (1 - wave) + 0.015;
        ctx.beginPath(); ctx.arc(0, 0, radius * (0.3 + 0.9 * wave), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = `rgba(255, 250, 235, ${(0.35 + 0.6 * t).toFixed(2)})`;
      ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.arc(0, 0, radius * (1.7 - 0.7 * t), 0, Math.PI * 2); ctx.stroke(); // Cuenta atrás.
      ctx.restore();
    } else if (unit.rallyPhase === "charge") {
      if (unit.rallyTime < 0.45) {
        const t = unit.rallyTime / 0.45;
        ctx.strokeStyle = `rgba(${tint.line}, ${(0.9 * (1 - t)).toFixed(2)})`;
        ctx.lineWidth = 0.1 * (1 - t) + 0.02;
        ctx.beginPath(); ctx.arc(0, 0, radius * (1 + 0.8 * t), 0, Math.PI * 2); ctx.stroke();
      }
      const pulse = 0.5 + 0.5 * Math.sin(now() * 12);
      disc(ctx, 0, 0, 0.42 + 0.04 * pulse, `rgba(${tint.fill}, ${(0.22 + 0.14 * pulse).toFixed(2)})`, `rgba(${tint.line}, 0.9)`, 0.025);
    }
  }

  // Aviso en el suelo: el alcance del estandarte se marca y un anillo se cierra sobre él hasta el momento de la carga.
  function rallyRing(ctx, unit, rally) {
    if (unit.rallyPhase === "raise") {
      const t = Math.min(1, unit.rallyTime / rally.windup);
      ctx.save();
      ctx.fillStyle = `rgba(255, 196, 70, ${(0.06 + 0.16 * t).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, 0, rally.range, 0, Math.PI * 2); ctx.fill();
      ctx.setLineDash([0.16, 0.1]);
      ctx.lineDashOffset = -now() * 0.6;
      ctx.strokeStyle = `rgba(255, 214, 110, ${(0.55 + 0.4 * t).toFixed(2)})`;
      ctx.lineWidth = 0.045;
      ctx.beginPath(); ctx.arc(0, 0, rally.range, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255, 244, 200, ${(0.9 * t).toFixed(2)})`;
      ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.arc(0, 0, rally.range * (1.5 - 0.5 * t), 0, Math.PI * 2); ctx.stroke(); // Cuenta atrás.
      ctx.restore();
    } else if (unit.rallyPhase === "charge" && unit.rallyTime < 0.45) {
      const t = unit.rallyTime / 0.45;
      ctx.strokeStyle = `rgba(255, 230, 150, ${(0.9 * (1 - t)).toFixed(2)})`;
      ctx.lineWidth = 0.09 * (1 - t) + 0.02;
      ctx.beginPath(); ctx.arc(0, 0, rally.range * (1 + 0.35 * t), 0, Math.PI * 2); ctx.stroke(); // Onda de la orden.
    }
  }

  // Estandarte del Señor de la Guerra: siempre vertical. En marcha va bajo; al dar la orden sube y ondea con fuerza.
  function standard(ctx, unit, rally) {
    const lift = rallyLift(unit, rally);
    const raising = unit.rallyPhase === "raise";
    const t = now();
    const top = -0.52 - 0.42 * lift;
    const sway = Math.sin(t * (raising ? 13 : 4)) * (raising ? 0.02 : 0.008);
    const x = 0.2 + sway;
    line(ctx, x, 0.12, x, top, "#3a2a18", 0.055);
    line(ctx, x, 0.12, x, top, C.woodLight, 0.03);
    disc(ctx, x, top - 0.02, 0.035, C.gold, OUT, 0.014);
    const length = 0.3 + 0.2 * lift, height = 0.2 + 0.1 * lift;
    const speed = raising ? 11 : unit.rallyPhase === "charge" ? 14 : 5;
    const wave = k => Math.sin(t * speed + k * 2.2) * (0.015 + 0.03 * lift);
    // El paño ondea hacia atrás (a la izquierda del asta), con dos picos al final.
    shape(ctx, lift > 0.05 ? "#d2352b" : "#a92f2a", () => {
      ctx.moveTo(x, top + 0.02);
      ctx.quadraticCurveTo(x - length * 0.5, top + 0.02 + wave(0), x - length, top + 0.03 + wave(1));
      ctx.lineTo(x - length * 0.78, top + 0.02 + height * 0.5 + wave(2));
      ctx.lineTo(x - length, top + 0.02 + height + wave(3));
      ctx.quadraticCurveTo(x - length * 0.5, top + height + wave(2), x, top + 0.02 + height);
      ctx.closePath();
    }, OUT, 0.018);
    disc(ctx, x - length * 0.38, top + 0.02 + height * 0.5 + wave(1) * 0.6, 0.045 + 0.02 * lift, C.gold, OUT, 0.012);
    if (lift > 0.05) { // Destellos alrededor del remate mientras está en alto.
      ctx.strokeStyle = `rgba(255, 240, 180, ${(0.9 * lift).toFixed(2)})`;
      ctx.lineWidth = 0.022;
      for (let i = 0; i < 6; i++) {
        const a = t * 2 + i * Math.PI / 3, r0 = 0.07, r1 = 0.12 + 0.03 * Math.sin(t * 9 + i);
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, top - 0.02 + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, top - 0.02 + Math.sin(a) * r1); ctx.stroke();
      }
    }
  }

  // Barra de vida: borde oscuro, fondo rojo apagado para la vida perdida y color según lo que queda.
  function healthBar(ctx, unit, stats) {
    const art = ENEMY_ART[unit.type] ?? ENEMY_ART.raider;
    const big = stats.boss ? 1.6 : unit.type === "ram" ? 1.3 : 1;
    const width = stats.boss ? 0.72 : 0.48;
    const top = unit.y + (art.side ? -0.44 : -0.3 * big - 0.07) - (stats.flying ? 0.08 : 0);
    const left = unit.x - width / 2;
    const ratio = Math.max(0, Math.min(1, unit.health / unit.maxHealth));
    ctx.fillStyle = "#0d1311";
    ctx.fillRect(left - 0.015, top - 0.015, width + 0.03, 0.1);
    ctx.fillStyle = "#4a1f1a";
    ctx.fillRect(left, top, width, 0.07);
    ctx.fillStyle = stats.boss ? "#ff6a48" : ratio > 0.5 ? "#f1dc96" : ratio > 0.25 ? "#f0a44a" : "#e8553a";
    ctx.fillRect(left, top, width * ratio, 0.07);
    ctx.fillStyle = "#ffffff40";
    ctx.fillRect(left, top, width * ratio, 0.022);
  }

  function coverage(ctx, point, radius, stats, routes) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = stats.slow ? "#c8a0ff21" : "#f3d59119";
    ctx.fill();
    ctx.strokeStyle = stats.slow ? "#dfbfff" : "#f3d591a0";
    ctx.lineWidth = 0.025;
    ctx.stroke();
    ctx.clip();

    // El mismo círculo recorta tanto los giros terrestres como las diagonales de vuelo.
    for (const flying of [false, true]) {
      if (flying ? stats.groundOnly : stats.airOnly) continue;
      ctx.beginPath();
      for (const ground of Object.values(routes)) {
        const { segments } = flying ? ground.flight : ground;
        ctx.moveTo(segments[0].start.x, segments[0].start.y);
        for (const { end } of segments) ctx.lineTo(end.x, end.y);
      }
      ctx.setLineDash(flying ? [0.21, 0.13] : []);
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#243036";
      ctx.lineWidth = flying ? 0.11 : 0.17;
      ctx.stroke();
      ctx.strokeStyle = stats.slow ? "#deb9ff" : flying ? "#9be9ff" : "#ffdc86";
      ctx.lineWidth = flying ? 0.065 : 0.11;
      ctx.stroke();
    }
    ctx.restore();
  }

  return { terrain, water, gate, king, tower, enemy, healthBar, coverage, TOWER_ART, ENEMY_ART };
})();
