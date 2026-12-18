"use strict";

// Audio de Bastión: todo se sintetiza con Web Audio (sin archivos externos).
// - Música generativa medieval tranquila en re dórico: bordón, laúd de cuerda pulsada (Karplus-Strong),
//   cuerdas suaves, flauta dulce y, en combate, pandero y tambor de marco.
// - Efectos por capas: disparo de cada torre, impacto de cada proyectil y voz de cada enemigo,
//   con variación de tono, paneo según la columna y límite de voces.
const gameAudio = (() => {
  const slider = document.getElementById("sound-volume");
  const toggle = document.getElementById("sound-toggle");
  const musicToggle = document.getElementById("music-toggle");
  const SETTINGS_KEY = "bastion.audio";
  const MUSIC_LEVEL = 0.42;
  const MAX_VOICES = 40;

  // style: "balada", "trovador" u "off" (sin música).
  let settings = { volume: 35, muted: false, style: "balada" };
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (stored.music === false && !stored.style) stored.style = "off"; // Ajuste de versiones anteriores.
    delete stored.music;
    settings = { ...settings, ...stored };
    if (!["balada", "trovador", "off"].includes(settings.style)) settings.style = "balada";
  } catch { /* Valores por defecto. */ }
  if (slider) slider.value = String(settings.volume);

  let context, master, musicBus, sfxBus, reverb, noise;
  let voices = 0;
  const lastPlayed = {};

  // ---------- utilidades ----------
  const midi = note => 440 * 2 ** ((note - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const vary = (value, amount = 0.06) => value * rand(1 - amount, 1 + amount);

  function save() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Sin almacenamiento. */ }
  }

  function syncControls() {
    if (master) master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume / 100, context.currentTime, 0.03);
    if (musicBus) musicBus.gain.setTargetAtTime(settings.style !== "off" ? MUSIC_LEVEL : 0, context.currentTime, 0.4);
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(settings.muted));
      toggle.textContent = settings.muted ? "Activar sonido" : "Silenciar";
    }
    if (musicToggle) {
      musicToggle.setAttribute("aria-pressed", String(settings.style !== "off"));
      musicToggle.textContent = "Música: " + ({ balada: "balada", trovador: "trovador", off: "no" })[settings.style];
    }
  }

  // Respuesta de una sala de piedra: primeras reflexiones nítidas y cola que se oscurece.
  function impulse(seconds) {
    const rate = context.sampleRate, length = Math.round(rate * seconds);
    const buffer = context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        low += (white - low) * (0.55 - 0.45 * t); // Filtro paso bajo que se cierra con el tiempo.
        data[i] = low * (1 - t) ** 2.6;
      }
      for (const [ms, gain] of [[11, 0.5], [19, 0.38], [31, 0.3], [47, 0.22]]) {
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
    compressor.release.value = 0.22;
    master = context.createGain();
    master.gain.value = settings.muted ? 0 : settings.volume / 100;
    master.connect(compressor).connect(context.destination);

    reverb = context.createConvolver();
    reverb.buffer = impulse(3.1);
    const wet = context.createGain();
    wet.gain.value = 0.5;
    reverb.connect(wet).connect(master);

    // La música pasa por un realce cálido de graves y un recorte suave de agudos.
    musicBus = context.createGain();
    musicBus.gain.value = settings.style !== "off" ? MUSIC_LEVEL : 0;
    const warmth = context.createBiquadFilter();
    warmth.type = "lowshelf"; warmth.frequency.value = 220; warmth.gain.value = 3;
    const air = context.createBiquadFilter();
    air.type = "lowpass"; air.frequency.value = 7500;
    musicBus.connect(warmth).connect(air).connect(master);
    const musicSend = context.createGain();
    musicSend.gain.value = 0.75;
    air.connect(musicSend).connect(reverb);

    sfxBus = context.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    const sfxSend = context.createGain();
    sfxSend.gain.value = 0.2;
    sfxBus.connect(sfxSend).connect(reverb);

    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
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
  function voice(at, duration, output) {
    if (voices >= MAX_VOICES) return null;
    voices++;
    const gain = context.createGain();
    gain.connect(output);
    setTimeout(() => { voices--; gain.disconnect(); }, (at - context.currentTime + duration + 0.25) * 1000);
    return gain;
  }

  function panned(x, output) {
    if (x === undefined || !context.createStereoPanner) return output;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.75, Math.min(0.75, (x / 12) * 1.5 - 0.75));
    pan.connect(output);
    return pan;
  }

  function envelope(gain, at, attack, decay, level) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  function tone({ at, freq, to, type = "sine", attack = 0.005, decay = 0.3, level = 0.2, out, filter, q = 1, vibrato }) {
    const g = voice(at, attack + decay, out);
    if (!g) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    if (vibrato) {
      const lfo = context.createOscillator(), depth = context.createGain();
      lfo.frequency.value = vibrato.rate;
      depth.gain.value = freq * vibrato.depth;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(at); lfo.stop(at + attack + decay + 0.05);
    }
    envelope(g, at, attack, decay, level);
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
    const g = voice(at, attack + decay, out);
    if (!g) return;
    const src = context.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = rand(0.85, 1.15);
    const f = context.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    envelope(g, at, attack, decay, level);
    src.connect(f).connect(g);
    src.start(at, Math.random());
    src.stop(at + attack + decay + 0.05);
  }

  // Voz animal o humana: diente de sierra que baja de tono, filtrado por dos formantes.
  function voiced({ at, freq, to, decay = 0.18, level = 0.1, out, formants = [700, 1150], vibrato, attack = 0.012 }) {
    for (const [i, formant] of formants.entries()) {
      tone({ at, freq, to, type: "sawtooth", attack, decay, level: level * (i ? 0.6 : 1), out, vibrato,
        filter: { type: "bandpass", from: formant }, q: 5 });
    }
  }

  // Golpe grave con chasquido: base de casi todos los impactos.
  // El tono casi no cambia de afinación (un barrido amplio suena a elástico): el cuerpo lo pone el ruido grave.
  function thud(at, out, { freq = 110, decay = 0.25, level = 0.2, click = 0.5 } = {}) {
    const f = Math.min(vary(freq), 130);
    tone({ at, freq: f, to: f * 0.8, decay: decay * 0.8, level: level * 0.8, out });
    hiss({ at, decay, level: level * 0.7, out, type: "lowpass", from: f * 5, to: f * 1.5 });
    if (click) hiss({ at, decay: 0.025, level: level * click, out, type: "highpass", from: 1800 });
  }

  // Chasquido seco (madera, cuerda que se suelta, mecanismo).
  function clack(at, out, level = 0.1, pitch = 1200, q = 6) {
    hiss({ at, decay: 0.03, level, out, from: vary(pitch, 0.12), q });
    hiss({ at, decay: 0.012, level: level * 0.6, out, type: "highpass", from: 4000 });
  }

  // Silbido de algo que corta el aire: ruido que pasa de agudo a grave, sin tono.
  function whoosh(at, out, level = 0.05, from = 4200, to = 1500, decay = 0.14) {
    hiss({ at, attack: 0.012, decay, level, out, from: vary(from, 0.12), to, q: 1.6 });
  }

  // Cuerda pulsada (laúd) con el algoritmo de Karplus-Strong; cada nota se calcula una vez y se guarda.
  const strings = new Map();
  function stringBuffer(note) {
    if (strings.has(note)) return strings.get(note);
    const rate = context.sampleRate, freq = midi(note);
    const period = Math.round(rate / freq);
    const seconds = note < 55 ? 2.6 : note < 67 ? 2.1 : 1.6;
    const buffer = context.createBuffer(1, Math.round(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    // Púa: ruido suavizado, más brillante en las notas agudas.
    let smooth = 0;
    const brightness = note < 55 ? 0.35 : 0.55;
    for (let i = 0; i < period; i++) { smooth += ((Math.random() * 2 - 1) - smooth) * brightness; data[i] = smooth; }
    const damping = note < 55 ? 0.9975 : note < 67 ? 0.9968 : 0.9955;
    for (let i = period; i < data.length; i++) data[i] = (data[i - period] + data[i - period + 1]) * 0.5 * damping;
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    for (let i = 0; i < data.length; i++) data[i] /= peak || 1;
    strings.set(note, buffer);
    return buffer;
  }

  function pluck(at, note, level, out, pan = 0) {
    const g = voice(at, 1.8, out);
    if (!g) return;
    const src = context.createBufferSource();
    src.buffer = stringBuffer(note);
    src.detune.value = rand(-4, 4);
    g.gain.setValueAtTime(level, at);
    g.gain.setTargetAtTime(0.0001, at + 1.2, 0.25);
    let node = src;
    if (pan && context.createStereoPanner) {
      const p = context.createStereoPanner();
      p.pan.value = pan;
      node = src.connect(p);
    }
    node.connect(g);
    src.start(at);
  }

  // Flauta dulce: ataque con soplo, pequeño ascenso de tono al entrar y vibrato tardío.
  function flute(at, note, length, level, out) {
    const g = voice(at, length + 0.35, out);
    if (!g) return;
    const f = midi(note);
    const body = context.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(f * 0.985, at);
    body.frequency.exponentialRampToValueAtTime(f, at + 0.07);
    const octave = context.createOscillator();
    octave.type = "sine";
    octave.frequency.value = f * 2;
    const oGain = context.createGain();
    oGain.gain.value = 0.16;
    const third = context.createOscillator();
    third.type = "sine";
    third.frequency.value = f * 3;
    const tGain = context.createGain();
    tGain.gain.value = 0.05;
    const lfo = context.createOscillator();
    lfo.frequency.value = 4.8;
    const depth = context.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.005, at + Math.min(0.55, length * 0.7));
    lfo.connect(depth).connect(body.frequency);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level * 1.15, at + 0.05);
    g.gain.exponentialRampToValueAtTime(level, at + 0.14);
    g.gain.setValueAtTime(level, at + Math.max(0.15, length - 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.3);
    const pan = context.createStereoPanner?.();
    if (pan) pan.pan.value = 0.22;
    const tail = pan ? pan : g;
    body.connect(tail);
    octave.connect(oGain).connect(tail);
    third.connect(tGain).connect(tail);
    if (pan) pan.connect(g);
    for (const node of [body, octave, third, lfo]) { node.start(at); node.stop(at + length + 0.35); }
    hiss({ at, attack: 0.02, decay: 0.09, level: level * 0.22, out, from: f * 2.5, q: 1.2 }); // Soplo inicial.
    hiss({ at: at + 0.05, attack: 0.08, decay: length, level: level * 0.05, out, from: f * 3, q: 0.8 }); // Aire.
  }

  // Cuerdas suaves que sostienen el acorde.
  function pad(at, notes, length, level, out) {
    for (const note of notes) {
      const g = voice(at, length + 1, out);
      if (!g) return;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      for (const detune of [-7, 6]) {
        const osc = context.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = midi(note);
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(at); osc.stop(at + length + 1);
      }
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(level, at + length * 0.45);
      g.gain.linearRampToValueAtTime(0.0001, at + length + 0.9);
      filter.connect(g);
    }
  }

  function drum(at, level, out, low = 82) {
    tone({ at, freq: low * 1.7, to: low, decay: 0.32, level, out });
    hiss({ at, decay: 0.1, level: level * 0.45, out, type: "lowpass", from: 700, to: 160 });
  }

  function jingle(at, level, out) {
    hiss({ at, decay: 0.07, level, out, type: "bandpass", from: 7200, q: 3 });
    hiss({ at: at + 0.012, decay: 0.05, level: level * 0.6, out, type: "highpass", from: 9000 });
  }

  // ---------- música ----------
  // Dos estilos, ambos generados en el momento:
  // - "balada": compás de 3/4 en mi menor, arpa, salterio que lleva la melodía a octavas y coro suave. Lenta y serena.
  // - "trovador": compás de 4/4 en re dórico, laúd, flauta dulce y cuerdas.
  const STYLES = {
    balada: {
      label: "Balada",
      beatsPerBar: 3,
      bpm: { calm: 80, battle: 88, boss: 94 },
      scale: [64, 66, 67, 69, 71, 72, 74, 76, 78, 79, 81, 83],
      chords: {
        Em: [40, 47, 52, 55, 59, 64], C: [48, 55, 60, 64, 67, 72], G: [43, 50, 55, 59, 62, 67],
        D: [50, 57, 62, 66, 69, 74], Am: [45, 52, 57, 60, 64, 69], Bm: [47, 54, 59, 62, 66, 71],
      },
      progressions: [
        ["Em", "C", "G", "D", "Em", "C", "D", "Em"],
        ["Em", "G", "Am", "Em", "C", "G", "Bm", "Em"],
        ["G", "D", "Em", "C", "G", "D", "C", "Em"],
        ["Em", "Am", "D", "G", "C", "Am", "Bm", "Em"],
      ],
      rhythms: [[2, 2, 2], [4, 2], [3, 1, 2], [2, 4], [-2, 2, 2], [6], [2, 1, 1, 2]],
      ending: [2, 4],
      arpeggios: [[0, 2, 3, 4, 3, 2], [0, 3, 4, 5, 4, 3], [0, 2, 4, 3, 5, 4]],
      finals: [64, 71, 76],
      drone: [[40, -5], [40, 4], [47, 3]],
    },
    trovador: {
      label: "Trovador",
      beatsPerBar: 4,
      bpm: { calm: 66, battle: 74, boss: 80 },
      scale: [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81],
      chords: {
        Dm: [50, 57, 62, 65, 69], C: [48, 55, 60, 64, 67], Am: [45, 52, 57, 60, 64],
        F: [41, 48, 53, 57, 60], G: [43, 50, 55, 59, 62], Em: [40, 47, 52, 55, 59],
      },
      progressions: [
        ["Dm", "C", "Dm", "Am", "F", "C", "Dm", "Dm"],
        ["Dm", "G", "Dm", "C", "Am", "G", "Em", "Dm"],
        ["F", "C", "Dm", "Am", "F", "G", "Dm", "Dm"],
        ["Dm", "Am", "F", "C", "Dm", "G", "Am", "Dm"],
      ],
      rhythms: [[2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 4], [4, 2, 2], [1, 1, 2, 2, -2], [2, 2, 4], [3, 1, 4], [-2, 2, 2, 2]],
      ending: [2, 2, 4],
      arpeggios: [[0, 2, 3, 2, 4, 3, 2, 3], [0, 2, 4, 3, 2, 3, 4, 2], [0, 3, 2, 4, 3, 2, 3, 2]],
      finals: [62, 69, 74],
      drone: [[38, -5], [38, 4], [45, 3], [50, 6]],
    },
  };
  const STYLE_ORDER = ["balada", "trovador", "off"];

  // Coro suave: voces con formante de «u», entrada y salida lentas.
  function choir(at, notes, length, level, out) {
    for (const note of notes) {
      const g = voice(at, length + 1.2, out);
      if (!g) return;
      const formant = context.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.value = 520;
      formant.Q.value = 1.1;
      const lfo = context.createOscillator(), depth = context.createGain();
      lfo.frequency.value = rand(4.2, 5.2);
      depth.gain.value = midi(note) * 0.004;
      for (const detune of [-9, 0, 8]) {
        const osc = context.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = midi(note);
        osc.detune.value = detune;
        depth.connect(osc.frequency);
        osc.connect(formant);
        osc.start(at); osc.stop(at + length + 1.2);
      }
      lfo.connect(depth);
      lfo.start(at); lfo.stop(at + length + 1.2);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(level, at + length * 0.5);
      g.gain.linearRampToValueAtTime(0.0001, at + length + 1.1);
      formant.connect(g);
    }
  }

  const music = (() => {
    let mood = "calm";
    let timer = null;
    let nextBeat = 0;
    let beat = 0;
    let style = STYLES.balada;
    let progression = style.progressions[0];
    let phrase = [];
    let arpeggio = style.arpeggios[0];
    let drone = null;

    const nearest = (pool, target) => pool.reduce((best, note) => Math.abs(note - target) < Math.abs(best - target) ? note : best, pool[0]);

    // Frase de 8 compases: cada compás arranca en una nota de su acorde y se mueve por grados conjuntos.
    function makePhrase(chords) {
      const scale = style.scale, bars = [];
      let index = 4;
      for (let bar = 0; bar < 8; bar++) {
        if (bar >= 4 && bar < 7 && Math.random() < 0.6) { bars.push(bars[bar - 4]); continue; } // Respuesta: repite la pregunta.
        const tones = style.chords[chords[bar]].flatMap(note => [note + 12, note + 24]).filter(note => scale.includes(note));
        const ending = bar === 3 || bar === 7;
        const rhythm = ending ? style.ending : pick(style.rhythms);
        const notes = [];
        let slot = 0;
        rhythm.forEach((length, i) => {
          if (length < 0) { slot -= length; return; }
          if (i === 0 || (ending && i === rhythm.length - 1)) index = scale.indexOf(nearest(tones, scale[index]));
          else index = Math.max(0, Math.min(scale.length - 1, index + pick([-2, -1, -1, 1, 1, 2])));
          notes.push({ slot, length, note: ending && i === rhythm.length - 1 && bar === 7 ? nearest(style.finals, scale[index]) : scale[index] });
          slot += length;
        });
        bars.push(notes);
      }
      return bars;
    }

    function startDrone() {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(style === STYLES.balada ? 0.028 : 0.045, context.currentTime, 2.5);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.06;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain).connect(filter.frequency);
      const oscs = style.drone.map(([note, detune]) => {
        const o = context.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = midi(note);
        o.detune.value = detune;
        o.connect(filter);
        o.start();
        return o;
      });
      filter.connect(gain).connect(musicBus);
      lfo.start();
      drone = { stop() { gain.gain.setTargetAtTime(0, context.currentTime, 0.8); setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop(); gain.disconnect(); }, 4000); } };
    }

    function scheduleBeat(at) {
      const eighth = 30 / style.bpm[mood];
      const perBar = style.beatsPerBar;
      const bar = Math.floor(beat / perBar) % 8;
      const section = Math.floor(beat / (perBar * 8));
      if (beat % (perBar * 8) === 0) {
        progression = pick(style.progressions);
        phrase = makePhrase(progression);
        arpeggio = pick(style.arpeggios);
      }
      const chord = style.chords[progression[bar]];
      const step = beat % perBar;
      const busy = mood !== "calm";
      const swing = () => rand(-0.008, 0.008); // Pequeña imprecisión humana.
      const melody = (phrase[bar] ?? []).filter(item => Math.floor(item.slot / 2) === step);

      if (style === STYLES.balada) {
        // Arpa: bajo en el primer tiempo y arpegio continuo en corcheas, abierto en estéreo.
        if (step === 0) pluck(at + swing(), chord[0], 0.27, musicBus, -0.1);
        for (let half = 0; half < 2; half++) {
          const position = step * 2 + half;
          if (!busy && position === 5 && bar % 2) continue;
          pluck(at + half * eighth + swing(), chord[arpeggio[position]] + 12, (position ? 0.12 : 0.165) * rand(0.85, 1.05), musicBus, -0.3 + position * 0.1);
        }
        // Coro: un acorde por compás; calla una sección de cada cuatro.
        if (step === 0 && section % 4 !== 3) choir(at, [chord[2], chord[3], chord[4]], eighth * 6, busy ? 0.024 : 0.03, musicBus);
        // Salterio: la melodía a octavas; descansa una sección de cada tres en calma.
        if (section % 3 !== 2 || busy) {
          for (const item of melody) {
            const when = at + (item.slot % 2) * eighth + swing();
            pluck(when, item.note, 0.21, musicBus, 0.2);
            pluck(when + 0.012, item.note + 12, 0.1, musicBus, 0.3);
          }
        }
        if (busy) {
          if (step === 0) drum(at, 0.17, musicBus, 76);
          if (step === 2) drum(at, 0.08, musicBus, 104);
          if (step === 1) jingle(at, 0.028, musicBus);
          if (mood === "boss" && step === 2) drum(at + eighth, 0.15, musicBus, 58);
        }
      } else {
        // Laúd: bajo en el primer tiempo y arpegio (negras en calma, corcheas en combate).
        if (step === 0) pluck(at + swing(), chord[0], 0.2, musicBus, -0.15);
        for (let half = 0; half < 2; half++) {
          if (!busy && half === 1 && !(step === 3 && bar % 2)) continue;
          const position = step * 2 + half;
          const accent = position === 0 ? 0.17 : position === 4 ? 0.14 : 0.105;
          pluck(at + half * eighth + swing(), chord[arpeggio[position]] + 12, accent * rand(0.85, 1.05), musicBus, -0.25);
        }
        if (step === 0 && section % 4 !== 3) pad(at, [chord[1], chord[2], chord[3]], eighth * 8, busy ? 0.013 : 0.016, musicBus);
        if (section % 3 !== 2 || busy) {
          for (const item of melody) flute(at + (item.slot % 2) * eighth + swing(), item.note, item.length * eighth * 0.95, 0.075, musicBus);
        }
        if (busy) {
          if (step === 0) drum(at, 0.2, musicBus);
          if (step === 2) drum(at + eighth, 0.11, musicBus, 110);
          if (step === 1 || step === 3) jingle(at, 0.035, musicBus);
          if (mood === "boss") { jingle(at + eighth, 0.025, musicBus); if (step === 3) drum(at + eighth, 0.18, musicBus, 58); }
        }
      }
      beat++;
      return eighth * 2;
    }

    function tick() {
      if (!context || context.state !== "running") return;
      if (nextBeat < context.currentTime) nextBeat = context.currentTime + 0.1; // Tras una pausa larga, no acumula compases.
      while (nextBeat < context.currentTime + 0.4) nextBeat += scheduleBeat(nextBeat);
    }

    return {
      start() {
        if (timer || !context || mood === "silent" || settings.style === "off") return;
        style = STYLES[settings.style] ?? STYLES.balada;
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
      restart() { this.stop(); this.start(); },
      setMood(next) {
        if (next === mood) return;
        if (next === "silent") { this.stop(); mood = next; return; }
        if (mood === "silent") { mood = next; this.start(); return; }
        mood = next;
      },
    };
  })();

  // ---------- disparos ----------
  const SHOTS = {
    // Arco: la cuerda se suelta (chasquido) y la flecha silba.
    watch(at, out) {
      clack(at, out, 0.06, 2400, 3);
      whoosh(at + 0.008, out, 0.045, 5200, 2200, 0.11);
    },
    // Catapulta: crujido de madera, golpe del brazo contra el tope y la piedra en el aire.
    catapult(at, out) {
      clack(at, out, 0.11, 620, 7);
      clack(at + 0.035, out, 0.07, 980, 8);
      thud(at + 0.05, out, { freq: 85, decay: 0.2, level: 0.16, click: 0.25 });
      whoosh(at + 0.09, out, 0.03, 1400, 500, 0.24);
    },
    // Ballesta: gatillo, golpe del arco de acero y virote.
    ballista(at, out) {
      clack(at, out, 0.09, 1700, 8);
      thud(at + 0.012, out, { freq: 120, decay: 0.07, level: 0.1, click: 0.6 });
      whoosh(at + 0.02, out, 0.05, 3400, 1100, 0.16);
    },
    // Campanario: campana suave.
    bell(at, out) {
      const base = rand(520, 580);
      [[1, 0.03, 0.9], [2.76, 0.012, 0.5], [0.5, 0.018, 1.1]].forEach(([ratio, level, decay]) =>
        tone({ at, freq: base * ratio, decay, level, out }));
    },
    // Cañón: estampido seco, cuerpo grave y cola de eco.
    cannon(at, out) {
      hiss({ at, decay: 0.05, level: 0.28, out, type: "highpass", from: 900 });
      tone({ at, freq: vary(62), to: 44, decay: 0.45, level: 0.3, out });
      hiss({ at, decay: 0.5, level: 0.27, out, type: "lowpass", from: 2600, to: 160 });
      hiss({ at: at + 0.12, attack: 0.05, decay: 0.7, level: 0.06, out, type: "lowpass", from: 500, to: 120 });
    },
    // Caldero: borboteo espeso y lanzamiento del frasco.
    oil(at, out) {
      for (let i = 0; i < 3; i++) hiss({ at: at + i * 0.05, decay: 0.035, level: 0.07, out, from: vary(380 + i * 70, 0.2), q: 9 });
      whoosh(at + 0.06, out, 0.04, 2200, 800, 0.22);
    },
    // Trabuquete: crujido largo del brazo, silbido de la honda y golpe del contrapeso.
    trebuchet(at, out) {
      hiss({ at, attack: 0.03, decay: 0.2, level: 0.1, out, from: vary(380, 0.15), q: 5 });
      clack(at + 0.05, out, 0.07, 700, 7);
      whoosh(at + 0.08, out, 0.06, 1900, 500, 0.32);
      thud(at + 0.16, out, { freq: 60, decay: 0.45, level: 0.28, click: 0.2 });
    },
    // Arpón: resorte de acero (golpe metálico breve) y cadena que corre.
    harpoon(at, out) {
      clack(at, out, 0.08, 2600, 9);
      for (const freq of [1480, 2210]) tone({ at, freq: vary(freq, 0.04), decay: 0.07, level: 0.014, out });
      for (let i = 0; i < 5; i++) hiss({ at: at + 0.02 + i * 0.024, decay: 0.02, level: 0.06, out, from: vary(3800, 0.2), q: 10 });
    },
  };
  const SHOT_GAP = { watch: 0.07, catapult: 0.14, ballista: 0.1, bell: 1.6, cannon: 0.16, oil: 0.25, trebuchet: 0.22, harpoon: 0.12 };

  // ---------- impactos ----------
  // Tiempo aproximado de vuelo de cada proyectil (coincide con effects.js).
  const FLIGHT = { watch: 0.15, catapult: 0.55, ballista: 0.17, cannon: 0.3, oil: 0.42, trebuchet: 0.9, harpoon: 0.22 };
  const IMPACTS = {
    // Flecha: golpe seco y corto.
    watch(at, out) {
      clack(at, out, 0.06, 900, 4);
      hiss({ at, decay: 0.05, level: 0.04, out, type: "lowpass", from: 500, to: 200 });
    },
    // Piedra: choque con escombros.
    catapult(at, out) {
      thud(at, out, { freq: 120, decay: 0.22, level: 0.13, click: 0.4 });
      hiss({ at, decay: 0.2, level: 0.1, out, type: "lowpass", from: 1500, to: 220 });
      for (let i = 0; i < 3; i++) hiss({ at: at + 0.05 + i * rand(0.03, 0.06), decay: 0.03, level: 0.04, out, from: vary(1800, 0.3), q: 5 });
    },
    // Virote: golpe pesado que atraviesa metal.
    ballista(at, out) {
      thud(at, out, { freq: 180, decay: 0.11, level: 0.14, click: 0.7 });
      tone({ at, freq: vary(1900, 0.12), decay: 0.09, level: 0.022, out });
      tone({ at, freq: vary(2850, 0.12), decay: 0.06, level: 0.012, out });
    },
    // Bala de cañón: explosión.
    cannon(at, out) {
      hiss({ at, decay: 0.04, level: 0.2, out, type: "highpass", from: 1200 });
      tone({ at, freq: vary(90), to: 28, decay: 0.5, level: 0.3, out });
      hiss({ at, decay: 0.55, level: 0.22, out, type: "lowpass", from: 3200, to: 110 });
    },
    // Frasco de aceite: cristal roto, salpicadura y llamarada.
    oil(at, out) {
      for (let i = 0; i < 3; i++) tone({ at: at + i * 0.012, freq: vary(3200, 0.25), decay: 0.05, level: 0.018, out });
      hiss({ at, decay: 0.16, level: 0.06, out, from: 1900, to: 600, q: 1.2 });
      hiss({ at: at + 0.04, attack: 0.12, decay: 0.8, level: 0.04, out, type: "bandpass", from: 500, to: 1500, q: 0.6 });
      hiss({ at: at + 0.1, attack: 0.1, decay: 0.6, level: 0.03, out, type: "highpass", from: 4500 });
    },
    // Roca de trabuquete: gran impacto con temblor y cascotes.
    trebuchet(at, out) {
      tone({ at, freq: vary(70), to: 24, decay: 0.75, level: 0.36, out });
      hiss({ at, decay: 0.6, level: 0.24, out, type: "lowpass", from: 2200, to: 90 });
      for (let i = 0; i < 5; i++) hiss({ at: at + 0.08 + i * rand(0.04, 0.09), decay: 0.04, level: 0.045, out, from: vary(1500, 0.35), q: 5 });
    },
    // Arpón: choque metálico.
    harpoon(at, out) {
      thud(at, out, { freq: 200, decay: 0.07, level: 0.09, click: 0.6 });
      for (const [freq, decay] of [[1250, 0.16], [1870, 0.12], [2960, 0.08]]) tone({ at, freq: vary(freq, 0.05), decay, level: 0.02, out });
    },
  };
  const IMPACT_GAP = { watch: 0.06, catapult: 0.12, ballista: 0.09, cannon: 0.14, oil: 0.22, trebuchet: 0.2, harpoon: 0.1 };

  // ---------- enemigos ----------
  const DEATHS = {
    raider(at, out) { voiced({ at, freq: vary(135, 0.15), to: 112, decay: 0.14, level: 0.06, out }); hiss({ at, decay: 0.1, level: 0.03, out, from: 900, q: 1.5 }); },
    guard(at, out) {
      voiced({ at, freq: vary(115, 0.12), to: 96, decay: 0.18, level: 0.065, out, formants: [600, 1000] });
      tone({ at: at + 0.06, freq: vary(1500, 0.2), decay: 0.12, level: 0.016, out }); // Escudo que cae.
    },
    wolf(at, out) { // Gañido corto: casi todo aire, con un tono breve.
      hiss({ at, decay: 0.1, level: 0.07, out, from: vary(1500, 0.15), to: 900, q: 3 });
      tone({ at, freq: vary(640, 0.1), to: 540, type: "triangle", decay: 0.08, level: 0.035, out });
    },
    rider(at, out) { // Relincho.
      tone({ at, freq: vary(820, 0.1), to: 640, type: "sawtooth", attack: 0.03, decay: 0.32, level: 0.035, out,
        filter: { type: "bandpass", from: 1700 }, q: 3, vibrato: { rate: 14, depth: 0.06 } });
      thud(at + 0.2, out, { freq: 120, decay: 0.15, level: 0.1, click: 0.3 });
    },
    crow(at, out) { // Graznido doble.
      for (const delay of [0, 0.13]) {
        tone({ at: at + delay, freq: vary(470, 0.08), to: 430, type: "square", decay: 0.09, level: 0.03, out, filter: { type: "bandpass", from: 1500 }, q: 4 });
        hiss({ at: at + delay, decay: 0.08, level: 0.05, out, from: 1700, q: 3 });
      }
    },
    monk(at, out) {
      tone({ at, freq: 146, to: 110, attack: 0.03, decay: 0.55, level: 0.07, out });
      tone({ at, freq: 219, to: 165, attack: 0.03, decay: 0.45, level: 0.035, out });
    },
    sapper(at, out) { // Mecha y petardo.
      hiss({ at, decay: 0.12, level: 0.05, out, type: "highpass", from: 5000 });
      thud(at + 0.12, out, { freq: 160, decay: 0.2, level: 0.18, click: 0.9 });
    },
    ram(at, out) { // Madera que se parte.
      for (let i = 0; i < 4; i++) hiss({ at: at + i * rand(0.03, 0.06), decay: 0.05, level: 0.11, out, from: vary(520, 0.3), q: 4 });
      thud(at + 0.1, out, { freq: 95, decay: 0.4, level: 0.24, click: 0.2 });
    },
  };
  const BOSS_ENTER = {
    dragon(at, out) { // Rugido.
      tone({ at, freq: 95, to: 55, type: "sawtooth", attack: 0.15, decay: 1.4, level: 0.14, out, filter: { from: 900, to: 300 }, vibrato: { rate: 22, depth: 0.05 } });
      hiss({ at, attack: 0.2, decay: 1.3, level: 0.16, out, type: "bandpass", from: 700, to: 300, q: 0.7 });
    },
    giant(at, out) { // Pisadas que hacen temblar el suelo.
      for (const delay of [0, 0.55, 1.1]) { thud(at + delay, out, { freq: 62, decay: 0.5, level: 0.2, click: 0.15 }); hiss({ at: at + delay, decay: 0.3, level: 0.09, out, type: "lowpass", from: 400, to: 80 }); }
    },
    commander(at, out) { // Cuerno de guerra y tambores.
      for (const [note, delay, length] of [[45, 0, 0.5], [45, 0.5, 0.3], [52, 0.8, 1.1]]) {
        tone({ at: at + delay, freq: midi(note), type: "sawtooth", attack: 0.07, decay: length, level: 0.13, out, filter: { from: 800, to: 500 } });
      }
      for (const delay of [0, 0.4, 0.8]) drum(at + delay, 0.26, out, 55);
    },
  };

  function wolfHowl(at, out) {
    tone({ at, freq: 290, to: 470, type: "triangle", attack: 0.25, decay: 0.5, level: 0.05, out });
    tone({ at: at + 0.7, freq: 470, to: 360, type: "triangle", attack: 0.05, decay: 1.1, level: 0.05, out, vibrato: { rate: 5.5, depth: 0.012 } });
  }

  // ---------- señales de interfaz y de partida ----------
  const CUES = {
    build(at, out) { // Martillazos sobre madera.
      [0, 0.11, 0.2].forEach((d, i) => { hiss({ at: at + d, decay: 0.045, level: 0.16, out, from: 900 + i * 150, q: 6 }); thud(at + d, out, { freq: 185, decay: 0.06, level: 0.1, click: 0.4 }); });
    },
    upgrade(at, out) { // Arpegio ascendente de laúd y brillo.
      [69, 74, 77, 81].forEach((n, i) => pluck(at + i * 0.07, n, 0.2, out));
      tone({ at: at + 0.28, freq: midi(93), decay: 0.5, level: 0.02, out });
    },
    sell(at, out) { // Monedas.
      for (let i = 0; i < 5; i++) { const f = rand(2300, 3400); tone({ at: at + i * 0.045 + rand(0, 0.02), freq: f, decay: 0.13, level: 0.045, out }); tone({ at: at + i * 0.045, freq: f * 1.5, decay: 0.07, level: 0.015, out }); }
    },
    move(at, out) { pluck(at, 64, 0.16, out); pluck(at + 0.06, 71, 0.14, out); },
    wave(at, out) { // Cuerno de llamada.
      [[50, 0, 0.5], [57, 0.45, 0.9]].forEach(([n, d, len]) => {
        tone({ at: at + d, freq: midi(n), type: "sawtooth", attack: 0.08, decay: len, level: 0.12, out, filter: { from: 950, to: 600 }, vibrato: { rate: 5, depth: 0.004 } });
        tone({ at: at + d, freq: midi(n + 12), type: "sine", attack: 0.08, decay: len, level: 0.04, out });
      });
    },
    bossDown(at, out) { // Derrumbe y acorde triunfal.
      thud(at, out, { freq: 80, decay: 0.7, level: 0.22, click: 0.2 });
      hiss({ at, decay: 0.6, level: 0.1, out, type: "lowpass", from: 1800, to: 100 });
      [62, 66, 69, 74].forEach((n, i) => pluck(at + 0.25 + i * 0.05, n, 0.22, out));
      flute(at + 0.5, 78, 0.8, 0.1, out);
    },
    blessing(at, out) { // Glissando de arpa.
      [62, 64, 65, 67, 69, 71, 74, 76, 77, 81].forEach((n, i) => pluck(at + i * 0.045, n, 0.15, out, (i - 4.5) / 8));
    },
    wrath(at, out) { // Trueno, impacto y coro.
      hiss({ at, decay: 0.05, level: 0.3, out, type: "highpass", from: 2000 });
      tone({ at, freq: 70, to: 26, decay: 1.2, level: 0.36, out });
      hiss({ at, attack: 0.02, decay: 1.8, level: 0.3, out, type: "lowpass", from: 1100, to: 55 });
      [50, 57, 62, 65, 69].forEach(n => tone({ at: at + 0.12, freq: midi(n), type: "sawtooth", attack: 0.45, decay: 1.7, level: 0.045, out, filter: { from: 1300, to: 500 }, vibrato: { rate: 5, depth: 0.004 } }));
    },
    reinforce(at, out) { // Piedra y metal.
      thud(at, out, { freq: 200, decay: 0.2, level: 0.16, click: 0.5 });
      tone({ at: at + 0.12, freq: 1500, decay: 0.4, level: 0.035, out });
      tone({ at: at + 0.12, freq: 2260, decay: 0.25, level: 0.015, out });
    },
    escape(at, out) { // Golpe contra el portón y campana de alarma.
      thud(at, out, { freq: 130, decay: 0.3, level: 0.26, click: 0.5 });
      for (const [ratio, level] of [[1, 0.06], [2.4, 0.03], [3.9, 0.015]]) tone({ at: at + 0.08, freq: 410 * ratio, decay: 0.7, level, out });
    },
    lost(at, out) { [62, 58, 55, 50].forEach((n, i) => flute(at + i * 0.45, n, 0.7, 0.11, out)); thud(at, out, { freq: 70, decay: 1, level: 0.3, click: 0 }); },
    won(at, out) { [62, 66, 69, 74].forEach((n, i) => pluck(at + i * 0.1, n, 0.2, out)); pluck(at + 0.42, 78, 0.16, out); },
    howl(at, out) { wolfHowl(at, out); },
  };
  const CUE_GAP = { escape: 0.25, howl: 6 };
  const DEATH_GAP = { raider: 0.07, guard: 0.09, wolf: 0.08, rider: 0.18, crow: 0.1, monk: 0.2, sapper: 0.15, ram: 0.15 };

  function gate(key, gap, now) {
    if (now - (lastPlayed[key] ?? -Infinity) < gap) return false;
    lastPlayed[key] = now;
    return true;
  }

  // play("shot", { type, x, tx, speed }) · play("death", { enemy, x }) · play("boss", { enemy }) · play("<señal>")
  function play(cue, options = {}) {
    if (!context || settings.muted || settings.volume === 0 || context.state !== "running") return;
    const now = context.currentTime;
    const out = panned(options.x, sfxBus);
    if (cue === "shot") {
      const type = options.type;
      if (gate(`shot-${type}`, SHOT_GAP[type] ?? 0.1, now)) SHOTS[type]?.(now, out);
      // El impacto suena cuando el proyectil llega, del lado donde está el enemigo.
      if (IMPACTS[type] && gate(`hit-${type}`, IMPACT_GAP[type], now)) {
        IMPACTS[type](now + FLIGHT[type] / (options.speed || 1), panned(options.tx ?? options.x, sfxBus));
      }
    } else if (cue === "death") {
      const kind = DEATHS[options.enemy] ? options.enemy : "raider";
      if (gate(`death-${kind}`, DEATH_GAP[kind], now)) DEATHS[kind](now, out);
    } else if (cue === "boss") {
      (BOSS_ENTER[options.enemy] ?? BOSS_ENTER.commander)(now, out);
    } else if (gate(cue, CUE_GAP[cue] ?? 0, now)) {
      CUES[cue]?.(now, out);
    }
    if (cue === "lost") music.setMood("silent");
  }

  if (slider) slider.addEventListener("input", () => { settings.volume = Number(slider.value); syncControls(); save(); });
  if (toggle) toggle.addEventListener("click", () => { settings.muted = !settings.muted; syncControls(); save(); });
  // El botón recorre los estilos: balada → trovador → sin música.
  if (musicToggle) musicToggle.addEventListener("click", () => {
    settings.style = STYLE_ORDER[(STYLE_ORDER.indexOf(settings.style) + 1) % STYLE_ORDER.length];
    unlock();
    music.restart();
    syncControls();
    save();
  });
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
