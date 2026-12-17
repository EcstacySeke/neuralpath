/* NeuralPath home page: the fruit sorter comes alive.
   Fruit drops from the hopper, rides the belt into the machine, the machine plots it on its screen,
   and sends it to the right crate. The machine's eyes follow the pointer. Visitors can drop fruit too.
   Everything here is decoration on top of a complete still picture: with reduced motion or no script,
   the page shows the still illustration. */
(function () {
  "use strict";
  var svg = document.querySelector(".hero-art svg.home-art");
  if (!svg || !svg.querySelector(".home-live-front")) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NS = "http://www.w3.org/2000/svg";
  var back = svg.querySelector(".home-live-back"), front = svg.querySelector(".home-live-front"), pts = svg.querySelector(".home-live-pts");
  var pupils = svg.querySelectorAll(".home-pupil");
  var EYES = [[330, 254], [372, 254]];
  var counts = { b: 0, s: 0 };
  var outB = document.querySelector("[data-sorted-b]"), outS = document.querySelector("[data-sorted-s]");
  var controls = document.querySelector(".hero-live");

  function el(name, attrs) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function fruit(kind) { var u = el("use", { href: kind === "b" ? "#home-bb" : "#home-sb" }); return u; }
  function place(node, x, y, sc, rot) { node.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")" + (rot ? " rotate(" + rot.toFixed(1) + ")" : "") + (sc !== 1 ? " scale(" + sc.toFixed(3) + ")" : "")); }

  /* ---------- eyes ---------- */
  var look = { x: 0, y: 0 }, lookOverride = null, eyeRaf = 0;
  function setPupils(dx, dy) { for (var i = 0; i < pupils.length; i++) pupils[i].setAttribute("transform", "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"); }
  function drawEyes() { eyeRaf = 0; var t = lookOverride || look; setPupils(t.x, t.y); }
  function aim(svgX, svgY) {
    var cx = 351, cy = 254, dx = svgX - cx, dy = svgY - cy, d = Math.sqrt(dx * dx + dy * dy) || 1, m = Math.min(5, d / 40);
    return { x: dx / d * m, y: dy / d * m };
  }
  function onPointer(e) {
    var ctm = svg.getScreenCTM(); if (!ctm) return;
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; pt = pt.matrixTransform(ctm.inverse());
    look = aim(pt.x, pt.y);
    if (!eyeRaf) eyeRaf = requestAnimationFrame(drawEyes);
  }
  function blink() { svg.classList.add("home-blink"); setTimeout(function () { svg.classList.remove("home-blink"); }, 130); }

  /* With reduced motion the picture stays still until the visitor presses Play or a Drop button:
     motion they start themselves is fine, motion that starts on its own is not. */
  var live = false;
  function goLive() {
    if (live) return; live = true;
    svg.classList.add("home-live");
    if (reduce) return;
    window.addEventListener("pointermove", onPointer, { passive: true });
    setInterval(function () { if (running) blink(); }, 3400);
  }
  if (controls) controls.hidden = false;
  if (!reduce) { goLive(); svg.classList.add("home-run"); }

  /* ---------- fruit ---------- */
  var sinceClick = 0, active = [], running = !reduce, last = 0, nextAuto = 600, bag = [];
  function nextKind() { if (!bag.length) bag = Math.random() < 0.5 ? ["b", "s", "s", "b"] : ["s", "b", "b", "s"]; return bag.pop(); }
  function spawn(kind, byUser) {
    if (active.length >= 7) return false;
    var f = { kind: kind || nextKind(), t: 0, node: null, q: null, stage: "fall", user: !!byUser, rot: (Math.random() * 16 - 8) };
    f.node = fruit(f.kind); back.appendChild(f.node);
    f.q = el("g", { opacity: "0" });
    f.q.appendChild(el("circle", { "class": "home-pap home-o", r: "13" }));
    var tx = el("text", { "class": "home-qm", "text-anchor": "middle", y: "8", style: "font-size:21px" }); tx.textContent = "?"; f.q.appendChild(tx);
    back.appendChild(f.q);
    active.push(f); return true;
  }
  function addPoint(kind) {
    var x, y, n;
    if (kind === "b") { x = 292 + Math.random() * 46; y = 150 + Math.random() * 62; n = el("circle", { "class": "home-tl", cx: x.toFixed(0), cy: y.toFixed(0), r: "5" }); }
    else { x = 374 + Math.random() * 44; y = 128 + Math.random() * 46; n = el("path", { "class": "home-cl", d: "M" + x.toFixed(0) + " " + (y - 6).toFixed(0) + "l6 6-6 6-6-6z" }); }
    n.style.transformBox = "fill-box"; n.style.transformOrigin = "center"; n.style.transition = "transform .35s cubic-bezier(.34,1.56,.64,1), opacity .5s"; n.style.transform = "scale(0)";
    pts.appendChild(n);
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.style.transform = "scale(1)"; }); });
    while (pts.childNodes.length > 7) pts.removeChild(pts.firstChild);
  }
  var happyTimer = 0, thinkers = 0;
  function happy() { svg.classList.add("home-happy"); clearTimeout(happyTimer); happyTimer = setTimeout(function () { svg.classList.remove("home-happy"); }, 700); }
  function easeIn(u) { return u * u; }
  function step(f, dt) {
    f.t += dt; var u;
    if (f.stage === "fall") {                     // hopper spout to belt
      u = Math.min(1, f.t / 420); place(f.node, 128, 150 + (241 - 150) * easeIn(u), 1, f.rot * (1 - u));
      if (u >= 1) { f.stage = "ride"; f.t = 0; }
    } else if (f.stage === "ride") {              // along the belt, 80 px per second, with a small landing bounce
      var x = 128 + f.t * 0.08, hop = f.t < 260 ? -Math.sin(f.t / 260 * Math.PI) * 7 : 0;
      place(f.node, x, 241 + hop, 1, 0);
      f.q.setAttribute("opacity", Math.max(0, Math.min(1, (x - 150) / 20, (236 - x) / 14)).toFixed(2)); place(f.q, x + 2, 206, 1, 0);
      if (x >= 262) { f.stage = "think"; f.t = 0; f.node.setAttribute("opacity", "0"); f.q.setAttribute("opacity", "0"); thinkers++; svg.classList.add("home-think"); lookOverride = { x: 0.6, y: -4.6 }; drawEyes(); }
    } else if (f.stage === "think") {             // the machine looks at its screen and decides
      if (f.t >= 520) {
        addPoint(f.kind); happy(); thinkers--; if (thinkers <= 0) { thinkers = 0; svg.classList.remove("home-think"); lookOverride = null; drawEyes(); }
        f.stage = "out"; f.t = 0; front.appendChild(f.node); f.node.setAttribute("opacity", "1");
        f.tx = f.kind === "b" ? 110 + Math.random() * 76 : 498 + Math.random() * 76;
      }
    } else if (f.stage === "out") {               // out of the chute, an arc into the right crate
      u = Math.min(1, f.t / 560); var x0 = f.kind === "b" ? 226 : 454, y0 = 300, x1 = f.tx, y1 = 292;
      var px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 58;
      place(f.node, px, py, 0.45 + 0.55 * Math.min(1, u * 3), (f.kind === "b" ? -1 : 1) * u * 200);
      if (u >= 1) { f.stage = "land"; f.t = 0; counts[f.kind]++; if (outB) outB.textContent = counts.b; if (outS) outS.textContent = counts.s; }
    } else if (f.stage === "land") {              // settle on the pile, then become part of it
      u = Math.min(1, f.t / 520); place(f.node, f.tx, 292 - Math.sin(Math.min(1, u * 2) * Math.PI) * 6, 1, f.kind === "b" ? -200 : 200);
      f.node.setAttribute("opacity", (1 - Math.max(0, (u - 0.5) * 2)).toFixed(2));
      if (u >= 1) f.done = true;
    }
  }
  function frame(now) {
    if (!running) { last = 0; return; }
    var dt = last ? Math.min(50, now - last) : 16; last = now;
    // fruit drops on its own only while playing, and the show rests by itself after 30 seconds without a click
    if (!paused) {
      nextAuto -= dt; sinceClick += dt;
      if (sinceClick > 30000) { paused = true; syncPause(); }
      else if (nextAuto <= 0) { spawn(); nextAuto = 2300 + Math.random() * 500; }
    } else if (!active.length) { running = false; svg.classList.remove("home-run"); last = 0; return; }
    for (var i = active.length - 1; i >= 0; i--) {
      step(active[i], dt);
      if (active[i].done) { var f = active[i]; if (f.node.parentNode) f.node.parentNode.removeChild(f.node); if (f.q.parentNode) f.q.parentNode.removeChild(f.q); active.splice(i, 1); }
    }
    requestAnimationFrame(frame);
  }
  function setRunning(on) {
    if (on === running) return; running = on; svg.classList.toggle("home-run", on);
    if (on) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* pause when the hero is off screen or the tab is hidden */
  var onScreen = true;
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; setRunning(onScreen && !document.hidden && !paused); }, { threshold: 0.05 }).observe(svg);
  document.addEventListener("visibilitychange", function () { setRunning(onScreen && !document.hidden && !paused); });

  /* ---------- controls ---------- */
  var paused = reduce;
  function drop(kind) { goLive(); sinceClick = 0; if (paused && !reduce) { paused = false; syncPause(); } setRunning(true); spawn(kind, true); nextAuto = Math.max(nextAuto, 1500); }
  var hop = svg.querySelector(".home-hop");
  if (hop) hop.addEventListener("click", function () { drop(); });
  var pauseBtn = document.querySelector("[data-hero-pause]");
  function syncPause() { if (pauseBtn) { pauseBtn.textContent = paused ? "Play" : "Pause"; } }
  syncPause();
  if (controls) controls.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-drop")) drop(b.getAttribute("data-drop"));
    else if (b === pauseBtn) { goLive(); sinceClick = 0; paused = !paused; syncPause(); setRunning(!paused && onScreen && !document.hidden); }
  });
})();
