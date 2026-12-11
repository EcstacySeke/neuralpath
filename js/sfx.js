/* NeuralPath - sound effects.
   Every sound is built live with the Web Audio API: oscillators (pure tones), volume envelopes
   (fade in, fade out) and filtered noise (the "air" in a whoosh). There are no audio files to
   download. Students can switch sounds off, and that choice is saved in this browser.
   Use: NPSound.play("correct"), NPSound.toggle(), NPSound.enabled(). */
(function () {
  "use strict";

  const KEY = "neuralpath-sound";   // saved setting: "on" or "off" (nothing saved means on)
  const VOLUME = 0.5;               // master level for every sound (classroom friendly)
  const THROTTLE_MS = 40;           // the same sound twice within 40 ms plays only once

  /* ---------- building blocks ---------- */

  // Volume shape for one sound: silent, quick fade in (attack), optional hold at full level,
  // then a smooth exponential fade out. Starting and ending at zero is what prevents clicks.
  function envelope(param, t, attack, hold, end, peak) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + attack);
    param.setValueAtTime(peak, t + attack + hold);
    param.exponentialRampToValueAtTime(0.0003, end);
    param.setValueAtTime(0, end);
  }

  // One note. o.f = pitch in Hz, o.to = end pitch for a slide, o.d = length in seconds,
  // o.g = loudness, o.a = attack, o.h = hold, o.type = wave shape ("sine" is the softest).
  function tone(ctx, out, t, o) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const end = t + o.d;
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, end);
    envelope(amp.gain, t, o.a || 0.006, o.h || 0, end, o.g * VOLUME);
    osc.connect(amp).connect(out);
    osc.start(t);
    osc.stop(end + 0.02);
  }

  // A bell-like note: a sine plus a quieter sine one octave up, which adds sparkle.
  function chime(ctx, out, t, f, d, g) {
    tone(ctx, out, t, { f: f, d: d, g: g });
    tone(ctx, out, t, { f: f * 2, d: d * 0.6, g: g * 0.25 });
  }

  // Hiss (random samples) sent through a filter whose cutoff slides from o.f to o.to Hz.
  // A low-pass filter keeps it soft: sliding up sounds like "whoosh in", sliding down like "whoosh out".
  // o.type = "bandpass" keeps only a narrow band instead (used for the high sparkle in "badge").
  function noise(ctx, out, t, o) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    const end = t + o.d;
    src.buffer = noiseBuffer(ctx);
    filter.type = o.type || "lowpass";
    filter.Q.value = o.q || 1;
    filter.frequency.setValueAtTime(o.f, t);
    filter.frequency.exponentialRampToValueAtTime(o.to || o.f, end);
    envelope(amp.gain, t, o.a || 0.01, o.h || 0, end, o.g * VOLUME);
    src.connect(filter).connect(amp).connect(out);
    src.start(t);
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

  /* ---------- the sounds ----------
     Each recipe is a function (ctx, out, t): it schedules notes on audio context ctx, connects them
     to node out and starts at time t (seconds). The same recipe works in a normal AudioContext
     (speakers) or an OfflineAudioContext (rendered to numbers, which is how the sounds were tested). */
  const N = { A3: 220, D4: 293.7, G4: 392, C5: 523.3, E5: 659.3, G5: 784, B5: 987.8,
              C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093, E7: 2637, G7: 3136 };
  const MAJOR = [N.C5, N.E5, N.G5, N.C6];   // C major chord, low to high

  const RECIPES = {
    // Button or answer pick: a tiny soft "pop" that slides down in pitch.
    tap: (ctx, out, t) => tone(ctx, out, t, { f: 900, to: 600, d: 0.06, g: 0.22 }),

    // Right answer: two bright notes going up (E5 then B5).
    correct: (ctx, out, t) => {
      chime(ctx, out, t, N.E5, 0.16, 0.36);
      chime(ctx, out, t + 0.09, N.B5, 0.3, 0.36);
    },

    // Wrong answer: two low, mellow notes going down. Gentle, not a buzzer.
    wrong: (ctx, out, t) => {
      tone(ctx, out, t, { type: "triangle", f: N.D4, d: 0.16, g: 0.32, h: 0.04 });
      tone(ctx, out, t + 0.13, { type: "triangle", f: N.A3, to: 205, d: 0.26, g: 0.32, h: 0.05 });
    },

    // XP earned: a quick coin-like blip and a higher sparkle (B5 then E6).
    xp: (ctx, out, t) => {
      tone(ctx, out, t, { type: "triangle", f: N.B5, d: 0.07, g: 0.22 });
      chime(ctx, out, t + 0.06, N.E6, 0.22, 0.28);
    },

    // Lesson complete: the notes of a major chord played one after another.
    complete: (ctx, out, t) => {
      MAJOR.forEach((f, i) => chime(ctx, out, t + i * 0.075, f, i === 3 ? 0.45 : 0.22, 0.3));
    },

    // Badge unlocked: two pickup notes, a full chord, and high twinkles on top (about 0.9 s).
    badge: (ctx, out, t) => {
      tone(ctx, out, t, { type: "triangle", f: N.G4, d: 0.12, g: 0.24 });
      tone(ctx, out, t + 0.1, { type: "triangle", f: N.C5, d: 0.12, g: 0.24 });
      MAJOR.forEach(f => chime(ctx, out, t + 0.2, f, 0.7, 0.14));
      [N.C7, N.G6, N.E7, N.C7, N.G7, N.E7].forEach((f, i) =>
        tone(ctx, out, t + 0.26 + i * 0.07, { f: f, d: 0.14, g: 0.06 }));
      noise(ctx, out, t + 0.22, { type: "bandpass", f: 5000, to: 7000, q: 1.5, d: 0.55, a: 0.05, g: 0.16 });
    },

    // Level up: a rising slide with a whoosh, landing on a big major chord.
    levelup: (ctx, out, t) => {
      tone(ctx, out, t, { type: "triangle", f: 220, to: 880, d: 0.32, g: 0.22, a: 0.03, h: 0.2 });
      noise(ctx, out, t, { f: 500, to: 4000, d: 0.32, a: 0.15, g: 0.35 });
      MAJOR.concat(N.E6).forEach(f => chime(ctx, out, t + 0.28, f, 0.55, 0.12));
    },

    // Dialog or menu opening: a soft airy whoosh that rises.
    open: (ctx, out, t) => {
      noise(ctx, out, t, { f: 500, to: 3000, d: 0.24, a: 0.1, g: 0.5 });
      tone(ctx, out, t, { f: 300, to: 520, d: 0.2, a: 0.06, g: 0.06 });
    },

    // Dialog or menu closing: the same whoosh, falling.
    close: (ctx, out, t) => {
      noise(ctx, out, t, { f: 2600, to: 400, d: 0.22, a: 0.05, g: 0.5 });
      tone(ctx, out, t, { f: 500, to: 290, d: 0.18, a: 0.03, g: 0.06 });
    }
  };

  /* ---------- on/off setting ---------- */
  function load() {
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }
  let on = load();

  // Tell the page (for example the sound toggle button) that the setting changed.
  function announce() {
    try { window.dispatchEvent(new CustomEvent("npsoundchange", { detail: { enabled: on } })); } catch (e) {}
  }

  function setEnabled(value) {
    on = !!value;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* private mode: not saved */ }
    announce();
    return on;
  }

  // If the setting changes in another open tab, follow it here too.
  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) { on = load(); announce(); }
  });

  /* ---------- playing ---------- */
  let ctx = null;        // one shared AudioContext, created the first time a sound plays
  const lastPlayed = {}; // when each sound last played (ms), used for throttling

  // Browsers keep audio paused until the visitor clicks or presses a key. resume() un-pauses it.
  function wake() {
    if (ctx && ctx.state !== "running" && ctx.state !== "closed") {
      const p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function play(name) {
    try {
      if (!on || !Object.prototype.hasOwnProperty.call(RECIPES, name)) return;
      // Before the first click or key press the browser would block sound anyway, so skip it.
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const now = Date.now();
      if (now - (lastPlayed[name] || 0) < THROTTLE_MS) return;
      lastPlayed[name] = now;
      if (!ctx || ctx.state === "closed") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;   // very old browser: stay silent
        ctx = new AC();
      }
      wake();
      RECIPES[name](ctx, ctx.destination, ctx.currentTime + 0.01);
    } catch (e) { /* sound is a nice extra: it must never break the page */ }
  }

  // Safari can pause audio later (for example during a phone call); the next tap wakes it.
  ["pointerdown", "keydown"].forEach(function (type) {
    window.addEventListener(type, function () { try { wake(); } catch (e) {} }, true);
  });

  window.NPSound = Object.freeze({
    play: play,
    enabled: function () { return on; },
    setEnabled: setEnabled,
    toggle: function () { return setEnabled(!on); },
    recipes: Object.freeze(RECIPES)   // read-only, so tests can render each sound offline
  });
})();
