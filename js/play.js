/* NeuralPath: pictures you can play with, and real 3D depth.
   Part 1 (tilt): the home poster, the course panels, the big module drawings and the badges lean in 3D
     toward the mouse pointer. This file only writes a few numbers (--pl-x, --pl-y, --pl-k, --pl-m) onto
     the element and adds the class "pl-on"; the rules at the end of css/style.css turn them into rotations.
   Part 2 (scale): on Module 3 the balance scale is playable. Each pan is a button that adds a fruit.
   Part 3 (CRISP): on Module 2 the five letter blocks are buttons that explain each letter.
   Everything here is an extra. With JavaScript off the pictures are simply still. With reduced motion the
   tilt is off and the playable pictures change at once instead of swinging.
   Original code for this site. No libraries. */
(function () {
  "use strict";
  function media(q) { return !!window.matchMedia && window.matchMedia(q).matches; }
  var REDUCED = media("(prefers-reduced-motion: reduce)");
  var FINE = media("(hover: hover) and (pointer: fine)");      // a real mouse or trackpad
  var NS = "http://www.w3.org/2000/svg";
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ================= Part 1: tilt =================
     Each tilt remembers where it is (x, y, k) and where it is heading (tx, ty, tk).
     x and y run from -1 (left / top edge of the zone) to 1 (right / bottom edge); k is 0 at rest and 1
     while the pointer is over the zone. Every frame the current numbers move part of the way to the
     targets, which gives the eased, slightly heavy feel. When everything is back at 0 the class and the
     numbers are removed, so nothing is left transformed at rest. */
  var moving = [], frame = 0, lastTime = 0;
  function makeTilt(zone, host) { return { zone: zone, host: host, x: 0, y: 0, k: 0, tx: 0, ty: 0, tk: 0, on: false }; }
  function wake(t) {
    if (!t.on) { t.on = true; t.host.classList.add("pl-on"); moving.push(t); }
    if (!frame) { lastTime = 0; frame = requestAnimationFrame(tick); }
  }
  function aim(t, e) {
    if (e.pointerType === "touch") return;                     // fingers do not hover
    var r = t.zone.getBoundingClientRect();
    t.tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
    t.ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    t.tk = 1;
    wake(t);
  }
  function rest(t) { t.tx = 0; t.ty = 0; t.tk = 0; if (t.on) wake(t); }
  function tick(now) {
    var dt = lastTime ? Math.min(50, now - lastTime) : 16;
    lastTime = now;
    var f = 1 - Math.exp(-dt / 120);                            // how far to move this frame (same feel at any frame rate)
    for (var i = moving.length - 1; i >= 0; i--) {
      var t = moving[i], s = t.host.style;
      t.x += (t.tx - t.x) * f; t.y += (t.ty - t.y) * f; t.k += (t.tk - t.k) * f;
      if (t.tk === 0 && Math.abs(t.x) < 0.004 && Math.abs(t.y) < 0.004 && t.k < 0.004) {
        t.x = t.y = t.k = 0; t.on = false;                      // back at rest: clean up completely
        t.host.classList.remove("pl-on");
        ["--pl-x", "--pl-y", "--pl-k", "--pl-m"].forEach(function (p) { s.removeProperty(p); });
        moving.splice(i, 1);
        continue;
      }
      s.setProperty("--pl-x", t.x.toFixed(4));
      s.setProperty("--pl-y", t.y.toFixed(4));
      s.setProperty("--pl-k", t.k.toFixed(4));
      s.setProperty("--pl-m", Math.min(1, Math.sqrt(t.x * t.x + t.y * t.y)).toFixed(4));   // how far from the middle
    }
    frame = moving.length ? requestAnimationFrame(tick) : 0;
  }
  function follow(zone, host) {
    var t = makeTilt(zone, host);
    zone.addEventListener("pointermove", function (e) { aim(t, e); }, { passive: true });
    zone.addEventListener("pointerleave", function () { rest(t); });
  }
  function tilts() {
    if (REDUCED || !FINE || !window.requestAnimationFrame) return;
    document.documentElement.classList.add("pl-3d");
    var hero = document.querySelector(".hero");
    if (hero && hero.querySelector(".pp-word")) follow(hero, hero);            // the home poster
    all(".course-row").forEach(function (row) { follow(row, row); });         // the three course panels
    all(".module-hero .module-art").forEach(function (art) { follow(art.closest("section") || art, art); });
    // Badges are drawn (and redrawn) by app.js, so listen on the shelf and find the badge under the pointer.
    all(".badge-shelf").forEach(function (shelf) {
      var made = new WeakMap(), current = null;
      shelf.addEventListener("pointermove", function (e) {
        var badge = e.target.closest ? e.target.closest(".badge") : null;
        var t = badge ? made.get(badge) : null;
        if (badge && !t) { t = makeTilt(badge, badge); made.set(badge, t); }
        if (current && current !== t) rest(current);
        current = t;
        if (t) aim(t, e);
      }, { passive: true });
      shelf.addEventListener("pointerleave", function () { if (current) rest(current); current = null; });
    });
  }

  /* ================= Helpers for the playable pictures ================= */
  // The line of helper text under a picture. Screen readers read it out whenever it changes (aria-live).
  function caption(fig, hint, onReset) {
    var box = document.createElement("figcaption"), text = document.createElement("span"), btn = document.createElement("button");
    box.className = "pl-cap";
    text.className = "pl-cap-text";
    text.setAttribute("aria-live", "polite");
    text.textContent = hint;
    btn.type = "button"; btn.className = "pl-reset"; btn.textContent = "Reset"; btn.hidden = true;
    btn.addEventListener("click", onReset);
    box.appendChild(text); box.appendChild(btn);
    fig.appendChild(box);
    fig.classList.add("pl-live");
    return { say: function (words) { text.textContent = words; }, reset: btn };
  }
  // Make part of a drawing behave like a button: Tab reaches it, Enter or Space presses it.
  function asButton(el, press) {
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.addEventListener("click", press);
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); press(); }
    });
  }

  /* ================= Part 2: the balance scale (Module 3) =================
     Left pan = blueberries, right pan = strawberries. Each extra fruit on one side tips the beam 3.5 degrees
     that way. The beam turns around its pin (222, 100); each pan hangs from an end of the beam, so it moves
     along a circle but stays level. A small spring makes the beam overshoot and settle. */
  function scale(fig) {
    var svg = fig.querySelector("svg.m3-art");
    if (!svg) return;
    var beam = svg.querySelector(".m3-tilt"), pans = { l: svg.querySelector(".m3-side-l"), r: svg.querySelector(".m3-side-r") };
    if (!beam || !pans.l || !pans.r) return;
    var NAMES = { l: ["blueberry", "blueberries"], r: ["strawberry", "strawberries"] };
    var CENTER = { l: 102, r: 342 };                            // where the first fruit sits in each pan
    var SPOTS = [[-32, 10], [32, 10], [-25, -27], [25, -27]];   // where fruit 2 to 5 go, measured from the first
    var MAX = 5, STEP = 3.5, ARM = 120;                         // most fruit per pan, degrees per fruit, half the beam
    var HINT = "Try it: press a pan to add fruit to that side.";
    var count = { l: 1, r: 1 }, extras = [], angle = 0, speed = 0, goal = 0, swinging = 0, then = 0;
    var cap = caption(fig, HINT, reset);
    svg.setAttribute("role", "group");                          // an "img" would hide the buttons inside it

    function words(side) { return count[side] + " " + NAMES[side][count[side] === 1 ? 0 : 1]; }
    function label() {
      pans.l.setAttribute("aria-label", "Left pan: " + words("l") + ". Press to add a blueberry.");
      pans.r.setAttribute("aria-label", "Right pan: " + words("r") + ". Press to add a strawberry.");
    }
    function draw() {
      var rad = angle * Math.PI / 180, dy = ARM * Math.sin(rad), dx = ARM * (1 - Math.cos(rad));
      beam.setAttribute("transform", "rotate(" + angle.toFixed(2) + " 222 100)");
      pans.l.setAttribute("transform", "translate(" + dx.toFixed(2) + " " + (-dy).toFixed(2) + ")");
      pans.r.setAttribute("transform", "translate(" + (-dx).toFixed(2) + " " + dy.toFixed(2) + ")");
    }
    function swing(now) {                                       // one frame of the spring
      var dt = then ? Math.min(0.032, (now - then) / 1000) : 0.016;
      then = now;
      speed += ((goal - angle) * 90 - speed * 7) * dt;          // pull toward the goal, minus friction
      angle += speed * dt;
      if (Math.abs(goal - angle) < 0.02 && Math.abs(speed) < 0.05) { angle = goal; speed = 0; swinging = 0; }
      else swinging = requestAnimationFrame(swing);
      draw();
    }
    function settle() {
      goal = clamp((count.r - count.l) * STEP, -14, 14);
      if (REDUCED || !window.requestAnimationFrame) { angle = goal; speed = 0; draw(); return; }
      if (!swinging) { then = 0; swinging = requestAnimationFrame(swing); }
    }
    function add(side) {
      if (count[side] >= MAX) { cap.say("That pan is full: " + words(side) + ". Try the other pan, or press Reset."); return; }
      var spot = SPOTS[count[side] - 1], cx = CENTER[side], cy = 212;
      var place = document.createElementNS(NS, "g"), drop = document.createElementNS(NS, "g");
      var first = pans[side].querySelector(".m3-fruit"), fruit = first.cloneNode(true);
      fruit.removeAttribute("class");
      // a smaller copy of the pan's fruit, moved to its spot in the pile
      place.setAttribute("transform", "translate(" + (cx + spot[0]) + " " + (cy + spot[1]) + ") scale(.6) translate(" + (-cx) + " " + (-cy) + ")");
      drop.setAttribute("class", "pl-drop");
      drop.appendChild(fruit); place.appendChild(drop);
      // fruit 2 and 3 sit in front of the first fruit, fruit 4 and 5 peek out from behind it
      if (count[side] < 3) pans[side].querySelector(".m3-pile").appendChild(place);
      else first.parentNode.insertBefore(place, first);
      extras.push(place);
      void place.getBoundingClientRect();                       // let the browser see the start position first
      drop.setAttribute("class", "pl-drop pl-in");              // then let it fall into place (a CSS transition)
      count[side]++;
      cap.reset.hidden = false;
      label(); settle();
      cap.say(words("l") + ", " + words("r") + ". " + (count.l === count.r ?
        "Balanced data keeps the model level." : "More examples of one group tip the model toward it."));
    }
    function reset() {
      var hadFocus = document.activeElement === cap.reset;
      extras.forEach(function (g) { if (g.parentNode) g.parentNode.removeChild(g); });
      extras = [];
      count.l = 1; count.r = 1;
      cap.reset.hidden = true;
      label(); settle(); cap.say(HINT);
      if (hadFocus) pans.l.focus();
    }
    asButton(pans.l, function () { add("l"); });
    asButton(pans.r, function () { add("r"); });
    label();
  }

  /* ================= Part 3: the CRISP blocks (Module 2) =================
     Each block is a switch. Switching one on pops it up and shows what its letter means, in the words of
     lesson 2 on the same page. The reply in the chat bubble starts as vague dots and fills in as more
     blocks are on. All five on brings back the check mark. */
  function crisp(fig) {
    var svg = fig.querySelector("svg.m2-art");
    if (!svg) return;
    var keys = all(".m2-key", svg), lines = all(".m2-ln", svg);
    if (keys.length !== 5 || lines.length !== 3) return;
    var PARTS = [["C", "Context", ""], ["R", "Role", ""], ["I", "Instruction", ""], ["S", "Specifics", ""], ["P", "Presentation", ""]];
    // Read each meaning from the lesson's own list, so the picture and the lesson always say the same thing.
    all("ol.crisp > li").forEach(function (li, i) {
      var name = li.querySelector("strong"), text = "";
      if (!name || !PARTS[i]) return;
      for (var n = name.nextSibling; n && n.nodeType === 3; n = n.nextSibling) text += n.nodeValue;
      PARTS[i][2] = text.replace(/\s+/g, " ").trim();
    });
    // How much of each of the three reply lines is filled in when 0, 1, 2, 3, 4 or 5 blocks are on.
    var FILL = [[0, 0, 0], [0.5, 0, 0], [1, 0.35, 0], [1, 0.8, 0], [1, 1, 0.5], [1, 1, 1]];
    var HINT = "Try it: press each block to see what its letter adds to a prompt.";
    var on = [false, false, false, false, false], cheer = 0;
    var cap = caption(fig, HINT, reset);
    svg.setAttribute("role", "group");
    var ghosts = lines.map(function (line) {                    // a dotted "vague" copy sits under each reply line
      var ghost = line.cloneNode(false);
      ghost.setAttribute("class", "pl-ghost");
      line.parentNode.insertBefore(ghost, line);
      line.setAttribute("pathLength", "100");                   // lets the CSS fill the line in percent
      return ghost;
    });
    function howMany() { return on.filter(Boolean).length; }
    function paint() {
      var n = howMany();
      keys.forEach(function (key, i) {
        key.classList.toggle("pl-up", on[i]);
        key.setAttribute("aria-pressed", on[i] ? "true" : "false");
      });
      lines.forEach(function (line, i) {
        line.style.strokeDashoffset = String(100 - FILL[n][i] * 100);
        line.classList.toggle("pl-empty", FILL[n][i] === 0);
        ghosts[i].setAttribute("class", FILL[n][i] === 1 ? "pl-ghost pl-full" : "pl-ghost");
      });
      fig.classList.toggle("pl-all", n === 5);
    }
    function press(i) {
      on[i] = !on[i];
      fig.classList.add("pl-play");
      cap.reset.hidden = false;
      paint();
      var n = howMany(), p = PARTS[i];
      if (!on[i]) cap.say(p[1] + " is off. " + n + " of 5 parts on.");
      else cap.say(p[0] + ": " + p[1] + ". " + p[2] + (n === 5 ? " All 5 parts on: a clear prompt gets a clear answer." : " " + n + " of 5 parts on."));
      clearTimeout(cheer);
      fig.classList.remove("pl-cheer");
      if (n === 5 && !REDUCED) {                                // a short hop for all five blocks
        fig.classList.add("pl-cheer");
        cheer = setTimeout(function () { fig.classList.remove("pl-cheer"); }, 420);
      }
    }
    function reset() {
      var hadFocus = document.activeElement === cap.reset;
      on = [false, false, false, false, false];
      clearTimeout(cheer);
      fig.classList.remove("pl-play", "pl-all", "pl-cheer");
      cap.reset.hidden = true;
      paint();
      lines.forEach(function (line) { line.style.strokeDashoffset = ""; line.classList.remove("pl-empty"); });
      cap.say(HINT);
      if (hadFocus) keys[0].focus();
    }
    keys.forEach(function (key, i) {
      key.setAttribute("aria-label", PARTS[i][0] + ", " + PARTS[i][1]);
      key.setAttribute("aria-pressed", "false");
      asButton(key, function () { press(i); });
    });
  }

  try {
    tilts();
    all(".module-hero .module-art").forEach(function (fig) { scale(fig); crisp(fig); });
  } catch (e) { /* the pictures simply stay still */ }
})();
