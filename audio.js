"use strict";

// Audio de Bastión. Todo se sintetiza con Web Audio: no hay archivos de sonido.
//
// Dirección: una guardia medieval de frontera (madera, cuerda, cuero y bronce) a la escala de un castillo pequeño.
// - Música: suite modular en re dórico, 4/4 y 88 BPM, de 32 compases. Motivo del castillo: re–la–sol–mi.
//   Las capas (preparación, oleada, presión alta y jefe) comparten tempo y compás, así que entran y salen
//   sin cortar la melodía. El tempo no cambia con la velocidad del juego.
// - Efectos: cada torre tiene una firma (lanzamiento e impacto por separado, tres variantes), cada tropa numerosa
//   una señal de grupo y cada enemigo táctico una voz propia.
// - Mezcla por prioridad: daño a la base y jefes > habilidades > confirmaciones > armas > tropas > ambiente.
//   El golpe en el portón abre un hueco breve en la música y la artillería.
const gameAudio = (() => {
  const slider = document.getElementById("sound-volume");
  const toggle = document.getElementById("sound-toggle");
  const musicToggle = document.getElementById("music-toggle");
  const SETTINGS_KEY = "bastion.audio";
  const MUSIC_LEVEL = 0.5;
  // Prioridades: 0 alerta, 1 habilidad, 2 confirmación y música, 3 arma, 4 tropa, 5 ambiente.
  const VOICE_LIMIT = [60, 56, 52, 40, 30, 22];
  const BUS_LEVEL = [1, 0.95, 0.85, 0.66, 0.5, 0.4];
  const REVERB_SEND = [0.22, 0.3, 0.16, 0.14, 0.2, 0.45];

  let settings = { volume: 35, muted: false, music: true };
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (stored.style === "off") stored.music = false; // Ajuste de una versión anterior.
    delete stored.style;
    settings = { ...settings, ...stored };
  } catch { /* Valores por defecto. */ }
  if (slider) slider.value = String(settings.volume);

  let context, master, musicBus, musicDuck, reverb, noise;
  const buses = [];
  let voices = 0;
  const lastPlayed = {};
  const lastVariant = {};

  // ---------- utilidades ----------
  const midi = note => 440 * 2 ** ((note - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const vary = (value, amount = 0.06) => value * rand(1 - amount, 1 + amount);
  const trace = name => { if (typeof window !== "undefined" && window.__bastionAudioTrace) window.__bastionAudioTrace.push([+context.currentTime.toFixed(2), name]); };

  // Tres variantes por sonido; nunca repite la anterior.
  function variant(key) {
    let next = Math.floor(Math.random() * 3);
    if (next === lastVariant[key]) next = (next + 1) % 3;
    lastVariant[key] = next;
    return next;
  }

  function gate(key, gap, now) {
    if (now - (lastPlayed[key] ?? -Infinity) < gap) return false;
    lastPlayed[key] = now;
    return true;
  }

  function save() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Sin almacenamiento. */ }
  }

  function syncControls() {
    if (master) master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume / 100, context.currentTime, 0.03);
    if (musicBus) musicBus.gain.setTargetAtTime(settings.music ? MUSIC_LEVEL : 0, context.currentTime, 0.4);
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(settings.muted));
      toggle.textContent = settings.muted ? "Activar sonido" : "Silenciar";
    }
    if (musicToggle) {
      musicToggle.setAttribute("aria-pressed", String(settings.music));
      musicToggle.textContent = settings.music ? "Música: sí" : "Música: no";
    }
  }

  // Patio de piedra pequeño: primeras reflexiones nítidas y cola corta que se oscurece.
  function impulse(seconds) {
    const rate = context.sampleRate, length = Math.round(rate * seconds);
    const buffer = context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        low += ((Math.random() * 2 - 1) - low) * (0.5 - 0.42 * t);
        data[i] = low * (1 - t) ** 3;
      }
      for (const [ms, gain] of [[9, 0.5], [17, 0.36], [27, 0.26], [41, 0.18]]) {
        const at = Math.round((ms + channel * 3) / 1000 * rate);
        if (at < length) data[at] += gain * (channel ? -1 : 1);
      }
    }
    return buffer;
  }

  function build() {
    context = new AudioContext();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.2;
    master = context.createGain();
    master.gain.value = settings.muted ? 0 : settings.volume / 100;
    master.connect(compressor).connect(context.destination);

    reverb = context.createConvolver();
    reverb.buffer = impulse(2.2);
    const wet = context.createGain();
    wet.gain.value = 0.45;
    reverb.connect(wet).connect(master);

    // Música: realce cálido de graves y presencia en medios para altavoces pequeños.
    musicBus = context.createGain();
    musicBus.gain.value = settings.music ? MUSIC_LEVEL : 0;
    musicDuck = context.createGain();
    const warmth = context.createBiquadFilter();
    warmth.type = "lowshelf"; warmth.frequency.value = 200; warmth.gain.value = 2.5;
    const air = context.createBiquadFilter();
    air.type = "lowpass"; air.frequency.value = 7000;
    musicBus.connect(warmth).connect(air).connect(musicDuck).connect(master);
    const musicSend = context.createGain();
    musicSend.gain.value = 0.6;
    air.connect(musicSend).connect(reverb);

    BUS_LEVEL.forEach((level, index) => {
      const bus = context.createGain();
      bus.gain.value = level;
      bus.connect(master);
      const send = context.createGain();
      send.gain.value = REVERB_SEND[index];
      bus.connect(send).connect(reverb);
      buses.push({ node: bus, level });
    });

    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) context.suspend().catch(() => {});
      else if (started) context.resume().catch(() => {});
    });
  }

  // Abre un hueco breve: baja la música y los buses indicados y los devuelve enseguida.
  function duck(priorities, depth, hold, release, music = depth) {
    const now = context.currentTime;
    const dip = (param, base, to) => {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(base * to, now, 0.015);
      param.setTargetAtTime(base, now + hold, release);
    };
    for (const index of priorities) dip(buses[index].node.gain, buses[index].level, depth);
    dip(musicDuck.gain, 1, music);
  }

  let started = false;
  function unlock() {
    if (!window.AudioContext) return;
    if (!context) build();
    started = true;
    if (context.state === "suspended") context.resume().catch(() => {});
    music.start();
  }

  // ---------- bloques de síntesis ----------
  function voice(at, duration, output, priority) {
    if (voices >= VOICE_LIMIT[priority]) return null;
    voices++;
    const gain = context.createGain();
    gain.gain.value = 0; // Callada hasta que empieza su envolvente; si no, un sonido programado a futuro puede colar un chasquido.
    gain.connect(output);
    setTimeout(() => { voices--; gain.disconnect(); }, (at - context.currentTime + duration + 0.25) * 1000);
    return gain;
  }

  // Paneo moderado: las diferencias de timbre y ritmo se conservan en mono.
  function panned(x, output) {
    if (x === undefined || !context.createStereoPanner) return output;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (x / 12) * 1.2 - 0.6));
    pan.connect(output);
    return pan;
  }

  function envelope(gain, at, attack, decay, level) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  // Juego de herramientas ligado a una salida y una prioridad.
  // trim ajusta el volumen de todo lo que suene por este juego; x lo sitúa en el tablero.
  function kit(bus, priority, trim = 1, x) {
    const out = panned(x, bus);
    const S = {
      out, priority, trim,
      fork: position => kit(bus, priority, trim, position), // Mismo sonido, en otro punto del tablero.
      tone({ at, freq, to, type = "sine", attack = 0.005, decay = 0.3, level = 0.2, filter, q = 1, vibrato, tremolo }) {
        const g = voice(at, attack + decay, out, priority);
        if (!g) return;
        const osc = context.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, at);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
        const end = at + attack + decay + 0.05;
        if (vibrato) {
          const lfo = context.createOscillator(), depth = context.createGain();
          lfo.frequency.value = vibrato.rate;
          depth.gain.value = freq * vibrato.depth;
          lfo.connect(depth).connect(osc.frequency);
          lfo.start(at); lfo.stop(end);
        }
        envelope(g, at, attack, decay, level * trim);
        let node = osc;
        if (filter) {
          const f = context.createBiquadFilter();
          f.type = filter.type || "lowpass";
          f.frequency.setValueAtTime(filter.from, at);
          if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, at + attack + decay);
          f.Q.value = q;
          node = node.connect(f);
        }
        if (tremolo) {
          const trem = context.createGain(), lfo = context.createOscillator(), depth = context.createGain();
          trem.gain.value = 1 - tremolo.depth / 2;
          lfo.frequency.setValueAtTime(tremolo.rate, at);
          if (tremolo.to) lfo.frequency.linearRampToValueAtTime(tremolo.to, at + attack + decay);
          depth.gain.value = tremolo.depth / 2;
          lfo.connect(depth).connect(trem.gain);
          lfo.start(at); lfo.stop(end);
          node = node.connect(trem);
        }
        node.connect(g);
        osc.start(at);
        osc.stop(end);
      },
      hiss({ at, decay = 0.2, level = 0.2, type = "bandpass", from = 1000, to, q = 1, attack = 0.003 }) {
        const g = voice(at, attack + decay, out, priority);
        if (!g) return;
        const src = context.createBufferSource();
        src.buffer = noise;
        src.playbackRate.value = rand(0.85, 1.15);
        const f = context.createBiquadFilter();
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(from, at);
        if (to) f.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
        // Un filtro estrecho deja pasar muy poca energía: se compensa para que «level» signifique lo mismo en todos.
        envelope(g, at, attack, decay, trim * (type === "bandpass" ? level * Math.min(5, 1.2 * Math.sqrt(q)) : level));
        src.connect(f).connect(g);
        src.start(at, Math.random());
        src.stop(at + attack + decay + 0.05);
      },
      // Golpe grave: el tono casi no cambia de afinación (un barrido amplio suena a elástico); el cuerpo es ruido grave.
      thud(at, { freq = 90, decay = 0.25, level = 0.2, click = 0.4 } = {}) {
        const f = Math.min(vary(freq), 130);
        S.tone({ at, freq: f, to: f * 0.82, decay: decay * 0.8, level: level * 0.8 });
        S.hiss({ at, decay, level: level * 0.7, type: "lowpass", from: f * 5, to: f * 1.5 });
        if (click) S.hiss({ at, decay: 0.022, level: level * click, type: "highpass", from: 1800 });
      },
      // Chasquido seco y resonante: madera, pestillo, cuerda que se suelta.
      // Es la respuesta de un resonador a un golpe (tono fijo que se apaga enseguida), así que siempre suena igual de fuerte;
      // con ruido de banda estrecha el volumen salía errático.
      clack(at, level = 0.1, pitch = 1200, q = 6, decay = 0.03) {
        const f = vary(pitch, 0.06), ring = decay * (0.7 + q / 9);
        S.tone({ at, freq: f, attack: 0.002, decay: ring, level: level * 1.2 });
        S.tone({ at, freq: f * 2.42, attack: 0.002, decay: ring * 0.6, level: level * 0.4 });
        S.hiss({ at, decay: 0.008, level: level * 0.45, type: "highpass", from: 4500 });
      },
      // Crujido de madera bajo carga: pulsos de roce (stick-slip) filtrados por la resonancia de la pieza.
      creak(at, level = 0.06, resonance = 360, length = 0.12, rate = 58) {
        S.tone({ at, freq: rate, to: rate * 1.18, type: "sawtooth", attack: 0.03, decay: length, level: level * 5, filter: { type: "bandpass", from: resonance }, q: 5 });
        S.tone({ at, freq: rate * 1.5, to: rate * 1.7, type: "sawtooth", attack: 0.03, decay: length * 0.8, level: level * 2.5, filter: { type: "bandpass", from: resonance * 2.3 }, q: 5 });
      },
      // Algo que corta el aire: ruido que pasa de agudo a grave, sin tono.
      whoosh(at, level = 0.05, from = 4200, to = 1500, decay = 0.14, q = 1.6) {
        S.hiss({ at, attack: 0.012, decay, level, from: vary(from, 0.08), to, q });
      },
      // Lámina o pieza de metal: parciales inarmónicos fijos y muy cortos.
      metal(at, level = 0.03, base = 1200, decay = 0.1, ratios = [1, 1.47, 2.09, 2.83]) {
        const f = vary(base, 0.04);
        ratios.forEach((ratio, i) => S.tone({ at, freq: f * ratio, decay: decay / (1 + i * 0.35), level: level / (1 + i * 0.6) }));
      },
      // Voz grave sin palabras: diente de sierra por dos formantes, con muy poca caída de tono.
      voiced(at, { freq = 120, decay = 0.16, level = 0.07, formants = [650, 1100], attack = 0.015, fall = 0.9, vibrato } = {}) {
        formants.forEach((formant, i) => S.tone({ at, freq, to: freq * fall, type: "sawtooth", attack, decay, level: level * (i ? 0.6 : 1), vibrato,
          filter: { type: "bandpass", from: formant }, q: 5 }));
      },
      // Respiración: el ruido crece y se corta (suena a inhalar).
      inhale(at, level = 0.05, length = 0.35, from = 900, to = 2200) {
        const g = voice(at, length, out, priority);
        if (!g) return;
        const src = context.createBufferSource();
        src.buffer = noise;
        const f = context.createBiquadFilter();
        f.type = "bandpass"; f.Q.value = 1.4;
        f.frequency.setValueAtTime(from, at);
        f.frequency.exponentialRampToValueAtTime(to, at + length);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(level * trim, at + length * 0.92);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length);
        src.connect(f).connect(g);
        src.start(at, Math.random());
        src.stop(at + length + 0.05);
      },
    };
    return S;
  }

  // ---------- instrumentos de la música ----------
  // Laúd de cuerdas de tripa (Karplus-Strong): cada nota se calcula una vez y se guarda.
  const strings = new Map();
  function stringBuffer(note) {
    if (strings.has(note)) return strings.get(note);
    const rate = context.sampleRate, period = Math.round(rate / midi(note));
    const seconds = note < 55 ? 2.4 : note < 67 ? 1.9 : 1.5;
    const buffer = context.createBuffer(1, Math.round(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let smooth = 0;
    const brightness = note < 55 ? 0.28 : 0.42; // La tripa es más oscura que el metal.
    for (let i = 0; i < period; i++) { smooth += ((Math.random() * 2 - 1) - smooth) * brightness; data[i] = smooth; }
    const damping = note < 55 ? 0.9972 : note < 67 ? 0.9962 : 0.9948;
    for (let i = period; i < data.length; i++) data[i] = (data[i - period] + data[i - period + 1]) * 0.5 * damping;
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    for (let i = 0; i < data.length; i++) data[i] /= peak || 1;
    strings.set(note, buffer);
    return buffer;
  }

  function pluck(at, note, level, out, pan = 0, priority = 2) {
    const g = voice(at, 1.7, out, priority);
    if (!g) return;
    const src = context.createBufferSource();
    src.buffer = stringBuffer(note);
    src.detune.value = rand(-4, 4);
    g.gain.setValueAtTime(level, at);
    g.gain.setTargetAtTime(0.0001, at + 1.1, 0.25);
    let node = src;
    if (pan && context.createStereoPanner) {
      const p = context.createStereoPanner();
      p.pan.value = pan;
      node = src.connect(p);
    }
    node.connect(g);
    src.start(at);
  }

  // Flauta de madera en registro medio: entra con soplo y el vibrato llega tarde.
  function flute(at, note, length, level, out) {
    const g = voice(at, length + 0.35, out, 2);
    if (!g) return;
    const f = midi(note);
    const body = context.createOscillator();
    body.frequency.setValueAtTime(f * 0.988, at);
    body.frequency.exponentialRampToValueAtTime(f, at + 0.06);
    const octave = context.createOscillator();
    octave.frequency.value = f * 2;
    const oGain = context.createGain();
    oGain.gain.value = 0.14;
    const lfo = context.createOscillator();
    lfo.frequency.value = 4.8;
    const depth = context.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.005, at + Math.min(0.6, length * 0.7));
    lfo.connect(depth).connect(body.frequency);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level * 1.15, at + 0.05);
    g.gain.exponentialRampToValueAtTime(level, at + 0.14);
    g.gain.setValueAtTime(level, at + Math.max(0.15, length - 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.3);
    const pan = context.createStereoPanner?.();
    if (pan) { pan.pan.value = 0.2; pan.connect(g); }
    const tail = pan ?? g;
    body.connect(tail);
    octave.connect(oGain).connect(tail);
    for (const node of [body, octave, lfo]) { node.start(at); node.stop(at + length + 0.35); }
    const S = kit(out, 2);
    S.hiss({ at, attack: 0.02, decay: 0.08, level: level * 0.2, from: f * 2.5, q: 1.2 });
    S.hiss({ at: at + 0.05, attack: 0.08, decay: length, level: level * 0.045, from: f * 3, q: 0.8 });
  }

  // Viola: cuerda frotada con cuerpo de madera. Sostiene notas largas o toca cortas (staccato).
  function viola(at, note, length, level, out, { attack = 0.14, release = 0.3, pan = -0.1, priority = 2 } = {}) {
    const g = voice(at, length + release, out, priority);
    if (!g) return;
    const f = midi(note);
    const tone = context.createBiquadFilter();
    tone.type = "lowpass"; tone.frequency.value = Math.min(2400, f * 6);
    const body = context.createBiquadFilter();
    body.type = "peaking"; body.frequency.value = 480; body.Q.value = 1.2; body.gain.value = 5;
    const lfo = context.createOscillator(), depth = context.createGain();
    lfo.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.004, at + Math.min(0.5, length));
    lfo.connect(depth);
    for (const detune of [-5, 4]) {
      const osc = context.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = detune;
      depth.connect(osc.frequency);
      osc.connect(tone);
      osc.start(at); osc.stop(at + length + release + 0.05);
    }
    lfo.start(at); lfo.stop(at + length + release + 0.05);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + attack);
    g.gain.setValueAtTime(level, at + Math.max(attack, length));
    g.gain.linearRampToValueAtTime(0.0001, at + Math.max(attack, length) + release);
    let node = tone.connect(body);
    if (pan && context.createStereoPanner) {
      const p = context.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(g);
  }

  // Cuerno grave de guardia.
  function horn(at, note, length, level, out, priority = 2, trim = 1) {
    const S = kit(out, priority, trim);
    S.tone({ at, freq: midi(note), type: "sawtooth", attack: 0.07, decay: length, level, filter: { from: 520, to: 760 }, vibrato: { rate: 5, depth: 0.003 } });
    S.tone({ at, freq: midi(note) * 2, attack: 0.07, decay: length * 0.8, level: level * 0.25 });
    S.hiss({ at, attack: 0.05, decay: length * 0.6, level: level * 0.08, from: 700, q: 1 });
  }

  const drums = (out, priority = 2) => {
    const S = kit(out, priority);
    return {
      frame(at, level, low = 84) { S.thud(at, { freq: low, decay: 0.26, level, click: 0.2 }); S.hiss({ at, decay: 0.06, level: level * 0.3, from: 900, q: 2 }); },
      rim(at, level) { S.clack(at, level, 1750, 11, 0.022); },
      dry(at, level) { S.hiss({ at, decay: 0.045, level, from: 330, q: 3 }); S.tone({ at, freq: 150, to: 130, decay: 0.05, level: level * 0.6 }); },
      big(at, level, low = 50) { S.tone({ at, freq: low, to: low * 0.86, decay: 0.6, level }); S.hiss({ at, decay: 0.3, level: level * 0.5, type: "lowpass", from: 320, to: 90 }); S.hiss({ at, decay: 0.03, level: level * 0.3, from: 500, q: 2 }); },
      leather(at, level) { S.hiss({ at, decay: 0.028, level, type: "lowpass", from: 950, to: 320 }); },
    };
  };

  // ---------- la suite ----------
  // Acordes de re dórico: [bajo, quinta grave para la viola, tres notas de arpegio].
  const CHORD = {
    Dm: [38, 57, 62, 65, 69], C: [36, 55, 60, 64, 67], G: [43, 50, 55, 59, 62],
    Am: [45, 52, 57, 60, 64], F: [41, 48, 53, 57, 60], Em: [40, 47, 52, 55, 59],
  };
  // 32 compases. Cada evento es [corchea (0–7), duración en corcheas, nota].
  // El motivo re–la–sol–mi aparece en los compases 1–2 (laúd pregunta, flauta responde tarde) y 17 (flauta sola),
  // y descansa entre medias. El si natural (71) suena en los compases de sol y mi menor, como alivio.
  // En 25–32 calla la flauta y el laúd conversa consigo mismo en dos registros.
  const bar = (chord, flute = [], lute = []) => ({ chord, flute, lute, taken: new Set(lute.flatMap(([slot, length]) => Array.from({ length }, (_, i) => slot + i))) });
  const SCORE = [
    bar("Dm", [], [[0, 2, 62], [2, 4, 69]]),
    bar("Dm", [[4, 2, 79], [6, 2, 76]]),
    bar("C", [[0, 3, 76], [3, 1, 74], [4, 4, 72]]),
    bar("Dm", [[0, 6, 74]]),
    bar("Dm"),
    bar("G", [[2, 2, 71], [4, 2, 74], [6, 2, 79]]),
    bar("Am", [[0, 4, 76], [4, 2, 72], [6, 2, 71]]),
    bar("Dm", [[0, 6, 69]]),
    bar("F", [[0, 3, 77], [3, 1, 76], [4, 4, 72]]),
    bar("C", [[0, 2, 76], [2, 2, 79], [4, 4, 76]]),
    bar("Dm", [[0, 3, 74], [3, 1, 77], [4, 4, 81]]),
    bar("Am", [[0, 6, 76]]),
    bar("F", [], [[0, 2, 65], [2, 2, 69], [4, 4, 72]]),
    bar("G", [[0, 2, 71], [2, 2, 74], [4, 4, 79]]),
    bar("Em", [[0, 2, 76], [2, 2, 71], [4, 2, 76], [6, 2, 79]]),
    bar("Dm", [[0, 8, 74]]),
    bar("Dm", [[0, 2, 74], [2, 2, 81], [4, 2, 79], [6, 2, 76]]),
    bar("Dm"),
    bar("C", [], [[0, 2, 64], [2, 2, 67], [4, 4, 72]]),
    bar("Dm", [[0, 2, 77], [2, 2, 76], [4, 4, 74]]),
    bar("Dm"),
    bar("G", [[0, 3, 79], [3, 1, 77], [4, 2, 74], [6, 2, 71]]),
    bar("C", [[0, 2, 72], [2, 2, 76], [4, 4, 79]]),
    bar("Dm", [[0, 6, 74]]),
    bar("Dm", [], [[0, 2, 74], [2, 2, 77], [4, 4, 81]]),
    bar("Am", [], [[2, 2, 57], [4, 2, 60], [6, 2, 64]]),
    bar("G", [], [[0, 2, 79], [2, 2, 74], [4, 4, 71]]),
    bar("Dm", [], [[2, 2, 62], [4, 2, 57], [6, 2, 62]]),
    bar("F", [], [[0, 2, 77], [2, 2, 72], [4, 2, 69], [6, 2, 72]]),
    bar("C", [], [[2, 2, 60], [4, 2, 64], [6, 2, 67]]),
    bar("Am", [], [[0, 2, 76], [2, 2, 72], [4, 4, 69]]),
    bar("Dm", [], [[0, 8, 62], [0, 8, 74]]),
  ];
  const EIGHTH = 60 / 88 / 2;

  // Estado de la escena que manda el juego.
  const scene = { phase: "calm", boss: null, pressure: false, family: null, counts: {}, water: false };

  const music = (() => {
    let timer = null, nextBeat = 0, beat = 0, clearUntil = -1, bossSeen = null;

    function scheduleBeat(at) {
      const index = Math.floor(beat / 4) % 32;
      const measure = SCORE[index];
      const chord = CHORD[measure.chord];
      const step = beat % 4;
      const swing = () => rand(-0.007, 0.007);
      const kitDrums = drums(musicBus);
      const combat = scene.phase === "battle";
      // Al aparecer un jefe: el resto de este compás y el siguiente quedan despejados para oírlo.
      if (scene.boss !== bossSeen) { bossSeen = scene.boss; if (bossSeen) clearUntil = Math.ceil((beat + 1) / 4) * 4 + 4; }
      const clear = beat < clearUntil;
      const boss = combat && scene.boss && !clear;
      const pressure = combat && scene.pressure && !clear;
      const gap = index % 4 === 3 && step >= 2; // Hueco al final de cada frase: se oyen disparos, alas y avisos.
      const siegeBar = combat && scene.family === "siege" && index % 2 === 0;

      // --- Preparación, «La guardia del alba»: siempre suena y es la base de las demás capas.
      if (step === 0) viola(at, chord[1], EIGHTH * 8.3, boss ? 0.036 : 0.03, musicBus);
      for (let half = 0; half < 2; half++) {
        const slot = step * 2 + half, t = at + half * EIGHTH + swing();
        for (const [start, , note] of measure.lute) if (start === slot) pluck(t, note, 0.2, musicBus, note > 70 ? 0.1 : -0.3);
        if (!measure.taken.has(slot) && half === 0) {
          if (slot === 0) pluck(t, chord[0] + 12, 0.19, musicBus, -0.15);
          else pluck(t, chord[slot === 4 ? 3 : 2], 0.085, musicBus, -0.25);
        }
        for (const [start, length, note] of measure.flute) if (start === slot) flute(t, note, length * EIGHTH * 0.95, 0.07, musicBus);
      }
      if (!combat || clear) { beat++; return EIGHTH * 2; }

      // --- Oleada, «Polvo en los caminos»: tambor de marco, aro y una figura que pasa de las cuerdas al laúd.
      const quiet = gap || (siegeBar && step > 0);
      if (!quiet) {
        if (step === 0) kitDrums.frame(at, pressure ? 0.13 : 0.16);
        if (step === 2) kitDrums.frame(at + EIGHTH, 0.085, 104);
        if (step === 1 || step === 3) kitDrums.rim(at, 0.05);
        const figure = [chord[2], chord[3], chord[4], chord[3]];
        if (index % 2 === 0 && step < 2) for (let half = 0; half < 2; half++) viola(at + half * EIGHTH, figure[step * 2 + half], EIGHTH * 0.55, 0.036, musicBus, { attack: 0.012, release: 0.08, pan: 0.25 });
        if (index % 2 === 1 && step >= 2) for (let half = 0; half < 2; half++) pluck(at + half * EIGHTH, figure[(step - 2) * 2 + half] + 12, 0.075, musicBus, 0.3);
      }

      // --- Variación según la familia de la oleada.
      if (!gap) {
        if (scene.family === "wolves" && step >= 2) for (let i = 0; i < 4; i++) kitDrums.leather(at + i * EIGHTH / 2, i % 2 ? 0.03 : 0.045);
        if (scene.family === "shields" && (step === 0 || step === 2)) kitDrums.dry(at, 0.1);
        if (scene.family === "air" && index % 2 === 1 && step >= 2) for (let half = 0; half < 2; half++) pluck(at + half * EIGHTH, chord[1 + (step - 2) * 2 + half] + 24, 0.06, musicBus, 0.35);
        if (siegeBar && step === 0) kitDrums.big(at, 0.17, 46);
      }

      // --- Presión alta, «Ante el portón»: mismo tempo, pulso subdividido, viola grave y segunda cuerda a contratiempo.
      if (pressure) {
        for (let half = 0; half < 2; half++) {
          const slot = step * 2 + half;
          kitDrums.dry(at + half * EIGHTH, slot % 3 === 0 ? 0.07 : 0.035);
          if (half === 1 && !gap) pluck(at + EIGHTH, chord[3] + 12, 0.065, musicBus, 0.3);
        }
        viola(at, chord[0] + 12, EIGHTH * 1.5, 0.034, musicBus, { attack: 0.03, release: 0.12, pan: -0.2 });
      }

      // --- Jefe, «El quinto estandarte»: pulso pesado y espaciado, con un color por jefe.
      if (boss) {
        if (step === 0) kitDrums.big(at, 0.2);
        if (step === 2 && index % 2 === 0) kitDrums.big(at + EIGHTH, 0.12);
        if (scene.boss === "commander") { // Tambor marcial.
          if (step === 0) { kitDrums.dry(at, 0.09); kitDrums.dry(at + EIGHTH / 2, 0.05); kitDrums.dry(at + EIGHTH, 0.07); }
          if (step === 2 || step === 3) kitDrums.dry(at, 0.075);
        } else if (scene.boss === "dragon") { // Aire y cuerda frotada que asciende.
          if (step === 0) viola(at, [62, 64, 65, 67][index % 4], EIGHTH * 7.5, 0.032, musicBus, { attack: 0.5, pan: 0.2 });
          if (step === 0 && index % 2 === 0) kit(musicBus, 2).hiss({ at, attack: 1.3, decay: 1.2, level: 0.02, from: 900, q: 0.7 });
        } else if (step === 0 || (step === 2 && index % 2)) { // Gigante: maza de cuero sobre un parche grande.
          kitDrums.big(at, step === 0 ? 0.24 : 0.1, 40);
        }
      }
      beat++;
      return EIGHTH * 2;
    }

    function tick() {
      if (!context || context.state !== "running") return;
      if (nextBeat < context.currentTime) nextBeat = context.currentTime + 0.1; // Tras una pausa larga no acumula compases.
      while (nextBeat < context.currentTime + 0.4) nextBeat += scheduleBeat(nextBeat);
    }

    return {
      get playing() { return timer !== null; },
      start(delay = 0.4) {
        if (timer || !context || scene.phase === "lost") return;
        nextBeat = context.currentTime + delay;
        beat = 0;
        clearUntil = -1;
        bossSeen = scene.boss;
        timer = setInterval(tick, 90);
      },
      stop() { clearInterval(timer); timer = null; },
    };
  })();

  // ---------- torres: lanzamiento ----------
  // Cada función recibe (inicio, herramientas, opciones). v es la variante (0–2); firm indica nivel 3 o 4.
  const SHOTS = {
    // Vigía, «tik–fiu»: cuerda fina soltada con los dedos y un soplo corto de flecha. Ligera, seca y discreta.
    watch(at, S, { v, firm, crowd }) {
      S.clack(at, 0.05 * crowd, [3000, 3350, 2750][v], firm ? 9 : 6, 0.016);
      S.whoosh(at + 0.012, 0.03 * crowd, [6400, 7000, 5800][v], 3400, [0.08, 0.07, 0.095][v], 2.2);
    },
    // Catapulta, «clac–tum»: gemido corto de la unión de madera y el brazo contra su tope.
    catapult(at, S, { v, firm }) {
      S.creak(at, 0.07, [340, 400, 300][v], 0.1);
      S.clack(at + [0.11, 0.1, 0.125][v], 0.12, [720, 800, 650][v], firm ? 9 : 7, 0.035);
      S.thud(at + [0.13, 0.12, 0.145][v], { freq: 78, decay: 0.2, level: 0.17, click: 0.2 });
    },
    // Ballesta pesada, «chak–tac»: pestillo metálico, cuerda gruesa y salida recta.
    ballista(at, S, { v, firm }) {
      S.metal(at, 0.016, [3100, 3400, 2850][v], 0.03, [1, 1.52]);
      S.clack(at, 0.09, [2100, 2300, 1900][v], 10, 0.02);
      S.clack(at + 0.018, 0.1, [250, 275, 230][v], 4, 0.06);
      if (firm) S.metal(at + 0.03, 0.01, 2500, 0.05, [1]);
      S.whoosh(at + 0.03, 0.035, 3000, 1300, 0.1, 2);
    },
    // Campanario: campana pequeña de bronce con maza envuelta; ataque redondo y ondulación que se frena.
    bell(at, S, { v, branch }) {
      const base = [640, 668, 615][v] * (branch === 1 ? 0.8 : 1);
      [[1, 0.032, 1.0], [2.0, 0.014, 0.6], [2.76, 0.012, 0.45], [4.07, branch === 0 ? 0.01 : 0.005, 0.3]].forEach(([ratio, level, decay]) =>
        S.tone({ at, freq: base * ratio, to: base * ratio * 0.985, attack: 0.012, decay, level, tremolo: { rate: 6, to: 2.5, depth: 0.5 } }));
      S.hiss({ at, decay: 0.03, level: 0.02, type: "lowpass", from: 700 });
    },
    // Cañón: pólvora corta, cuerpo medio-grave y un único golpe de retroceso en el carro.
    cannon(at, S, { v, branch }) {
      const dry = branch === 1; // Culebrina: boca más seca y recuperación breve.
      S.hiss({ at, decay: dry ? 0.03 : 0.045, level: 0.26, type: "highpass", from: dry ? 1500 : 950 });
      S.tone({ at, freq: [96, 104, 90][v], to: 76, decay: dry ? 0.2 : 0.34, level: 0.26 });
      S.hiss({ at, decay: dry ? 0.22 : 0.4, level: 0.24, type: "lowpass", from: dry ? 2600 : 1900, to: 220 });
      S.hiss({ at, decay: 0.12, level: 0.1, from: 620, q: 1.2 }); // Cuerpo en medios: se oye en altavoces pequeños.
      S.clack(at + [0.16, 0.15, 0.175][v], 0.11, 430, 6, 0.04); // Retroceso del carro.
      S.thud(at + 0.165, { freq: 70, decay: 0.1, level: 0.08, click: 0 });
      if (dry) S.clack(at + 0.25, 0.05, 1500, 10, 0.018);
    },
    // Caldero, «glup»: vuelco de líquido viscoso.
    oil(at, S, { v }) {
      S.tone({ at, freq: [300, 330, 275][v], attack: 0.012, decay: 0.055, level: 0.1 });
      S.tone({ at: at + [0.07, 0.06, 0.08][v], freq: [390, 430, 360][v], attack: 0.012, decay: 0.065, level: 0.09 });
      S.hiss({ at: at + 0.03, attack: 0.03, decay: 0.12, level: 0.03, type: "lowpass", from: 500 });
    },
    // Trabuquete, primeros dos tiempos: el contrapeso cae y la cuerda se desenrolla. El tercero es el impacto, lejos.
    trebuchet(at, S, { v, firm }) {
      S.creak(at, 0.1, [360, 400, 330][v], 0.22, 46);
      S.thud(at + 0.06, { freq: 56, decay: 0.42, level: 0.3, click: 0.25 });
      S.clack(at + 0.07, 0.1, 560, firm ? 9 : 6, 0.05);
      for (let i = 0; i < 7; i++) S.clack(at + 0.18 + i * (0.05 - i * 0.004), 0.045 - i * 0.004, 1300 + i * 90, 9, 0.014);
      S.whoosh(at + 0.2, 0.05, 1500, 500, 0.36, 1.4);
    },
    // Arpón antiaéreo, «tchak–ziing»: muelle metálico corto y un cable que canta al tensarse (ruido resonante, no un tono).
    harpoon(at, S, { v, firm }) {
      S.clack(at, 0.09, [1500, 1650, 1380][v], 10, 0.022);
      S.metal(at, 0.02, [1180, 1290, 1090][v], firm ? 0.1 : 0.07, [1, 1.47, 2.09]);
      S.hiss({ at: at + 0.02, attack: 0.02, decay: 0.2, level: 0.06, from: [1500, 1650, 1400][v], to: 2500, q: 22 });
    },
  };
  // Separación mínima entre disparos iguales en la misma zona del tablero.
  const SHOT_GAP = { watch: 0.085, catapult: 0.16, ballista: 0.11, bell: 1.6, cannon: 0.17, oil: 0.3, trebuchet: 0.3, harpoon: 0.12 };

  // ---------- torres: impacto ----------
  // Tiempo aproximado de vuelo de cada proyectil (coincide con effects.js).
  const FLIGHT = { watch: 0.15, catapult: 0.55, ballista: 0.17, cannon: 0.3, oil: 0.42, trebuchet: 0.9, harpoon: 0.22 };
  const IMPACTS = {
    watch(at, S) { S.clack(at, 0.04, 950, 4, 0.02); },
    // Piedra: tierra en el centro y grava que se abre hacia los lados. Racimo añade rebotes pequeños.
    catapult(at, S, { K, branch }) {
      S.thud(at, { freq: 70, decay: 0.2, level: 0.13, click: 0.2 });
      S.hiss({ at, decay: 0.22, level: 0.09, type: "lowpass", from: 1300, to: 240 });
      for (const side of [-2.4, 2.4]) for (let i = 0; i < 3; i++) K(side).clack(at + 0.04 + i * rand(0.03, 0.06), 0.035, vary(2100, 0.25), 5, 0.02);
      if (branch === 0) [0.14, 0.25, 0.34].forEach((delay, i) => K(i % 2 ? 1.5 : -1.5).thud(at + delay, { freq: 95, decay: 0.07, level: 0.07 - i * 0.015, click: 0.5 }));
    },
    ballista(at, S) { S.thud(at, { freq: 110, decay: 0.07, level: 0.11, click: 0.5 }); S.clack(at, 0.05, 800, 5, 0.02); },
    // Bombarda: termina ancha, con tierra desplazada.
    cannon(at, S, { K, branch }) {
      S.hiss({ at, decay: 0.035, level: 0.16, type: "highpass", from: 1200 });
      S.tone({ at, freq: vary(62), to: 50, decay: 0.38, level: 0.24 });
      S.hiss({ at, decay: 0.4, level: 0.18, type: "lowpass", from: 2600, to: 130 });
      if (branch === 0) for (const side of [-3, 3]) { K(side).hiss({ at: at + 0.05, attack: 0.04, decay: 0.5, level: 0.08, type: "lowpass", from: 900, to: 160 }); for (let i = 0; i < 3; i++) K(side).clack(at + 0.1 + i * 0.07, 0.03, vary(1800, 0.3), 5, 0.02); }
    },
    // Caldero, «shhh»: primer contacto claro y quemadura como crepitar bajo.
    oil(at, S, { crackle }) {
      S.hiss({ at, decay: 0.2, level: 0.07, type: "highpass", from: 3800 });
      S.hiss({ at, decay: 0.12, level: 0.05, from: 1500, to: 700, q: 1.2 });
      if (crackle) for (let i = 0; i < 9; i++) S.hiss({ at: at + 0.15 + i * rand(0.07, 0.16), decay: rand(0.006, 0.014), level: rand(0.02, 0.05), type: "highpass", from: vary(2400, 0.3) });
    },
    // Trabuquete, tercer tiempo: la piedra lejana hunde el terreno.
    trebuchet(at, S, { K }) {
      S.tone({ at, freq: vary(48), to: 40, decay: 0.7, level: 0.32 });
      S.hiss({ at, decay: 0.6, level: 0.2, type: "lowpass", from: 1100, to: 80 });
      S.hiss({ at, decay: 0.18, level: 0.08, from: 420, q: 1.5 });
      for (const side of [-2, 2]) for (let i = 0; i < 3; i++) K(side).clack(at + 0.1 + i * rand(0.05, 0.1), 0.03, vary(1500, 0.35), 5, 0.02);
    },
    // Arpón: tirón seco en altura.
    harpoon(at, S) { S.clack(at, 0.07, 620, 5, 0.025); S.metal(at + 0.01, 0.014, 1650, 0.05, [1, 1.47]); },
  };
  // Proyectil detenido por un escudo: «toc» de madera con borde metálico.
  function blocked(at, S) { S.clack(at, 0.085, 640, 7, 0.035); S.metal(at, 0.012, 2300, 0.035, [1, 1.5]); }
  // Virote que perfora un escudo: lámina de metal amortiguada por madera y un chasquido seco.
  function pierced(at, S) { S.metal(at, 0.03, 1250, 0.055, [1, 1.38, 1.98]); S.clack(at, 0.08, 520, 6, 0.03); S.hiss({ at: at + 0.012, decay: 0.012, level: 0.09, type: "highpass", from: 5000 }); }
  // Proyectil contra el ariete: vibración profunda del bastidor.
  function frame(at, S) { S.tone({ at, freq: vary(66), decay: 0.3, level: 0.1, tremolo: { rate: 24, depth: 0.7 } }); S.clack(at, 0.05, 300, 5, 0.04); }
  const IMPACT_GAP = { watch: 0.08, catapult: 0.14, ballista: 0.1, cannon: 0.16, oil: 0.3, trebuchet: 0.25, harpoon: 0.11 };

  // ---------- enemigos: voz al caer ----------
  const DEATHS = {
    raider(at, S, v) { S.voiced(at, { freq: [138, 150, 126][v], decay: [0.13, 0.11, 0.15][v], level: 0.05 }); S.hiss({ at, decay: 0.09, level: 0.02, from: 900, q: 1.5 }); },
    guard(at, S, v) { S.voiced(at, { freq: [112, 120, 104][v], decay: 0.17, level: 0.055, formants: [560, 980] }); blocked(at + 0.09, S); },
    wolf(at, S, v) { S.hiss({ at, decay: 0.09, level: 0.06, from: [1500, 1700, 1350][v], to: 950, q: 3 }); S.tone({ at, freq: [640, 690, 600][v], to: 560, type: "triangle", decay: 0.07, level: 0.025 }); },
    rider(at, S) { S.thud(at, { freq: 85, decay: 0.16, level: 0.1, click: 0.3 }); for (let i = 0; i < 3; i++) S.metal(at + 0.03 + i * 0.04, 0.008, vary(3200, 0.15), 0.03, [1]); snort(at + 0.08, S); },
    crow(at, S, v) { caw(at, S, 0.05, v); for (let i = 0; i < 3; i++) flap(at + 0.05 + i * 0.05, S, 0.035); },
    monk(at, S) { S.voiced(at, { freq: 110, decay: 0.3, level: 0.05, formants: [420, 800], fall: 0.95 }); S.voiced(at + 0.26, { freq: 92, decay: 0.45, level: 0.04, formants: [400, 760], fall: 0.95 }); },
    // Zapador: pequeña rotura mecánica.
    sapper(at, S) { for (let i = 0; i < 4; i++) S.clack(at + i * rand(0.025, 0.05), 0.07, vary(1700, 0.3), 9, 0.014); S.thud(at + 0.09, { freq: 110, decay: 0.1, level: 0.1, click: 0.7 }); S.metal(at + 0.1, 0.012, 2100, 0.06, [1, 1.6]); },
    ram(at, S) { for (let i = 0; i < 4; i++) S.clack(at + i * rand(0.03, 0.07), 0.1, vary(480, 0.3), 5, 0.045); S.thud(at + 0.12, { freq: 62, decay: 0.38, level: 0.2, click: 0.15 }); chain(at + 0.2, S, 0.04); },
  };
  const DEATH_GAP = { raider: 0.4, guard: 0.35, wolf: 0.3, rider: 0.4, crow: 0.28, monk: 0.5, sapper: 0.3, ram: 0.4 };

  // ---------- piezas de las señales de grupo ----------
  function flap(at, S, level) { S.hiss({ at, attack: 0.006, decay: 0.045, level, type: "lowpass", from: vary(1500, 0.2), to: 500 }); } // Ala seca, como tela que se dobla.
  function caw(at, S, level, v = 0) { for (const delay of [0, 0.12]) { S.hiss({ at: at + delay, decay: 0.08, level, from: [1650, 1800, 1500][v], q: 4 }); S.tone({ at: at + delay, freq: [455, 480, 430][v], to: 430, type: "square", decay: 0.08, level: level * 0.4, filter: { type: "bandpass", from: 1500 }, q: 4 }); } }
  function chain(at, S, level) { for (let i = 0; i < 4; i++) S.metal(at + i * rand(0.03, 0.05), level * 0.5, vary(2400, 0.2), 0.035, [1, 1.47]); }
  function snort(at, S, level = 0.05) { S.hiss({ at, attack: 0.02, decay: 0.16, level, type: "lowpass", from: 800, to: 350 }); S.hiss({ at: at + 0.03, decay: 0.1, level: level * 0.5, from: 1400, q: 2 }); }
  function howl(at, S, level = 0.045) { // Aullido lejano de la manada.
    S.tone({ at, freq: 300, to: 440, type: "triangle", attack: 0.3, decay: 0.45, level });
    S.tone({ at: at + 0.72, freq: 440, to: 395, type: "triangle", attack: 0.05, decay: 1.2, level, vibrato: { rate: 5.5, depth: 0.01 } });
    S.tone({ at: at + 0.4, freq: 262, to: 350, type: "triangle", attack: 0.35, decay: 1.2, level: level * 0.5 });
  }

  // Señal de grupo: cada tercio de segundo, unas pocas pisadas, alas o ruedas según quién esté en el campo.
  let fieldTimer = 0;
  const since = {};
  const every = (key, seconds, now) => { if (now - (since[key] ?? -99) < seconds) return false; since[key] = now; return true; };
  function field(now) {
    const group = type => scene.counts[type] ?? [0, 6];
    const mk = x => kit(buses[4].node, 4, TRIM.field, x);
    const amount = n => Math.min(1, 0.45 + Math.sqrt(n) / 9);
    const [raiders, raiderX] = group("raider");
    if (raiders) {
      const S = mk(raiderX);
      for (let i = 0; i < Math.min(3, raiders); i++) S.hiss({ at: now + rand(0, 0.3), decay: 0.04, level: 0.03 * amount(raiders), type: "lowpass", from: 420, to: 180 }); // Botas blandas.
      if (every("buckle", rand(2.5, 4), now)) S.metal(now + 0.1, 0.006, vary(3400, 0.15), 0.03, [1]); // Hebilla suelta.
    }
    const [wolves, wolfX] = group("wolf");
    if (wolves) {
      const S = mk(wolfX);
      for (let i = 0; i < Math.min(5, 1 + wolves); i++) S.hiss({ at: now + rand(0, 0.32), decay: 0.02, level: 0.026 * amount(wolves), type: "lowpass", from: 800, to: 400 }); // Patas ligeras.
      if (every("pant", rand(1.6, 2.8), now)) for (let i = 0; i < 3; i++) S.hiss({ at: now + i * 0.11, attack: 0.03, decay: 0.05, level: 0.022, from: 1000, q: 1.5 }); // Resuello.
    }
    const [guards, guardX] = group("guard");
    if (guards && every("guard-step", 0.6, now)) {
      const S = mk(guardX);
      S.thud(now, { freq: 68, decay: 0.09, level: 0.07 * amount(guards), click: 0.15 }); // Paso pesado.
      S.thud(now + 0.3, { freq: 64, decay: 0.09, level: 0.06 * amount(guards), click: 0.15 });
      if (every("strap", rand(1.5, 2.5), now)) S.hiss({ at: now + 0.15, attack: 0.03, decay: 0.09, level: 0.016, from: 650, q: 2 }); // Roce de correas.
    }
    const [riders, riderX] = group("rider");
    if (riders && every("gallop", rand(1.1, 1.6), now)) {
      const S = mk(riderX);
      [0, 0.08, 0.2, 0.27].forEach((delay, i) => S.clack(now + delay, (i % 2 ? 0.05 : 0.065) * amount(riders), i % 2 ? 520 : 440, 4, 0.03)); // Cuatro apoyos.
      if (every("saddle", 2.2, now)) S.metal(now + 0.3, 0.006, 3000, 0.03, [1]);
      if (every("snort", rand(4, 6.5), now)) snort(now + 0.4, S, 0.035);
    }
    const [crows, crowX] = group("crow");
    if (crows) {
      for (let i = 0; i < Math.min(4, crows); i++) flap(now + rand(0, 0.32), mk(crowX + rand(-4, 4)), 0.034 * amount(crows));
      if (every("caw", rand(2.8, 4.5), now)) caw(now + 0.1, mk(crowX + rand(-3, 3)), 0.03, variant("caw"));
    }
    const [rams, ramX] = group("ram");
    if (rams && every("wheel", rand(0.55, 0.9), now)) {
      const S = mk(ramX);
      S.creak(now, 0.04 * amount(rams), vary(520, 0.12), rand(0.1, 0.2), rand(60, 80)); // Rueda irregular.
      S.creak(now + 0.2, 0.025, 240, 0.22, 40); // Madera bajo carga.
      if (every("chain", rand(2, 3), now)) chain(now + 0.1, S, 0.03);
    }
  }

  // Ambiente durante la preparación: viento entre almenas, bandera y agua; con silencios largos entre medias.
  function ambience(now) {
    const S = kit(buses[5].node, 5, TRIM.ambience);
    if (every("wind", rand(11, 19), now)) {
      S.hiss({ at: now, attack: 1.9, decay: 2.8, level: 0.03, from: 480, to: 700, q: 0.8 });
      S.hiss({ at: now + 0.6, attack: 1.2, decay: 1.8, level: 0.007, from: 1150, to: 1350, q: 16 });
    }
    if (every("flag", rand(7, 13), now)) {
      const F = kit(buses[5].node, 5, TRIM.ambience, 11);
      for (let i = 0; i < 4; i++) F.hiss({ at: now + 1 + i * rand(0.09, 0.2), attack: 0.01, decay: 0.07, level: rand(0.018, 0.03), type: "lowpass", from: 650, to: 260 });
    }
    if (scene.water && every("water", rand(6, 12), now)) {
      const W = kit(buses[5].node, 5, TRIM.ambience, rand(1, 11));
      for (let i = 0; i < 3; i++) W.tone({ at: now + 2 + i * rand(0.1, 0.25), freq: vary(1250, 0.2), attack: 0.004, decay: 0.035, level: 0.012 });
    }
  }

  // ---------- jefes ----------
  const BOSS_ENTER = {
    // Señor de la Guerra: orden grave e ininteligible, golpe de asta en tierra y respuesta breve de la escolta.
    commander(at, S) {
      [[0, 98, [520, 900]], [0.2, 92, [700, 1150]], [0.42, 86, [450, 820]]].forEach(([delay, freq, formants]) => S.voiced(at + delay, { freq, decay: 0.17, level: 0.11, formants, fall: 0.95 }));
      S.thud(at + 0.75, { freq: 72, decay: 0.2, level: 0.2, click: 0.5 });
      S.clack(at + 0.75, 0.08, 380, 5, 0.04);
      for (let i = 0; i < 4; i++) S.fork(rand(1, 11)).voiced(at + 1.1 + rand(0, 0.08), { freq: rand(120, 150), decay: 0.12, level: 0.04, formants: [650, 1100] });
    },
    // Dragón joven: batida de ala grande, inhalación áspera y rugido corto con aire al final.
    dragon(at, S) {
      for (const delay of [0, 0.38]) S.hiss({ at: at + delay, attack: 0.03, decay: 0.24, level: 0.2, type: "lowpass", from: 520, to: 130 });
      S.inhale(at + 0.75, 0.09, 0.5, 500, 1400);
      S.tone({ at: at + 1.28, freq: 84, to: 74, type: "sawtooth", attack: 0.04, decay: 0.65, level: 0.16, filter: { from: 900, to: 420 }, tremolo: { rate: 26, depth: 0.6 } });
      S.hiss({ at: at + 1.28, attack: 0.04, decay: 0.6, level: 0.15, from: 620, to: 380, q: 0.8 });
      S.hiss({ at: at + 1.8, attack: 0.08, decay: 0.6, level: 0.05, type: "highpass", from: 2600 });
    },
    // Gigante: dos pasos muy separados, gravilla tras el segundo y un esfuerzo de pecho.
    giant(at, S) {
      for (const delay of [0, 1.15]) { S.tone({ at: at + delay, freq: 44, to: 38, decay: 0.55, level: 0.3 }); S.hiss({ at: at + delay, decay: 0.3, level: 0.16, type: "lowpass", from: 420, to: 80 }); S.hiss({ at: at + delay, decay: 0.07, level: 0.07, from: 300, q: 2 }); }
      for (let i = 0; i < 9; i++) S.fork(rand(2, 10)).clack(at + 1.3 + i * rand(0.04, 0.09), 0.028, vary(2000, 0.35), 5, 0.018);
      S.voiced(at + 1.9, { freq: 70, decay: 0.5, level: 0.12, formants: [300, 620], attack: 0.08, fall: 0.93 });
    },
  };

  // ---------- decisiones, habilidades y partida ----------
  const CUES = {
    // Entra la bandada: ráfaga colectiva de alas repartida por el campo y un graznido de avanzadilla.
    flock(at, S) { trace("flock"); for (let i = 0; i < 14; i++) flap(at + i * rand(0.025, 0.05), S.fork(rand(0, 12)), 0.07); caw(at + 0.22, S, 0.07, 0); },
    // El Señor de la Guerra alza el estandarte: asta que se planta, paño que restalla, su orden y dos notas de cuerno que suben.
    rally(at, S) {
      trace("rally");
      S.thud(at, { freq: 76, decay: 0.16, level: 0.2, click: 0.5 });
      S.clack(at, 0.09, 360, 5, 0.04);
      for (let i = 0; i < 4; i++) S.hiss({ at: at + 0.12 + i * 0.09, attack: 0.008, decay: 0.07, level: 0.09 - i * 0.012, type: "lowpass", from: 900, to: 320 });
      S.voiced(at + 0.2, { freq: 96, decay: 0.2, level: 0.1, formants: [520, 900], fall: 0.97 });
      S.voiced(at + 0.44, { freq: 104, decay: 0.3, level: 0.11, formants: [680, 1150], fall: 0.97 });
      horn(at + 0.55, 45, 0.3, 0.13, S.out, S.priority, S.trim);
      horn(at + 0.88, 52, 0.55, 0.15, S.out, S.priority, S.trim);
    },
    // La escolta carga: golpe de tambor, grito conjunto y pies que arrancan.
    charge(at, S) {
      trace("charge");
      S.thud(at, { freq: 62, decay: 0.3, level: 0.26, click: 0.3 });
      for (let i = 0; i < 5; i++) S.fork(rand(2, 10)).voiced(at + rand(0, 0.07), { freq: rand(120, 155), decay: 0.2, level: 0.05, formants: [700, 1150], fall: 0.96 });
      S.hiss({ at: at + 0.05, attack: 0.08, decay: 0.5, level: 0.07, type: "lowpass", from: 1100, to: 380 });
      for (let i = 0; i < 6; i++) S.thud(at + 0.1 + i * 0.07, { freq: 90, decay: 0.05, level: 0.07, click: 0.2 });
    },
    // Dragón: tres batidas de ala cada vez más fuertes (aviso, 1,5 s) y una toma de aire.
    gust(at, S) {
      trace("gust");
      for (let i = 0; i < 3; i++) {
        S.hiss({ at: at + i * 0.42, attack: 0.05, decay: 0.3, level: 0.16 + i * 0.05, type: "lowpass", from: 620 + i * 90, to: 140 });
        S.thud(at + i * 0.42 + 0.04, { freq: 70, decay: 0.12, level: 0.07 + i * 0.02, click: 0 });
      }
      S.inhale(at + 1.02, 0.08, 0.42, 500, 1500);
    },
    // Se lanza: rugido corto y aire que pasa de largo.
    dash(at, S) {
      trace("dash");
      S.tone({ at, freq: 96, to: 70, type: "sawtooth", attack: 0.03, decay: 0.5, level: 0.15, filter: { from: 1100, to: 420 }, tremolo: { rate: 28, depth: 0.6 } });
      S.hiss({ at, attack: 0.04, decay: 0.75, level: 0.17, from: 900, to: 300, q: 0.7 });
      S.hiss({ at: at + 0.1, attack: 0.2, decay: 0.7, level: 0.06, type: "highpass", from: 2400 });
    },
    // Gigante: clava los pies (dos golpes), la tierra cruje y gruñe (aviso, 1,5 s).
    brace(at, S) {
      trace("brace");
      for (const delay of [0, 0.5]) {
        S.thud(at + delay, { freq: 48, decay: 0.34, level: 0.26, click: 0.25 });
        S.hiss({ at: at + delay + 0.03, attack: 0.01, decay: 0.26, level: 0.08, type: "lowpass", from: 700, to: 200 });
      }
      S.creak(at + 0.7, 0.05, 210, 0.4, 34);
      S.voiced(at + 0.9, { freq: 62, decay: 0.5, level: 0.12, formants: [380, 760], attack: 0.08, fall: 1.06 });
    },
    // Embiste: pasos pesados que se aceleran y un bramido.
    stampede(at, S) {
      trace("stampede");
      S.voiced(at, { freq: 70, decay: 0.6, level: 0.13, formants: [460, 900], attack: 0.03, fall: 0.9 });
      let when = at + 0.05, gap = 0.34;
      for (let i = 0; i < 7; i++) { S.thud(when, { freq: 52, decay: 0.2, level: 0.2 - i * 0.012, click: 0.3 }); when += gap; gap = Math.max(0.2, gap * 0.88); }
      S.hiss({ at: at + 0.1, attack: 0.2, decay: 1.4, level: 0.05, type: "lowpass", from: 800, to: 260 });
    },
    select(at, S) { S.clack(at, 0.035, 1900, 8, 0.012); },
    // Dos golpes de mazo y una clavija que asienta.
    build(at, S) { for (const delay of [0, 0.13]) { S.clack(at + delay, 0.13, 760, 6, 0.035); S.thud(at + delay, { freq: 100, decay: 0.07, level: 0.09, click: 0 }); } S.clack(at + 0.27, 0.07, 1500, 10, 0.016); },
    // Madera levantada y apoyada.
    move(at, S) { S.creak(at, 0.05, 420, 0.09); S.clack(at + 0.03, 0.06, 900, 6, 0.02); S.thud(at + 0.19, { freq: 90, decay: 0.09, level: 0.11, click: 0.3 }); S.clack(at + 0.19, 0.07, 620, 6, 0.03); },
    // Mazo y cierre metálico afinado (re y la, las notas del castillo).
    upgrade(at, S) { S.clack(at, 0.12, 780, 6, 0.035); S.thud(at, { freq: 100, decay: 0.07, level: 0.08, click: 0 }); S.clack(at + 0.13, 0.08, 2200, 10, 0.014); for (const [note, level] of [[86, 0.03], [93, 0.018]]) S.tone({ at: at + 0.135, freq: midi(note), decay: 0.4, level }); },
    // Desmontaje y unas pocas monedas en una bolsa.
    sell(at, S) { S.clack(at, 0.1, 640, 5, 0.04); S.clack(at + 0.09, 0.07, 500, 5, 0.045); for (let i = 0; i < 4; i++) S.metal(at + 0.2 + i * rand(0.035, 0.06), 0.012, vary(2600, 0.12), 0.035, [1, 1.52]); S.hiss({ at: at + 0.2, decay: 0.15, level: 0.03, type: "lowpass", from: 700 }); },
    // Dos notas breves de cuerno de guardia; responde un graznido si la amenaza es aérea, o la manada si entran lobos.
    wave(at, S, { air, wolves } = {}) {
      horn(at, 50, 0.28, 0.12, S.out, 2, S.trim);
      horn(at + 0.32, 57, 0.5, 0.12, S.out, 2, S.trim);
      if (air) caw(at + 1.15, kit(buses[4].node, 4, 1, 2), 0.035, 1);
      else if (wolves) howl(at + 1.1, kit(buses[4].node, 4));
    },
    // Viga que encaja, dos golpes de carpintero y una nota estable.
    reinforce(at, S) { S.creak(at, 0.06, 300, 0.13, 44); S.thud(at + 0.14, { freq: 78, decay: 0.14, level: 0.16, click: 0.25 }); for (const delay of [0.36, 0.52]) S.clack(at + delay, 0.11, 820, 6, 0.03); viola(at + 0.62, 50, 0.5, 0.05, S.out, { attack: 0.06, pan: 0, priority: 2 }); viola(at + 0.62, 57, 0.5, 0.035, S.out, { attack: 0.06, pan: 0, priority: 2 }); },
    // Monje oscuro curando: inhalación invertida y dos notas vocales graves, sin palabras.
    heal(at, S) { trace("heal"); S.inhale(at, 0.055, 0.34, 1200, 2500); S.voiced(at + 0.36, { freq: 110, decay: 0.3, level: 0.06, formants: [400, 780], attack: 0.04, fall: 0.99 }); S.voiced(at + 0.68, { freq: 98, decay: 0.4, level: 0.055, formants: [380, 740], attack: 0.04, fall: 0.99 }); },
    // Torre inutilizada por un zapador: un engranaje pierde ritmo y tono hasta pararse.
    disable(at, S) { trace("disable"); let t = at; for (let i = 0; i < 8; i++) { S.clack(t, 0.1 - i * 0.008, 1900 - i * 170, 10, 0.016); t += 0.045 + i * 0.022; } S.thud(t, { freq: 80, decay: 0.12, level: 0.12, click: 0.2 }); },
    // La torre vuelve a funcionar: clic corto de trinquete.
    recover(at, S) { for (const delay of [0, 0.05]) S.clack(at + delay, 0.08, 2000, 11, 0.012); S.tone({ at: at + 0.06, freq: midi(86), decay: 0.12, level: 0.02 }); },
    // Enemigo en la base: golpe seco en el portón, vibración del cerrojo y un silencio breve alrededor.
    escape(at, S, { count = 1 } = {}) {
      trace("breach");
      duck([3, 4, 5], 0.25, 0.42, 0.12, 0.3);
      S.thud(at, { freq: 86, decay: 0.2, level: 0.32, click: 0.35 });
      S.clack(at, 0.16, 300, 4, 0.05);
      S.hiss({ at: at + 0.03, decay: 0.34, level: 0.09, from: 1550, q: 14 }); // Cerrojo que vibra.
      S.tone({ at: at + 0.03, freq: 196, decay: 0.34, level: 0.06, tremolo: { rate: 30, depth: 0.9 } });
      S.metal(at + 0.03, 0.022, 1150, 0.2, [1, 1.47, 2.09]);
      if (count > 1) { S.thud(at + 0.13, { freq: 82, decay: 0.16, level: 0.2, click: 0.3 }); S.clack(at + 0.13, 0.1, 290, 4, 0.05); }
    },
    // Ira del Rey: cetro sobre piedra, un instante de vacío, una onda de bronce que cruza el campo y el impacto colectivo.
    wrath(at, S) {
      duck([3, 4, 5], 0.05, 0.36, 0.06, 0.08);
      S.clack(at, 0.2, 1900, 8, 0.02);
      S.thud(at, { freq: 120, decay: 0.08, level: 0.2, click: 0.6 });
      const start = at + 0.3; // Vacío.
      const g = voice(start, 2.2, buses[1].node, 1);
      if (g) {
        const pan = context.createStereoPanner?.();
        if (pan) { pan.pan.setValueAtTime(0.6, start); pan.pan.linearRampToValueAtTime(-0.6, start + 1.1); pan.connect(g); } // Sale del castillo y cruza el campo.
        const target = pan ?? g;
        [[1, 0.2], [2.0, 0.1], [2.76, 0.09], [3.4, 0.05], [5.1, 0.03]].forEach(([ratio, level]) => {
          const osc = context.createOscillator(), part = context.createGain();
          osc.frequency.value = 147 * ratio;
          part.gain.setValueAtTime(0.0001, start);
          part.gain.exponentialRampToValueAtTime(level, start + 0.09);
          part.gain.exponentialRampToValueAtTime(0.0001, start + 2 / Math.sqrt(ratio));
          osc.connect(part).connect(target);
          osc.start(start); osc.stop(start + 2.2);
        });
        g.gain.value = S.trim;
      }
      S.hiss({ at: start, attack: 0.5, decay: 0.7, level: 0.1, from: 500, to: 2600, q: 1.2 });
      // Respuesta de los enemigos alcanzados.
      const hit = start + 0.5;
      S.thud(hit, { freq: 60, decay: 0.4, level: 0.26, click: 0.3 });
      for (let i = 0; i < 10; i++) S.fork(rand(0, 12)).clack(hit + rand(0, 0.14), 0.06, vary(900, 0.4), 4, 0.03);
    },
    // Bendición del jugador: cálida y ascendente, con un brillo de bronce.
    blessing(at, S) { [62, 66, 69, 74].forEach((note, i) => pluck(at + i * 0.09, note, 0.2, S.out, (i - 1.5) / 6, 1)); [[1, 0.03], [2.0, 0.014], [2.76, 0.012]].forEach(([ratio, level]) => S.tone({ at: at + 0.36, freq: 880 * ratio, attack: 0.02, decay: 1.4, level, tremolo: { rate: 5, depth: 0.25 } })); },
    // Oleada defendida: dos notas cálidas de laúd. Tras un jefe se suma la viola.
    won(at, S, { boss } = {}) { pluck(at, 57, 0.24, musicBus, -0.1); pluck(at + 0.36, 62, 0.26, musicBus, 0.1); if (boss) viola(at + 0.36, 66, 1.4, 0.05, musicBus, { attack: 0.25 }); },
    // Jefe derrotado: derrumbe.
    bossDown(at, S) { S.thud(at, { freq: 56, decay: 0.6, level: 0.26, click: 0.2 }); S.hiss({ at, decay: 0.5, level: 0.1, type: "lowpass", from: 1500, to: 100 }); for (let i = 0; i < 6; i++) S.fork(rand(2, 10)).clack(at + 0.15 + i * rand(0.05, 0.1), 0.035, vary(1700, 0.35), 5, 0.02); },
    // Derrota, «La última guardia»: medio segundo de silencio, la viola retoma el motivo, responde el laúd y todo se apaga.
    lost(at, S) {
      S.thud(at, { freq: 70, decay: 0.35, level: 0.3, click: 0.3 }); // Cae el portón.
      S.clack(at, 0.14, 280, 4, 0.06);
      const t = at + 0.5;
      viola(t, 62, 0.85, 0.07, musicBus, { attack: 0.2, pan: 0 });
      viola(t + 0.95, 69, 1.1, 0.07, musicBus, { attack: 0.2, pan: 0 });
      pluck(t + 2.3, 67, 0.22, musicBus, -0.15);
      pluck(t + 3.0, 64, 0.22, musicBus, -0.15);
      viola(t + 3.9, 50, 0.6, 0.055, musicBus, { attack: 0.5, release: 4.4, pan: 0 });
      viola(t + 3.9, 57, 0.6, 0.035, musicBus, { attack: 0.5, release: 4.4, pan: 0 });
    },
  };
  const CUE_PRIORITY = { rally: 0, charge: 0, gust: 0, dash: 0, brace: 0, stampede: 0, flock: 4, escape: 0, boss: 0, bossDown: 0, wrath: 1, heal: 1, disable: 1, recover: 1, blessing: 1 };
  const CUE_GAP = { flock: 4, escape: 0.5, heal: 2.6, disable: 0.25, recover: 0.2, select: 0.05 };

  // Volumen relativo de cada sonido, ajustado midiendo la salida para respetar la prioridad de la mezcla.
  const TRIM = {
    shot: { watch: 1.32, catapult: 1.41, ballista: 1.3, bell: 2.06, cannon: 1.06, oil: 1.52, trebuchet: 1.33, harpoon: 1.68 },
    impact: { watch: 0.95, catapult: 1.71, ballista: 1.57, cannon: 1.1, oil: 1.93, trebuchet: 1.31, harpoon: 1.31 },
    death: { raider: 6.67, guard: 1.25, wolf: 3.32, rider: 2.36, crow: 4.14, monk: 8.38, sapper: 1.96, ram: 1.39 },
    boss: { commander: 1.38, dragon: 1.56, giant: 0.97 },
    cue: { rally: 1.5, charge: 1.5, gust: 2.3, dash: 1.9, brace: 1.3, stampede: 1.6, flock: 2.2, select: 0.85, build: 0.92, move: 1.21, upgrade: 1.1, sell: 1.08, wave: 2.03, reinforce: 1.34, heal: 6.5, disable: 1.58, recover: 1.0, escape: 1.63, wrath: 1.65, blessing: 0.54, bossDown: 1.59 },
    field: 1,
    ambience: 6,
  };

  // play("shot", { type, x, tx, speed, rank, branch, armored, target }) · play("death", { enemy, x }) · play("boss", { enemy })
  // play("escape", { count }) · play("wave", { air, wolves }) · play("won", { boss }) · play("<otra señal>", { x })
  function play(cue, options = {}) {
    if (!context || settings.muted || settings.volume === 0 || context.state !== "running") return;
    const now = context.currentTime;
    if (cue === "shot") {
      const { type, x = 6, tx = x } = options;
      const zone = Math.floor(x / 4);
      // Disparos idénticos muy próximos en tiempo y posición se agrupan en uno.
      // options.part ("launch" o "impact") deja oír solo una mitad; se usa al medir niveles.
      if (options.part !== "impact" && gate(`shot-${type}-${zone}`, SHOT_GAP[type] ?? 0.1, now) && gate(`shot-${type}`, (SHOT_GAP[type] ?? 0.1) * 0.45, now)) {
        const crowd = type === "watch" ? 1 / (1 + Math.max(0, (scene.counts.watchTowers ?? 0) - 4) * 0.06) : 1;
        SHOTS[type]?.(now, kit(buses[3].node, 3, TRIM.shot[type], x), { v: variant(type), firm: (options.rank ?? 1) >= 3, branch: options.branch, crowd });
        if (type === "harpoon") trace("harpoon");
      }
      if (options.part !== "launch" && IMPACTS[type] && gate(`hit-${type}-${Math.floor(tx / 4)}`, IMPACT_GAP[type], now)) {
        const at = now + FLIGHT[type] / (options.speed || 1);
        const K = (dx = 0) => kit(buses[3].node, 3, TRIM.impact[type], tx + dx);
        const S = K();
        const piercing = type === "ballista" || type === "cannon";
        if (options.armored && piercing) { if (gate("pierced", 0.12, now)) pierced(at, S); }
        else if (options.armored && (type === "watch" || type === "catapult") && gate("blocked", 0.16, now)) blocked(at, S);
        IMPACTS[type](at, S, { K, branch: options.branch, crackle: type === "oil" && gate("crackle", 0.7, now) });
        if (options.target === "ram" && gate("ram-frame", 0.3, now)) frame(at, S);
      }
    } else if (cue === "death") {
      const kind = DEATHS[options.enemy] ? options.enemy : "raider";
      if (gate(`death-${kind}`, DEATH_GAP[kind], now)) DEATHS[kind](now, kit(buses[4].node, 4, TRIM.death[kind], options.x), variant(`death-${kind}`));
    } else if (cue === "boss") {
      // Cuerno grave de entrada; la música deja un compás despejado y entonces se oye al jefe.
      trace("boss");
      horn(now, 38, 0.7, 0.16, buses[0].node, 0);
      horn(now, 45, 0.7, 0.08, buses[0].node, 0);
      const kind = BOSS_ENTER[options.enemy] ? options.enemy : "commander";
      BOSS_ENTER[kind](now + 0.85, kit(buses[0].node, 0, TRIM.boss[kind]));
    } else if (CUES[cue] && gate(cue, CUE_GAP[cue] ?? 0, now)) {
      const priority = CUE_PRIORITY[cue] ?? 2;
      CUES[cue](now, kit(buses[priority].node, priority, TRIM.cue[cue] ?? 1, options.x), options);
      if (cue === "lost") { music.stop(); duck([3, 4, 5], 0.1, 0.5, 0.3, 0.02); }
    }
  }

  // El juego describe la escena varias veces por segundo:
  // { phase: "calm" | "battle" | "lost", boss, pressure, family, counts: { tipo: [cantidad, x media] }, water }.
  function setScene(next) {
    Object.assign(scene, next);
    if (!context || context.state !== "running") return;
    if (scene.phase !== "lost" && !music.playing) music.start(0.6);
    if (settings.muted || settings.volume === 0) return;
    const now = context.currentTime;
    if (now - fieldTimer < 0.33) return;
    fieldTimer = now;
    if (scene.phase === "battle") field(now);
    else if (scene.phase === "calm") ambience(now);
  }

  if (slider) slider.addEventListener("input", () => { settings.volume = Number(slider.value); syncControls(); save(); });
  if (toggle) toggle.addEventListener("click", () => { settings.muted = !settings.muted; syncControls(); save(); });
  if (musicToggle) musicToggle.addEventListener("click", () => { settings.music = !settings.music; unlock(); syncControls(); save(); });
  syncControls();
  for (const name of ["pointerdown", "keydown"]) document.addEventListener(name, unlock, { once: true });

  return {
    unlock,
    play,
    scene: setScene,
    get settings() { return { ...settings }; },
  };
})();
