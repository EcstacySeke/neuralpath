/* NeuralPath - sound effects.
   Every sound is built live with the Web Audio API: oscillators (pure tones), volume envelopes
   (fade in, fade out) and filtered noise (the "air" in a whoosh). There are no audio files to
   download. Students can switch sounds off, and that choice is saved in this browser.
   Use: NPSound.play("correct"), NPSound.play("step", { n: 3 }), NPSound.toggle(), NPSound.enabled(). */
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
  const C3 = 130.8;   // a low root note under the big chords
  const N = { A3: 220, D4: 293.7, G4: 392, C5: 523.3, E5: 659.3, G5: 784, B5: 987.8,
              C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093, E7: 2637, G7: 3136 };
  const MAJOR = [N.C5, N.E5, N.G5, N.C6];   // C major chord, low to high
  // Each step of a module plays the next note of this rising tune (C D E G A),
  // so finishing all five steps finishes the tune.
  const TUNE = [N.C5, 587.3, N.E5, N.G5, 880];
  // Semitones of the pentatonic scale. In a streak each right answer plays one step higher;
  // after five steps the pattern starts again (every fifth answer in a row adds a twinkle).
  const PENTA = [0, 2, 4, 7, 9];
  function up(f, n) { const k = (Math.max(1, n || 1) - 1) % PENTA.length; return f * Math.pow(2, PENTA[k] / 12); }

  const RECIPES = {
    // Button press: a soft "pop" that slides down in pitch, with a tiny click on top so it feels physical.
    // o.v nudges the pitch (play() picks it at random, up to 3% either way), so fast presses never sound robotic.
    tap: (ctx, out, t, o) => {
      const v = (o && o.v) || 1;
      noise(ctx, out, t, { type: "bandpass", f: 3800, q: 0.9, d: 0.02, a: 0.001, g: 0.08 });
      tone(ctx, out, t, { f: 880 * v, to: 560 * v, d: 0.07, g: 0.24, a: 0.003 });
    },

    // Link press: a lower, woody "tock", so going somewhere sounds different from pressing a button.
    tock: (ctx, out, t, o) => {
      const v = (o && o.v) || 1;
      noise(ctx, out, t, { f: 2200, to: 900, d: 0.03, a: 0.001, g: 0.1 });
      tone(ctx, out, t, { type: "triangle", f: 520 * v, to: 330 * v, d: 0.075, g: 0.22, a: 0.002 });
    },

    // Picking one choice from a set (a quiz answer, a filter, a fruit type): a plucked note. The 1st, 2nd,
    // 3rd... choice (o.n) each plays the next note of the scale, so moving down the choices plays a little tune.
    select: (ctx, out, t, o) => {
      const f = up(N.G5, (o && o.n) || 1);
      noise(ctx, out, t, { type: "bandpass", f: 4200, q: 1, d: 0.015, a: 0.001, g: 0.05 });
      tone(ctx, out, t, { f: f, d: 0.13, g: 0.22, a: 0.003 });
      tone(ctx, out, t, { f: f * 2, d: 0.06, g: 0.05, a: 0.003 });
    },

    // A fold-out section opening: two quick notes going up. Closing plays the same two notes going down.
    unfold: (ctx, out, t) => {
      tone(ctx, out, t, { f: N.G5, d: 0.07, g: 0.15 });
      tone(ctx, out, t + 0.055, { f: N.C6, d: 0.12, g: 0.17 });
    },
    fold: (ctx, out, t) => {
      tone(ctx, out, t, { f: N.C6, d: 0.07, g: 0.15 });
      tone(ctx, out, t + 0.055, { f: N.G5, d: 0.12, g: 0.13 });
    },

    // A slider moving one notch: a tiny click that rises one octave from the low end to the high end (o.k = 0 to 1).
    notch: (ctx, out, t, o) => tone(ctx, out, t, { type: "triangle", f: 660 * Math.pow(2, Math.max(0, Math.min(1, (o && o.k) || 0))), d: 0.035, g: 0.12, a: 0.002 }),

    // Right answer: two bright notes going up (E5 then B5). o.n = answers right in a row:
    // each one in a streak plays a step higher, and every fifth in a row adds a small twinkle.
    correct: (ctx, out, t, o) => {
      const n = (o && o.n) || 1;
      chime(ctx, out, t, up(N.E5, n), 0.16, 0.36);
      chime(ctx, out, t + 0.09, up(N.B5, n), 0.3, 0.36);
      if (n % 5 === 0) [N.E7, N.G7, N.C7 * 2].forEach((f, i) => tone(ctx, out, t + 0.2 + i * 0.06, { f: f / 2, d: 0.12, g: 0.06 }));
    },

    // One answer revealed as right in the quiz tally (o.n = 1 to 5): a plucked note of the module tune,
    // so a perfect quiz plays the whole tune.
    pip: (ctx, out, t, o) => {
      const f = TUNE[Math.max(1, Math.min(5, (o && o.n) || 1)) - 1];
      tone(ctx, out, t, { f: f, d: 0.14, g: 0.3 });
      tone(ctx, out, t, { f: f * 2, d: 0.08, g: 0.06 });
    },

    // The trained model's guess for a mystery fruit: a two-note chirp, lower for blueberry,
    // higher for strawberry (o.kind = "blueberry" or "strawberry").
    chirp: (ctx, out, t, o) => {
      const hi = o && o.kind === "strawberry";
      tone(ctx, out, t, { f: hi ? N.E5 : N.G4, d: 0.09, g: 0.22 });
      tone(ctx, out, t + 0.07, { f: hi ? 880 : N.C5, d: 0.16, g: 0.24 });
    },

    // One step of a module done (o.n = 1 to 5): a coin blip, then the next note of the module tune.
    // Step 5 plays the whole tune back fast and lands on a chord.
    step: (ctx, out, t, o) => {
      const n = Math.max(1, Math.min(5, (o && o.n) || 1));
      tone(ctx, out, t, { type: "triangle", f: N.G6, d: 0.05, g: 0.14 });
      if (n < 5) {
        chime(ctx, out, t + 0.05, TUNE[n - 1], 0.34, 0.34);
        tone(ctx, out, t + 0.05, { f: TUNE[n - 1] * 1.5, d: 0.22, g: 0.06 });   // a soft fifth above
      } else {
        TUNE.forEach((f, i) => chime(ctx, out, t + 0.05 + i * 0.07, f, 0.18, 0.22));
        MAJOR.concat(N.E6).forEach(f => chime(ctx, out, t + 0.42, f, 0.7, 0.11));
        noise(ctx, out, t + 0.42, { type: "bandpass", f: 5000, to: 7500, q: 1.5, d: 0.5, a: 0.04, g: 0.12 });
      }
    },

    // A very soft tick, used while a number counts up. o.k (0 to 1) raises the pitch as the count rises.
    tick: (ctx, out, t, o) => tone(ctx, out, t, { type: "triangle", f: 1760 * Math.pow(2, ((o && o.k) || 0) * 5 / 12), d: 0.03, g: 0.05 }),

    // A quieter miss than "wrong", used when quiz results are revealed one answer at a time.
    miss: (ctx, out, t) => tone(ctx, out, t, { type: "triangle", f: N.D4, to: 262, d: 0.16, g: 0.2, h: 0.03 }),

    // The trained model's guesses sweep across the chart: a rising whoosh with a soft tone (0.5 s).
    sweep: (ctx, out, t) => {
      noise(ctx, out, t, { f: 400, to: 3200, d: 0.5, a: 0.12, g: 0.55 });
      tone(ctx, out, t, { f: 330, to: 660, d: 0.45, a: 0.1, g: 0.1 });
      chime(ctx, out, t + 0.42, N.G5, 0.3, 0.24);
    },

    // Wrong answer: two low, soft notes going down. Gentle, not a buzzer, and quieter than a right answer.
    wrong: (ctx, out, t) => {
      tone(ctx, out, t, { f: N.D4, d: 0.16, g: 0.15, h: 0.04 });
      tone(ctx, out, t + 0.13, { f: N.A3, to: 205, d: 0.24, g: 0.15, h: 0.04 });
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

    // Badge unlocked: the module tune played back fast, then a full chord over a low root note,
    // with high twinkles and a sparkle on top (about 1.4 s). The biggest sound on the site.
    badge: (ctx, out, t) => {
      TUNE.forEach((f, i) => chime(ctx, out, t + i * 0.07, f, 0.18, 0.22));
      const land = t + 0.38;
      tone(ctx, out, land, { f: C3, d: 1.0, g: 0.24, a: 0.01 });
      MAJOR.concat(N.E6).forEach(f => chime(ctx, out, land, f, 0.8, 0.15));
      [N.C7, N.G6, N.E7, N.C7, N.G7, N.E7].forEach((f, i) =>
        tone(ctx, out, land + 0.06 + i * 0.07, { f: f, d: 0.14, g: 0.06 }));
      noise(ctx, out, land + 0.02, { type: "bandpass", f: 5000, to: 7500, q: 1.5, d: 0.6, a: 0.04, g: 0.16 });
    },

    // Level up: a rising slide with a whoosh, landing on a big major chord with a low note under it.
    levelup: (ctx, out, t) => {
      tone(ctx, out, t, { type: "triangle", f: 220, to: 880, d: 0.32, g: 0.22, a: 0.03, h: 0.2 });
      noise(ctx, out, t, { f: 500, to: 4000, d: 0.32, a: 0.15, g: 0.35 });
      tone(ctx, out, t + 0.28, { f: C3 * 1.5, d: 0.8, g: 0.22, a: 0.01 });
      MAJOR.concat(N.E6).forEach(f => chime(ctx, out, t + 0.28, f, 0.7, 0.16));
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

  function play(name, opts) {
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
      // Paused audio and no tap in progress: the sound would only pile up and play late, so skip it
      if (ctx.state === "suspended" && navigator.userActivation && !navigator.userActivation.isActive) return;
      opts = opts || {};
      if ((name === "tap" || name === "tock") && !opts.v) opts = { v: 0.97 + Math.random() * 0.06 };
      RECIPES[name](ctx, ctx.destination, ctx.currentTime + 0.01, opts);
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
