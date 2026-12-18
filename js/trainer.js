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
  let regionsPath = null;   // the decision boundary line, drawn over the grid lines
  let shownWidth = canvas.clientWidth || W;   // on-screen width, kept up to date by a ResizeObserver
  let undoState = null;     // points kept after "Load example data" or "Clear", so they can come back
  let accuracy = null;      // the last accuracy check, in percent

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
    // The message sits right under the buttons, so it is normally in view. Only if it is completely out of
    // sight is the page moved, and then as little as possible, so the chart does not slide away.
    if (text) {
      const r = msg.getBoundingClientRect(), bar = bars(r);
      if (r.top >= window.innerHeight) {
        msg.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
      } else if (r.top < bar.now + 8) {
        // Partly or wholly under the sticky header (as after adding with the sliders). Scrolling up brings
        // the phone step strip back, so the message lands below where the strip will be.
        window.scrollBy({ top: r.top - bar.up - 8, behavior: reducedMotion() ? "auto" : "smooth" });
      }
    }
  }
  // Where the sticky bars over a box end: now = what covers it at this moment; up = after scrolling up,
  // when the phone step strip slides back in under the header; down = after scrolling down, when it slides away.
  function bars(box) {
    const head = document.querySelector(".site-header"), steps = document.querySelector(".steps");
    const h = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
    const out = { now: h, up: h, down: h };
    if (steps && /sticky|fixed/.test(getComputedStyle(steps).position)) {
      const b = steps.getBoundingClientRect();
      if (b.left < box.right && b.right > box.left && b.top < 140) {
        const away = document.documentElement.classList.contains("strip-away");
        if (!away) out.now = Math.max(h, b.bottom);
        out.up = Math.max(h, h + b.height);
        out.down = window.matchMedia("(max-width: 900px) and (min-height: 501px)").matches ? h : out.now;
      }
    }
    return out;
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
    if (!key) { regions = null; regionsPath = null; return; }
    if (!regions) regions = document.createElement("canvas");
    regions.width = W * dpr; regions.height = H * dpr;
    const rc = regions.getContext("2d");
    rc.setTransform(dpr, 0, 0, dpr, 0, 0);
    rc.clearRect(0, 0, W, H);
    // Work out the model's guess at the center of every 2px cell, then:
    // 1. shade: one pixel per cell in a small image, stretched over the chart with smoothing, so the
    //    edge between the two colors is soft instead of stair-stepped;
    // 2. outline: trace the decision boundary with marching squares (the line runs between cell centers
    //    and cuts corners diagonally), drawn as one smooth ink line.
    const step = 2, cols = Math.ceil(W / step), rows = Math.ceil(H / step);
    const grid = new Uint8Array(cols * rows);
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) grid[i * rows + j] = predict((i * step + step / 2) / W, 1 - (j * step + step / 2) / H);
    }
    const tint = FILL.map(function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
    const small = document.createElement("canvas");
    small.width = cols; small.height = rows;
    const sc = small.getContext("2d"), img = sc.createImageData(cols, rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const t = tint[grid[i * rows + j]], o = (j * cols + i) * 4;
        img.data[o] = t[0]; img.data[o + 1] = t[1]; img.data[o + 2] = t[2]; img.data[o + 3] = 255;
      }
    }
    sc.putImageData(img, 0, 0);
    rc.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in rc) rc.imageSmoothingQuality = "high";
    rc.drawImage(small, 0, 0, cols, rows, 0, 0, cols * step, rows * step);
    // Marching squares: each square joins 4 neighboring cell centers; where they disagree, the line
    // crosses the square between the midpoints of the sides whose ends differ.
    const at = function (i, j) { return grid[i * rows + j]; };
    const segs = [];
    for (let i = 0; i + 1 < cols; i++) {
      for (let j = 0; j + 1 < rows; j++) {
        const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
        if (a === b && b === c && c === d) continue;
        const x = i * step + step / 2, y = j * step + step / 2, h = step / 2;
        const mids = [];
        if (a !== b) mids.push([x + h, y]);            // top side
        if (b !== c) mids.push([x + step, y + h]);     // right side
        if (c !== d) mids.push([x + h, y + step]);     // bottom side
        if (d !== a) mids.push([x, y + h]);            // left side
        for (let k = 0; k + 1 < mids.length; k += 2) segs.push([mids[k][0], mids[k][1], mids[k + 1][0], mids[k + 1][1]]);
      }
    }
    // Join the little pieces into long lines, then round off the tiny zigzags (Chaikin smoothing)
    const pk = function (x, y) { return x + "," + y; };
    const ends = new Map();
    segs.forEach(function (g, n) {
      [pk(g[0], g[1]), pk(g[2], g[3])].forEach(function (k) { const l = ends.get(k); if (l) l.push(n); else ends.set(k, [n]); });
    });
    const used = new Uint8Array(segs.length);
    regionsPath = new Path2D();
    for (let n = 0; n < segs.length; n++) {
      if (used[n]) continue;
      used[n] = 1;
      let pts = [[segs[n][0], segs[n][1]], [segs[n][2], segs[n][3]]];
      for (let side = 0; side < 2; side++) {
        for (;;) {
          const e = pts[pts.length - 1];
          const next = (ends.get(pk(e[0], e[1])) || []).filter(function (m) { return !used[m]; })[0];
          if (next === undefined) break;
          used[next] = 1;
          const g = segs[next];
          pts.push(g[0] === e[0] && g[1] === e[1] ? [g[2], g[3]] : [g[0], g[1]]);
        }
        pts.reverse();
      }
      // average each point with its neighbors (about 8px each way), keeping the two ends where they are
      for (let pass = 0; pass < 2 && pts.length > 4; pass++) {
        const avg = pts.map(function (p0, k) {
          if (k === 0 || k === pts.length - 1) return p0;
          const r = Math.min(4, k, pts.length - 1 - k);
          let sx = 0, sy = 0;
          for (let m = k - r; m <= k + r; m++) { sx += pts[m][0]; sy += pts[m][1]; }
          return [sx / (2 * r + 1), sy / (2 * r + 1)];
        });
        pts = avg;
      }
      for (let it = 0; it < 2 && pts.length > 2; it++) {
        const q = [pts[0]];
        for (let k = 0; k + 1 < pts.length; k++) {
          const p0 = pts[k], p1 = pts[k + 1];
          q.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25], [p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75]);
        }
        q.push(pts[pts.length - 1]);
        pts = q;
      }
      regionsPath.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) regionsPath.lineTo(pts[k][0], pts[k][1]);
    }
  }

  // Axis labels sit on a small paper-colored tab, so the boundary line never runs through the words
  function label(text, x, y, align, fs) {
    const w = ctx.measureText(text).width, pad = 5;
    const left = align === "right" ? x - w : x;
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(left - pad, y - fs - 1, w + pad * 2, fs + 8, 5); else ctx.rect(left - pad, y - fs - 1, w + pad * 2, fs + 8);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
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
    // the decision boundary goes over the grid lines, so they never cut gaps in it
    if (regionsPath && reveal > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W * reveal, H); ctx.clip();
      ctx.strokeStyle = "#1a1817"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.stroke(regionsPath);
      ctx.restore();
    }
    const fs = Math.round(13 * s);
    ctx.fillStyle = "#574b47"; ctx.font = "600 " + fs + "px " + FONT;
    label("Bigger size →", W - 12, H - 12, "right", fs);
    ctx.save(); ctx.translate(12 + fs, 12); ctx.rotate(-Math.PI / 2); ctx.fillStyle = "#574b47"; label("Sweeter →", 0, 0, "right", fs); ctx.restore();
    ctx.textAlign = "left";

    if (!points.length) {
      ctx.textAlign = "center"; ctx.fillStyle = COLORS[current];
      // Shorter words and a smaller size when the long hint would not fit a narrow canvas
      let msg = "Click or tap to add a " + NAMES[current], px = Math.round(17 * s);
      ctx.font = "700 " + px + "px " + FONT;
      if (ctx.measureText(msg).width > W - 24) { msg = "Tap to add a " + NAMES[current]; }
      while (ctx.measureText(msg).width > W - 24 && px > 11) { px--; ctx.font = "700 " + px + "px " + FONT; }
      ctx.fillText(msg, W / 2, H / 2);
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
    const short = [MIN_EACH - n0, MIN_EACH - n1];
    counts.textContent = "Blueberries: " + n0 + ", strawberries: " + n1 +
      (short[0] > 0 || short[1] > 0 ? ". Still needed: " + [0, 1].filter(function (c) { return short[c] > 0; })
        .map(function (c) { return short[c] + " " + (short[c] === 1 ? NAMES[c] : PLURAL[c]); }).join(" and ") + "." : ".");
    setEnabled(trainBtn, n0 >= MIN_EACH && n1 >= MIN_EACH);
    setEnabled(testBtn, trained);
    trainBtn.textContent = everTrained ? "Retrain" : "Train";
    if (trained) {
      let right = 0;
      points.forEach(function (p, i) {
        if (predict(p.x, p.y, points, i) === p.c) right++;
      });
      const pct = Math.round(right / points.length * 100);
      accuracy = pct;
      acc.textContent = "Accuracy check: " + pct + "%. We hid each example and had the AI guess it from the rest. " +
        (pct === 100 ? "Perfect: it got every one right." : pct >= 85 ? "Great: it got almost all of them right."
          : pct >= 60 ? "OK: a few got mixed up."
          : "That’s low: some fruits sit in the other fruit’s area, so the AI mixes them up. Tap or click those fruits to remove them, then retrain.");
    } else {
      acc.textContent = "";
      accuracy = null;
    }
    canvas.setAttribute("aria-label", "Training chart with " + countText(n0, 0) + " and " + countText(n1, 1) + "." +
      (trained ? " Trained: shaded areas show what the AI guesses for each size and sweetness." : " Not trained yet."));
    buildRegions();
    draw();
    stage();
  }

  // Where the student is in the activity, written on the .trainer box for the step-by-step checklist
  // in guide.js: add examples, train, then test 3 mystery fruits (guessing = waiting for a prediction).
  const box = canvas.closest(".trainer");
  function stage() {
    if (!box) return;
    const n0 = points.filter(function (p) { return p.c === 0; }).length;
    const d = { n0: n0, n1: points.length - n0, min: MIN_EACH, cur: current, trained: trained, tests: Math.min(tests, TESTS_NEEDED), need: TESTS_NEEDED,
                guessing: !!(mystery && !mystery.revealed) };
    Object.keys(d).forEach(function (k) { box.setAttribute("data-" + k, String(d[k])); });
    try { document.dispatchEvent(new CustomEvent("np:trainer", { detail: d })); } catch (e) {}
  }

  function count(c) { return points.filter(function (p) { return p.c === c; }).length; }
  function addPoint(x, y) {
    x = Math.min(Math.max(x, 0.02), 0.98); y = Math.min(Math.max(y, 0.02), 0.98);
    points.push({ x: x, y: y, c: current });
    mystery = null;
    const mine = count(current), other = 1 - current, theirs = count(other);
    let next = "";
    if (trained) next = " The AI retrained. Look at how the shaded areas changed.";
    else if (mine >= MIN_EACH && theirs < MIN_EACH) next = " That’s enough " + PLURAL[current] + ". Now press " +
      NAMES[other].charAt(0).toUpperCase() + NAMES[other].slice(1) + " and add " + (MIN_EACH - theirs) + " " + (MIN_EACH - theirs === 1 ? NAMES[other] : PLURAL[other]) + ".";
    else if (mine >= MIN_EACH && theirs >= MIN_EACH) next = " You have enough of each. Press Train.";
    say("Added a " + NAMES[current] + " (size " + level10(x) + ", sweetness " + level10(y) + ")." + next);
    refresh();
  }
  // The example under a point on the chart, if any (within its marker, measured in chart pixels)
  function hit(x, y) {
    const s = Math.max(1, W / Math.max(shownWidth, 1)), r = Math.min(8 * s * 0.9, 13) + 4 * s;
    let best = -1, bestD = r * r;
    points.forEach(function (p, i) {
      const dx = (p.x - x) * W, dy = (p.y - y) * H, d = dx * dx + dy * dy;
      if (d <= bestD) { bestD = d; best = i; }
    });
    return best;
  }
  function removePoint(i) {
    const p = points.splice(i, 1)[0];
    mystery = null;
    say("Removed a " + NAMES[p.c] + "." + (trained ? (points.length >= K ? " The AI retrained without it." : "") : ""));
    if (trained && (count(0) < 1 || count(1) < 1)) trained = false;
    refresh();
  }

  canvas.addEventListener("click", function (e) {
    const r = canvas.getBoundingClientRect();
    showCursor = false;
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height, at = hit(x, y);
    if (at > -1) { removePoint(at); if (window.NP && NP.sfx) NP.sfx("fold"); return; }
    addPoint(x, y);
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
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      const at = hit(cursor.x, cursor.y);
      if (at > -1) removePoint(at); else say_cursor("No fruit under the cursor to remove");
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
    stage();   // the checklist stops pointing at this button once it is picked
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
    say("Trained. The shading shows what your AI will guess anywhere on the chart. " +
      (left > 0 ? "Now press Test a mystery fruit (" + left + " to go)." : "Test it with another mystery fruit."), "good");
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
      const t = Math.max(0, Math.min(1, (now - t0) / 320));   // the first frame can be stamped a little before t0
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
    say("A mystery fruit appeared (the black square) at size " + level10(x) + " and sweetness " + level10(y) + ". Look at the examples closest to it: what will your AI call it?");
    if (NP.sfx) NP.sfx("tap");
    pop();
    stage();
    if (first) first.focus({ preventScroll: true });
    showChart();
  });

  // On phones the guess buttons sit right under the chart. If the chart or the buttons are off screen,
  // bring the chart's top just under the header so the mystery fruit and the question are both in view.
  function showChart() {
    const c = canvas.getBoundingClientRect(), b = predictBox && !predictBox.hidden ? predictBox.getBoundingClientRect() : c;
    const bar = bars(c), bottom = window.innerHeight - 8;
    if (c.top >= bar.now + 8 && b.bottom <= bottom) return;
    // Line the chart's top up under the header (and the step strip, which hides on the way down and returns
    // on the way up). If the guess buttons would still be below the screen, move on until they fit:
    // they are what the student needs next.
    const fit = function (top) { let d = c.top - top; if (b.bottom - d > bottom) d = b.bottom - bottom; return d; };
    let dy = fit(bar.down + 8);
    if (dy < 0) dy = fit(bar.up + 8);
    window.scrollBy({ top: dy, behavior: reducedMotion() ? "auto" : "smooth" });
  }

  function reveal_(guess) {
    mystery.revealed = true;
    if (predictBox) predictBox.hidden = true;   // before say(), so the answer is measured where it will really sit
    tests++;
    const c = mystery.c;
    const votes = neighbors(mystery.x, mystery.y).filter(function (n) { return n.c === c; }).length;
    const why = "your AI says " + NAMES[c] + ", because " + votes + " of its " + K + " closest examples (the dashed lines) are " + PLURAL[c] + ".";
    let lead;
    if (guess === null) lead = "Mystery fruit: " + why;
    else if (guess === c) lead = "You got it: " + why;
    else lead = "Not this time: " + why + " Tip: the shading under a fruit shows what your AI will say.";
    const progress = tests < TESTS_NEEDED ? " Test " + tests + " of " + TESTS_NEEDED + "." : tests === TESTS_NEEDED ? " That’s 3 tests: activity complete." : "";
    // Garbage in, garbage out: a finished activity with messy data says so
    const messy = tests === TESTS_NEEDED && accuracy !== null && accuracy < 60
      ? " Your accuracy is low, though. Remove the mixed-up fruits and retrain to see it improve." : "";
    // A wrong guess stays neutral even when it finishes the activity; the words say it is complete
    say(lead + progress + messy, guess === c || (guess === null && tests === TESTS_NEEDED) ? "good" : "");
    // The model "answers" with a chirp: low for blueberry, high for strawberry
    if (NP.sfx) NP.sfx("chirp", { kind: NAMES[c] });
    if (guess === c && NP.sfx) setTimeout(function () { NP.sfx("correct", { n: 1 }); }, 220);
    pop();
    stage();
    if (tests >= TESTS_NEEDED) NP.completeDemo("m1", 380);   // also after a reset in another tab (repeat calls are ignored)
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
    // Gram for gram, blueberries have about twice the sugar of strawberries (USDA FoodData Central),
    // so the small fruit sits higher on the sweetness axis.
    for (let i = 0; i < 9; i++) {
      points.push({ x: 0.12 + Math.random() * 0.3, y: 0.5 + Math.random() * 0.4, c: 0 });   // small, sweeter
      points.push({ x: 0.5 + Math.random() * 0.38, y: 0.12 + Math.random() * 0.4, c: 1 }); // bigger, less sweet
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
