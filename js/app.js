/* NeuralPath - shared site logic: progress, XP, levels, badges, quizzes, certificate.
   Everything is saved in this browser with localStorage, so there is no login and no server. */
(function () {
  "use strict";

  const KEY = "neuralpath-progress-v2";
  const MODULES = {
    m1: { title: "AI Fundamentals", url: "module1.html", color: "#0d7680" },
    m2: { title: "Tools & Techniques", url: "module2.html", color: "#b85c00" },
    m3: { title: "Ethical AI Use", url: "module3.html", color: "#990f3d" }
  };
  const IDS = Object.keys(MODULES);
  const PASS = 4;             // quiz score (out of 5) needed for a module badge
  const STEPS = 5;            // 3 lessons + activity + quiz
  const XP = { lesson: 20, demo: 50, perQuestion: 15, pass: 25 };
  const LEVELS = [
    { min: 0, name: "Newcomer" },
    { min: 100, name: "Learner" },
    { min: 250, name: "Builder" },
    { min: 400, name: "Practitioner" },
    { min: 550, name: "AI Pro" }
  ];
  const MAX_XP = IDS.length * (3 * XP.lesson + XP.demo + 5 * XP.perQuestion + XP.pass);
  const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Sound effects come from js/sfx.js (synthesized in the browser). Every call is safe if it is missing.
  function sfx(name) { if (window.NPSound) window.NPSound.play(name); }

  const BADGES = [
    { id: "first", name: "First Step", how: "Complete your first lesson", done: "You completed your first lesson", color: "#e47b9c", icon: "berry" },
    { id: "m1", name: "Model Trainer", how: "Pass the Module 1 quiz", done: "You passed the Module 1 quiz", color: "#0d7680", icon: "sorter" },
    { id: "m2", name: "Prompt Pro", how: "Pass the Module 2 quiz", done: "You passed the Module 2 quiz", color: "#b85c00", icon: "crisp" },
    { id: "m3", name: "Ethics Guardian", how: "Pass the Module 3 quiz", done: "You passed the Module 3 quiz", color: "#990f3d", icon: "scale" },
    { id: "perfect", name: "Perfect Score", how: "Get 5 out of 5 on any quiz", done: "You got 5 out of 5 on a quiz", color: "#f2a65a", icon: "score" },
    { id: "all", name: "AI Explorer", how: "Earn all 3 module badges", done: "You earned all 3 module badges", color: "#1a1817", icon: "modules" }
  ];

  /* ---------- storage ---------- */
  function blank() {
    const p = { earned: {} };
    IDS.forEach(function (m) { p[m] = { lessons: [], demo: false, quiz: 0 }; });
    return p;
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      const p = blank();
      if (saved) {
        IDS.forEach(function (m) { if (saved[m]) Object.assign(p[m], saved[m]); });
        if (saved.earned) p.earned = saved.earned;
      }
      return p;
    } catch (e) { return blank(); }
  }
  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: progress won't persist */ }
  }

  /* ---------- progress code (move progress to another device; there are no accounts) ---------- */
  const CODE_PREFIX = "NP2-";
  function exportCode(p) {
    const data = { v: 2, e: p.earned };
    IDS.forEach(function (m) { data[m] = [p[m].lessons, p[m].demo ? 1 : 0, p[m].quiz]; });
    return CODE_PREFIX + btoa(JSON.stringify(data));
  }
  // Returns a clean progress record, or null if the code is not valid. Nothing from the code is trusted as-is.
  function importCode(text) {
    const s = String(text || "").replace(/\s+/g, "");
    if (s.indexOf(CODE_PREFIX) !== 0 || s.length > 4000) return null;
    let d;
    try { d = JSON.parse(atob(s.slice(CODE_PREFIX.length))); } catch (e) { return null; }
    if (!d || typeof d !== "object" || d.v !== 2) return null;
    const p = blank();
    for (let i = 0; i < IDS.length; i++) {
      const m = IDS[i], r = d[m];
      if (!Array.isArray(r) || r.length !== 3 || !Array.isArray(r[0])) return null;
      const okId = new RegExp("^" + m + "-l[1-3]$");
      if (!r[0].every(function (l) { return typeof l === "string" && okId.test(l); })) return null;
      if (!Number.isInteger(r[2]) || r[2] < 0 || r[2] > 5) return null;
      p[m].lessons = r[0].filter(function (l, j) { return r[0].indexOf(l) === j; });
      p[m].demo = r[1] === 1 || r[1] === true;
      p[m].quiz = r[2];
    }
    if (d.e && typeof d.e === "object") {
      BADGES.forEach(function (b) {
        const t = d.e[b.id];
        if (typeof t === "string" && t.length < 40 && !isNaN(Date.parse(t))) p.earned[b.id] = new Date(t).toISOString();
      });
    }
    return p;
  }
  // Adds incoming progress to p. Never removes anything; keeps the earliest badge date.
  function mergeProgress(p, q) {
    IDS.forEach(function (m) {
      q[m].lessons.forEach(function (l) { if (p[m].lessons.indexOf(l) < 0) p[m].lessons.push(l); });
      p[m].demo = p[m].demo || q[m].demo;
      p[m].quiz = Math.max(p[m].quiz, q[m].quiz);
    });
    BADGES.forEach(function (b) {
      const a = p.earned[b.id], c = q.earned[b.id];
      if (c && (!a || c < a)) p.earned[b.id] = c;
      if (hasBadge(p, b.id) && !p.earned[b.id]) p.earned[b.id] = new Date().toISOString();
      if (!hasBadge(p, b.id)) delete p.earned[b.id];
    });
    return p;
  }

  /* ---------- derived stats ---------- */
  function moduleSteps(p, m) {
    const s = p[m];
    return s.lessons.length + (s.demo ? 1 : 0) + (s.quiz >= PASS ? 1 : 0);
  }
  function moduleXP(p, m) {
    const s = p[m];
    return s.lessons.length * XP.lesson + (s.demo ? XP.demo : 0) +
      s.quiz * XP.perQuestion + (s.quiz >= PASS ? XP.pass : 0);
  }
  function totalXP(p) { return IDS.reduce(function (t, m) { return t + moduleXP(p, m); }, 0); }
  function level(xp) {
    let i = 0;
    LEVELS.forEach(function (l, j) { if (xp >= l.min) i = j; });
    const next = LEVELS[i + 1];
    return {
      num: i + 1, name: LEVELS[i].name, min: LEVELS[i].min,
      next: next ? next.min : null,
      pct: next ? Math.round((xp - LEVELS[i].min) / (next.min - LEVELS[i].min) * 100) : 100
    };
  }
  function hasBadge(p, id) {
    if (id === "first") return IDS.some(function (m) { return p[m].lessons.length > 0; });
    if (id === "perfect") return IDS.some(function (m) { return p[m].quiz === 5; });
    if (id === "all") return IDS.every(function (m) { return p[m].quiz >= PASS; });
    return p[id].quiz >= PASS;
  }
  function overall(p) {
    const done = IDS.reduce(function (t, m) { return t + moduleSteps(p, m); }, 0);
    return Math.round(done / (STEPS * IDS.length) * 100);
  }
  // The first unfinished step, in course order
  function nextStep(p) {
    for (let k = 0; k < IDS.length; k++) {
      const m = IDS[k], s = p[m];
      for (let i = 1; i <= 3; i++) {
        if (s.lessons.indexOf(m + "-l" + i) < 0) return { m: m, n: k + 1, hash: m + "-l" + i, label: "Lesson " + i };
      }
      if (!s.demo) return { m: m, n: k + 1, hash: "demo", label: "Activity" };
      if (s.quiz < PASS) return { m: m, n: k + 1, hash: "quiz", label: "Quiz" };
    }
    return null;
  }

  /* ---------- badge patches ---------- */
  // Flat emblems drawn from the course's own marks: blueberries (circles), strawberries (diamonds),
  // the CRISP lines and the balance. r.s(c) = fill c with an ink outline, r.f(c) = fill c, no outline,
  // r.l(c, w) = a line of color c and width w, r.plane(d, c) = a flat background plane (earned only).
  // Locked badges reuse the same shapes as thin ink-2 outlines. Their shapes are filled with the disc's
  // own paper (#fff3ef), which looks unfilled but hides outlines that overlap.
  const ICONS = {
    // First Step: one blueberry with its crown and a leaf, sitting on the ground
    berry: function (r) {
      return r.plane("M8.58 70h82.84a46 46 0 0 1-82.84 0z", "#c9577c") +
        '<path d="M52 35c2-7 9-11 17-10-1 7-9 11-17 10z" ' + r.s("#fff") + "/>" +
        '<circle cx="49" cy="55" r="19" ' + r.s("#0d7680") + "/>" +
        (r.locked ? "" : '<path d="M41.56 70.95A17.6 17.6 0 0 1 41.56 39.05A26 26 0 0 0 41.56 70.95z" fill="#7cc3c8"/>') +
        '<path d="M42.5 39l.5-6 3.5 2.5 2.5-4 2.5 4 3.5-2.5.5 6z" ' + r.s("#1a1817") + "/>";
    },
    // Model Trainer: blueberries and strawberries on either side of a learned boundary
    sorter: function (r) {
      return r.plane("M15.82 19.22C40 34 52 62 85.24 79.57A46 46 0 0 0 15.82 19.22z", "#08535a") +
        '<path d="M24.4 25.4C41.2 39.1 53.2 59 76 74.1" ' + r.l("#fff", 3.4) + "/>" +
        '<circle cx="27" cy="44" r="6.5" ' + r.s("#7cc3c8") + "/>" +
        '<circle cx="34" cy="61" r="6.5" ' + r.s("#7cc3c8") + "/>" +
        '<circle cx="50" cy="72" r="6.5" ' + r.s("#7cc3c8") + "/>" +
        '<path d="M48 22l8 8-8 8-8-8z" ' + r.s("#e47b9c") + "/>" +
        '<path d="M70 29l8 8-8 8-8-8z" ' + r.s("#e47b9c") + "/>" +
        '<path d="M63 42l8 8-8 8-8-8z" ' + r.s("#e47b9c") + "/>";
    },
    // Prompt Pro: the five CRISP lines of a prompt, inside a speech balloon
    crisp: function (r) {
      const balloon = "M30 21h40a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H41l-11 9v-9a8 8 0 0 1-8-8V29a8 8 0 0 1 8-8z";
      let s = r.locked ? '<path d="' + balloon + '" ' + r.s() + "/>" : r.plane(balloon, "#8a4500");
      [41, 29, 43, 35, 23].forEach(function (len, i) {
        const y = 26.5 + i * 8.6;
        s += r.locked
          ? '<path d="M30 ' + (y + 3) + "h1.5M40 " + (y + 3) + "h" + (len - 16.5) + '" ' + r.l("", 2.2) + "/>"
          : '<rect x="27" y="' + y + '" width="7" height="6" rx="2" fill="#f2a65a"/>' +
            '<rect x="36.5" y="' + y + '" width="' + (len - 9.5) + '" height="6" rx="3" fill="#fff"/>';
      });
      return s;
    },
    // Ethics Guardian: a level balance, a blueberry on one pan and a strawberry on the other
    scale: function (r) {
      return r.plane("M8.58 70h82.84a46 46 0 0 1-82.84 0z", "#6d0b2b") +
        '<path d="M38 74h24l-4-8H42z" ' + r.s("#fff") + "/>" +
        '<path d="M50 35v31" ' + r.l("#fff", 4) + "/>" +
        '<path d="M26 37l-7 17M26 37l7 17M74 37l-7 17M74 37l7 17" ' + r.l("#ffe3dc", 1.6) + "/>" +
        '<rect x="22" y="33" width="56" height="5" rx="2.5" ' + r.s("#fff") + "/>" +
        '<circle cx="50" cy="32" r="4.5" ' + r.s("#fff") + "/>" +
        '<circle cx="26" cy="48" r="6.5" ' + r.s("#7cc3c8") + "/>" +
        '<path d="M74 40.5l7.5 7.5-7.5 7.5-7.5-7.5z" ' + r.s("#e47b9c") + "/>" +
        '<path d="M15 54h22a11 8 0 0 1-22 0z" ' + r.s("#fff") + "/>" +
        '<path d="M63 54h22a11 8 0 0 1-22 0z" ' + r.s("#fff") + "/>";
    },
    // Perfect Score: a check over a row of five filled quiz dots
    score: function (r) {
      let s = r.plane("M4 50h92a46 46 0 0 1-6.76 24H10.76A46 46 0 0 1 4 50z", "#dc8a3c") +
        (r.locked ? "" : '<path d="M37 37l9 9 19-19" fill="none" stroke="#1a1817" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>') +
        '<path d="M37 37l9 9 19-19" ' + r.l("#fff", 6.5) + "/>";
      for (let i = 0; i < 5; i++) s += '<circle cx="' + (25 + i * 12.5) + '" cy="62.5" r="4.8" ' + r.f("#1a1817") + "/>";
      return s;
    },
    // AI Explorer: the three module marks together, in module order
    modules: function (r) {
      return r.plane("M6.87 66h86.26a46 46 0 0 1-86.26 0z", "#2f2a28") +
        '<circle cx="32" cy="42" r="12" ' + r.s("#7cc3c8") + "/>" +
        '<path d="M68 27l14 14-14 14-14-14z" ' + r.s("#e47b9c") + "/>" +
        '<rect x="37" y="45" width="26" height="27" rx="3" ' + r.s("#f2a65a") + "/>" +
        '<path d="M42 51h15M42 55.5h10M42 60h16M42 64.5h12M42 69h7" ' + r.l("#1a1817", 2) + "/>";
    }
  };

  // Badges look like round embroidered patches: a flat disc in the badge color with an ink border,
  // a paper stitch ring and a flat emblem. Locked badges are only an outline: a dashed ring and the
  // emblem in thin ink-2 lines, with no color, planes or lock icon. No ids are used, so a badge can appear
  // any number of times on one page.
  function badgeSVG(b, size, locked) {
    const s = size || 96, INK = "#1a1817", INK2 = "#574b47";
    const out = 'fill="#fff3ef" stroke="' + INK2 + '" stroke-width="2.2" stroke-linejoin="round"';
    let plane = "";
    const r = {
      locked: !!locked,
      s: function (c) { return locked ? out : 'fill="' + c + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"'; },
      f: function (c) { return locked ? out : 'fill="' + c + '"'; },
      l: function (c, w) {
        return 'fill="none" stroke="' + (locked ? INK2 : c) + '" stroke-width="' + (locked ? Math.min(w, 2.2) : w) +
          '" stroke-linecap="round" stroke-linejoin="round"';
      },
      // The plane sits under the border and stitch ring, so it is collected here and placed below
      plane: function (d, c) { if (!locked) plane = '<path d="' + d + '" fill="' + c + '"/>'; return ""; }
    };
    const art = ICONS[b.icon](r);
    return '<svg viewBox="0 0 100 100" width="' + s + '" height="' + s + '" role="img" aria-label="' +
      b.name + " badge" + (locked ? " (locked)" : "") + '">' +
      (locked
        ? '<circle cx="50" cy="50" r="46.75" fill="#fff3ef" stroke="' + INK2 + '" stroke-width="2.5" stroke-dasharray="6.5 3.99"/>'
        : '<circle cx="50" cy="50" r="46" fill="' + b.color + '"/>' + plane +
          '<circle cx="50" cy="50" r="46" fill="none" stroke="' + INK + '" stroke-width="4"/>' +
          '<circle cx="50" cy="50" r="39.5" fill="none" stroke="#ffe3dc" stroke-width="1.8" stroke-dasharray="3.1 2.07"/>') +
      art + "</svg>";
  }
  const BOLT = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>';
  const ICO_TODO = '<svg class="ring-ico" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const ICO_DONE = '<svg class="ring-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6L15.5 6.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MENU_ICONS = '<svg class="i-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
    '<svg class="i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  function fmtDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch (e) { return ""; }
  }

  /* ---------- toasts (queued, dismissible) ---------- */
  function toast(html) {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = html + '<button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>';
    function close() {
      if (!t.parentNode) return;
      t.classList.add("out");
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, REDUCED ? 0 : 260);
    }
    t.querySelector(".toast-close").addEventListener("click", close);
    stack.appendChild(t);
    while (stack.children.length > 3) stack.removeChild(stack.firstChild);
    setTimeout(close, 6000);
  }

  /* ---------- badge celebration ---------- */
  function confetti() {
    if (REDUCED) return;
    const cv = document.createElement("canvas");
    cv.className = "confetti"; cv.setAttribute("aria-hidden", "true");
    const W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const colors = ["#0d7680", "#b85c00", "#990f3d", "#e47b9c", "#1a1817"];
    const bits = [];
    for (let i = 0; i < 140; i++) {
      bits.push({
        x: W / 2 + (Math.random() - 0.5) * 160, y: H * 0.42,
        vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
        s: Math.random() * 7 + 5, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        c: colors[i % colors.length], round: i % 2 === 0
      });
    }
    const start = performance.now();
    (function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, W, H);
      bits.forEach(function (b) {
        b.vy += 0.35; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r);
        ctx.globalAlpha = Math.max(0, 1 - t / 2600);
        ctx.fillStyle = b.c;
        if (b.round) { ctx.beginPath(); ctx.arc(0, 0, b.s / 2.4, 0, 2 * Math.PI); ctx.fill(); }
        else { ctx.rotate(Math.PI / 4); ctx.fillRect(-b.s / 2.8, -b.s / 2.8, b.s / 1.4, b.s / 1.4); }
        ctx.restore();
      });
      if (t < 2600) requestAnimationFrame(frame); else cv.remove();
    })(start);
  }
  function showCelebration(earned, gained, lvUp) {
    if (typeof HTMLDialogElement !== "function") return false;
    let d = document.querySelector("dialog.celebrate");
    if (!d) {
      d = document.createElement("dialog");
      d.className = "celebrate";
      d.setAttribute("aria-labelledby", "celebrate-title");
      document.body.appendChild(d);
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
      d.addEventListener("close", function () { sfx("close"); });
    }
    const main = earned[0];
    const others = earned.slice(1).map(function (b) { return b.name; });
    d.innerHTML =
      '<div class="burst">' + badgeSVG(main, 130) + "</div>" +
      '<p class="kicker">Badge earned</p>' +
      '<h2 id="celebrate-title">' + main.name + "</h2>" +
      "<p>" + main.done + ".</p>" +
      (others.length ? "<p><strong>Also earned:</strong> " + others.join(", ") + "</p>" : "") +
      (gained > 0 ? '<p class="xp-gain">+' + gained + " XP</p>" : "") +
      (lvUp ? "<p>You reached a new level: <strong>" + lvUp + "</strong>.</p>" : "") +
      '<div class="actions"><button type="button" class="btn" data-close>Keep learning</button>' +
      '<a class="btn secondary" href="progress.html">Open your dashboard</a></div>';
    d.querySelector("[data-close]").addEventListener("click", function () { d.close(); });
    if (!d.open) d.showModal();
    d.querySelector("[data-close]").focus();
    sfx("badge");
    confetti();
    return true;
  }
  function celebrate(before, after, sound) {
    const gained = totalXP(after) - totalXP(before);
    const earned = BADGES.filter(function (b) { return !hasBadge(before, b.id) && hasBadge(after, b.id); });
    const lvBefore = level(totalXP(before)), lvAfter = level(totalXP(after));
    const lvUp = lvAfter.num > lvBefore.num ? lvAfter.name : "";
    // Module badges get the big celebration; "First Step" alone just gets a toast
    const big = earned.filter(function (b) { return b.id !== "first"; });
    if (big.length && showCelebration(big.concat(earned.filter(function (b) { return b.id === "first"; })), gained, lvUp)) return;
    sfx(lvUp ? "levelup" : sound ? sound : gained > 0 ? "xp" : "");
    if (gained > 0) xpFloat(gained);
    if (gained <= 0 && !earned.length) return;
    let msg = earned.length ? badgeSVG(earned[0], 40) : '<span class="toast-xp">' + BOLT + "</span>";
    msg += "<div>";
    if (earned.length) msg += "<strong>Badge earned: " + earned.map(function (b) { return b.name; }).join(" and ") + "</strong><br>";
    if (gained > 0) msg += "<strong>+" + gained + " XP.</strong> ";
    if (lvUp) msg += "You reached a new level: <strong>" + lvUp + "</strong>. ";
    msg += '<a href="progress.html">Open your dashboard</a></div>';
    toast(msg);
  }
  // "+20 XP" floats up from the button that earned it
  let lastHit = null;
  function xpFloat(gained) {
    if (REDUCED || !lastHit || !document.body.contains(lastHit)) return;
    const r = lastHit.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    const f = document.createElement("span");
    f.className = "xp-float"; f.setAttribute("aria-hidden", "true");
    f.textContent = "+" + gained + " XP";
    f.style.left = (r.left + r.width / 2) + "px";
    f.style.top = (r.top + r.height / 2) + "px";
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 1300);
  }
  function update(fn, sound) {
    const before = load();
    const after = JSON.parse(JSON.stringify(before));
    fn(after);
    BADGES.forEach(function (b) {
      if (hasBadge(after, b.id) && !after.earned[b.id]) after.earned[b.id] = new Date().toISOString();
      if (!hasBadge(after, b.id)) delete after.earned[b.id];
    });
    save(after);
    celebrate(before, after, sound);
    render();
  }

  /* ---------- rendering ---------- */
  function setAll(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  let shownBadges = null;   // badges visible at the last render, so only new ones animate
  let lastXP = null;        // XP at the last render, so the header pill can bump when it grows

  function render() {
    const p = load();
    const pct = overall(p);
    const xp = totalXP(p);
    const lv = level(xp);

    // XP pill in the header of every page: level, a small meter to the next level, and total XP
    let pill = document.querySelector(".xp-pill");
    const tools = document.querySelector(".site-header .header-tools");
    if (!pill && tools) {
      pill = document.createElement("a");
      pill.className = "xp-pill"; pill.href = "progress.html";
      pill.innerHTML = '<span class="xp-lv"></span><span class="sr-only">, </span><span class="xp-meter" aria-hidden="true"><i></i></span>' +
        '<span class="xp-num"></span><span class="sr-only xp-sr"></span>';
      pill.addEventListener("animationend", function () { pill.classList.remove("bump"); });
      tools.insertBefore(pill, tools.firstChild);
    }
    if (pill) {
      // Visible text stays inside the accessible name (WCAG 2.5.3); the extra words are for screen readers
      pill.querySelector(".xp-lv").textContent = "Level " + lv.num;
      pill.querySelector(".xp-meter i").style.setProperty("--p", lv.pct + "%");
      pill.querySelector(".xp-num").textContent = xp + " XP";
      pill.querySelector(".xp-sr").textContent = ". " + lv.name + ". Open your dashboard";
      if (lastXP !== null && xp > lastXP && !REDUCED) { pill.classList.remove("bump"); void pill.offsetWidth; pill.classList.add("bump"); }
    }
    lastXP = xp;

    // Level track: one line from 0 to 630 XP with a tick at each level
    setAll("[data-level-track]", function (box) {
      const at = Math.min(100, xp / MAX_XP * 100);
      const track = box.querySelector(".track");
      track.style.setProperty("--p", at.toFixed(1) + "%");
      track.setAttribute("aria-label", "Level track: " + xp + " of " + MAX_XP + " XP. Level " + lv.num + ", " + lv.name + ".");
      box.querySelectorAll(".tick").forEach(function (t, i) { t.classList.toggle("reached", LEVELS[i] && xp >= LEVELS[i].min); });
      const you = box.querySelector(".you");
      if (you) you.textContent = "You: " + xp + " XP";
    });

    // Dashboard: one meter per module (built once, then updated, so the fill animates)
    setAll("[data-module-meters]", function (list) {
      if (!list.children.length) {
        list.innerHTML = IDS.map(function (m, i) {
          return '<li style="--c:var(--' + m + ')"><a class="meter-name" href="' + MODULES[m].url + '"><span class="sw" aria-hidden="true"></span>' +
            (i + 1) + ". " + MODULES[m].title + "</a>" +
            '<div class="progress" role="progressbar" aria-label="Module ' + (i + 1) + ' progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-module-progress="' + m + '">' +
            '<span data-module-bar="' + m + '"></span></div>' +
            '<p class="meter-fig" data-meter-fig="' + m + '"></p></li>';
        }).join("");
      }
      IDS.forEach(function (m) {
        const fig = list.querySelector('[data-meter-fig="' + m + '"]');
        const n = moduleSteps(p, m);
        let next = "";
        const s = p[m];
        for (let i = 1; i <= 3 && !next; i++) if (s.lessons.indexOf(m + "-l" + i) < 0) next = '<a class="meter-next" href="' + MODULES[m].url + "#" + m + "-l" + i + '">Next: Lesson ' + i + "</a>";
        if (!next && !s.demo) next = '<a class="meter-next" href="' + MODULES[m].url + '#demo">Next: Activity</a>';
        if (!next && s.quiz < PASS) next = '<a class="meter-next" href="' + MODULES[m].url + '#quiz">Next: Quiz</a>';
        if (!next) next = '<span class="meter-next">Badge earned</span>';
        fig.innerHTML = "<b>" + n + " of 5</b> steps, " + moduleXP(p, m) + " XP" + next;
      });
    });

    setAll("[data-overall-bar]", function (el) { el.style.setProperty("--p", pct + "%"); });
    setAll("[data-overall-pct]", function (el) { el.textContent = pct + "%"; });
    setAll("[data-overall-progress]", function (el) { el.setAttribute("aria-valuenow", pct); });
    setAll("[data-xp]", function (el) { el.textContent = xp; });
    setAll("[data-xp-max]", function (el) { el.textContent = MAX_XP; });
    setAll("[data-level-num]", function (el) { el.textContent = lv.num; });
    setAll("[data-level-name]", function (el) { el.textContent = lv.name; });
    setAll("[data-xp-next]", function (el) {
      el.textContent = lv.next ? (xp - lv.min) + " of " + (lv.next - lv.min) + " XP to Level " + (lv.num + 1) + ", " + LEVELS[lv.num].name : "You reached the top level.";
    });
    setAll("[data-xp-bar]", function (el) { el.style.setProperty("--p", lv.pct + "%"); });
    setAll("[data-xp-progress]", function (el) { el.setAttribute("aria-valuenow", lv.pct); });
    setAll("[data-empty]", function (el) { el.hidden = xp > 0; });
    document.body.classList.toggle("is-new", xp === 0);
    setAll("[data-backup-out]", function (el) { el.value = exportCode(p); });

    setAll("[data-module-status]", function (el) {
      const m = el.getAttribute("data-module-status");
      const n = moduleSteps(p, m);
      const passed = p[m].quiz >= PASS;
      el.textContent = passed ? "Badge earned, " + moduleXP(p, m) + " XP" : n === 0 ? "5 steps to go" : n + " of 5 steps done";
      el.classList.toggle("is-done", passed);
      const hp = el.closest(".hero-progress"); if (hp) hp.toggleAttribute("data-zero", n === 0);
    });
    setAll("[data-module-bar]", function (el) {
      el.style.setProperty("--p", Math.round(moduleSteps(p, el.getAttribute("data-module-bar")) / STEPS * 100) + "%");
    });
    setAll("[data-module-progress]", function (el) {
      const n = moduleSteps(p, el.getAttribute("data-module-progress"));
      el.toggleAttribute("data-zero", n === 0);
      el.setAttribute("aria-valuenow", Math.round(n / STEPS * 100));
    });
    setAll("[data-module-btn]", function (el) {
      const n = moduleSteps(p, el.getAttribute("data-module-btn"));
      el.textContent = n === 0 ? "Start module" : n >= STEPS ? "Review module" : "Continue";
    });

    // "Continue where you left off"
    const nx = nextStep(p);
    setAll("[data-continue]", function (el) {
      if (xp === 0) { el.textContent = "Start Module 1"; el.href = "module1.html"; }
      else if (nx) { el.textContent = "Continue: Module " + nx.n + ", " + nx.label; el.href = MODULES[nx.m].url + "#" + nx.hash; }
      else { el.textContent = "Get your certificate"; el.href = "progress.html#cert-h"; }
    });

    const nowEarned = BADGES.filter(function (b) { return hasBadge(p, b.id); }).map(function (b) { return b.id; });
    setAll("[data-badges]", function (shelf) {
      shelf.innerHTML = BADGES.map(function (b) {
        const earned = hasBadge(p, b.id);
        const isNew = earned && shownBadges && shownBadges.indexOf(b.id) < 0;
        const date = p.earned[b.id] ? "Earned " + fmtDate(p.earned[b.id]) : "Earned";
        return '<div class="badge ' + (earned ? "earned" : "locked") + (isNew ? " pop" : "") + '">' +
          badgeSVG(b, 88, !earned) +
          '<div class="name">' + b.name + "</div>" +
          '<div class="how">' + (earned ? date : b.how) + "</div></div>";
      }).join("");
    });
    shownBadges = nowEarned;
    setAll("[data-badge-count]", function (el) { el.textContent = nowEarned.length + " of " + BADGES.length; });

    const table = document.querySelector("[data-progress-table]");
    if (table) {
      table.innerHTML = IDS.map(function (m, i) {
        const s = p[m];
        return "<tr><th scope=\"row\"><a href=\"" + MODULES[m].url + "\">" + (i + 1) + ". " + MODULES[m].title + "</a></th>" +
          '<td data-label="Lessons">' + s.lessons.length + " of 3</td><td data-label=\"Activity\">" + (s.demo ? "Done" : "Not yet") + "</td>" +
          '<td data-label="Best quiz">' + (s.quiz ? s.quiz + " of 5" : "Not taken") + '</td><td data-label="XP">' + moduleXP(p, m) + "</td></tr>";
      }).join("");
    }

    // Certificate: unlocked when all module badges are earned
    const cert = document.querySelector("[data-cert]");
    if (cert) {
      const unlocked = hasBadge(p, "all");
      cert.classList.toggle("locked", !unlocked);
      const lockMsg = cert.querySelector("[data-cert-locked]");
      const form = cert.querySelector("[data-cert-form]");
      if (lockMsg) lockMsg.hidden = unlocked;
      if (form) form.hidden = !unlocked;
      if (!unlocked) { const out = cert.querySelector("[data-cert-output]"); if (out) out.hidden = true; }
    }

    // Module page: step list, mark buttons, module XP, best score
    const mod = document.body.getAttribute("data-module");
    if (mod && p[mod]) {
      const s = p[mod];
      setAll("[data-step]", function (li) {
        const id = li.getAttribute("data-step");
        const done = id === "demo" ? s.demo : id === "quiz" ? s.quiz >= PASS : s.lessons.indexOf(id) > -1;
        li.classList.toggle("done", done);
        const dot = li.querySelector(".dot");
        if (dot) { dot.textContent = done ? "✓" : ""; dot.setAttribute("aria-hidden", "true"); }
        const a = li.querySelector("a");
        if (a) {
          let sr = a.querySelector(".sr-only");
          if (!sr) { sr = document.createElement("span"); sr.className = "sr-only"; a.appendChild(sr); }
          sr.textContent = done ? " (completed)" : "";
        }
      });
      setAll("[data-mark]", function (btn) {
        const done = s.lessons.indexOf(btn.getAttribute("data-mark")) > -1;
        btn.classList.toggle("done", done);
        btn.innerHTML = done ? ICO_DONE + "<span>Lesson complete</span>" : ICO_TODO + "<span>Mark lesson complete (+" + XP.lesson + " XP)</span>";
        if (done) btn.setAttribute("aria-disabled", "true"); else btn.removeAttribute("aria-disabled");
        const row = btn.parentNode;
        const undo = row.querySelector("[data-unmark]"), next = row.querySelector(".next-link");
        if (undo) undo.hidden = !done;
        if (next) next.hidden = !done;
      });
      setAll("[data-module-xp]", function (el) { el.textContent = moduleXP(p, mod); });
      const best = document.querySelector("[data-best-score]");
      if (best) best.textContent = s.quiz ? "Your best score: " + s.quiz + "/5" : "";
    }
  }

  /* ---------- quiz ---------- */
  function scoreRing(score, total, pass) {
    const r = 26, c = 2 * Math.PI * r, off = c * (1 - score / total);
    const col = pass ? "#0d7680" : "#990f3d";
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="' + r + '" fill="#fff" stroke="' + (pass ? "#d6ecee" : "#f6d3de") + '" stroke-width="7"/>' +
      '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' +
      c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 32 32)"' + (score === 0 ? ' stroke-opacity="0"' : "") + "/>" +
      '<text x="32" y="38" text-anchor="middle" font-size="17" font-weight="800" fill="#1a1817">' + score + "/" + total + "</text></svg>";
  }
  function shuffled(n) {
    const order = [];
    for (let i = 0; i < n; i++) order.push(i);
    for (let i = n - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); const t = order[i]; order[i] = order[k]; order[k] = t; }
    return order;
  }
  function initQuiz(m, questions) {
    const form = document.querySelector("form.quiz");
    if (!form) return;
    // Options are shuffled on every attempt; each input keeps its original index as its value
    function build() {
      form.innerHTML = questions.map(function (q, i) {
        return '<fieldset data-q="' + i + '"><legend>' + (i + 1) + ". " + q.q + "</legend>" +
          shuffled(q.options.length).map(function (j) {
            return '<label><input type="radio" name="q' + i + '" value="' + j + '" required><span>' + q.options[j] +
              '</span><span class="mark" aria-hidden="true"></span></label>';
          }).join("") + '<p class="explain" hidden></p></fieldset>';
      }).join("") +
        '<div class="quiz-actions"><span class="quiz-count">Answered 0 of ' + questions.length + "</span>" +
        '<button class="btn" type="submit">Check my answers</button>' +
        '<button class="btn secondary" type="button" data-retake hidden>Retake quiz</button></div>' +
        '<div class="quiz-result" tabindex="-1" aria-live="polite"></div><p class="best-score" data-best-score></p>';
    }
    build();
    function answered() { return form.querySelectorAll("input:checked").length; }
    form.addEventListener("change", function () {
      form.querySelector(".quiz-count").textContent = "Answered " + answered() + " of " + questions.length;
    });
    form.addEventListener("click", function (e) {
      if (!e.target.closest("[data-retake]")) return;
      build(); render();
      form.querySelector("fieldset").scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
      const first = form.querySelector("input"); if (first) first.focus({ preventScroll: true });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      let score = 0;
      const marks = questions.map(function (q, i) {
        const pick = form.querySelector('[data-q="' + i + '"] input:checked');
        const ok = !!pick && Number(pick.value) === q.answer;
        if (ok) score++;
        return { ok: ok, pick: pick ? Number(pick.value) : -1 };
      });
      const passed = score >= PASS;
      questions.forEach(function (q, i) {
        const fs = form.querySelector('[data-q="' + i + '"]');
        const ok = marks[i].ok;
        fs.classList.toggle("correct", ok);
        fs.classList.toggle("incorrect", !ok);
        fs.querySelectorAll("label").forEach(function (lab) {
          const j = Number(lab.querySelector("input").value);
          lab.classList.remove("is-answer", "picked-wrong");
          lab.querySelector(".mark").textContent = "";
          // After a pass every right answer is shown. After a fail only your own picks are marked,
          // so a retake still takes thinking.
          if (j === q.answer && (ok || passed)) { lab.classList.add("is-answer"); lab.querySelector(".mark").textContent = "✓"; }
          else if (marks[i].pick === j) { lab.classList.add("picked-wrong"); lab.querySelector(".mark").textContent = "✗"; }
        });
        const ex = fs.querySelector(".explain");
        ex.hidden = false;
        ex.textContent = ok ? "Correct. " + q.why : passed ? "Not quite. " + q.why : "Not quite. Reread the lesson this question comes from, then retake the quiz.";
      });
      const result = form.querySelector(".quiz-result");
      const near = !passed && score === PASS - 1;
      result.innerHTML = scoreRing(score, questions.length, passed) + "<div>You scored " + score + " out of " + questions.length + ". " +
        (passed ? "You passed and earned the badge." : near ? "One more right answer earns the badge. The options are shuffled each time you retake it."
          : "You need " + PASS + " right to earn the badge. Check the questions marked wrong, reread those lessons, then retake the quiz.") + "</div>";
      result.classList.toggle("pass", passed);
      result.classList.toggle("fail", !passed);
      form.querySelector("[data-retake]").hidden = false;
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" });
      update(function (p) { p[m].quiz = Math.max(p[m].quiz, score); }, passed ? "complete" : "wrong");
    });
    render();
  }

  /* ---------- public API for module pages ---------- */
  window.NP = {
    PASS: PASS,
    toast: toast,
    sfx: sfx,
    completeDemo: function (m) {
      if (load()[m].demo) return;
      update(function (p) { p[m].demo = true; }, "complete");
    },
    initQuiz: initQuiz
  };

  /* ---------- wiring ---------- */
  function wire() {
    // Mobile menu: icon toggle, closes on Escape, outside click, or picking a link
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.querySelector(".site-nav");
    if (toggle && nav) {
      toggle.innerHTML = MENU_ICONS + '<span class="label">Menu</span>';
      const label = toggle.querySelector(".label");
      const setOpen = function (open) {
        if (open !== nav.classList.contains("open")) sfx(open ? "open" : "close");
        nav.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        label.textContent = open ? "Close" : "Menu";
      };
      toggle.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); toggle.focus(); }
      });
      document.addEventListener("click", function (e) {
        if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
      });
    }

    // Mark-complete rows: button + Undo + link to the next section
    const mod = document.body.getAttribute("data-module");
    setAll("[data-mark]", function (btn) {
      const row = document.createElement("div");
      row.className = "mark-row";
      btn.parentNode.insertBefore(row, btn);
      row.appendChild(btn);
      btn.type = "button";
      const undo = document.createElement("button");
      undo.type = "button"; undo.className = "link-btn"; undo.setAttribute("data-unmark", "");
      undo.textContent = "Undo"; undo.hidden = true;
      undo.setAttribute("aria-label", "Undo: mark this lesson as not complete");
      row.appendChild(undo);
      const article = btn.closest("article");
      let nextEl = article && article.nextElementSibling;
      while (nextEl && nextEl.tagName !== "ARTICLE") nextEl = nextEl.nextElementSibling;
      if (nextEl && nextEl.id) {
        const h = nextEl.querySelector("h2");
        const a = document.createElement("a");
        a.className = "next-link"; a.href = "#" + nextEl.id; a.hidden = true;
        a.textContent = "Next: " + (h ? h.textContent : "the next section");
        row.appendChild(a);
      }
      // Lesson XP is earned, not self-reported: the lesson's check questions (or the
      // Module 1 sorter) must be answered correctly before the lesson can be marked complete.
      const hint = document.createElement("p");
      hint.className = "mark-hint"; hint.hidden = true; hint.setAttribute("role", "status");
      row.appendChild(hint);
      const gate = article && article.querySelector(".check, #sorter-box");
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-mark");
        if (load()[mod].lessons.indexOf(id) > -1) return;
        if (gate && !gate.hasAttribute("data-passed")) {
          hint.textContent = gate.id === "sorter-box"
            ? "First sort every example correctly in the quick check above."
            : "First answer both Check yourself questions above.";
          hint.hidden = false;
          NP.sfx("wrong");
          const open = Array.prototype.filter.call(gate.querySelectorAll(".scenario"), function (sc) { return !sc.querySelector(".right"); })[0];
          const target = (open || gate).querySelector("button");
          if (target) target.focus();
          return;
        }
        hint.hidden = true;
        update(function (p) { p[mod].lessons.push(id); });
      });
      if (gate) document.addEventListener("np:check-passed", function (e) { if (e.detail === gate) hint.hidden = true; });
      undo.addEventListener("click", function () {
        const id = btn.getAttribute("data-mark");
        update(function (p) { const l = p[mod].lessons, i = l.indexOf(id); if (i > -1) l.splice(i, 1); });
        btn.focus();
      });
    });

    document.querySelectorAll(".steps ol").forEach(function (ol) {
      const edge = function () { ol.classList.toggle("at-end", ol.scrollLeft + ol.clientWidth >= ol.scrollWidth - 4); };
      ol.addEventListener("scroll", edge, { passive: true }); window.addEventListener("resize", edge); edge();
    });
    // Highlight the lesson you are reading in the step list
    const stepLinks = Array.prototype.slice.call(document.querySelectorAll(".steps a[href^='#'], .doc-toc a[href^='#']"));
    if (stepLinks.length && "IntersectionObserver" in window) {
      const byId = {};
      stepLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          stepLinks.forEach(function (a) { a.removeAttribute("aria-current"); });
          const a = byId[en.target.id];
          if (!a) return;
          a.setAttribute("aria-current", a.closest(".doc-toc") ? "true" : "step");
          const ol = a.closest("ol");
          if (ol && ol.scrollWidth > ol.clientWidth) ol.scrollLeft = a.offsetLeft - ol.clientWidth / 2 + a.offsetWidth / 2;
        });
      }, { rootMargin: "-35% 0px -60% 0px" });
      Object.keys(byId).forEach(function (id) { const el = document.getElementById(id); if (el) io.observe(el); });
    }

    // Reset with a confirm dialog (falls back to confirm() in old browsers)
    const reset = document.querySelector("[data-reset]");
    if (reset) {
      const dlg = document.getElementById("resetDialog");
      const doReset = function () {
        save(blank()); shownBadges = null; render(); toast("<div>Progress reset. Your XP and badges are back to zero.</div>");
      };
      reset.addEventListener("click", function () {
        if (dlg && typeof dlg.showModal === "function") { dlg.returnValue = ""; dlg.showModal(); sfx("open"); }
        else if (confirm("Reset all your progress, XP, and badges? This cannot be undone.")) doReset();
      });
      if (dlg) {
        dlg.addEventListener("close", function () { if (dlg.returnValue === "reset") doReset(); reset.focus(); });
      }
    }

    // Progress code: copy it here, paste it on another device
    const copyBtn = document.querySelector("[data-backup-copy]");
    const codeForm = document.querySelector("[data-backup-form]");
    const codeMsg = document.querySelector("[data-backup-msg]");
    const say = function (text, ok) { codeMsg.textContent = text; codeMsg.className = "backup-msg " + (ok ? "ok" : "bad"); };
    if (copyBtn && codeForm && codeMsg) {
      const out = document.querySelector("[data-backup-out]");
      copyBtn.addEventListener("click", function () {
        out.value = exportCode(load());
        const copied = function () { say("Code copied. Paste it into the box on your other device.", true); };
        const manual = function () { out.focus(); out.select(); say("Select the code and copy it (Ctrl+C or Cmd+C).", true); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(out.value).then(copied, manual);
        else manual();
      });
      codeForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const box = codeForm.querySelector("textarea");
        const incoming = importCode(box.value);
        if (!incoming) {
          sfx("wrong");
          say("That code didn't work. Copy the whole code, starting with NP2-, and try again.", false);
          box.focus();
          return;
        }
        const before = totalXP(load());
        const merged = mergeProgress(load(), incoming);
        save(merged);
        box.value = "";
        render();
        const gained = totalXP(merged) - before;
        sfx(gained > 0 ? "xp" : "tap");
        say(gained > 0 ? "Progress loaded. You gained " + gained + " XP and now have " + totalXP(merged) + " XP."
                       : "Progress loaded. Everything in that code was already on this device.", true);
      });
    }

    // Certificate
    const certForm = document.querySelector("[data-cert-form]");
    if (certForm) {
      certForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const name = certForm.querySelector("input").value.trim();
        if (!name) return;
        const out = document.querySelector("[data-cert-output]");
        out.querySelector("[data-cert-name]").textContent = name;
        out.querySelector("[data-cert-date]").textContent =
          new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
        out.querySelector("[data-cert-xp]").textContent = totalXP(load());
        out.hidden = false;
        sfx("complete");
        out.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      });
      const printBtn = document.querySelector("[data-cert-print]");
      if (printBtn) {
        printBtn.addEventListener("click", function () { document.body.classList.add("print-cert"); window.print(); });
        window.addEventListener("afterprint", function () { document.body.classList.remove("print-cert"); });
      }
    }

    // Sound toggle in the header (saved in this browser; hidden if sounds can't load)
    setAll("[data-sound-toggle]", function (btn) {
      if (!window.NPSound) { btn.hidden = true; return; }
      const show = function () {
        const on = window.NPSound.enabled();
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.title = on ? "Sound effects are on" : "Sound effects are off";
      };
      show();
      btn.addEventListener("click", function () { if (window.NPSound.toggle()) sfx("tap"); });
      window.addEventListener("npsoundchange", show);
    });

    // Remember what was pressed (for the XP float) and give buttons a soft tap sound.
    // Answer buttons and quiz submits play their own right/wrong sounds instead.
    document.addEventListener("click", function (e) {
      const hit = e.target.closest && e.target.closest("button, a, label, canvas");
      if (hit) lastHit = hit;
      const b = e.target.closest && e.target.closest("button");
      if (!b || b.disabled || b.matches("[data-sound-toggle], .nav-toggle, .sort-item button, .scenario .opts button, [type='submit'], [data-mark], .toast-close")) return;
      sfx("tap");
    }, true);

    setAll("[data-year]", function (el) { el.textContent = new Date().getFullYear(); });
    render();
  }

  // The script sits at the end of <body>, so render right away (before first paint) to avoid layout shift
  // (the footer is the last element before the scripts, so if it exists the page above it is ready)
  if (document.querySelector(".site-footer") || document.readyState !== "loading") wire();
  else document.addEventListener("DOMContentLoaded", wire);
})();
