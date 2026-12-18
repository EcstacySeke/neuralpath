/* NeuralPath - the guide.
   Shows every student what to do next and makes moving around the page feel smooth:
   - a "Next step" card that follows you down the page and takes you to the next thing to do
   - hand-drawn arrows ("Your turn") on each activity, until you start it
   - a checklist on the Module 1 fruit sorter that ticks off each step as you do it
   - a reading meter under the header, smooth mouse-wheel scrolling, numbers that count up,
     and gentle movement in the big drawings
   Everything here is an extra: the site works without it, and it all stays still for anyone whose
   device asks for less motion. */
(function () {
  "use strict";
  const NP = window.NP;
  const root = document.documentElement, body = document.body;
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const mod = body.getAttribute("data-module");           // "m1", "m2" or "m3" on module pages
  const page = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "") || "index";
  function sfx(n, o) { if (window.NPSound) window.NPSound.play(n, o); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- tweens ----------
     A tween moves a value from start to end over a set time. The easing curve decides the feel:
     "out" starts fast and settles, "inOut" speeds up then slows down, "expo" races then eases in. */
  const EASE = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    expo: function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  };
  function tween(ms, ease, step, done) {
    const t0 = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / ms));
      step(ease(k));
      if (k < 1) id = requestAnimationFrame(frame); else if (done) done();
    });
    return function cancel() { cancelAnimationFrame(id); };
  }

  /* ---------- scrolling ----------
     One small engine for two jobs. nudge(): each mouse-wheel step sets a new target and the page
     glides toward it (90 ms time constant), so a notchy wheel feels like a smooth one. to(): glide to
     a spot on an ease-in-out curve (the guide's Go button). The page's own smooth scrolling is paused
     while this runs, so the two never fight. */
  const scroller = (function () {
    let pos = 0, target = 0, raf = 0, last = 0, glide = null;
    const maxY = function () { return Math.max(0, root.scrollHeight - window.innerHeight); };
    const begin = function () { root.classList.add("np-gliding"); };
    const end = function () { root.classList.remove("np-gliding"); };
    function frame(now) {
      const dt = Math.max(0, Math.min(50, now - last));
      last = now;
      pos += (target - pos) * (1 - Math.exp(-dt / 90));
      if (Math.abs(target - pos) < 0.6) pos = target;
      window.scrollTo(0, pos);
      if (pos !== target) raf = requestAnimationFrame(frame); else { raf = 0; end(); }
    }
    function stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; end(); }
      if (glide) { glide(); glide = null; end(); }
    }
    function nudge(dy) {
      if (glide) { glide(); glide = null; }
      if (!raf) { pos = target = window.scrollY; begin(); last = performance.now(); raf = requestAnimationFrame(frame); }
      target = Math.max(0, Math.min(maxY(), target + dy));
    }
    function to(y, done) {
      stop();
      y = Math.max(0, Math.min(maxY(), y));
      const from = window.scrollY, dist = y - from;
      begin();
      if (REDUCED || Math.abs(dist) < 2) { window.scrollTo(0, y); end(); if (done) done(); return; }
      const ms = Math.min(1100, 420 + Math.abs(dist) * 0.22);
      glide = tween(ms, EASE.inOut, function (k) { window.scrollTo(0, from + dist * k); }, function () { glide = null; end(); if (done) done(); });
    }
    return { nudge: nudge, stop: stop, to: to };
  })();

  // Notched mouse wheels only (touch screens, trackpads and keyboards keep the browser's own scrolling). Boxes that scroll
  // on their own, zooming (Ctrl + wheel), sideways scrolling and open dialogs are left alone.
  function smoothWheel() {
    if (REDUCED || !FINE) return;
    const ownScroll = function (el, dy) {
      for (; el && el.nodeType === 1 && el !== body && el !== root; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1) {
          const oy = getComputedStyle(el).overflowY;
          if ((oy === "auto" || oy === "scroll" || oy === "overlay") &&
              (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
        }
      }
      return false;
    };
    // Only a mouse wheel that clicks in steps gets the glide. Trackpads and smooth-scrolling wheels already
    // glide on their own, so their events (small steps that are not whole wheel notches) are left to the
    // browser, and so is anything for a moment after one of them (a trackpad flick can end in big steps).
    let freeAt = -1e9;
    const notched = function (e) {
      if (e.deltaMode === 1) return true;                       // Firefox counts wheel clicks in lines
      if (Math.abs(e.deltaY) < 40) return false;                // trackpad-sized step
      return typeof e.wheelDeltaY === "number" && e.wheelDeltaY !== 0 ? e.wheelDeltaY % 120 === 0 : true;
    };
    window.addEventListener("wheel", function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !e.deltaY) return;
      if (!notched(e)) { freeAt = e.timeStamp; scroller.stop(); return; }
      if (e.timeStamp - freeAt < 300) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if ($("dialog[open]") || $(".site-nav.open")) return;
      if (ownScroll(e.target, e.deltaY)) return;
      e.preventDefault();
      scroller.nudge(e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight * 0.9 : 1));
    }, { passive: false });
    ["pointerdown", "keydown", "touchstart"].forEach(function (t) {
      window.addEventListener(t, scroller.stop, { passive: true, capture: true });
    });
  }

  // Glide to an element, then move keyboard focus there (without a second jump) and light it up.
  function goTo(el, opts) {
    if (!el) return;
    opts = opts || {};
    const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 92;
    // Page position from offsetTop, which ignores a block's rise-in offset if it has not appeared yet
    let top = 0;
    for (let n = el; n; n = n.offsetParent) top += n.offsetTop;
    const h = el.offsetHeight;
    const y = top - (opts.center ? Math.max(pad, (window.innerHeight - h) / 2) : pad + 8);
    scroller.to(y, function () {
      const f = opts.focus || el;
      if (!f.matches("a[href], button, input, select, textarea, [tabindex]")) f.setAttribute("tabindex", "-1");
      try { f.focus({ preventScroll: true }); } catch (e) {}
      spotlight(opts.light || el);
      sfx("hint");
    });
  }

  // A ring that ripples out from an element twice: "here it is".
  function spotlight(el) {
    if (!el) return;
    el.classList.remove("np-spot");
    void el.offsetWidth;
    el.classList.add("np-spot");
    setTimeout(function () { el.classList.remove("np-spot"); }, 2000);
  }

  /* ---------- reading meter ----------
     A thin bar along the bottom of the header fills as you scroll down the page. Browsers that can tie
     an animation to scrolling do it in CSS; others get the same bar from a scroll listener. */
  function meter() {
    const header = $(".site-header");
    if (!header || REDUCED) return;
    const m = document.createElement("div");
    m.className = "scroll-meter";
    m.setAttribute("aria-hidden", "true");
    m.appendChild(document.createElement("i"));
    header.appendChild(m);
    if (window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()")) { m.classList.add("by-css"); return; }
    const bar = m.firstChild;
    let queued = false;
    const paint = function () {
      queued = false;
      const max = root.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0).toFixed(4) + ")";
    };
    window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
    window.addEventListener("resize", paint);
    paint();
  }

  /* ---------- "scroll down" cue ----------
     When the first screen ends before the content starts, a small bouncing arrow says there is more
     below. It fades away as soon as you scroll, and pressing it glides down. */
  function cue() {
    // Module pages only: the home page already has a "See the course" button right there
    const hero = $(".module-hero");
    const target = $(".module-content > article.lesson[id]");
    if (!hero || !target) return;
    if (target.getBoundingClientRect().top < window.innerHeight - 60) return;   // already in view
    const a = document.createElement("a");
    a.className = "scroll-cue";
    a.href = "#" + target.id;
    a.innerHTML = "<span>Scroll down to start</span>" +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    a.addEventListener("click", function (e) { e.preventDefault(); goTo(target); });
    (document.getElementById("main") || body).appendChild(a);   // inside the main landmark, for screen readers
    requestAnimationFrame(function () { a.classList.add("in"); });
    const hide = function () {
      if (window.scrollY > 40) {
        a.classList.remove("in");
        window.removeEventListener("scroll", hide);
        setTimeout(function () { a.remove(); }, 400);
      }
    };
    window.addEventListener("scroll", hide, { passive: true });
  }

  /* ---------- living drawings ----------
     The big drawings at the top of each page move a little on their own (lights blink, fruit bobs) and
     lean toward the mouse pointer. Their animations pause while they are off screen. */
  function drawings() {
    const arts = $$(".hero-art, .module-art, .head-art, .lost-art");
    if (!arts.length || REDUCED) return;
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (es) {
        // Coming into view replays the drawing's little moment of motion; it then rests until it comes back
        es.forEach(function (en) {
          const a = en.target;
          if (!en.isIntersecting) { a.classList.remove("amb-on"); return; }
          if (a.classList.contains("amb-on")) return;
          void a.offsetWidth;
          a.classList.add("amb-on");
        });
      });
      arts.forEach(function (a) { io.observe(a); });
    }
    if (!FINE) return;
    arts.forEach(function (art) {
      const zone = art.closest("section") || art.parentNode;
      let raf = 0, mx = 0, my = 0;
      const paint = function () { raf = 0; art.style.setProperty("--mx", mx.toFixed(3)); art.style.setProperty("--my", my.toFixed(3)); };
      zone.addEventListener("pointermove", function (e) {
        const r = zone.getBoundingClientRect();
        mx = (e.clientX - r.left) / r.width - 0.5;
        my = (e.clientY - r.top) / r.height - 0.5;
        if (!raf) raf = requestAnimationFrame(paint);
      });
      zone.addEventListener("pointerleave", function () { mx = 0; my = 0; if (!raf) raf = requestAnimationFrame(paint); });
    });
  }

  /* ---------- numbers that count up ----------
     The XP figures on the home page count up from 0 when they scroll into view. Screen readers get the
     real number the whole time (the counting copy is hidden from them). */
  function counters() {
    if (REDUCED || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        countUp(en.target, 260 + $$(".bars .fig").indexOf(en.target) * 90);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".bars .fig").forEach(function (f) { if (f.getBoundingClientRect().top > window.innerHeight) io.observe(f); });
  }
  function countUp(el, delay) {
    const text = el.textContent, m = text.match(/\d+/);
    if (!m) return;
    const end = Number(m[0]), pre = text.slice(0, m.index), post = text.slice(m.index + m[0].length);
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    const real = document.createElement("span");
    real.className = "sr-only";
    real.textContent = text;
    el.textContent = "";
    el.appendChild(shown); el.appendChild(real);
    const set = function (n) { shown.textContent = pre + n + post; };
    set(0);
    setTimeout(function () {
      tween(900, EASE.expo, function (k) { set(Math.round(end * k)); }, function () { el.textContent = text; });
    }, delay || 0);
  }

  /* ---------- coach marks ----------
     A sticky note with a hand-drawn arrow, stuck on an activity: "Your turn!". It draws itself in when
     the activity scrolls into view and peels away once you start (or finish) it. It repeats words the
     page already says, so screen readers skip it. */
  const ARROWS = {
    // arrow from the note down and to the left, into the box below it
    down: '<svg class="coach-arrow" viewBox="0 0 64 56" aria-hidden="true"><path class="a1" d="M56 6C40 6 22 14 16 44"/><path class="a2" d="M7 34l9 12 10-10"/></svg>',
    // arrow from the note up to the button above it
    up: '<svg class="coach-arrow arr-up" viewBox="0 0 64 56" aria-hidden="true"><path class="a1" d="M40 50C22 48 12 34 16 10"/><path class="a2" d="M6 20l10-12 10 11"/></svg>',
    // arrow from the note left to the button beside it
    left: '<svg class="coach-arrow arr-left" viewBox="0 0 64 40" aria-hidden="true"><path class="a1" d="M60 30C44 34 22 28 8 18"/><path class="a2" d="M10 32L6 16l16-2"/></svg>'
  };
  // Places: "top" sits on the host's top edge, "under" hangs below it pointing up, "row" takes its own line
  // just above the host (before opts.at), so it never covers what the student has to read, and "side"
  // floats beside a button (below it on phones), so nothing around it moves when it goes.
  function coach(host, text, opts) {
    if (!host) return null;
    opts = opts || {};
    const place = opts.place || "top";
    if (host._coach && host._coach.isConnected && !host._coach.classList.contains("out")) return null;
    const c = document.createElement(place === "row" ? "div" : "span");
    c.className = "coach" + (opts.cls ? " " + opts.cls : "");
    c.setAttribute("data-place", place);
    c.setAttribute("aria-hidden", "true");
    c.innerHTML = (place === "under" ? ARROWS.up : place === "side" ? ARROWS.left + ARROWS.up : ARROWS.down) +
      '<span class="coach-note">' + text + "</span>";
    host._coach = c;
    c._area = host;
    // its one wiggle plays once; after that the note stays still (a nudge can still move it)
    c.addEventListener("animationend", function (e) { if (e.animationName === "coach-wiggle") c.classList.add("settled"); });
    if (place === "row") {
      const at = opts.at && opts.at.parentNode ? opts.at : host;
      at.parentNode.insertBefore(c, at);
    } else if (place === "side") {
      host.parentNode.classList.add("has-coach");
      host.parentNode.appendChild(c);
      c._host = host;
      sideSpot(c);
    } else { host.classList.add("has-coach"); host.appendChild(c); }
    const show = function () { if (!c.classList.contains("out")) c.classList.add("in"); };
    if (REDUCED || !("IntersectionObserver" in window)) show();
    else {
      // Each time the activity comes back into view, the note pops back on and its arrow draws itself again
      let wait = 0;
      const io = new IntersectionObserver(function (es) {
        if (c.classList.contains("out") || !c.isConnected) { io.disconnect(); return; }
        clearTimeout(wait);
        if (es[0].isIntersecting) wait = setTimeout(show, 250);
        else c.classList.remove("in", "poke");
      }, { rootMargin: "0px 0px -15% 0px" });
      io.observe(c.parentNode);
    }
    // Starting the activity peels the note off
    if (opts.doneOn !== false) {
      const off = function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        peel(c);
        host.removeEventListener("pointerdown", off, true);
        host.removeEventListener("keydown", off, true);
      };
      host.addEventListener("pointerdown", off, true);
      host.addEventListener("keydown", off, true);
    }
    return c;
  }
  function peel(c) {
    if (!c || c.classList.contains("out")) return;
    c.classList.add("out");
    // A note on its own line keeps its space, so the questions under it do not jump up mid-click
    setTimeout(function () { if (c.getAttribute("data-place") === "row") c.style.visibility = "hidden"; else c.remove(); }, 450);
  }
  // A side note floats just right of its button; it is measured again when the window changes size
  function sideSpot(c) {
    const b = c._host;
    if (!b || !c.isConnected) return;
    c.style.left = (b.offsetLeft + b.offsetWidth + 10) + "px";
    c.style.top = (b.offsetTop + b.offsetHeight / 2) + "px";
  }
  let sideQueued = 0;
  window.addEventListener("resize", function () {
    if (sideQueued) return;
    sideQueued = setTimeout(function () { sideQueued = 0; $$(".coach[data-place='side']").forEach(sideSpot); }, 100);
  });

  function coaches() {
    // Home: point at the first button for new visitors, at "Continue" for returning ones
    const start = $(".hero [data-continue]");
    if (start && start.parentNode) {
      const fresh = root.classList.contains("is-new");
      const row = start.parentNode;
      const c = coach(row, fresh ? "Start here! About 20 minutes" : (/certificate/i.test(start.textContent) ? "You finished the course!" : "Pick up where you left off"), { place: "under", doneOn: false, cls: "coach-hero" });
      if (c) row.classList.add("coach-row");
    }
    // Lesson checks, the Module 1 sorter, Spot the hallucination: until they are passed
    $$(".check, #sorter-box, #spot").forEach(function (g) {
      if (g.hasAttribute("data-passed")) return;
      const words = g.id === "sorter-box" ? "Your turn! Sort all 6" : g.id === "spot" ? "Your turn! Find 3 mistakes" : "Quick check! Pick an answer";
      // The note goes on its own line right above the first question, under the heading and instructions
      const first = g.id === "sorter-box" ? $("#sorter", g) : g.id === "spot" ? $(".spot-form", g) : $(".scenario", g);
      const c = coach(g, words, { place: "row", at: first });
      if (c) document.addEventListener("np:check-passed", function (e) { if (e.detail === g) peel(c); });
    });
    // The other two activities and the quizzes
    [["#promptBuilder", "Your turn! Build a prompt"], ["#scenarios", "Your turn! Pick the best choice"], ["form.quiz", "Your turn! Answer all 5"]].forEach(function (t) {
      const el = $(t[0]);
      if (el) coach(el, t[1], { place: "row" });
    });
    // Glossary search
    const gs = $("#gSearch");
    if (gs && gs.parentNode) coach(gs.parentNode, "Type any AI word", { cls: "coach-search" });
    claimArrows();
    document.addEventListener("np:progress", claimArrows);
    document.addEventListener("np:check-passed", function () { setTimeout(claimArrows, 50); });
    document.addEventListener("np:check-unpassed", function () { setTimeout(claimArrows, 50); });
  }

  // Once a lesson's check is passed, an arrow points at its "Mark lesson complete" button
  function claimArrows() {
    if (!mod || !NP) return;
    const done = NP.progress()[mod].lessons;
    $$("[data-mark]").forEach(function (btn) {
      const id = btn.getAttribute("data-mark"), article = btn.closest("article");
      const gate = article && $$(".check, #sorter-box, #spot", article).filter(function (g) { return !g.hasAttribute("data-passed"); })[0];
      const mine = btn._coach && btn._coach.isConnected && !btn._coach.classList.contains("out") ? btn._coach : null;
      if (done.indexOf(id) > -1 || gate) { if (mine) peel(mine); btn.classList.remove("nudge"); return; }
      if (!mine) coach(btn, "Claim your 20 XP", { place: "side", doneOn: false });
      btn.classList.add("nudge");
    });
  }

  /* ---------- Module 1 activity checklist ----------
     Three steps above the fruit sorter. The step you are on is highlighted, its counter updates as you
     go, finished steps get a check mark, and the button for the current step glows. */
  function mission() {
    const box = $(".trainer");
    if (!box) return;
    const ol = document.createElement("ol");
    ol.className = "mission";
    ol.setAttribute("aria-label", "Activity steps");
    ol.innerHTML =
      '<li data-s="add"><span class="m-dot" aria-hidden="true"></span><span>Add 4 of each fruit <b class="m-n"></b></span></li>' +
      '<li data-s="train"><span class="m-dot" aria-hidden="true"></span><span>Press <strong>Train</strong></span></li>' +
      '<li data-s="test"><span class="m-dot" aria-hidden="true"></span><span>Test 3 mystery fruits <b class="m-t"></b></span></li>';
    box.parentNode.insertBefore(ol, box);
    const train = $("#trainBtn"), test = $("#testBtn"), canvas = $("#trainCanvas"), pick = $(".predict-pick");
    let was = "";
    const read = function () {
      const n = function (k) { return Number(box.getAttribute("data-" + k)) || 0; };
      const d = { n0: n("n0"), n1: n("n1"), min: n("min") || 4, tests: n("tests"), need: n("need") || 3,
                  trained: box.getAttribute("data-trained") === "true", guessing: box.getAttribute("data-guessing") === "true" };
      const enough = d.n0 >= d.min && d.n1 >= d.min, finished = d.tests >= d.need || (NP && NP.progress()[mod].demo);
      const now = finished ? "done" : !enough ? "add" : !d.trained ? "train" : "test";
      ol.querySelector(".m-n").textContent = Math.min(d.n0, d.min) + " of " + d.min + " blueberries, " + Math.min(d.n1, d.min) + " of " + d.min + " strawberries";
      ol.querySelector(".m-t").textContent = finished ? "All " + d.need + " done" : d.tests + " of " + d.need + " done, guess each one first";
      const order = ["add", "train", "test"];
      $$("li", ol).forEach(function (li) {
        const s = li.getAttribute("data-s"), i = order.indexOf(s), at = now === "done" ? 3 : order.indexOf(now);
        li.classList.toggle("now", i === at);
        const wasDone = li.classList.contains("done");
        li.classList.toggle("done", i < at);
        if (i < at && !wasDone && was) { li.classList.add("just"); setTimeout(function () { li.classList.remove("just"); }, 600); }
        if (i === at) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      [train, test, canvas, pick].forEach(function (el) { if (el) el.classList.remove("nudge"); });
      // While adding: once the selected fruit has enough, the other fruit's button glows until it is picked
      const cur = Number(box.getAttribute("data-cur")) || 0, other = $(".class-pick [data-class='" + (1 - cur) + "']");
      const switchNow = now === "add" && (cur === 0 ? d.n0 : d.n1) >= d.min && (cur === 0 ? d.n1 : d.n0) < d.min;
      if (other) other.classList.toggle("nudge", switchNow);
      const mine = $(".class-pick [data-class='" + cur + "']");
      if (mine) mine.classList.remove("nudge");
      ol.querySelector(".m-n").textContent = switchNow ? "Now switch to " + (cur === 0 ? "Strawberry" : "Blueberry") + ": " + Math.min(cur === 0 ? d.n1 : d.n0, d.min) + " of " + d.min + " " + (cur === 0 ? "strawberries" : "blueberries")
        : Math.min(d.n0, d.min) + " of " + d.min + " blueberries, " + Math.min(d.n1, d.min) + " of " + d.min + " strawberries";
      const glow = now === "add" ? (switchNow ? null : canvas) : now === "train" ? train : now === "test" ? (d.guessing ? pick : test) : null;
      if (glow) glow.classList.add("nudge");
      was = now;
    };
    read();
    document.addEventListener("np:trainer", read);
    document.addEventListener("np:progress", read);
  }

  /* ---------- home page: "Up next" on the course list ---------- */
  function upNext() {
    if (!NP || page !== "index") return;
    const show = function () {
      const nx = NP.next();
      $$(".course-row").forEach(function (row) {
        const mine = nx && row.classList.contains(nx.m);
        row.classList.toggle("is-next", !!mine);
        let tag = row.querySelector(".up-next");
        if (mine && !tag) {
          tag = document.createElement("span");
          tag.className = "up-next";
          tag.setAttribute("aria-hidden", "true");
          const side = row.querySelector(".course-side");
          if (side) side.insertBefore(tag, side.firstChild);
        }
        if (tag) {
          if (mine) tag.textContent = root.classList.contains("is-new") ? "Up next" : "You are here";
          else tag.remove();
        }
        const b = row.querySelector("[data-module-btn]");
        if (b) b.classList.toggle("nudge", !!mine);
      });
    };
    show();
    document.addEventListener("np:progress", show);
  }

  /* ---------- the "Next step" card ----------
     Works out the one next thing to do on this page and offers a Go button that glides there.
     It steps aside while the first screen or the thing it points at is already in view. */
  /* ---------- "You are here" marker ----------
     In the step list, a highlight slides (with a little spring) to the lesson on screen as you scroll,
     down the sidebar on wide screens and along the strip on phones. */
  function hereMark() {
    const ol = $(".steps ol");
    if (!ol) return;
    const mark = document.createElement("li");
    mark.className = "here-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.setAttribute("role", "presentation");
    ol.insertBefore(mark, ol.firstChild);
    ol.classList.add("has-mark");
    let shown = false;
    const place = function () {
      const a = $("a[aria-current='step']", ol);
      if (!a) { mark.classList.remove("on"); shown = false; return; }
      const o = ol.getBoundingClientRect(), r = a.getBoundingClientRect();
      const x = r.left - o.left + ol.scrollLeft - ol.clientLeft, y = r.top - o.top + ol.scrollTop - ol.clientTop;
      if (!shown) mark.classList.add("jump");          // first time: appear in place, no slide
      mark.style.width = r.width + "px";
      mark.style.height = r.height + "px";
      mark.style.translate = x + "px " + y + "px";
      mark.classList.add("on");
      if (!shown) { void mark.offsetWidth; mark.classList.remove("jump"); }
      else if (!REDUCED) { const d = $(".dot", a); if (d) { d.classList.remove("here-hop"); void d.offsetWidth; d.classList.add("here-hop"); } }
      shown = true;
    };
    new MutationObserver(place).observe(ol, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    let q = 0;
    window.addEventListener("resize", function () { clearTimeout(q); q = setTimeout(function () { mark.classList.add("jump"); place(); void mark.offsetWidth; mark.classList.remove("jump"); }, 120); });
    place();
  }

  /* ---------- Progress thread ----------
     Wide screens: a line joins the step dots, and its colored part grows down toward the next step as
     you read, so you can see how far you are through the module. It only moves when you scroll. */
  function thread() {
    const ol = $(".steps ol");
    if (!ol) return;
    const wide = window.matchMedia ? matchMedia("(min-width: 901px)") : null;
    const links = $$("li[data-step] > a", ol);
    const secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    if (links.length < 2 || secs.some(function (x) { return !x; })) return;
    const line = document.createElement("li");
    line.className = "thread";
    line.setAttribute("aria-hidden", "true");
    line.setAttribute("role", "presentation");
    line.innerHTML = "<i></i>";
    ol.insertBefore(line, ol.firstChild);
    const fill = line.firstChild;
    let queued = false;
    const paint = function () {
      queued = false;
      if (wide && !wide.matches) return;
      const o = ol.getBoundingClientRect();
      const dots = links.map(function (a) { const d = $(".dot", a).getBoundingClientRect(); return d.top + d.height / 2 - o.top; });
      line.style.top = dots[0] + "px";
      line.style.height = (dots[dots.length - 1] - dots[0]) + "px";
      // where the reader is: the section crossing the middle of the screen, and how far through it
      const mid = window.innerHeight * 0.45;
      let y = 0;
      for (let i = 0; i < secs.length; i++) {
        const t = secs[i].getBoundingClientRect().top;
        const next = i + 1 < secs.length ? secs[i + 1].getBoundingClientRect().top : secs[i].getBoundingClientRect().bottom;
        if (t <= mid) y = dots[i] - dots[0] + Math.max(0, Math.min(1, (mid - t) / Math.max(1, next - t))) * ((i + 1 < dots.length ? dots[i + 1] : dots[i]) - dots[i]);
      }
      fill.style.transform = "scaleY(" + (y / Math.max(1, dots[dots.length - 1] - dots[0])).toFixed(4) + ")";
    };
    const later = function () { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    paint();
  }

  /* ---------- Phones: the step strip makes room ----------
     Scrolling down to read slides the strip up under the header; scrolling back up (or tabbing into it)
     brings it back, so the lesson gets more of the screen. */
  function stripAway() {
    const steps = $(".steps");
    if (!steps || !window.matchMedia) return;
    // only where the header and strip are sticky (phones held sideways scroll them away with the page)
    const small = matchMedia("(max-width: 900px) and (min-height: 501px)");
    let lastY = window.scrollY, run = 0;
    window.addEventListener("scroll", function () {
      const y = window.scrollY, dy = y - lastY;
      lastY = y;
      // near the top, on wide screens, or while keyboard focus is in the strip, it stays put
      if (!small.matches || y < 240 || steps.contains(document.activeElement)) { root.classList.remove("strip-away"); run = 0; return; }
      run = (dy > 0) === (run > 0) ? run + dy : dy;     // distance moved in the same direction
      if (run > 48) root.classList.add("strip-away");
      else if (run < -24) root.classList.remove("strip-away");
    }, { passive: true });
    steps.addEventListener("focusin", function () { root.classList.remove("strip-away"); });
  }

  /* ---------- Guides that move when it helps ----------
     If the student does nothing for 20 seconds with an untouched activity on screen, its note's arrow
     draws itself again and jabs at it; with no note on screen, the Next step button nods instead. Each
     one does this once, the movement lasts under 2 seconds, it never happens while the student is working
     inside the activity, and none of it plays with reduce motion turned on. */
  function lively() {
    if (REDUCED) return;
    const MAX = 1, IDLE = 20000;
    let t = 0;
    const onScreen = function (el) { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 90 && r.top < window.innerHeight - 30; };
    const replay = function (el) {
      el.classList.remove("poke"); void el.offsetWidth; el.classList.add("poke");
      el._pokes = (el._pokes || 0) + 1;
      setTimeout(function () { el.classList.remove("poke"); }, 1900);
    };
    const poke = function () {
      t = 0;
      if (document.hidden || $("dialog[open]") || $(".site-nav.open")) return;
      const working = function (c) { const a = c._area; return !!(a && a.contains(document.activeElement) && document.activeElement !== body); };
      const note = $$(".coach.in").filter(function (c) { return !c.classList.contains("out") && (c._pokes || 0) < MAX && onScreen(c) && !working(c); })[0];
      const go = $(".guide.in .guide-go");
      const goal = go && $(".guide") && $(".guide")._goal;
      if (note) replay(note);
      // The card's button nods only when it leads somewhere new (Show me, Go), never as "Next part" while
      // the student is still reading
      else if (go && !$(".guide.hush") && (go._pokes || 0) < MAX && onScreen(go) && !(goal && onScreen(goal)) && go.textContent.trim() !== "Next part") replay(go);
      else return;
      t = setTimeout(poke, IDLE);    // still idle: the next guide on screen may nudge once too
    };
    const busy = function () { clearTimeout(t); t = setTimeout(poke, IDLE); };
    ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchstart"].forEach(function (type) {
      window.addEventListener(type, busy, { passive: true, capture: true });
    });
    busy();
  }

  function dock() {
    // Module pages only: the home page has its Start or Continue button and the Up next tag, and the
    // dashboard has its own Continue button, so a floating card there would only cover the page
    if (!NP || !NP.progress || !mod) return;
    if (store("np-guide-off-" + page) === "1") return;
    const el = document.createElement("aside");
    el.className = "guide";
    el.setAttribute("aria-label", "Next step");
    el.innerHTML =
      '<span class="guide-ring" aria-hidden="true"><svg viewBox="0 0 40 40"><circle class="t" cx="20" cy="20" r="16"/><circle class="f" cx="20" cy="20" r="16" pathLength="100"/></svg><b></b></span>' +
      '<span class="guide-text"><span class="guide-k"></span><span class="guide-t"></span></span>' +
      '<a class="btn guide-go" href="#"><span>Go</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></a>' +
      '<button type="button" class="guide-x" title="Hide the Next step card"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg><span class="sr-only">Hide the Next step card</span></button>';
    // On wide screens a module page has a sidebar ("Your steps"): the card sits in it, under the steps,
    // where it never covers the lesson. Everywhere else it floats at the bottom of the screen.
    const side = mod ? $(".steps") : null;
    const wide = window.matchMedia ? matchMedia("(min-width: 901px)") : null;
    // Docked only if the whole sidebar, card included, fits under the sticky header (a short laptop
    // window may not have room); otherwise the card floats like on a phone.
    const place = function () {
      const main = $("main");
      let dock = !!(side && wide && wide.matches);
      if (dock) {
        if (el.parentNode !== side) side.appendChild(el);
        el.classList.add("docked");
        const top = parseFloat(getComputedStyle(side).top) || 92;
        if (top + side.getBoundingClientRect().height > window.innerHeight - 8) dock = false;
      }
      el.classList.toggle("docked", dock);
      // Floating, it comes first in main, so it is near the start of the tab order (not after the footer)
      if (!dock) { const host = main || body; if (el.parentNode !== host || host.firstChild !== el) host.insertBefore(el, host.firstChild); }
    };
    place();
    if (side) {
      let placeT = 0;
      window.addEventListener("resize", function () { clearTimeout(placeT); placeT = setTimeout(function () { place(); paint(); }, 120); });
    }
    const ring = $(".guide-ring", el), kick = $(".guide-k", el), title = $(".guide-t", el), go = $(".guide-go", el);
    const hero = $(".hero, .module-hero, .page-head"), foot = $(".site-footer");
    let plan = null, key = "", heroIn = true, footIn = false;

    const lessonName = function (a) {
      const h = a && a.querySelector("h2");
      return h ? h.childNodes[0].textContent.trim() : "";
    };
    // Every step of this module that is not done yet, in page order, with what to say about it
    function todo() {
      const p = NP.progress(), s = p[mod], n = NP.stepsDone(mod), list = [];
      $$(".module-content > article.lesson[id]").forEach(function (a) {
        if (/-l\d$/.test(a.id)) {
          if (s.lessons.indexOf(a.id) > -1) return;
          const i = Number(a.id.slice(-1));
          const gates = $$(".check, #sorter-box, #spot", a);
          const gate = gates.filter(function (g) { return !g.hasAttribute("data-passed"); })[0];
          // The kicker counts steps, so the ring's "2/5" reads as steps done, never as a score
          const label = n + " of 5 steps done";
          const plans = [];
          // not reached yet: read it; reading it: do its check; check done: claim the XP
          plans.push({ key: a.id, k: label, t: "Read Lesson " + i + ": " + lessonName(a), s: "Read Lesson " + i, to: a, n: n });
          if (gate) plans.push({ key: a.id + "-gate" + gates.indexOf(gate), k: label, t: "Lesson " + i + ": " + (gate.id === "sorter-box" ? "read on, then sort the 6 examples"
            : gate.id === "spot" ? "read on, then find the 3 mistakes" : "read on, then answer the quick check"),
            s: "Lesson " + i + ": " + (gate.id === "sorter-box" ? "sort 6 examples" : gate.id === "spot" ? "find 3 mistakes" : "quick check"), to: gate, n: n });
          else plans.push({ key: a.id + "-mark", k: label, t: "Lesson " + i + ": mark it complete for 20 XP", s: "Lesson " + i + ": claim 20 XP", to: a.querySelector("[data-mark]"), center: true, n: n });
          list.push({ el: a, plans: plans });
        } else if (a.id === "demo" && !s.demo) {
          list.push({ el: a, plans: [{ key: "demo", k: n + " of 5 steps done", t: "Activity: " + lessonName(a) + " (50 XP)", s: "Activity (50 XP)", to: a, n: n }] });
        } else if (a.id === "quiz" && s.quiz < NP.PASS) {
          list.push({ el: a, plans: [{ key: "quiz", k: n + " of 5 steps done", t: "Take the quiz to earn the badge", s: "Take the quiz", to: a, n: n }] });
        }
      });
      return list;
    }
    function work() {
      if (mod) {
        const list = todo(), mid = window.innerHeight * 0.5;
        // the unfinished step you are in now; if none, the earliest unfinished one, so a skipped lesson is not lost
        let pick = list.filter(function (x) { const r = x.el.getBoundingClientRect(); return r.top < mid && r.bottom > mid; })[0];
        if (!pick) pick = list[0];
        if (pick) {
          const reading = pick.el.getBoundingClientRect().top < window.innerHeight * 0.55;
          return pick.plans.length > 1 && reading ? pick.plans[1] : pick.plans[0];
        }
        const nx = NP.next();
        if (nx) return { key: "next", k: "Module done!", t: "Next: Module " + nx.n + ", " + NP.modules[nx.m].title, s: "Next: Module " + nx.n, href: NP.modules[nx.m].url + "#" + nx.hash, n: 5 };
        return { key: "all", k: "Course done!", t: "Get your certificate", href: "progress.html#cert-h", n: 5 };
      }
      const nx = NP.next(), pct = NP.overall();
      if (!nx) return { key: "all", k: "Course done!", t: "Get your certificate", href: "progress.html#cert-h", pct: 100 };
      const fresh = root.classList.contains("is-new");
      return { key: "c-" + nx.m + nx.hash, k: fresh ? "Your first step" : "Pick up where you left off",
               t: "Module " + nx.n + ": " + (nx.label === "Quiz" ? "the quiz" : nx.label === "Activity" ? "the activity" : nx.label),
               s: fresh ? "Start Module " + nx.n : "Module " + nx.n + (nx.label === "Quiz" ? " quiz" : nx.label === "Activity" ? " activity" : /-l\d$/.test(nx.hash) ? ", Lesson " + nx.hash.slice(-1) : ""),
               href: NP.modules[nx.m].url + "#" + nx.hash, pct: pct, near: $(".course-row.is-next") };
    }

    // Is the thing the card points at already on screen? Then the card steps aside.
    function inView(t) {
      if (!t) return false;
      const r = t.getBoundingClientRect(), vh = window.innerHeight;
      if (!r.height) return false;
      const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      return visible > Math.min(r.height, vh) * 0.5;
    }
    function paint() {
      plan = work();
      el._goal = plan.to || plan.near || null;
      if (plan.key !== key) {
        const first = !key;
        key = plan.key;
        if (!first && el.classList.contains("in")) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); }
        // a long title, and a short one that phones show instead (only one is ever displayed or read out)
        title.textContent = "";
        [["gt-long", plan.t], ["gt-short", plan.s || plan.t]].forEach(function (x) {
          const sp = document.createElement("span"); sp.className = x[0]; sp.textContent = x[1]; title.appendChild(sp);
        });
        go.href = plan.href || "#" + (plan.to && plan.to.id ? plan.to.id : "");
      }
      // The count and ring follow every change (a step marked or undone elsewhere keeps the same next step)
      if (kick.textContent !== plan.k) kick.textContent = plan.k;
      const frac = plan.pct !== undefined ? plan.pct / 100 : plan.n / 5, off = String(100 - frac * 100);
      if ($(".f", ring).style.strokeDashoffset !== off) $(".f", ring).style.strokeDashoffset = off;
      const ringText = plan.pct !== undefined ? plan.pct + "%" : plan.n + "/5";
      if ($("b", ring).textContent !== ringText) $("b", ring).textContent = ringText;
      // While a lesson still has reading left before its check, the button moves one part at a time
      const part = nextPart();
      const word = plan.href ? "Go" : part ? "Next part" : "Show me";
      const label = go.querySelector("span");
      if (label.textContent !== word) label.textContent = word;
      const below = plan.to && plan.to.getBoundingClientRect().top > 0;
      go.classList.toggle("up", !!plan.to && !below);
      go.classList.toggle("away", !!plan.href);
      const hide = el.classList.contains("docked") ? false : heroIn || footIn || (plan.to && inView(plan.to)) || (plan.near && inView(plan.near)) || !!$("dialog[open]") || !!$(".site-nav.open");
      el.classList.toggle("in", !hide);
    }
    // Reading forward a screen at a time, so nothing is skipped: the furthest block of this lesson that
    // already starts on screen moves up to the top. If one block fills the whole screen, the page moves down
    // by a screen with a little overlap instead. Once the lesson's check is in sight, the button goes there.
    function nextPart() {
      if (!plan || !plan.to || !/-gate\d+$/.test(plan.key)) return null;
      const art = plan.to.closest("article.lesson"), vh = window.innerHeight;
      if (!art || plan.to.getBoundingClientRect().top < vh * 0.85) return null;
      const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 92;
      let pick = null;
      Array.prototype.forEach.call(art.children, function (k) {
        if (k.contains(plan.to) || !(k.compareDocumentPosition(plan.to) & 4) || k.classList.contains("coach")) return;
        const r = k.getBoundingClientRect();
        if (r.height && r.top > pad + vh * 0.3 && r.top < vh - 48) pick = k;
      });
      return pick ? { el: pick } : { by: Math.max(120, Math.round(vh - pad - 80)) };
    }
    go.addEventListener("click", function (e) {
      if (!plan || plan.href) return;   // another page: a normal link
      e.preventDefault();
      const part = nextPart();
      if (part && part.by) scroller.to(window.scrollY + part.by, function () { sfx("hint"); });
      else goTo(part ? part.el : plan.to, { center: part ? false : plan.center });
    });
    $(".guide-x", el).addEventListener("click", function () {
      store("np-guide-off-" + page, "1");
      el.classList.remove("in");
      sfx("close");
      setTimeout(function () { el.remove(); }, 400);
    });
    if ("IntersectionObserver" in window) {
      if (hero) new IntersectionObserver(function (es) { heroIn = es[0].isIntersecting; paint(); }, { rootMargin: "-25% 0px 0px 0px" }).observe(hero);
      else heroIn = false;
      if (foot) new IntersectionObserver(function (es) { footIn = es[0].isIntersecting; paint(); }).observe(foot);
    } else heroIn = false;
    let queued = 0, hushT = 0;
    const later = function () { if (!queued) queued = setTimeout(function () { queued = 0; paint(); }, 120); };
    const small = window.matchMedia ? matchMedia("(max-width: 900px)") : null;
    const hush = function () {
      if (el.classList.contains("docked") || !small || !small.matches) return;
      el.classList.add("hush");
      clearTimeout(hushT);
      hushT = setTimeout(function () { el.classList.remove("hush"); }, 700);
    };
    window.addEventListener("scroll", function () { hush(); later(); }, { passive: true });
    window.addEventListener("resize", later);
    // Never cover what has keyboard focus: if the focused control sits behind the floating card,
    // the card steps aside until focus moves somewhere it doesn't cover
    document.addEventListener("focusin", function (e) {
      const t = e.target;
      if (el.classList.contains("docked") || el.contains(t) || !t.getBoundingClientRect) { el.classList.remove("yield"); return; }
      el.classList.remove("yield");
      const r = t.getBoundingClientRect(), c = el.getBoundingClientRect();
      if (el.classList.contains("in") && r.bottom > c.top - 8 && r.top < c.bottom && r.right > c.left && r.left < c.right) el.classList.add("yield");
    });
    ["np:progress", "np:trainer", "np:check-passed", "np:check-unpassed", "change", "click"].forEach(function (t) { document.addEventListener(t, later); });
    paint();
    if (side) { place(); paint(); }   // measured again now the card has its text (and so its real height)
  }

  function start() {
    smoothWheel();
    meter();
    cue();
    drawings();
    counters();
    coaches();
    mission();
    upNext();
    dock();
    hereMark();
    thread();
    stripAway();
    lively();
  }
  // Start after the activities have drawn themselves (checks.js and spot.js wait for DOMContentLoaded),
  // so each arrow note can sit right above the first question
  function go() { try { start(); } catch (e) { /* the guide is an extra: never break the page */ } }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
