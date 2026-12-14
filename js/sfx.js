/* NeuralPath - sound effects and background music.
   Every sound is built live with the Web Audio API, so there are no audio files to download.
   Clicks are short knocks, like tapping wood or felt: low, quick and never a beep. Rewards are
   soft mallet notes (like a marimba) with a little room echo. Students can switch effects off,
   and background music is off until they turn it on. Both choices are saved in this browser.
   Use: NPSound.play("correct"), NPSound.play("step", { n: 3 }), NPSound.toggle(), NPSound.music.toggle(). */
(function () {
  "use strict";

  const KEY = "neuralpath-sound";   // saved setting: "on" or "off" (nothing saved means on)
  const MUSIC_KEY = "neuralpath-music";   // saved setting: "on" or "off" (nothing saved means off)
  const VOLUME = 0.55;              // master level for every effect (classroom friendly)
  const THROTTLE_MS = 40;           // the same sound twice within 40 ms plays only once

  /* ---------- the mixer ----------
     Every sound goes through one shared chain: a gentle low-pass filter (takes the hiss off the top),
     then a compressor (so sounds that overlap never get harsh or too loud). Rewards also send a little
     of their sound to a small "room" echo, which makes them feel warm instead of beepy. */
  const buses = new WeakMap();
  function busFor(ctx, out) {
    let byOut = buses.get(ctx);
    if (!byOut) { byOut = new Map(); buses.set(ctx, byOut); }
    let b = byOut.get(out);
    if (!b) {
      const master = ctx.createGain();
      master.gain.value = VOLUME;
      const soft = ctx.createBiquadFilter();
      soft.type = "lowpass"; soft.frequency.value = 7500; soft.Q.value = 0.5;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.knee.value = 14; comp.ratio.value = 3;
      comp.attack.value = 0.002; comp.release.value = 0.14;
      master.connect(soft).connect(comp).connect(out);
      const room = ctx.createConvolver();
      room.buffer = roomEcho(ctx);
      room.connect(soft);
      b = { dry: master, room: room };
      byOut.set(out, b);
    }
    return b;
  }

  // The "room": 1.3 seconds of noise that fades out and gets darker as it fades, like a small
  // classroom answering back. Made once per audio context.
  const echoCache = new WeakMap();
  function roomEcho(ctx) {
    let buf = echoCache.get(ctx);
    if (buf) return buf;
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.3);
    buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const dark = 0.35 + 0.6 * Math.min(1, t / 0.9);          // more muffled as it fades
        lp += ((Math.random() * 2 - 1) - lp) * (1 - dark);
        const fadeIn = t < 0.01 ? t / 0.01 : 1;
        d[i] = lp * Math.exp(-t / 0.3) * fadeIn * 0.55;
      }
    }
    echoCache.set(ctx, buf);
    return buf;
  }

  // One output for one sound: straight to the mixer, plus `send` (0 to 1) of it into the room.
  function voice(ctx, out, send) {
    const b = busFor(ctx, out);
    const g = ctx.createGain();
    g.connect(b.dry);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(b.room); }
    return g;
  }

  /* ---------- building blocks ---------- */

  // One ringing tone: a sine at f Hz that starts at level g and dies away over d seconds.
  // An instant start with a smooth fade is how real objects ring when they are struck.
  function ring(ctx, out, t, f, d, g, a) {
    if (f > ctx.sampleRate * 0.45) return;   // too high to play at this sample rate (and too high to hear)
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const atk = a || 0.002;
    osc.frequency.setValueAtTime(f, t);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(g, t + atk);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + atk + d);
    amp.gain.setValueAtTime(0, t + atk + d);
    osc.connect(amp).connect(out);
    osc.start(t);
    osc.stop(t + atk + d + 0.02);
  }

  // A short burst of filtered hiss: the "contact" sound when something is tapped, or (when long)
  // the air in a whoosh. o.f to o.to = filter sweep in Hz, o.d = length, o.g = level, o.type = filter.
  function hiss(ctx, out, t, o) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    const end = t + o.d;
    src.buffer = noiseBuffer(ctx);
    src.loopStart = 0; src.loop = true;
    filter.type = o.type || "bandpass";
    filter.Q.value = o.q || 0.8;
    filter.frequency.setValueAtTime(o.f, t);
    filter.frequency.exponentialRampToValueAtTime(o.to || o.f, end);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.001));
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    amp.gain.setValueAtTime(0, end);
    src.connect(filter).connect(amp).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(end + 0.02);
  }

  // One second of white noise, made once per audio context and then reused.
  const noiseCache = new WeakMap();
  function noiseBuffer(ctx) {
    let buf = noiseCache.get(ctx);
    if (!buf) {
      buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noiseCache.set(ctx, buf);
    }
    return buf;
  }

  // A knock: the sound of tapping a small block of wood or a felt pad. The body drops a little in
  // pitch as it rings (that drop is what makes it feel heavy), a second, higher ring gives it its
  // material, and a tiny burst of hiss is the moment of contact. o.f = body pitch, o.d = ring time.
  function knock(ctx, out, t, o) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const d = o.d || 0.05;
    osc.frequency.setValueAtTime(o.f * (1 + (o.drop || 0.12)), t);
    osc.frequency.exponentialRampToValueAtTime(o.f, t + 0.018);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(o.g, t + 0.0015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + d);
    amp.gain.setValueAtTime(0, t + d);
    osc.connect(amp).connect(out);
    osc.start(t);
    osc.stop(t + d + 0.02);
    ring(ctx, out, t, o.f * (o.ratio || 2.7), d * 0.45, o.g * (o.second || 0.22), 0.001);
    hiss(ctx, out, t, { type: "lowpass", f: o.click || 3000, d: 0.006, g: o.g * (o.contact || 0.55) });
  }

  // A mallet note, like one bar of a marimba: the note itself plus two quiet overtones (4 and 10 times
  // the pitch) that fade much faster, and a soft thud where the mallet hits.
  function mallet(ctx, out, t, f, d, g, bright) {
    const b = bright === undefined ? 0.5 : bright;
    ring(ctx, out, t, f, d, g, 0.003);
    ring(ctx, out, t, f * 4, d * 0.18, g * 0.22 * b, 0.002);
    ring(ctx, out, t, f * 10, d * 0.06, g * 0.07 * b, 0.001);
    hiss(ctx, out, t, { type: "lowpass", f: Math.min(4000, f * 3), d: 0.012, g: g * 0.35 });
  }

  // A soft held chord that swells in and fades out (each note is two slightly detuned triangle
  // waves, filtered so only the warm part is left). Used under the biggest rewards.
  function bloom(ctx, out, t, freqs, d, g, swell) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 1400; lp.Q.value = 0.4;
    const amp = ctx.createGain();
    const atk = swell || 0.08;   // how long it takes to swell in (seconds)
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(g, t + atk);
    amp.gain.setTargetAtTime(0, t + atk + 0.04, d / 4);
    lp.connect(amp).connect(out);
    freqs.forEach(function (f) {
      [-5, 5].forEach(function (cents) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = f;
        osc.detune.value = cents;
        osc.connect(lp);
        osc.start(t);
        osc.stop(t + (swell || 0.08) + d * 1.6);
      });
    });
  }

  /* ---------- notes ---------- */
  const N = { C3: 130.8, G3: 196, C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440,
              C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5 };
  const MAJOR = [N.C5, N.E5, N.G5, N.C6];   // C major chord, low to high
  // Each step of a module plays the next note of this rising tune (C D E G A),
  // so finishing all five steps finishes the tune.
  const TUNE = [N.C5, N.D5, N.E5, N.G5, N.A5];
  // Semitones of the pentatonic scale. In a streak each right answer plays one step higher;
  // after five steps the pattern starts again (every fifth answer in a row adds a sparkle).
  const PENTA = [0, 2, 4, 7, 9];
  function up(f, n) { const k = (Math.max(1, n || 1) - 1) % PENTA.length; return f * Math.pow(2, PENTA[k] / 12); }
  function clamp01(k) { return Math.max(0, Math.min(1, k || 0)); }

  /* ---------- the sounds ----------
     Each recipe is a function (ctx, out, t, o): it schedules a sound on audio context ctx, sends it
     to node out and starts at time t (seconds). The same recipe works in a normal AudioContext
     (speakers) or an OfflineAudioContext (rendered to numbers, which is how the sounds were tested). */
  const RECIPES = {
    // Button press: a solid little "thock", like a good keyboard key. o.v nudges the pitch (play()
    // picks it at random, up to 3% either way) so fast presses never sound like a machine gun.
    tap: (ctx, out, t, o) => {
      const v = (o && o.v) || 1;
      knock(ctx, voice(ctx, out, 0.04), t, { f: 330 * v, d: 0.05, g: 0.66, ratio: 2.6, second: 0.28, click: 2600, contact: 0.5 });
    },

    // Link press: a softer, lower felt tap, so going somewhere sounds different from pressing a button.
    tock: (ctx, out, t, o) => {
      const v = (o && o.v) || 1;
      knock(ctx, voice(ctx, out, 0.03), t, { f: 250 * v, d: 0.045, g: 0.63, ratio: 2.3, second: 0.2, click: 1600, contact: 0.4, drop: 0.08 });
    },

    // Picking one choice from a set (a quiz answer, a filter, a fruit type): a round "pop", like a
    // drop of water. The 1st, 2nd, 3rd... choice (o.n) sits one small step higher than the one before.
    select: (ctx, out, t, o) => {
      const k = Math.max(0, ((o && o.n) || 1) - 1) % 5;
      const f = 400 * Math.pow(2, [0, 2, 4, 5, 7][k] / 12);
      const v = voice(ctx, out, 0.05);
      const osc = ctx.createOscillator(), amp = ctx.createGain();
      osc.frequency.setValueAtTime(f * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.022);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(0.56, t + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(amp).connect(v);
      osc.start(t); osc.stop(t + 0.1);
      hiss(ctx, v, t, { type: "lowpass", f: 2200, d: 0.006, g: 0.2 });
    },

    // A fold-out section opening: a short "fwip" of air going up and a soft tap as it lands.
    // Closing is the same air going down.
    unfold: (ctx, out, t) => {
      const v = voice(ctx, out, 0.05);
      hiss(ctx, v, t, { f: 500, to: 2000, q: 1.3, d: 0.1, a: 0.03, g: 0.24 });
      knock(ctx, v, t + 0.07, { f: 300, d: 0.04, g: 0.22, click: 1800, contact: 0.3 });
    },
    fold: (ctx, out, t) => {
      const v = voice(ctx, out, 0.05);
      hiss(ctx, v, t, { f: 1800, to: 450, q: 1.3, d: 0.1, a: 0.02, g: 0.27 });
      knock(ctx, v, t + 0.06, { f: 240, d: 0.04, g: 0.24, click: 1400, contact: 0.3 });
    },

    // A slider moving one notch: a tiny ratchet tick, a little higher toward the top (o.k = 0 to 1).
    notch: (ctx, out, t, o) => {
      const v = voice(ctx, out, 0);
      knock(ctx, v, t, { f: 700 * Math.pow(2, clamp01(o && o.k) * 0.6), d: 0.02, g: 0.19, ratio: 2.1, second: 0.3, click: 3500, contact: 0.6, drop: 0.05 });
    },

    // Right answer: two mallet notes a fifth apart, going up. o.n = answers right in a row:
    // each one in a streak plays a step higher, and every fifth in a row adds a high sparkle.
    correct: (ctx, out, t, o) => {
      const n = (o && o.n) || 1;
      const v = voice(ctx, out, 0.3);
      mallet(ctx, v, t, up(N.C5, n), 0.45, 0.175, 0.6);
      mallet(ctx, v, t + 0.085, up(N.G5, n), 0.7, 0.175, 0.6);
      if (n % 5 === 0) [N.C6, N.E6, N.G5 * 2].forEach((f, i) => mallet(ctx, v, t + 0.2 + i * 0.06, f, 0.5, 0.05, 0.3));
    },

    // One answer revealed as right in the quiz tally (o.n = 1 to 5): one mallet note of the module tune,
    // so a perfect quiz plays the whole tune.
    pip: (ctx, out, t, o) => {
      const f = TUNE[Math.max(1, Math.min(5, (o && o.n) || 1)) - 1];
      mallet(ctx, voice(ctx, out, 0.25), t, f, 0.5, 0.23, 0.5);
    },

    // The trained model's guess for a mystery fruit: two mallet notes, lower for blueberry,
    // higher for strawberry (o.kind = "blueberry" or "strawberry").
    chirp: (ctx, out, t, o) => {
      const hi = o && o.kind === "strawberry";
      const v = voice(ctx, out, 0.2);
      mallet(ctx, v, t, hi ? N.E5 : N.G4, 0.3, 0.105, 0.5);
      mallet(ctx, v, t + 0.08, hi ? N.A5 : N.C5, 0.5, 0.115, 0.5);
    },

    // One step of a module done (o.n = 1 to 5): a soft tap, then the next note of the module tune
    // with a quieter fifth above it. Step 5 plays the whole tune back fast and lands on a chord.
    step: (ctx, out, t, o) => {
      const n = Math.max(1, Math.min(5, (o && o.n) || 1));
      const v = voice(ctx, out, 0.3);
      knock(ctx, v, t, { f: 520, d: 0.03, g: 0.1, click: 3000 });
      if (n < 5) {
        mallet(ctx, v, t + 0.05, TUNE[n - 1], 0.8, 0.17, 0.5);
        mallet(ctx, v, t + 0.05, TUNE[n - 1] * 1.5, 0.5, 0.05, 0.3);
      } else {
        TUNE.forEach((f, i) => mallet(ctx, v, t + 0.05 + i * 0.07, f, 0.4, 0.12, 0.5));
        MAJOR.forEach(f => mallet(ctx, v, t + 0.42, f, 1.0, 0.06, 0.4));
        bloom(ctx, v, t + 0.4, [N.C4, N.E4, N.G4], 1.2, 0.03);
      }
    },

    // A very soft tick, used while a number counts up. o.k (0 to 1) raises the pitch as the count rises.
    tick: (ctx, out, t, o) => ring(ctx, voice(ctx, out, 0), t, 1300 * Math.pow(2, clamp01(o && o.k) * 5 / 12), 0.025, 0.09, 0.001),

    // A quieter miss than "wrong", used when quiz results are revealed one answer at a time:
    // one muffled low knock, like tapping a cushion.
    miss: (ctx, out, t) => knock(ctx, voice(ctx, out, 0.08), t, { f: 240, d: 0.12, g: 0.6, ratio: 2.4, second: 0.35, click: 900, contact: 0.3, drop: 0.2 }),

    // The trained model's guesses sweep across the chart: air rising for half a second, then a mallet note.
    sweep: (ctx, out, t) => {
      const v = voice(ctx, out, 0.25);
      hiss(ctx, v, t, { type: "lowpass", f: 350, to: 2400, q: 0.7, d: 0.5, a: 0.18, g: 0.14 });
      mallet(ctx, v, t + 0.42, N.G5, 0.6, 0.11, 0.5);
    },

    // Wrong answer: two muffled knocks going down. Gentle, not a buzzer, and quieter than a right answer.
    wrong: (ctx, out, t) => {
      const v = voice(ctx, out, 0.08);
      knock(ctx, v, t, { f: 230, d: 0.11, g: 0.28, ratio: 2.4, second: 0.35, click: 1000, contact: 0.3, drop: 0.15 });
      knock(ctx, v, t + 0.12, { f: 170, d: 0.16, g: 0.29, ratio: 2.4, second: 0.35, click: 800, contact: 0.3, drop: 0.25 });
    },

    // XP earned: two quick, bright mallet notes (G5 then C6), like a coin landing.
    xp: (ctx, out, t) => {
      const v = voice(ctx, out, 0.25);
      mallet(ctx, v, t, N.G5, 0.25, 0.11, 0.7);
      mallet(ctx, v, t + 0.06, N.C6, 0.45, 0.12, 0.7);
    },

    // Lesson complete: the notes of a major chord played one after another.
    complete: (ctx, out, t) => {
      const v = voice(ctx, out, 0.3);
      MAJOR.forEach((f, i) => mallet(ctx, v, t + i * 0.075, f, i === 3 ? 0.9 : 0.4, 0.13, 0.5));
    },

    // Badge unlocked: the module tune played back fast, then a full chord with a low note under it and a
    // soft swell of sound (about 1.5 s). The biggest sound on the site.
    badge: (ctx, out, t) => {
      const v = voice(ctx, out, 0.35);
      TUNE.forEach((f, i) => mallet(ctx, v, t + i * 0.07, f, 0.35, 0.15, 0.5));
      const land = t + 0.38;
      mallet(ctx, v, land, N.C3, 1.4, 0.21, 0.3);
      MAJOR.concat(N.E6).forEach((f, i) => mallet(ctx, v, land + i * 0.02, f, 1.1, 0.075, 0.4));
      bloom(ctx, v, land, [N.C4, N.E4, N.G4, N.C5], 1.5, 0.04);
      [N.C6, N.G5 * 2, N.E6 * 2].forEach((f, i) => mallet(ctx, v, land + 0.12 + i * 0.08, f, 0.4, 0.035, 0.2));
    },

    // Level up: air rising, a fast run up two octaves, then a big chord with a low note under it.
    levelup: (ctx, out, t) => {
      const v = voice(ctx, out, 0.35);
      hiss(ctx, v, t, { type: "lowpass", f: 300, to: 2600, q: 0.7, d: 0.34, a: 0.2, g: 0.3 });
      [N.C4, N.E4, N.G4, N.C5, N.E5, N.G5].forEach((f, i) => mallet(ctx, v, t + i * 0.045, f, 0.3, 0.16, 0.5));
      const land = t + 0.3;
      mallet(ctx, v, land, N.C3, 1.3, 0.28, 0.3);
      MAJOR.concat(N.E6).forEach(f => mallet(ctx, v, land, f, 1.0, 0.1, 0.4));
      bloom(ctx, v, land, [N.C4, N.G4, N.E5], 1.3, 0.06);
    },

    // Dialog or menu opening: a soft puff of air that rises.
    open: (ctx, out, t) => {
      hiss(ctx, voice(ctx, out, 0.1), t, { type: "lowpass", f: 400, to: 2200, q: 0.8, d: 0.2, a: 0.07, g: 0.31 });
    },

    // Dialog or menu closing: the same puff, falling, with a soft tap as it shuts.
    close: (ctx, out, t) => {
      const v = voice(ctx, out, 0.1);
      hiss(ctx, v, t, { type: "lowpass", f: 2000, to: 380, q: 0.8, d: 0.17, a: 0.03, g: 0.33 });
      knock(ctx, v, t + 0.11, { f: 220, d: 0.04, g: 0.25, click: 1200, contact: 0.3 });
    },

    // The guide pointing somewhere new: two soft, quick mallet notes (E5 then A5).
    hint: (ctx, out, t) => {
      const v = voice(ctx, out, 0.25);
      mallet(ctx, v, t, N.E5, 0.25, 0.07, 0.4);
      mallet(ctx, v, t + 0.07, N.A5, 0.35, 0.07, 0.4);
    }
  };

  /* ---------- on/off settings ---------- */
  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : v === "on"; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value ? "on" : "off"); } catch (e) { /* private mode: not saved */ }
  }
  let on = read(KEY, true);
  let musicOn = read(MUSIC_KEY, false);

  // Tell the page (for example the toggle buttons) that a setting changed.
  function announce(type, enabled) {
    try { window.dispatchEvent(new CustomEvent(type, { detail: { enabled: enabled } })); } catch (e) {}
  }

  // The speaker button is the master switch: turning sound off also turns the music off.
  function setEnabled(value) {
    on = !!value;
    write(KEY, on);
    announce("npsoundchange", on);
    if (!on && musicOn) setMusic(false);
    return on;
  }

  // If a setting changes in another open tab, follow it here too.
  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) { on = read(KEY, true); announce("npsoundchange", on); }
    if (e.key === MUSIC_KEY || e.key === null) { setMusic(read(MUSIC_KEY, false), true); }
  });

  /* ---------- playing ---------- */
  let ctx = null;        // one shared AudioContext, created the first time a sound plays
  const lastPlayed = {}; // when each sound last played (ms), used for throttling

  function audio() {
    if (!ctx || ctx.state === "closed") {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;   // very old browser: stay silent
      ctx = new AC();
    }
    return ctx;
  }

  // Browsers keep audio paused until the visitor clicks or presses a key. resume() un-pauses it.
  function wake() {
    if (ctx && ctx.state !== "running" && ctx.state !== "closed") {
      const p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function play(name, opts) {
    try {
      if (!on || !Object.prototype.hasOwnProperty.call(RECIPES, name)) return;
      // Before the first click or key press the browser would block sound anyway, so skip it.
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const now = Date.now();
      if (now - (lastPlayed[name] || 0) < THROTTLE_MS) return;
      lastPlayed[name] = now;
      if (!audio()) return;
      wake();
      // Paused audio and no tap in progress: the sound would only pile up and play late, so skip it
      if (ctx.state === "suspended" && navigator.userActivation && !navigator.userActivation.isActive) return;
      opts = opts || {};
      if ((name === "tap" || name === "tock") && !opts.v) opts = { v: 0.97 + Math.random() * 0.06 };
      RECIPES[name](ctx, ctx.destination, ctx.currentTime + 0.005, opts);
    } catch (e) { /* sound is a nice extra: it must never break the page */ }
  }

  /* ---------- background music ----------
     Calm music that writes itself: a soft chord changes every 8 seconds (C, A minor, F, G), and
     every second or two a mallet plays one note of the C pentatonic scale (C D E G A), wandering up
     and down by small steps. Every note in that scale sounds fine over every chord, so it never clashes.
     It is quiet, it fades in and out, and it pauses while the tab is hidden. */
  const SCALE = [N.C4, N.D4, N.E4, N.G4, N.A4, N.C5, N.D5, N.E5, N.G5, N.A5];
  const CHORDS = [[65.4, 130.8, 196, 329.6], [55, 110, 164.8, 261.6], [43.65, 87.3, 130.8, 220], [49, 98, 146.8, 246.9]];
  let music = null;   // { gain, timer, next, chordAt, chord, step } while playing
  function musicStart() {
    if (music || !audio()) return;
    wake();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2600; lp.Q.value = 0.4;
    const b = busFor(ctx, ctx.destination);
    const send = ctx.createGain(); send.gain.value = 0.9;
    g.connect(lp);
    lp.connect(b.dry);
    lp.connect(send).connect(b.room);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 3);
    music = { gain: g, next: ctx.currentTime + 0.6, chordAt: ctx.currentTime + 0.1, chord: 0, step: 5, timer: 0 };
    const plan = function () {
      if (!music || music.gain !== g) return;
      const ahead = ctx.currentTime + 0.5;
      while (music.chordAt < ahead) {
        const c = CHORDS[music.chord % CHORDS.length];
        bloom(ctx, g, music.chordAt, c, 9, 0.05, 2.5);
        mallet(ctx, g, music.chordAt, c[1], 3, 0.06, 0.1);
        music.chordAt += 8;
        music.chord++;
      }
      while (music.next < ahead) {
        // wander by -2 to +2 scale steps, staying inside the scale
        music.step = Math.max(0, Math.min(SCALE.length - 1, music.step + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        mallet(ctx, g, music.next, SCALE[music.step], 2.4, 0.07 + Math.random() * 0.04, 0.25);
        if (Math.random() < 0.25) mallet(ctx, g, music.next + 0.18, SCALE[Math.max(0, music.step - 2)], 2, 0.05, 0.2);
        music.next += [0.8, 1.2, 1.6, 1.6, 2.4][Math.floor(Math.random() * 5)];
      }
    };
    plan();
    music.timer = setInterval(plan, 200);
  }
  function musicStop() {
    if (!music) return;
    const m = music;
    music = null;
    clearInterval(m.timer);
    try {
      m.gain.gain.cancelScheduledValues(ctx.currentTime);
      m.gain.gain.setValueAtTime(m.gain.gain.value, ctx.currentTime);
      m.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
      setTimeout(function () { try { m.gain.disconnect(); } catch (e) {} }, 1400);
    } catch (e) {}
  }
  // Music can only start after a click or key press, so a saved "on" waits for the first one on each page.
  function musicCanStart() { return !navigator.userActivation || navigator.userActivation.hasBeenActive; }
  function setMusic(value, fromOtherTab) {
    musicOn = !!value;
    if (!fromOtherTab) write(MUSIC_KEY, musicOn);
    // Music needs sound on, so turning the music on also turns sound back on.
    if (musicOn && !on && !fromOtherTab) { on = true; write(KEY, true); announce("npsoundchange", true); }
    try {
      if (musicOn && musicCanStart() && !document.hidden) musicStart(); else musicStop();
    } catch (e) {}
    announce("npmusicchange", musicOn);
    return musicOn;
  }
  document.addEventListener("visibilitychange", function () {
    try { if (document.hidden) musicStop(); else if (musicOn && musicCanStart()) musicStart(); } catch (e) {}
  });

  // Safari can pause audio later (for example during a phone call); the next tap wakes it.
  // The first tap on a page also starts the music, if it was left on.
  ["pointerdown", "keydown"].forEach(function (type) {
    window.addEventListener(type, function () {
      try { wake(); if (musicOn && !music && !document.hidden) musicStart(); } catch (e) {}
    }, true);
  });

  window.NPSound = Object.freeze({
    play: play,
    enabled: function () { return on; },
    setEnabled: setEnabled,
    toggle: function () { return setEnabled(!on); },
    music: Object.freeze({
      enabled: function () { return musicOn; },
      playing: function () { return !!music; },
      set: function (v) { return setMusic(v); },
      toggle: function () { return setMusic(!musicOn); }
    }),
    recipes: Object.freeze(RECIPES)   // read-only, so tests can render each sound offline
  });
})();
