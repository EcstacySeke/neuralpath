/* NeuralPath - Module 2 activity: a k-nearest-neighbors classifier you train by clicking.
   Everything runs in the browser; nothing is sent anywhere. */
(function () {
  "use strict";
  const canvas = document.getElementById("trainCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const COLORS = ["#0891b2", "#db2777"];
  const FILL = ["rgba(8,145,178,0.16)", "rgba(219,39,119,0.16)"];
  const NAMES = ["blueberry", "strawberry"];
  const PLURAL = ["blueberries", "strawberries"];
  const K = 3;

  let points = [];   // {x, y, c} with x, y in 0..1
  let current = 0;
  let trained = false;
  let mystery = null;

  const trainBtn = document.getElementById("trainBtn");
  const testBtn = document.getElementById("testBtn");
  const counts = document.getElementById("counts");
  const acc = document.getElementById("acc");
  const msg = document.getElementById("trainMsg");

  function predict(x, y, list) {
    const pts = (list || points).map(function (p) {
      return { c: p.c, d: (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, K);
    let votes = 0;
    pts.forEach(function (p) { votes += p.c; });
    return votes * 2 > pts.length ? 1 : 0;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // decision regions
    if (trained && points.length >= K) {
      const step = 12;
      for (let gx = 0; gx < W; gx += step) {
        for (let gy = 0; gy < H; gy += step) {
          ctx.fillStyle = FILL[predict((gx + step / 2) / W, 1 - (gy + step / 2) / H)];
          ctx.fillRect(gx, gy, step, step);
        }
      }
    }
    // grid + axis labels
    ctx.strokeStyle = "#eef0f6"; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(i * W / 6, 0); ctx.lineTo(i * W / 6, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * H / 6); ctx.lineTo(W, i * H / 6); ctx.stroke();
    }
    ctx.fillStyle = "#4a5672"; ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText("Size →", W - 70, H - 10);
    ctx.save(); ctx.translate(18, 110); ctx.rotate(-Math.PI / 2); ctx.fillText("Sweetness →", 0, 0); ctx.restore();
    // points
    points.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p.x * W, (1 - p.y) * H, 9, 0, Math.PI * 2);
      ctx.fillStyle = COLORS[p.c]; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
    });
    if (mystery) {
      ctx.beginPath();
      ctx.arc(mystery.x * W, (1 - mystery.y) * H, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = COLORS[mystery.c]; ctx.stroke();
      ctx.fillStyle = "#14213d"; ctx.font = "bold 16px system-ui, sans-serif";
      ctx.fillText("?", mystery.x * W - 4, (1 - mystery.y) * H + 6);
    }
  }

  function refresh() {
    const n0 = points.filter(function (p) { return p.c === 0; }).length;
    const n1 = points.length - n0;
    counts.textContent = "Blueberries: " + n0 + " | Strawberries: " + n1;
    trainBtn.disabled = n0 < 4 || n1 < 4;
    testBtn.disabled = !trained;
    if (trained) {
      // leave-one-out accuracy: classify each point using all the others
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
    draw();
  }

  canvas.addEventListener("pointerdown", function (e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = 1 - (e.clientY - r.top) / r.height;
    points.push({ x: x, y: y, c: current });
    mystery = null;
    if (trained) msg.textContent = "New data added. The AI retrained itself instantly. Notice how the colored regions changed.";
    refresh();
  });

  document.querySelectorAll(".class-pick button").forEach(function (b) {
    b.addEventListener("click", function () {
      current = Number(b.getAttribute("data-class"));
      document.querySelectorAll(".class-pick button").forEach(function (x) {
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
    });
  });

  trainBtn.addEventListener("click", function () {
    trained = true;
    msg.className = "feedback good";
    msg.textContent = "Trained! The shaded areas show what your AI will guess for any fruit in that spot. Now test it with a mystery fruit.";
    refresh();
    NP.completeDemo("m2");
  });

  testBtn.addEventListener("click", function () {
    const x = Math.random() * 0.9 + 0.05, y = Math.random() * 0.9 + 0.05;
    mystery = { x: x, y: y, c: predict(x, y) };
    msg.className = "feedback";
    msg.textContent = "Mystery fruit: your AI predicts it's a " + NAMES[mystery.c] +
      ", because most of its " + K + " closest examples are " + PLURAL[mystery.c] + ".";
    draw();
  });

  document.getElementById("sampleBtn").addEventListener("click", function () {
    points = [];
    for (let i = 0; i < 9; i++) {
      points.push({ x: 0.12 + Math.random() * 0.3, y: 0.2 + Math.random() * 0.35, c: 0 }); // small, less sweet
      points.push({ x: 0.5 + Math.random() * 0.38, y: 0.45 + Math.random() * 0.45, c: 1 }); // bigger, sweeter
    }
    mystery = null;
    msg.className = "feedback";
    msg.textContent = "Example data loaded. Press Train.";
    refresh();
  });

  document.getElementById("clearBtn").addEventListener("click", function () {
    points = []; trained = false; mystery = null;
    msg.textContent = "";
    refresh();
  });

  refresh();
})();
