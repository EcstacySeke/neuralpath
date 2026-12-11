/* NeuralPath - Module 1 activity: a k-nearest-neighbors classifier you train by clicking,
   with the keyboard, or with sliders. Everything runs in the browser; nothing is sent anywhere. */
(function () {
  "use strict";
  const canvas = document.getElementById("trainCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 480, H = 480;
  // Draw at the screen's real pixel density so the chart stays sharp on phones and retina screens
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const COLORS = ["#0d7680", "#990f3d"];
  const FILL = ["rgba(0,134,158,0.15)", "rgba(153,15,61,0.13)"];
  const FONT = '"Libre Franklin", Arial, sans-serif';
  const NAMES = ["blueberry", "strawberry"];
  const PLURAL = ["blueberries", "strawberries"];
  const K = 3;
  const MIN_EACH = 4;

  let points = [];          // {x, y, c} with x, y in 0..1
  let current = 0;
  let trained = false;
  let everTrained = false;
  let mystery = null;
  let cursor = { x: 0.5, y: 0.5 };
  let showCursor = false;
  let reveal = 1;           // 0..1, animates the shaded regions in after training

  const trainBtn = document.getElementById("trainBtn");
  const testBtn = document.getElementById("testBtn");
  const counts = document.getElementById("counts");
  const acc = document.getElementById("acc");
  const msg = document.getElementById("trainMsg");
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function level10(v) { return Math.min(10, Math.max(1, Math.ceil(v * 10))); }
  function say(text, cls) {
    msg.className = "feedback" + (cls ? " " + cls : "");
    msg.textContent = text;
    // On a phone the message can sit below the fold; bring it into view without jumping the page.
    if (text) {
      const r = msg.getBoundingClientRect();
      if (r.bottom > window.innerHeight || r.top < 0) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        msg.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      }
    }
  }

  function neighbors(x, y, list) {
    return (list || points).map(function (p) {
      return { p: p, c: p.c, d: (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, K);
  }
  function predict(x, y, list) {
    const nn = neighbors(x, y, list);
    let votes = 0;
    nn.forEach(function (n) { votes += n.c; });
    return votes * 2 > nn.length ? 1 : 0;
  }

  // Blueberries are circles, strawberries are diamonds, so color is not the only difference
  function marker(x, y, c, r) {
    ctx.beginPath();
    if (c === 0) ctx.arc(x, y, r, 0, Math.PI * 2);
    else { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.1, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.1, y); ctx.closePath(); }
  }

  function draw() {
    // Scale text and markers up when the chart is shown small (phones), so they stay readable
    const s = Math.max(1, W / Math.max(canvas.clientWidth, 1));
    const r = Math.min(8 * s * 0.9, 13);
    ctx.clearRect(0, 0, W, H);
    if (trained && points.length >= K) {
      const step = 4, maxX = W * reveal;
      for (let gx = 0; gx < maxX; gx += step) {
        for (let gy = 0; gy < H; gy += step) {
          ctx.fillStyle = FILL[predict((gx + step / 2) / W, 1 - (gy + step / 2) / H)];
          ctx.fillRect(gx, gy, step, step);
        }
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

    // Lines from the mystery fruit to the 3 examples that decided its label
    if (mystery) {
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
      marker(mx, my, mystery.c, r * 1.6);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = COLORS[mystery.c]; ctx.stroke();
      ctx.fillStyle = "#1a1817"; ctx.textAlign = "center"; ctx.font = "800 " + Math.round(15 * s) + "px " + FONT;
      ctx.fillText("?", mx, my + 5 * s); ctx.textAlign = "left";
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
        const others = points.filter(function (_, j) { return j !== i; });
        if (predict(p.x, p.y, others) === p.c) right++;
      });
      acc.textContent = "Accuracy check: " + Math.round(right / points.length * 100) +
        "% (each example is hidden and the AI guesses it from the rest)";
    } else {
      acc.textContent = "";
    }
    canvas.setAttribute("aria-label", "Training chart with " + n0 + " blueberries and " + n1 + " strawberries." +
      (trained ? " Trained: shaded areas show what the AI guesses for each size and sweetness." : " Not trained yet."));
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
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      addPoint(cursor.x, cursor.y);
    } else if (e.key === "b" || e.key === "s") {
      selectClass(e.key === "b" ? 0 : 1);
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
    draw();
  }
  document.querySelectorAll(".class-pick button").forEach(function (b) {
    b.addEventListener("click", function () { selectClass(Number(b.getAttribute("data-class"))); });
  });

  function animateReveal() {
    if (reduced) { reveal = 1; draw(); return; }
    const start = performance.now();
    (function frame(now) {
      reveal = Math.min(1, (now - start) / 600);
      draw();
      if (reveal < 1) requestAnimationFrame(frame);
    })(start);
  }

  trainBtn.addEventListener("click", function () {
    if (trainBtn.getAttribute("aria-disabled") === "true") {
      say("Add at least " + MIN_EACH + " blueberries and " + MIN_EACH + " strawberries first.", "bad");
      return;
    }
    trained = true; everTrained = true; mystery = null;
    say("Trained! The shaded areas show what your AI will guess for any fruit in that spot. Now test it with a mystery fruit.", "good");
    refresh();
    animateReveal();
    NP.completeDemo("m1");
  });

  testBtn.addEventListener("click", function () {
    if (testBtn.getAttribute("aria-disabled") === "true") { say("Train your AI first, then test it.", "bad"); return; }
    const x = Math.random() * 0.9 + 0.05, y = Math.random() * 0.9 + 0.05;
    mystery = { x: x, y: y, c: predict(x, y) };
    say("Mystery fruit at size " + level10(x) + ", sweetness " + level10(y) + ": your AI predicts it's a " + NAMES[mystery.c] +
      ", because most of its " + K + " closest examples (the dashed lines) are " + PLURAL[mystery.c] + ".");
    draw();
  });

  document.getElementById("sampleBtn").addEventListener("click", function () {
    points = [];
    for (let i = 0; i < 9; i++) {
      points.push({ x: 0.12 + Math.random() * 0.3, y: 0.2 + Math.random() * 0.35, c: 0 });  // small, less sweet
      points.push({ x: 0.5 + Math.random() * 0.38, y: 0.45 + Math.random() * 0.45, c: 1 }); // bigger, sweeter
    }
    trained = false; mystery = null;
    say("Example data loaded: 9 blueberries and 9 strawberries. Press " + (everTrained ? "Retrain" : "Train") + ".");
    refresh();
  });

  document.getElementById("clearBtn").addEventListener("click", function () {
    points = []; trained = false; mystery = null;
    say("Chart cleared.");
    refresh();
  });

  window.addEventListener("resize", draw);
  refresh();
})();
