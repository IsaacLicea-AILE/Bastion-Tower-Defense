"use strict";

// Audio de Bastión: todo se sintetiza con Web Audio (sin archivos externos).
// - Música generativa medieval tranquila en re dórico: bordón, laúd, flauta y, en combate, tambor suave.
// - Efectos propios por torre, con límite de voces y paneo según la columna.
const gameAudio = (() => {
  const slider = document.getElementById("sound-volume");
  const toggle = document.getElementById("sound-toggle");
  const musicToggle = document.getElementById("music-toggle");
  const SETTINGS_KEY = "bastion.audio";
  const MUSIC_LEVEL = 0.32;
  const MAX_VOICES = 28;

  let settings = { volume: 35, muted: false, music: true };
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { /* Valores por defecto. */ }
  if (slider) slider.value = String(settings.volume);

  let context, master, musicBus, sfxBus, reverb, noise;
  let voices = 0;
  const lastPlayed = {};

  // ---------- utilidades ----------
  const midi = note => 440 * 2 ** ((note - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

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

  function impulse(seconds, decay) {
    const length = Math.round(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
    }
    return buffer;
  }

  function build() {
    context = new AudioContext();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;
    master = context.createGain();
    master.gain.value = settings.muted ? 0 : settings.volume / 100;
    master.connect(compressor).connect(context.destination);

    // Sala de piedra: la música lleva más eco que los efectos.
    reverb = context.createConvolver();
    reverb.buffer = impulse(2.6, 2.4);
    const wet = context.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(master);

    musicBus = context.createGain();
    musicBus.gain.value = settings.music ? MUSIC_LEVEL : 0;
    musicBus.connect(master);
    const musicSend = context.createGain();
    musicSend.gain.value = 0.7;
    musicBus.connect(musicSend).connect(reverb);

    sfxBus = context.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    const sfxSend = context.createGain();
    sfxSend.gain.value = 0.18;
    sfxBus.connect(sfxSend).connect(reverb);

    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) context.suspend().catch(() => {});
      else if (started) context.resume().catch(() => {});
    });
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
  // Cada voz cuenta para el límite y se libera sola al terminar.
  function voice(duration, output) {
    if (voices >= MAX_VOICES) return null;
    voices++;
    const gain = context.createGain();
    gain.connect(output);
    setTimeout(() => { voices--; gain.disconnect(); }, (duration + 0.2) * 1000);
    return gain;
  }

  function panned(x, output) {
    if (x === undefined || !context.createStereoPanner) return output;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.7, Math.min(0.7, (x / 12) * 1.4 - 0.7));
    pan.connect(output);
    return pan;
  }

  function tone({ at, freq, to, type = "sine", attack = 0.005, decay = 0.3, level = 0.2, out, filter, q = 1, detune = 0 }) {
    const g = voice(attack + decay, out);
    if (!g) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    let node = osc;
    if (filter) {
      const f = context.createBiquadFilter();
      f.type = filter.type || "lowpass";
      f.frequency.setValueAtTime(filter.from, at);
      if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, at + attack + decay);
      f.Q.value = q;
      node = osc.connect(f);
    }
    node.connect(g);
    osc.start(at);
    osc.stop(at + attack + decay + 0.05);
  }

  function hiss({ at, decay = 0.2, level = 0.2, out, type = "bandpass", from = 1000, to, q = 1, attack = 0.003 }) {
    const g = voice(attack + decay, out);
    if (!g) return;
    const src = context.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = rand(0.85, 1.15);
    const f = context.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    src.connect(f).connect(g);
    src.start(at, Math.random() * 0.5);
    src.stop(at + attack + decay + 0.05);
  }

  // Cuerda pulsada (laúd): armónicos con filtro que se cierra rápido.
  function pluck(at, note, level, out) {
    const f = midi(note);
    tone({ at, freq: f, type: "triangle", decay: 1.6, level, out, filter: { from: f * 7, to: f * 1.3 } });
    tone({ at, freq: f * 2, type: "sine", decay: 0.6, level: level * 0.35, out });
    hiss({ at, decay: 0.03, level: level * 0.25, out, from: 3000, q: 0.7 });
  }

  // Flauta dulce: seno con vibrato tardío y algo de aire.
  function flute(at, note, length, level, out) {
    const g = voice(length + 0.3, out);
    if (!g) return;
    const f = midi(note);
    const osc = context.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    const harmonic = context.createOscillator();
    harmonic.type = "triangle";
    harmonic.frequency.value = f;
    const hGain = context.createGain();
    hGain.gain.value = 0.18;
    const lfo = context.createOscillator();
    lfo.frequency.value = 5;
    const depth = context.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.006, at + Math.min(0.5, length * 0.6));
    lfo.connect(depth).connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.09);
    g.gain.setValueAtTime(level, at + Math.max(0.1, length - 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.25);
    osc.connect(g);
    harmonic.connect(hGain).connect(g);
    for (const node of [osc, harmonic, lfo]) { node.start(at); node.stop(at + length + 0.3); }
    hiss({ at, attack: 0.05, decay: length * 0.5, level: level * 0.08, out, from: f * 2, q: 2 });
  }

  function drum(at, level, out, low = 82) {
    tone({ at, freq: low * 1.6, to: low, decay: 0.35, level, out });
    hiss({ at, decay: 0.12, level: level * 0.5, out, type: "lowpass", from: 600, to: 150 });
  }

  // ---------- música ----------
  // Re dórico. Progresiones de 8 compases; cada sección repite un motivo con variación.
  const SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
  const CHORDS = {
    Dm: [50, 57, 62, 65, 69], C: [48, 55, 60, 64, 67], Am: [45, 52, 57, 60, 64],
    F: [41, 48, 53, 57, 60], G: [43, 50, 55, 59, 62], Em: [40, 47, 52, 55, 59],
  };
  const PROGRESSIONS = [
    ["Dm", "C", "Dm", "Am", "F", "C", "Dm", "Dm"],
    ["Dm", "G", "Dm", "C", "Am", "G", "Em", "Dm"],
    ["F", "C", "Dm", "Am", "F", "G", "Dm", "Dm"],
  ];

  const music = (() => {
    let mood = "calm";
    let timer = null;
    let nextBeat = 0;
    let beat = 0;
    let progression = PROGRESSIONS[0];
    let motif = [];
    let drone = null;

    function makeMotif() {
      // Motivo de 4 compases en corcheas: pasos cortos, silencios y final en nota del acorde.
      let index = 4 + Math.floor(Math.random() * 3);
      const notes = [];
      for (let i = 0; i < 32; i++) {
        if (i % 8 === 7 || Math.random() < 0.35) { notes.push(null); continue; }
        index = Math.max(0, Math.min(SCALE.length - 1, index + pick([-2, -1, -1, 0, 1, 1, 2])));
        const length = Math.random() < 0.4 ? 2 : 1;
        notes.push({ note: SCALE[index], length });
        if (length === 2) { notes.push(null); i++; }
      }
      return notes;
    }

    function startDrone() {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(0.05, context.currentTime, 2);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 380;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain).connect(filter.frequency);
      const oscs = [midi(38), midi(45), midi(50)].map((f, i) => {
        const o = context.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.detune.value = [-4, 3, 6][i];
        o.connect(filter);
        o.start();
        return o;
      });
      filter.connect(gain).connect(musicBus);
      lfo.start();
      drone = { gain, stop() { gain.gain.setTargetAtTime(0, context.currentTime, 0.8); setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop(); gain.disconnect(); }, 4000); } };
    }

    function scheduleBeat(at) {
      const bpm = mood === "calm" ? 64 : mood === "battle" ? 72 : 78;
      const eighth = 30 / bpm;
      const bar = Math.floor(beat / 4) % 8;
      if (beat % 32 === 0) {
        progression = pick(PROGRESSIONS);
        motif = makeMotif();
      }
      const chord = CHORDS[progression[bar]];
      const step = beat % 4;

      // Laúd: arpegio en negras en calma, en corcheas en combate.
      const pattern = [0, 2, 3, 2, 1, 3, 4, 2];
      const busy = mood !== "calm";
      for (let half = 0; half < 2; half++) {
        if (!busy && half === 1) continue;
        const position = step * 2 + half;
        if (!busy && Math.random() < 0.12 && step) continue;
        pluck(at + half * eighth, chord[pattern[position % pattern.length]] + 12, step === 0 && !half ? 0.16 : 0.1, musicBus);
      }
      if (step === 0) pluck(at, chord[0], 0.14, musicBus);

      // Flauta: motivo en compases 1–4, variación en 5–8; descansa una sección de cada tres.
      const section = Math.floor(beat / 32) % 3;
      if (section !== 2 || mood !== "calm") {
        for (let half = 0; half < 2; half++) {
          const index = (bar % 4) * 8 + step * 2 + half;
          const item = motif[index];
          if (!item) continue;
          const note = bar >= 4 && index % 8 === 6 ? item.note + pick([-2, 2]) : item.note;
          const safe = SCALE.includes(note) ? note : item.note;
          flute(at + half * eighth, safe, item.length * eighth * 1.05, 0.085, musicBus);
        }
      }

      // Tambor de marco solo en combate (suave); con jefe, golpe grave extra.
      if (mood !== "calm") {
        if (step === 0) drum(at, 0.22, musicBus);
        if (step === 2) drum(at + eighth, 0.12, musicBus, 110);
        if (mood === "boss" && step === 3) drum(at + eighth, 0.18, musicBus, 60);
      }
      beat++;
      return eighth * 2;
    }

    function tick() {
      if (!context || context.state !== "running") return;
      while (nextBeat < context.currentTime + 0.35) nextBeat += scheduleBeat(nextBeat);
    }

    return {
      start() {
        if (timer || !context) return;
        nextBeat = context.currentTime + 0.4;
        beat = 0;
        startDrone();
        timer = setInterval(tick, 90);
      },
      stop() {
        clearInterval(timer);
        timer = null;
        drone?.stop();
        drone = null;
      },
      setMood(next) {
        if (next === mood) return;
        if (next === "silent") { this.stop(); mood = next; return; }
        if (mood === "silent") { mood = next; this.start(); return; }
        mood = next;
      },
    };
  })();

  // ---------- efectos ----------
  const SHOTS = {
    // Arco: chasquido de cuerda y silbido corto.
    watch(at, out) {
      tone({ at, freq: 520, to: 180, type: "triangle", decay: 0.09, level: 0.12, out });
      hiss({ at: at + 0.01, decay: 0.12, level: 0.06, out, from: 4200, to: 1800, q: 3 });
    },
    // Catapulta: crujido de madera y golpe sordo.
    catapult(at, out) {
      hiss({ at, decay: 0.08, level: 0.12, out, from: 700, q: 5 });
      tone({ at: at + 0.02, freq: 150, to: 55, decay: 0.28, level: 0.22, out });
    },
    // Ballesta: cuerda tensa y grave.
    ballista(at, out) {
      tone({ at, freq: 300, to: 90, type: "sawtooth", decay: 0.14, level: 0.09, out, filter: { from: 1800, to: 400 } });
      hiss({ at, decay: 0.16, level: 0.07, out, from: 2400, to: 900, q: 2 });
    },
    // Campanario: campana inarmónica.
    bell(at, out) {
      const base = rand(520, 580);
      [[1, 0.03, 0.9], [2.76, 0.012, 0.5], [0.5, 0.018, 1.1]].forEach(([ratio, level, decay]) =>
        tone({ at, freq: base * ratio, decay, level, out }));
    },
    // Cañón: estampido con cola.
    cannon(at, out) {
      tone({ at, freq: 110, to: 38, decay: 0.5, level: 0.3, out });
      hiss({ at, decay: 0.45, level: 0.24, out, type: "lowpass", from: 2200, to: 180 });
    },
    // Caldero: borboteo y siseo.
    oil(at, out) {
      hiss({ at, attack: 0.04, decay: 0.4, level: 0.08, out, type: "highpass", from: 2500, q: 0.5 });
      tone({ at, freq: 220, to: 330, decay: 0.07, level: 0.05, out });
      tone({ at: at + 0.08, freq: 260, to: 380, decay: 0.06, level: 0.04, out });
    },
    // Trebuchet: zumbido de brazo y golpe profundo.
    trebuchet(at, out) {
      hiss({ at, attack: 0.08, decay: 0.25, level: 0.08, out, from: 400, to: 1400, q: 1.5 });
      tone({ at: at + 0.12, freq: 90, to: 32, decay: 0.55, level: 0.3, out });
    },
    // Arpón: zumbido metálico de cadena.
    harpoon(at, out) {
      tone({ at, freq: 1300, to: 700, type: "square", decay: 0.12, level: 0.03, out, filter: { from: 3000 } });
      hiss({ at, decay: 0.2, level: 0.08, out, from: 3200, to: 1400, q: 6 });
    },
  };
  const SHOT_GAP = { watch: 0.07, catapult: 0.14, ballista: 0.1, bell: 1.6, cannon: 0.16, oil: 0.25, trebuchet: 0.22, harpoon: 0.12 };

  const CUES = {
    build(at, out) { // Martillazos sobre madera.
      [0, 0.11, 0.2].forEach((d, i) => { hiss({ at: at + d, decay: 0.05, level: 0.16, out, from: 900 + i * 150, q: 6 }); tone({ at: at + d, freq: 180, to: 120, decay: 0.06, level: 0.1, out }); });
    },
    upgrade(at, out) { // Arpegio ascendente brillante.
      [69, 74, 77, 81].forEach((n, i) => pluck(at + i * 0.07, n, 0.14, out));
    },
    sell(at, out) { // Monedas.
      for (let i = 0; i < 4; i++) tone({ at: at + i * 0.05 + rand(0, 0.02), freq: rand(2400, 3400), decay: 0.12, level: 0.05, out });
    },
    move(at, out) { pluck(at, 64, 0.12, out); pluck(at + 0.06, 71, 0.1, out); },
    wave(at, out) { // Cuerno de llamada.
      [[50, 0, 0.5], [57, 0.45, 0.9]].forEach(([n, d, len]) => {
        tone({ at: at + d, freq: midi(n), type: "sawtooth", attack: 0.08, decay: len, level: 0.12, out, filter: { from: 900, to: 600 } });
        tone({ at: at + d, freq: midi(n + 12), type: "sine", attack: 0.08, decay: len, level: 0.04, out });
      });
    },
    boss(at, out) { // Cuerno grave y tambores.
      tone({ at, freq: midi(38), type: "sawtooth", attack: 0.2, decay: 1.4, level: 0.16, out, filter: { from: 500 } });
      [0, 0.3, 0.6].forEach(d => drum(at + d, 0.3, out, 55));
    },
    bossDown(at, out) { // Acorde mayor triunfal.
      [62, 66, 69, 74].forEach((n, i) => pluck(at + i * 0.05, n, 0.16, out));
      flute(at + 0.25, 78, 0.8, 0.1, out);
    },
    blessing(at, out) { // Glissando de arpa.
      [62, 64, 65, 67, 69, 71, 74, 76, 77, 81].forEach((n, i) => pluck(at + i * 0.045, n, 0.1, out));
    },
    wrath(at, out) { // Trueno y coro.
      hiss({ at, attack: 0.02, decay: 1.6, level: 0.3, out, type: "lowpass", from: 900, to: 60 });
      [50, 57, 62, 65].forEach(n => tone({ at: at + 0.1, freq: midi(n), type: "sawtooth", attack: 0.4, decay: 1.6, level: 0.05, out, filter: { from: 1200, to: 500 } }));
    },
    reinforce(at, out) { // Piedra y metal.
      tone({ at, freq: 200, to: 90, decay: 0.2, level: 0.15, out });
      tone({ at: at + 0.12, freq: 1500, decay: 0.4, level: 0.04, out });
    },
    death(at, out) { tone({ at, freq: rand(260, 340), to: 120, type: "triangle", decay: 0.12, level: 0.05, out }); },
    impact(at, out) { tone({ at, freq: 120, to: 47, type: "triangle", decay: 0.085, level: 0.06, out }); },
    escape(at, out) { tone({ at, freq: midi(50), to: midi(45), type: "square", decay: 0.35, level: 0.06, out, filter: { from: 900 } }); },
    lost(at, out) { [62, 58, 55, 50].forEach((n, i) => flute(at + i * 0.4, n, 0.6, 0.11, out)); },
    won(at, out) { [62, 66, 69, 74].forEach((n, i) => pluck(at + i * 0.12, n, 0.16, out)); },
  };
  const CUE_GAP = { death: 0.06, impact: 0.12, escape: 0.25 };

  function play(cue, options = {}) {
    if (!context || settings.muted || settings.volume === 0 || context.state !== "running") return;
    const now = context.currentTime;
    const key = cue === "shot" ? `shot-${options.type}` : cue;
    const gap = cue === "shot" ? SHOT_GAP[options.type] ?? 0.1 : CUE_GAP[cue] ?? 0;
    if (now - (lastPlayed[key] ?? -Infinity) < gap) return;
    lastPlayed[key] = now;
    const out = panned(options.x, sfxBus);
    if (cue === "shot") SHOTS[options.type]?.(now, out);
    else CUES[cue]?.(now, out);
    if (cue === "lost") music.setMood("silent");
  }

  if (slider) slider.addEventListener("input", () => { settings.volume = Number(slider.value); syncControls(); save(); });
  if (toggle) toggle.addEventListener("click", () => { settings.muted = !settings.muted; syncControls(); save(); });
  if (musicToggle) musicToggle.addEventListener("click", () => { settings.music = !settings.music; unlock(); syncControls(); save(); });
  syncControls();
  for (const name of ["pointerdown", "keydown"]) document.addEventListener(name, unlock, { once: true });

  return {
    unlock,
    play,
    // "calm" entre oleadas, "battle" en oleada, "boss" con jefe vivo, "silent" al perder.
    mood(next) { if (context) music.setMood(next); },
    get settings() { return { ...settings }; },
  };
})();
