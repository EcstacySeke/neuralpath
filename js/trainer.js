/* NeuralPath - Module 1 activity: a k-nearest-neighbors classifier you train by clicking,
   with the keyboard, or with sliders. Everything runs in the browser; nothing is sent anywhere. */
(function () {
  "use strict";
  const canvas = document.getElementById("trainCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 480, H = 480;
  // Draw at the screen's real pixel density so the chart stays sharp on phones and retina screens
  let dpr = 1;
  function sizeBacking() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeBacking();

  const COLORS = ["#0d7680", "#990f3d"];
  const FILL = ["#d6ecee", "#f6d3de"];   // the site's teal and claret tints
  const FONT = '"Libre Franklin", Arial, sans-serif';
  const NAMES = ["blueberry", "strawberry"];
  const PLURAL = ["blueberries", "strawberries"];
  const K = 3;
  const MIN_EACH = 4;

  let points = [];          // {x, y, c} with x, y in 0..1
  let current = 0;
  let trained = false;
  let everTrained = false;
  // The activity counts once the student trains a model and tests it on 3 mystery fruits,
  // so two clicks on "Load example data" and "Train" are not enough on their own
  const TESTS_NEEDED = 3;
  let tests = 0;
  let mystery = null;
  let cursor = { x: 0.5, y: 0.5 };
  let showCursor = false;
  let reveal = 1;           // 0..1, animates the shaded regions in after training
  let popScale = 1;         // size of the mystery fruit marker while it pops in
  let regions = null;       // offscreen canvas with the shaded areas, rebuilt only when the model changes
  let regionsKey = "";
  let shownWidth = canvas.clientWidth || W;   // on-screen width, kept up to date by a ResizeObserver
  let undoState = null;     // points kept after "Load example data" or "Clear", so they can come back

  const trainBtn = document.getElementById("trainBtn");
  const testBtn = document.getElementById("testBtn");
  const counts = document.getElementById("counts");
  const acc = document.getElementById("acc");
  const msg = document.getElementById("trainMsg");
  const predictBox = document.getElementById("predictBox");
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function level10(v) { return Math.min(10, Math.max(1, Math.ceil(v * 10))); }
  // undo: optional function. When given, a real "Undo" button follows the message.
  function say(text, cls, undo) {
    undoState = undo ? undoState : null;   // any new message ends the chance to undo
    msg.className = "feedback" + (cls ? " " + cls : "");
    msg.textContent = text;
    if (undo) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "link-btn"; b.textContent = "Undo";
      b.addEventListener("click", undo);
      msg.appendChild(document.createTextNode(" "));
      msg.appendChild(b);
    }
    // On a phone the message can sit below the fold; bring it into view without jumping the page.
    if (text) {
      const r = msg.getBoundingClientRect();
      if (r.bottom > window.innerHeight || r.top < 0) {
        msg.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
      }
    }
  }

  function neighbors(x, y, list) {
    return (list || points).map(function (p) {
      return { p: p, c: p.c, d: (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, K);
  }
  // One pass that keeps the 3 closest examples and allocates nothing. The shaded areas need
  // tens of thousands of guesses, so this matters on phones and school laptops.
  // skip: index of an example to leave out (used by the accuracy check).
  function predict(x, y, list, skip) {
    list = list || points;
    let d0 = Infinity, d1 = Infinity, d2 = Infinity, c0 = 0, c1 = 0, c2 = 0, n = 0;
    for (let i = 0; i < list.length; i++) {
      if (i === skip) continue;
      const p = list[i], dx = p.x - x, dy = p.y - y, d = dx * dx + dy * dy;
      n++;
      if (d < d0) { d2 = d1; c2 = c1; d1 = d0; c1 = c0; d0 = d; c0 = p.c; }
      else if (d < d1) { d2 = d1; c2 = c1; d1 = d; c1 = p.c; }
      else if (d < d2) { d2 = d; c2 = p.c; }
    }
    const k = Math.min(K, n), votes = c0 + (k > 1 ? c1 : 0) + (k > 2 ? c2 : 0);
    return votes * 2 > k ? 1 : 0;
  }

  // Blueberries are circles, strawberries are diamonds, so color is not the only difference
  function marker(x, y, c, r) {
    ctx.beginPath();
    if (c === 0) ctx.arc(x, y, r, 0, Math.PI * 2);
    else { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.1, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.1, y); ctx.closePath(); }
  }

  // The shaded areas: one nearest-neighbor guess per 2px cell (57,600 guesses), so they are
  // drawn once into an offscreen canvas when the model changes, then copied onto the chart.
  function buildRegions() {
    const key = trained && points.length >= K
      ? K + "|" + dpr + "|" + points.map(function (p) { return p.x + "," + p.y + "," + p.c; }).join(";")
      : "";
    if (key === regionsKey) return;
    regionsKey = key;
    if (!key) { regions = null; return; }
    if (!regions) regions = document.createElement("canvas");
    regions.width = W * dpr; regions.height = H * dpr;
    const rc = regions.getContext("2d");
    rc.setTransform(dpr, 0, 0, dpr, 0, 0);
    rc.clearRect(0, 0, W, H);
    // Shade the chart in small cells by what the model predicts there, then draw an ink line
    // along every edge where the prediction changes (the decision boundary).
    const step = 2, cols = Math.ceil(W / step), rows = Math.ceil(H / step);
    const grid = new Uint8Array(cols * rows);
    for (let i = 0; i < cols; i++) {
      let from = 0;
      for (let j = 0; j <= rows; j++) {
        const c = j < rows ? predict((i * step + step / 2) / W, 1 - (j * step + step / 2) / H) : -1;
        if (j < rows) grid[i * rows + j] = c;
        if (j > 0 && (j === rows || c !== grid[i * rows + j - 1])) {
          rc.fillStyle = FILL[grid[i * rows + j - 1]];
          rc.fillRect(i * step, from * step, step, (j - from) * step);
          from = j;
        }
      }
    }
    rc.fillStyle = "#1a1817";
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const c = grid[i * rows + j];
        if (i + 1 < cols && grid[(i + 1) * rows + j] !== c) rc.fillRect((i + 1) * step - 1, j * step, 2, step);
        if (j + 1 < rows && grid[i * rows + j + 1] !== c) rc.fillRect(i * step, (j + 1) * step - 1, step, 2);
      }
    }
  }

  function draw() {
    const asking = !!(mystery && !mystery.revealed);
    if (predictBox && predictBox.hidden === asking) predictBox.hidden = !asking;
    // Scale text and markers up when the chart is shown small (phones), so they stay readable
    const s = Math.max(1, W / Math.max(shownWidth, 1));
    const r = Math.min(8 * s * 0.9, 13);
    ctx.clearRect(0, 0, W, H);
    if (regions && reveal > 0) {
      // Copy device pixels 1:1; during the reveal only the left part is shown
      const sw = Math.round(regions.width * reveal);
      if (sw > 0) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(regions, 0, 0, sw, regions.height, 0, 0, sw, regions.height);
        ctx.restore();
      }
    }
    ctx.strokeStyle = "#f1e4e0"; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(i * W / 6, 0); ctx.lineTo(i * W / 6, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * H / 6); ctx.lineTo(W, i * H / 6); ctx.stroke();
    }
    const fs = Math.round(13 * s);
    ctx.fillStyle = "#574b47"; ctx.font = "600 " + fs + "px " + FONT;
    ctx.textAlign = "right"; ctx.fillText("Bigger size →", W - 10, H - 10);
    ctx.save(); ctx.translate(10 + fs, 10); ctx.rotate(-Math.PI / 2); ctx.fillText("Sweeter →", 0, 0); ctx.restore();
    ctx.textAlign = "left";

    if (!points.length) {
      ctx.textAlign = "center"; ctx.fillStyle = COLORS[current];
      ctx.font = "700 " + Math.round(17 * s) + "px " + FONT;
      ctx.fillText("Click or tap to add a " + NAMES[current], W / 2, H / 2);
      ctx.textAlign = "left";
    }

    // Lines from the mystery fruit to the 3 examples that decided its label (after the guess)
    if (mystery && mystery.revealed) {
      const mx = mystery.x * W, my = (1 - mystery.y) * H;
      neighbors(mystery.x, mystery.y).forEach(function (n) {
        ctx.strokeStyle = COLORS[n.c]; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(n.p.x * W, (1 - n.p.y) * H); ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    points.forEach(function (p) {
      marker(p.x * W, (1 - p.y) * H, p.c, r);
      ctx.fillStyle = COLORS[p.c]; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
    });

    if (mystery) {
      const mx = mystery.x * W, my = (1 - mystery.y) * H;
      // Before the guess: a neutral square in ink, so its shape and color give nothing away
      if (mystery.revealed) marker(mx, my, mystery.c, r * 1.6 * popScale);
      else { const q = r * 1.35 * popScale; ctx.beginPath(); ctx.rect(mx - q, my - q, q * 2, q * 2); }
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = mystery.revealed ? COLORS[mystery.c] : "#1a1817"; ctx.stroke();
      ctx.fillStyle = "#1a1817"; ctx.textAlign = "center"; ctx.font = "800 " + Math.round(15 * s) + "px " + FONT;
      if (popScale > 0.6) ctx.fillText("?", mx, my + 5 * s);
      ctx.textAlign = "left";
    }

    if (showCursor) {
      const cx = cursor.x * W, cy = (1 - cursor.y) * H;
      ctx.strokeStyle = COLORS[current]; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();
    }
  }

  function setEnabled(btn, on) {
    if (on) btn.removeAttribute("aria-disabled"); else btn.setAttribute("aria-disabled", "true");
  }

  function refresh() {
    const n0 = points.filter(function (p) { return p.c === 0; }).length;
    const n1 = points.length - n0;
    counts.textContent = "Blueberries: " + n0 + ", strawberries: " + n1;
    setEnabled(trainBtn, n0 >= MIN_EACH && n1 >= MIN_EACH);
    setEnabled(testBtn, trained);
    trainBtn.textContent = everTrained ? "Retrain" : "Train";
    if (trained) {
      let right = 0;
      points.forEach(function (p, i) {
        if (predict(p.x, p.y, points, i) === p.c) right++;
      });
      acc.textContent = "Accuracy check: " + Math.round(right / points.length * 100) +
        "% (each example is hidden and the AI guesses it from the rest)";
    } else {
      acc.textContent = "";
    }
    canvas.setAttribute("aria-label", "Training chart with " + n0 + " blueberries and " + n1 + " strawberries." +
      (trained ? " Trained: shaded areas show what the AI guesses for each size and sweetness." : " Not trained yet."));
    buildRegions();
    draw();
  }

  function addPoint(x, y) {
    x = Math.min(Math.max(x, 0.02), 0.98); y = Math.min(Math.max(y, 0.02), 0.98);
    points.push({ x: x, y: y, c: current });
    mystery = null;
    say("Added a " + NAMES[current] + " at size " + level10(x) + ", sweetness " + level10(y) + "." +
      (trained ? " The AI retrained. Look at how the shaded areas changed." : ""));
    refresh();
  }

  canvas.addEventListener("click", function (e) {
    const r = canvas.getBoundingClientRect();
    showCursor = false;
    addPoint((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    if (window.NP && NP.sfx) NP.sfx("tap");
  });
  canvas.addEventListener("focus", function () { showCursor = true; draw(); });
  canvas.addEventListener("blur", function () { showCursor = false; draw(); });
  canvas.addEventListener("keydown", function (e) {
    const step = e.shiftKey ? 0.1 : 0.04;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      cursor.x = Math.min(Math.max(cursor.x + moves[e.key][0], 0.02), 0.98);
      cursor.y = Math.min(Math.max(cursor.y + moves[e.key][1], 0.02), 0.98);
      showCursor = true; draw();
      say_cursor("Size " + level10(cursor.x) + ", sweetness " + level10(cursor.y) +
        (trained && points.length >= K ? ". The AI would guess " + NAMES[predict(cursor.x, cursor.y)] : ""));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      addPoint(cursor.x, cursor.y);
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "b" || e.key === "B" || e.key === "s" || e.key === "S")) {
      // Either case, so B and S still work with Caps Lock or Shift on
      selectClass(e.key.toLowerCase() === "b" ? 0 : 1);
    }
  });

  // Slider alternative (works with screen readers and switch devices)
  const addBtn = document.getElementById("addBtn");
  if (addBtn) {
    const sizeIn = document.getElementById("sizeIn"), sweetIn = document.getElementById("sweetIn");
    const sync = function () {
      document.getElementById("sizeVal").textContent = sizeIn.value;
      document.getElementById("sweetVal").textContent = sweetIn.value;
    };
    sizeIn.addEventListener("input", sync); sweetIn.addEventListener("input", sync); sync();
    addBtn.addEventListener("click", function () {
      addPoint((sizeIn.value - 0.5) / 10, (sweetIn.value - 0.5) / 10);
    });
  }

  function selectClass(c) {
    current = c;
    document.querySelectorAll(".class-pick button").forEach(function (x) {
      x.setAttribute("aria-pressed", Number(x.getAttribute("data-class")) === c ? "true" : "false");
    });
    if (addBtn) addBtn.textContent = "Add " + NAMES[c];
    if (document.activeElement === canvas) say_cursor(NAMES[c].charAt(0).toUpperCase() + NAMES[c].slice(1) + " selected");
    draw();
  }
  // Screen readers hear where the keyboard cursor is on the chart (the visible chart shows it)
  var cursorLive = document.getElementById("cursorLive");   // var: safe even if selectClass runs first
  var sayTimer = 0;
  function say_cursor(text) {
    if (!cursorLive) return;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { cursorLive.textContent = text; }, 120);
  }
  document.querySelectorAll(".class-pick button").forEach(function (b) {
    b.addEventListener("click", function () { selectClass(Number(b.getAttribute("data-class"))); });
  });

  // Wipe the shaded areas in from the left (ease-out over 500ms), or show them at once with reduced motion
  let revealRun = 0;
  function animateReveal() {
    const run = ++revealRun;
    if (reducedMotion()) { reveal = 1; draw(); return; }
    const start = performance.now();
    reveal = 0;
    (function frame(now) {
      if (run !== revealRun) return;   // a newer reveal took over
      const t = Math.min(1, Math.max(0, (now - start) / 500));
      reveal = 1 - Math.pow(1 - t, 3);
      draw();
      if (t < 1) requestAnimationFrame(frame);
    })(start);
  }

  trainBtn.addEventListener("click", function () {
    if (trainBtn.getAttribute("aria-disabled") === "true") {
      say("Add at least " + MIN_EACH + " blueberries and " + MIN_EACH + " strawberries first.", "bad");
      return;
    }
    trained = true; everTrained = true; mystery = null;
    const left = TESTS_NEEDED - tests;
    say("Trained. The shaded areas show what your AI will guess for any fruit in that spot. " +
      (left > 0 ? "Now test it on " + left + " mystery " + (left === 1 ? "fruit" : "fruits") + " to finish the activity." : "Test it with another mystery fruit."), "good");
    refresh();
    const box = canvas.getBoundingClientRect();
    const hidden = box.top < 70 || box.bottom > window.innerHeight;
    if (hidden) canvas.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    // The sweep sound follows the shaded areas in
    setTimeout(function () { animateReveal(); if (NP.sfx) NP.sfx("sweep"); }, hidden && !reducedMotion() ? 350 : 0);
  });

  function pop() {
    if (reducedMotion()) { popScale = 1; draw(); return; }
    const t0 = performance.now();
    (function frame(now) {
      const t = Math.min(1, (now - t0) / 320);
      popScale = t < 0.6 ? 1.18 * (t / 0.6) : 1.18 - 0.18 * ((t - 0.6) / 0.4);
      draw();
      if (t < 1) requestAnimationFrame(frame);
    })(t0);
  }

  // Testing has two parts. Test places a mystery fruit and asks the student what the AI will guess;
  // only then does the chart show the AI's answer and the 3 examples behind it.
  testBtn.addEventListener("click", function () {
    if (testBtn.getAttribute("aria-disabled") === "true") { say("Train your AI first, then test it.", "bad"); return; }
    const first = predictBox && predictBox.querySelector("button");
    if (mystery && !mystery.revealed) {
      say("First, guess what your AI will say about this fruit.", "bad");
      if (first) first.focus();
      return;
    }
    const x = Math.random() * 0.9 + 0.05, y = Math.random() * 0.9 + 0.05;
    mystery = { x: x, y: y, c: predict(x, y), revealed: !predictBox };
    if (!predictBox) { reveal_(null); return; }
    say("Mystery fruit at size " + level10(x) + ", sweetness " + level10(y) + " (the black square). " +
      "Before you reveal it: will your AI call it a blueberry or a strawberry? Look at the closest examples.");
    if (NP.sfx) NP.sfx("tap");
    pop();
    if (first) first.focus({ preventScroll: true });
  });

  function reveal_(guess) {
    mystery.revealed = true;
    tests++;
    const c = mystery.c;
    const why = "your AI predicts it’s a " + NAMES[c] + ", because most of its " + K +
      " closest examples (the dashed lines) are " + PLURAL[c] + ".";
    let lead;
    if (guess === null) lead = "Mystery fruit at size " + level10(mystery.x) + ", sweetness " + level10(mystery.y) + ": " + why;
    else if (guess === c) lead = "You guessed " + NAMES[guess] + ", and you were right: " + why;
    else lead = "You guessed " + NAMES[guess] + ", but " + why + " Tip: the shading under a fruit always shows what your AI will say.";
    const progress = tests < TESTS_NEEDED ? " Test " + tests + " of " + TESTS_NEEDED + "." : tests === TESTS_NEEDED ? " That’s 3 tests: activity complete." : "";
    say(lead + progress, tests === TESTS_NEEDED || guess === c ? "good" : "");
    // The model "answers" with a chirp: low for blueberry, high for strawberry
    if (NP.sfx) NP.sfx("chirp", { kind: NAMES[c] });
    if (guess === c && NP.sfx) setTimeout(function () { NP.sfx("correct", { n: 1 }); }, 220);
    pop();
    if (tests === TESTS_NEEDED) NP.completeDemo("m1", 380);
  }

  if (predictBox) predictBox.querySelectorAll("button").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!mystery || mystery.revealed) return;
      reveal_(Number(b.getAttribute("data-guess")));
      // The guess buttons hide now, so put focus back on Test for the next round
      testBtn.focus({ preventScroll: true });
    });
  });

  // "Load example data" and "Clear" replace the student's points, so keep them and offer one Undo
  function countText(n, c) { return n + " " + (n === 1 ? NAMES[c] : PLURAL[c]); }
  function keepForUndo(from) {
    if (!points.length) return null;
    undoState = { points: points.slice(), trained: trained, from: from };
    return undoLast;
  }
  function undoLast() {
    const st = undoState;
    if (!st) return;
    points = st.points; trained = st.trained; mystery = null;
    revealRun++; reveal = 1;   // stop any reveal still running and show the restored areas whole
    refresh();
    const n0 = points.filter(function (p) { return p.c === 0; }).length;
    say("Your examples are back: " + countText(n0, 0) + " and " + countText(points.length - n0, 1) + ".");
    if (st.from) st.from.focus();
  }

  const sampleBtn = document.getElementById("sampleBtn");
  const clearBtn = document.getElementById("clearBtn");
  sampleBtn.addEventListener("click", function () {
    const undo = keepForUndo(sampleBtn);
    points = [];
    for (let i = 0; i < 9; i++) {
      points.push({ x: 0.12 + Math.random() * 0.3, y: 0.2 + Math.random() * 0.35, c: 0 });  // small, less sweet
      points.push({ x: 0.5 + Math.random() * 0.38, y: 0.45 + Math.random() * 0.45, c: 1 }); // bigger, sweeter
    }
    trained = false; mystery = null;
    say("Example data loaded: 9 blueberries and 9 strawberries. Press " + (everTrained ? "Retrain" : "Train") + ".", null, undo);
    refresh();
  });

  clearBtn.addEventListener("click", function () {
    const undo = keepForUndo(clearBtn);
    points = []; trained = false; mystery = null;
    say("Chart cleared.", null, undo);
    refresh();
  });

  // Keep the on-screen size (and pixel density) cached instead of measuring on every draw
  function onResize(width) {
    if (width) shownWidth = width;
    if (Math.min(window.devicePixelRatio || 1, 3) !== dpr) {
      sizeBacking();
      buildRegions();   // the density is part of the cache key, so this redraws the shaded areas
    }
    draw();
  }
  if (window.ResizeObserver) {
    new ResizeObserver(function (entries) {
      const box = entries[entries.length - 1];
      onResize(box.contentRect.width);
    }).observe(canvas);
    // Zooming can change the pixel density without changing the chart's size
    window.addEventListener("resize", function () {
      if (Math.min(window.devicePixelRatio || 1, 3) !== dpr) onResize(0);
    });
  } else {
    window.addEventListener("resize", function () { onResize(canvas.clientWidth); });
  }
  refresh();
})();
