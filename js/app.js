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
  function sfx(name, opts) { if (window.NPSound) window.NPSound.play(name, opts); }

  const BADGES = [
    { id: "first", name: "First Step", how: "Complete your first lesson", done: "You completed your first lesson", color: "#e47b9c", icon: "berry" },
    { id: "m1", name: "Model Trainer", how: "Pass the Module 1 quiz", done: "You passed the Module 1 quiz", color: "#0d7680", icon: "sorter" },
    { id: "m2", name: "Prompt Pro", how: "Pass the Module 2 quiz", done: "You passed the Module 2 quiz", color: "#b85c00", icon: "crisp" },
    { id: "m3", name: "Ethics Guardian", how: "Pass the Module 3 quiz", done: "You passed the Module 3 quiz", color: "#990f3d", icon: "scale" },
    { id: "perfect", name: "Perfect Score", how: "Get 5 out of 5 on any quiz", done: "You got 5 out of 5 on a quiz", color: "#f2a65a", icon: "score" },
    { id: "all", name: "AI Explorer", how: "Finish all 15 steps", done: "You finished every lesson, activity, and quiz", color: "#1a1817", icon: "modules" }
  ];

  /* ---------- storage ---------- */
  function blank() {
    const p = { earned: {} };
    IDS.forEach(function (m) { p[m] = { lessons: [], demo: false, quiz: 0, tried: false }; });
    return p;
  }
  // Stored progress is checked with the same rules as an imported code, so a damaged or
  // hand-edited record can't break the page or give more than the 630 XP the course allows
  function clean(s) {
    const p = blank();
    if (!s || typeof s !== "object") return p;
    IDS.forEach(function (m) {
      const v = s[m];
      if (!v || typeof v !== "object") return;
      const okId = new RegExp("^" + m + "-l[1-3]$");
      p[m].lessons = Array.isArray(v.lessons) ? v.lessons.filter(function (id, i, a) { return typeof id === "string" && okId.test(id) && a.indexOf(id) === i; }) : [];
      p[m].demo = v.demo === true;
      p[m].quiz = Number.isInteger(v.quiz) ? Math.max(0, Math.min(5, v.quiz)) : 0;
      p[m].tried = v.tried === true;
    });
    if (s.earned && typeof s.earned === "object") {
      BADGES.forEach(function (b) {
        const t = s.earned[b.id];
        if (typeof t === "string" && t.length < 40 && !isNaN(Date.parse(t))) p.earned[b.id] = new Date(t).toISOString();
      });
    }
    return p;
  }
  // If the browser blocks saved data, progress falls back to this tab's session storage (kept until the
  // tab closes, across pages and reloads), and only if that is blocked too, to memory (this page only)
  let memo = null;
  // Dashboard "finished example": while it is on, pages read this sample instead of the saved progress,
  // and nothing is written, so the visitor's own progress is untouched.
  let preview = null;
  function readRaw() {
    if (preview !== null) return preview;
    if (memo !== null) return memo;
    try { return localStorage.getItem(KEY); }
    catch (e) { try { return sessionStorage.getItem(KEY); } catch (e2) { return null; } }
  }
  function load() {
    try { return clean(JSON.parse(readRaw())); } catch (e) { return blank(); }
  }
  function save(p) {
    if (preview !== null) return;
    const s = JSON.stringify(p);
    try { localStorage.setItem(KEY, s); memo = null; return; } catch (e) { /* blocked or full */ }
    let tab = false, warned = memo !== null;
    try { sessionStorage.setItem(KEY, s); tab = true; memo = null; warned = warned || sessionStorage.getItem("neuralpath-warned") === "1"; sessionStorage.setItem("neuralpath-warned", "1"); }
    catch (e) { memo = s; }
    if (warned) return;
    const msg = tab
      ? "This browser is blocking saved data, so your progress will last only until you close this tab. To keep it, copy a progress code from your dashboard."
      : "This browser is blocking saved data, so your progress will be lost when you leave or reload this page.";
    setTimeout(function () { toast("<div>" + msg + "</div>", "", "storage"); }, 0);
  }

  // The dashboard remembers what it last showed (steps and XP) in this browser
  const SEEN_KEY = "neuralpath-dash-seen";
  let visitSeen = null;   // read once per page view, so loading a code on the dashboard does not change "since your last visit"
  function lastSeen() {
    if (!visitSeen) {
      let v = null;
      try { v = JSON.parse(localStorage.getItem(SEEN_KEY)); } catch (e) { v = null; }
      // Saved data can be edited by hand or left by an older version: keep only the parts that have the right shape
      visitSeen = v && typeof v === "object" && !Array.isArray(v) ? v : {};
      if (typeof visitSeen.xp !== "number" || !isFinite(visitSeen.xp)) visitSeen.xp = 0;
      if (!Array.isArray(visitSeen.badges)) visitSeen.badges = [];
      if (!visitSeen.segs || typeof visitSeen.segs !== "object") visitSeen.segs = {};
      IDS.forEach(function (m) { if (!Array.isArray(visitSeen.segs[m])) delete visitSeen.segs[m]; });
    }
    return visitSeen;
  }
  function saveSeen(p, xp, badges) {
    if (preview !== null) return;
    const segs = {};
    IDS.forEach(function (m) {
      const s = p[m];
      segs[m] = [1, 2, 3].map(function (k) { return s.lessons.indexOf(m + "-l" + k) > -1 ? "on" : ""; })
        .concat([s.demo ? "on" : "", s.quiz >= PASS ? "on" : ""]);
    });
    try { localStorage.setItem(SEEN_KEY, JSON.stringify({ xp: xp, segs: segs, badges: badges || [], at: Date.now() })); } catch (e) { /* not saved */ }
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
    // The course badge (and the certificate) needs every lesson, activity, and quiz, not just the quizzes
    if (id === "all") return IDS.every(function (m) { return moduleSteps(p, m) >= STEPS; });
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
  const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6L15.5 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CROSS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const ICO_DONE = '<svg class="ring-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6L15.5 6.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MENU_ICONS = '<svg class="i-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
    '<svg class="i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  function fmtDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch (e) { return ""; }
  }

  /* ---------- toasts (queued, dismissible) ---------- */
  function toastStack() {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "region");            // a named landmark, so the messages are not loose page content
      stack.setAttribute("aria-label", "Notifications");
      document.body.appendChild(stack);
    }
    return stack;
  }
  const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  function closeToast(t) {
    if (!t.parentNode || t.classList.contains("out")) return;
    t.classList.add("out");
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, REDUCED ? 0 : 160);
  }
  // One hidden live region speaks each new message once (toasts and XP), without badge images or button labels
  function liveLog() {
    let log = document.querySelector("body > .np-live");
    if (!log) {
      log = document.createElement("div");
      log.className = "np-live sr-only";
      log.setAttribute("aria-live", "polite");
      log.setAttribute("aria-relevant", "additions");
      document.body.appendChild(log);
    }
    return log;
  }
  function announce(text) {
    const sr = document.createElement("p");
    sr.textContent = text;
    liveLog().appendChild(sr);
    setTimeout(function () { sr.remove(); }, 6000);
  }
  // key (optional): a newer toast with the same key replaces the older one.
  // At most one toast shows on a phone and two on a bigger screen; the oldest leaves first.
  function toast(html, kind, key) {
    const stack = toastStack();
    if (key) stack.querySelectorAll('.toast[data-key="' + key + '"]').forEach(function (old) { old.remove(); });
    // The one-time "sound is on" note makes way for any real news (XP, a badge)
    if (key !== "sound") stack.querySelectorAll('.toast[data-key="sound"]').forEach(function (old) { old.remove(); });
    const t = document.createElement("div");
    t.className = "toast" + (kind ? " " + kind : "");
    if (key) t.setAttribute("data-key", key);
    t.innerHTML = html + '<button type="button" class="toast-close" aria-label="Dismiss notification">' + CLOSE_ICON + "</button>";
    function onKey(e) { if (e.key === "Escape" && !document.querySelector("dialog[open]")) close(); }
    function dodge(e) {
      if (t.contains(e.target) || !e.target.getBoundingClientRect) return;
      const a = e.target.getBoundingClientRect(), r = t.getBoundingClientRect();
      if (a.bottom > r.top && a.top < r.bottom && a.right > r.left && a.left < r.right) close();
    }
    function close() {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", dodge);
      closeToast(t);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", dodge);
    t.querySelector(".toast-close").addEventListener("click", close);
    // The one-time sound note clears itself, so it never sits over the page for long
    if (key === "sound") setTimeout(function () { if (t.isConnected) close(); }, 9000);
    // A new toast never lands on the control that has focus (with a keyboard, or the button just tapped):
    // if it would, the stack moves to the other edge of the screen until it is empty again.
    if (!stack.querySelector(".toast:not(.out)")) stack.classList.remove("flip");
    stack.appendChild(t);
    const f = document.activeElement;
    if (f && f !== document.body && !stack.contains(f) && f.getBoundingClientRect) {
      const a = f.getBoundingClientRect(), r = t.getBoundingClientRect();
      if (a.bottom + 8 > r.top && a.top - 8 < r.bottom && a.right > r.left && a.left < r.right) stack.classList.add("flip");
    }
    const said = t.querySelector("div");
    // innerText keeps a space where a <br> splits the lines ("Level 2" / "You earned...")
    announce(((said || t).innerText || (said || t).textContent).replace(/\s+/g, " ").trim());
    const max = window.matchMedia && window.matchMedia("(max-width: 560px)").matches ? 1 : 2;
    const live = Array.prototype.filter.call(stack.querySelectorAll(".toast"), function (x) { return !x.classList.contains("out"); });
    live.slice(0, Math.max(0, live.length - max)).forEach(closeToast);
    // Closes by itself after 5 seconds (on phones, also when the page scrolls), but never while the pointer or keyboard focus is on it
    let timer = setTimeout(close, 5000);
    const hold = function () { clearTimeout(timer); };
    const resume = function () { clearTimeout(timer); timer = setTimeout(close, 4000); };
    // On a phone the toast sits over the lesson, so scrolling the page also puts it away
    if (window.matchMedia && window.matchMedia("(max-width: 560px)").matches) {
      const y0 = window.scrollY;
      const onScroll = function () { if (Math.abs(window.scrollY - y0) > 80) { window.removeEventListener("scroll", onScroll); close(); } };
      setTimeout(function () { if (t.isConnected) window.addEventListener("scroll", onScroll, { passive: true }); }, 400);
    }
    t.addEventListener("pointerenter", hold);
    t.addEventListener("pointerleave", resume);
    t.addEventListener("focusin", hold);
    t.addEventListener("focusout", function (e) { if (!t.contains(e.relatedTarget)) resume(); });
  }

  /* ---------- badge celebration ---------- */
  // o (optional): { x, y, count, up } sets where the burst starts, how big it is and how hard it fires upward
  function confetti(o) {
    if (REDUCED) return;
    o = o || {};
    const cv = document.createElement("canvas");
    cv.className = "confetti"; cv.setAttribute("aria-hidden", "true");
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.setAttribute("popover", "manual");
    document.body.appendChild(cv);
    if (typeof cv.showPopover === "function") { try { cv.showPopover(); } catch (e) { /* older browsers: plain fixed canvas */ } }
    const ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    const colors = ["#0d7680", "#b85c00", "#990f3d", "#e47b9c", "#1a1817"];
    const bits = [];
    const ox = o.x != null ? o.x : W / 2, oy = o.y != null ? o.y : H * 0.42, up = o.up != null ? o.up : 14;
    for (let i = 0; i < (o.count || 140); i++) {
      bits.push({
        x: ox + (Math.random() - 0.5) * (o.x != null ? 30 : 160), y: oy,
        vx: o.dir ? o.dir * (4 + Math.random() * 9) : (Math.random() - 0.5) * 14, vy: -Math.random() * up - (up > 6 ? 4 : 0),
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
      d.setAttribute("aria-describedby", "celebrate-desc");
      document.body.appendChild(d);
      d.addEventListener("click", function (e) {
        if (e.target === d && performance.now() - Number(d.dataset.opened || 0) > 400) d.close();
      });
      d.addEventListener("close", function () { sfx("close"); });
    }
    // The course badge (all three modules) leads when it is earned, with the three module patches under it
    const finale = earned.filter(function (b) { return b.id === "all"; })[0];
    const main = finale || earned[0];
    const others = earned.filter(function (b) { return b !== main; });
    const row = function (list, cls) {
      return '<ul class="patches ' + cls + '" role="list">' + list.map(function (b, i) {
        return '<li style="--i:' + i + '">' + badgeSVG(b, 52) + "<span>" + b.name + "</span></li>";
      }).join("") + "</ul>";
    };
    const mods = BADGES.filter(function (b) { return MODULES[b.id]; });
    d.innerHTML =
      '<div class="burst">' + badgeSVG(main, 130) + "</div>" +
      // "Course complete" only when every step is done; passing all 3 quizzes with a lesson left says so
      '<h2 id="celebrate-title">' + (finale ? (overall(load()) >= 100 ? "Course complete" : "All 3 quizzes passed") : main.name) + "</h2>" +
      '<p id="celebrate-desc">Badge earned. ' + (finale ? main.name + ": " + main.done.charAt(0).toLowerCase() + main.done.slice(1) : main.done) + ".</p>" +
      (finale ? row(mods, "mods") + "<p>Your certificate is unlocked. Add your name on the dashboard to print it.</p>" : "") +
      (others.filter(function (b) { return !finale || !MODULES[b.id]; }).length
        ? '<p class="also">Also earned</p>' + row(others.filter(function (b) { return !finale || !MODULES[b.id]; }), "also") : "") +
      (gained > 0 ? '<p class="xp-gain">+' + gained + " XP</p>" : "") +
      (lvUp ? '<p class="lv-up"><span class="toast-lv" aria-hidden="true">' + lvUp.num + "</span><span>You reached <strong>Level " + lvUp.num + ": " + lvUp.name + "</strong>.</span></p>" : "") +
      '<div class="actions">' +
      (finale ? '<a class="btn" href="progress.html#cert-h">Get your certificate</a><button type="button" class="btn secondary" data-close>Keep learning</button>'
              : '<button type="button" class="btn" data-close>Keep learning</button><a class="btn secondary" href="progress.html">Open your dashboard</a>') +
      "</div>";
    d.querySelector("[data-close]").addEventListener("click", function () { d.close(); });
    if (!d.open) { if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", ""); d.dataset.opened = performance.now(); }
    (d.querySelector(".actions .btn") || d.querySelector("[data-close]")).focus({ preventScroll: true });
    d.scrollTop = 0;   // a short phone screen starts at the badge and title, not at the buttons
    sfx("badge");
    if (lvUp) setTimeout(function () { sfx("levelup"); }, 950);
    confetti();
    // The finale gets a second burst from both sides
    if (finale) setTimeout(function () {
      confetti({ x: 0, y: window.innerHeight * 0.7, count: 70, up: 16, dir: 1 });
      confetti({ x: window.innerWidth, y: window.innerHeight * 0.7, count: 70, up: 16, dir: -1 });
    }, 600);
    return true;
  }
  function celebrate(before, after, sound) {
    const gained = totalXP(after) - totalXP(before);
    const earned = BADGES.filter(function (b) { return !hasBadge(before, b.id) && hasBadge(after, b.id); });
    const lvBefore = level(totalXP(before)), lvAfter = level(totalXP(after));
    const lvUp = lvAfter.num > lvBefore.num ? lvAfter.name : "";
    // Module badges get the big celebration; "First Step" alone just gets a toast
    const big = earned.filter(function (b) { return b.id !== "first"; });
    if (big.length && showCelebration(big.concat(earned.filter(function (b) { return b.id === "first"; })), gained, lvUp ? lvAfter : null)) return;
    // sound can be a name ("wrong"), { name: "step", n: 3 } for the module tune, or false for silence
    const snd = sound && typeof sound === "object" ? sound : { name: sound || "" };
    const done = snd.name === "step" && snd.n >= STEPS;
    if (sound !== false) { if (snd.name) sfx(snd.name, snd); else if (gained > 0) sfx("xp"); }
    if (lvUp) setTimeout(function () { sfx("levelup"); }, snd.name ? 380 : 0);
    if (gained > 0) { xpFloat(gained); if (snd.name === "step") sparks(lastHit); }
    // Finishing all five steps of a module completes its tune; confetti marks the moment
    if (done && !lvUp) confetti();
    if (gained <= 0 && !earned.length) return;
    // Plain XP gets the flying chip and the header count, not a toast (screen readers still hear it)
    if (!lvUp && !earned.length && !done) { announce("+" + gained + " XP. You now have " + totalXP(after) + " XP."); return; }
    if (lvUp) {
      // Level up gets its own moment: a big level number in the toast and a burst from the XP pill
      const pill = document.querySelector(".xp-pill");
      const r = pill && pill.getBoundingClientRect();
      confetti(r && r.width ? { x: r.left + r.width / 2, y: r.bottom, count: 70, up: 3 } : { count: 90 });
      toast('<span class="toast-lv" aria-hidden="true">' + lvAfter.num + "</span><div><strong>Level " + lvAfter.num + ": " + lvUp + "</strong><br>" +
        (earned.length ? "Badge earned: " + earned.map(function (b) { return b.name; }).join(" and ") + ". " : "") +
        (gained > 0 ? "+" + gained + " XP. " : "") + '<a href="progress.html">Open your dashboard</a></div>', "level", "progress");
      return;
    }
    let msg = earned.length ? badgeSVG(earned[0], 40) : '<span class="toast-xp">' + BOLT + "</span>";
    msg += "<div>";
    if (earned.length) msg += "<strong>Badge earned: " + earned.map(function (b) { return b.name; }).join(" and ") + "</strong><br>";
    if (gained > 0) msg += "<strong>+" + gained + " XP.</strong> ";
    if (snd.name === "step" && snd.n >= STEPS) msg += "Module complete. ";
    msg += '<a href="progress.html">Open your dashboard</a></div>';
    toast(msg, "", "progress");
  }
  // "+20 XP" floats up from the button that earned it
  let lastHit = null;
  function onScreen(el) {
    if (!el || !document.body.contains(el)) return null;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;   // hidden: no box to start from
    return r.bottom < 0 || r.top > window.innerHeight ? null : r;
  }
  let chips = 0;   // chips on screen right now, so a second one sits above the first
  function floatChip(el, text, kind) {
    const r = !REDUCED && onScreen(el);
    if (!r) return null;
    const f = document.createElement("span");
    f.className = "xp-float" + (kind ? " " + kind : ""); f.setAttribute("aria-hidden", "true");
    f.textContent = text;
    f.style.left = (r.left + r.width / 2) + "px";
    f.style.top = (r.top + r.height / 2 - chips * 34) + "px";
    document.body.appendChild(f);
    chips++;
    setTimeout(function () { f.remove(); chips = Math.max(0, chips - 1); }, 1300);
    return f;
  }
  // "+20 XP" rises from the button, then flies into the XP pill in the header, which counts up when it lands
  let flight = 0;   // ms until a flying chip lands (render() waits this long before counting the pill up)
  function xpFloat(gained) {
    const pill = document.querySelector(".xp-pill");
    const from = !REDUCED && onScreen(lastHit), to = pill && onScreen(pill);
    if (!from || !to || typeof document.body.animate !== "function") { floatChip(lastHit, "+" + gained + " XP"); return; }
    const f = document.createElement("span");
    f.className = "xp-float flying"; f.setAttribute("aria-hidden", "true");
    f.textContent = "+" + gained + " XP";
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
    f.style.left = x0 + "px"; f.style.top = y0 + "px";
    document.body.appendChild(f);
    const dx = to.left + to.width / 2 - x0, dy = to.top + to.height / 2 - (y0 - 40);
    f.animate([{ transform: "translate(-50%, -50%) scale(.7)", opacity: 0 }, { transform: "translate(-50%, calc(-50% - 40px)) scale(1.05)", opacity: 1 }],
      { duration: 160, easing: "cubic-bezier(.23, 1, .32, 1)", fill: "forwards" });
    f.animate([{ transform: "translate(-50%, calc(-50% - 40px)) scale(1.05)", opacity: 1 },
      { transform: "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% - 40px + " + dy.toFixed(1) + "px)) scale(.6)", opacity: 0.9 }],
      { duration: 480, delay: 160, easing: "cubic-bezier(.77, 0, .175, 1)", fill: "forwards" });
    flight = 640;
    setTimeout(function () { f.remove(); }, 660);
  }
  // A ring of sparks flies out from the button that finished a step (in the module's colour).
  // small: a quicker burst of 8 from the spot that was pressed (used for each right answer)
  let lastPoint = null;   // where the last press went down: { x, y, t }
  function sparks(el, small) {
    const r = !REDUCED && onScreen(el);
    if (!r || typeof el.animate !== "function") return;
    const color = getComputedStyle(el).getPropertyValue("--accent").trim() || "#990f3d";
    const box = document.createElement("div");
    box.className = "sparks" + (small ? " small" : ""); box.setAttribute("aria-hidden", "true");
    const pt = lastPoint && performance.now() - lastPoint.t < 1500 && lastPoint.x >= r.left && lastPoint.x <= r.right && lastPoint.y >= r.top && lastPoint.y <= r.bottom ? lastPoint : null;
    box.style.left = (small && pt ? pt.x : r.left + r.width / 2) + "px"; box.style.top = (small && pt ? pt.y : r.top + r.height / 2) + "px";
    document.body.appendChild(box);
    const count = small ? 8 : 14;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("i");
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const reach = small ? 22 + Math.random() * 20 : 0;
      const dx = small ? Math.cos(a) * reach : Math.cos(a) * (r.width / 2 + 14 + Math.random() * 22);
      const dy = small ? Math.sin(a) * reach : Math.sin(a) * (r.height / 2 + 14 + Math.random() * 22);
      s.style.background = i % 4 === 0 ? "#1a1817" : color;
      box.appendChild(s);
      s.animate([{ transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        { transform: "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px)) scale(.3)", opacity: 0 }],
        { duration: small ? 460 : 560, easing: "cubic-bezier(.23, 1, .32, 1)", fill: "forwards" });
    }
    setTimeout(function () { box.remove(); }, 640);
  }
  // Right answers in a row on this page lift the "correct" sound one note each. A wrong answer resets the streak.
  // Clicking the right answer of a question you already got right does not grow the streak.
  let streak = 0;
  const scored = typeof WeakSet === "function" ? new WeakSet() : null;
  function answer(ok, el) {
    if (!ok) { streak = 0; sfx("wrong"); return 0; }
    const q = el && el.closest ? el.closest(".scenario, .sort-item, fieldset, .check-q, [data-q]") || el : null;
    if (q && scored && scored.has(q)) { sfx("correct", { n: Math.max(1, streak) }); return streak; }
    if (q && scored) scored.add(q);
    streak++;
    sfx("correct", { n: streak });
    sparks(el, true);
    if (streak === 3 || streak % 5 === 0) floatChip(el, streak + " in a row", "streak");
    return streak;
  }
  // delay (ms, optional): progress is saved at once, but the celebration waits (used by the quiz tally)
  function update(fn, sound, delay) {
    const before = load();
    const after = JSON.parse(JSON.stringify(before));
    fn(after);
    BADGES.forEach(function (b) {
      if (hasBadge(after, b.id) && !after.earned[b.id]) after.earned[b.id] = new Date().toISOString();
      if (!hasBadge(after, b.id)) delete after.earned[b.id];
    });
    save(after);
    const finish = function () { celebrate(before, after, sound); render(); };
    if (delay) setTimeout(finish, delay); else finish();
  }

  /* ---------- rendering ---------- */
  function setAll(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  let shownBadges = null;   // badges visible at the last render, so only new ones animate
  let lastXP = null;        // XP at the last render, so the header pill can bump when it grows
  let shownSteps = null;    // which steps were done at the last render, so only a step finished now animates
  function bumpPill(pill) {
    if (REDUCED || !pill || typeof pill.animate !== "function") return;
    pill.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }],
      { duration: 250, easing: "cubic-bezier(.23, 1, .32, 1)" });
  }
  // The pill's XP number counts up to the new total with soft ticks. The real number is already in
  // the page (for screen readers and copy/paste); the counting copy on top of it is hidden from them.
  let rollRun = 0;
  function rollPill(pill, from, to, levelChanged, wait) {
    const num = pill && pill.querySelector(".xp-num");
    if (REDUCED || !num || to <= from) return;
    const run = ++rollRun;
    num.querySelectorAll(".xp-roll").forEach(function (old) { old.remove(); });
    const roll = document.createElement("span");
    roll.className = "xp-roll"; roll.setAttribute("aria-hidden", "true");
    roll.textContent = from + " XP";
    num.appendChild(roll); num.classList.add("rolling");
    const dur = 700;
    let start = 0, lastTick = 0;
    function frame(now) {
      if (run !== rollRun || !roll.isConnected) { roll.remove(); if (run === rollRun) num.classList.remove("rolling"); return; }
      if (!start) { start = now; bumpPill(pill); }
      const t = Math.min(1, (now - start) / dur);
      roll.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))) + " XP";
      if (t < 0.9 && now - lastTick > 75) { sfx("tick", { k: t }); lastTick = now; }
      if (t < 1) requestAnimationFrame(frame);
      else { roll.remove(); num.classList.remove("rolling"); }
    }
    setTimeout(function () { requestAnimationFrame(frame); }, wait || 0);
    if (levelChanged && typeof pill.animate === "function") {
      const lv = pill.querySelector(".xp-lv");
      if (lv) lv.animate([{ transform: "translateY(70%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.3, 1.5, .5, 1)" });
      pill.animate([{ boxShadow: "0 0 0 0 rgba(153, 15, 61, .55)" }, { boxShadow: "0 0 0 12px rgba(153, 15, 61, 0)" }], { duration: 800, easing: "ease-out", iterations: 2 });
    }
  }

  function render() {
    const p = load();
    const pct = overall(p);
    const xp = totalXP(p);
    const lv = level(xp);

    // XP pill in the header of every page (its markup is in the page, so nothing shifts when this runs).
    // Its small meter shows progress toward the next level, the number the "Level" label next to it is about.
    let pill = document.querySelector(".xp-pill");
    const tools = document.querySelector(".site-header .header-tools");
    if (!pill && tools) {
      pill = document.createElement("a");
      pill.className = "xp-pill"; pill.href = "progress.html";
      pill.innerHTML = '<span class="xp-lv"></span><span class="sr-only">, </span><span class="xp-meter" aria-hidden="true"><i></i></span>' +
        '<span class="xp-num"></span><span class="sr-only xp-sr"></span>';
      tools.insertBefore(pill, tools.firstChild);
    }
    if (pill) {
      // Visible text stays inside the accessible name (WCAG 2.5.3); the extra words are for screen readers
      pill.querySelector(".xp-lv").textContent = "Level " + lv.num;
      const bar = pill.querySelector(".xp-meter i");
      const toLevel = lv.pct + "%";
      if (lastXP !== null && xp > lastXP && level(lastXP).num !== lv.num && !REDUCED) {
        // A new level: the bar fills all the way, then starts again from the new level's share
        bar.style.setProperty("--p", "100%");
        setTimeout(function () {
          bar.classList.add("snap"); bar.style.setProperty("--p", "0%"); void bar.offsetWidth;
          bar.classList.remove("snap"); bar.style.setProperty("--p", toLevel);
        }, 900);
      } else bar.style.setProperty("--p", toLevel);
      pill.querySelector(".xp-num").textContent = xp + " XP";
      pill.querySelector(".xp-sr").textContent = ". " + lv.name + ". Open your dashboard";
      pill.title = lv.next ? (lv.next - xp) + " XP to Level " + (lv.num + 1) + " (" + xp + " of " + MAX_XP + " XP in the course)" : "Top level reached (" + xp + " XP)";
      if (lastXP !== null && xp > lastXP) {
        // If a badge dialog is open, the pill is behind its backdrop: bump it when the dialog closes
        const from = lastXP, lvChanged = level(from).num !== lv.num;
        const wait = flight; flight = 0;
        const go = function () { rollPill(pill, from, xp, lvChanged, wait); };
        const dlg = document.querySelector("dialog.celebrate[open]");
        if (dlg) dlg.addEventListener("close", go, { once: true });
        else go();
      }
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
      if (you) you.textContent = "You";
    });

    // Dashboard: one row per module. Five segments (3 lessons, the activity, the quiz);
    // a quiz taken but not passed gets a dashed segment and a "Retake" flag, so the problem shows where it is.
    // What the dashboard showed last time, so steps finished since then fill in one by one
    // and the XP figure can say how much was earned since that visit
    const seen = document.querySelector("[data-module-meters]") ? lastSeen() : null;
    let fresh = 0;
    setAll("[data-module-meters]", function (list) {
      list.innerHTML = IDS.map(function (m, i) {
        const s = p[m], url = MODULES[m].url, n = moduleSteps(p, m);
        const parts = [1, 2, 3].map(function (k) { return s.lessons.indexOf(m + "-l" + k) > -1 ? "on" : ""; });
        parts.push(s.demo ? "on" : "");
        const failed = s.quiz < PASS && (s.tried || s.quiz > 0);
        parts.push(s.quiz >= PASS ? "on" : failed ? "miss" : "");
        const was = seen && seen.segs && seen.segs[m];
        const marked = parts.map(function (c, k) {
          if (c !== "on" || (was && was[k] === "on") || !seen) return c;
          return 'on fresh" style="--i:' + (fresh++);
        });
        let next = "";
        for (let k = 1; k <= 3 && !next; k++) if (s.lessons.indexOf(m + "-l" + k) < 0) next = '<a class="meter-next" href="' + url + "#" + m + "-l" + k + '">Next: Lesson ' + k + "</a>";
        if (!next && !s.demo) next = '<a class="meter-next" href="' + url + '#demo">Next: Activity</a>';
        if (!next && !failed && s.quiz < PASS) next = '<a class="meter-next" href="' + url + '#quiz">Next: Quiz</a>';
        const quiz = s.quiz >= PASS ? '<span class="meter-next">Quiz ' + s.quiz + " of 5. Badge earned</span>"
          : failed ? '<a class="flag" href="' + url + '#quiz">Quiz ' + s.quiz + " of 5, need " + PASS + ". Retake</a>" : "";
        return '<li class="' + m + '" style="--c:var(--' + m + ')"><a class="meter-name" href="' + url + '"><span class="sw" aria-hidden="true"></span>' +
          (i + 1) + ". " + MODULES[m].title + "</a>" +
          '<div class="seg" role="img" aria-label="Module ' + (i + 1) + ": " + n + ' of 5 steps done">' +
          marked.map(function (c) { return '<span class="' + c + '"></span>'; }).join("") + "</div>" +
          '<p class="meter-fig"><b>' + n + " of 5</b> steps, " + moduleXP(p, m) + " XP" + next + quiz + "</p></li>";
      }).join("");
    });
    if (seen) {
      setAll("[data-xp-delta]", function (el) {
        const d = xp - (seen.xp || 0);
        el.hidden = !(seen.at && d > 0) || preview !== null;
        el.innerHTML = '<span aria-hidden="true" data-count>+' + d + ' XP since your last visit</span><span class="sr-only">+' + d + " XP since your last visit</span>";
      });
      setAll("[data-xp-delta]", function (el) {
        const d = xp - (seen.xp || 0);
        if (el.hidden || REDUCED || d <= 0) return;
        const t0 = performance.now();
        (function frame(now) {
          const t = Math.min(1, (now - t0 - 300) / 600);
          const c = el.querySelector("[data-count]");
          if (t > 0 && c) c.textContent = "+" + Math.round(d * (1 - Math.pow(1 - t, 3))) + " XP since your last visit";
          if (t < 1) requestAnimationFrame(frame);
        })(t0);
      });
    }
    const stepsDone = IDS.reduce(function (t, m) { return t + moduleSteps(p, m); }, 0);
    setAll("[data-steps]", function (el) { el.textContent = stepsDone; });
    setAll("[data-steps-max]", function (el) { el.textContent = STEPS * IDS.length; });
    setAll("[data-xp-left]", function (el) { el.textContent = lv.next ? (lv.next - xp) + " XP to Level " + (lv.num + 1) : "Top level reached"; });

    setAll("[data-overall-bar]", function (el) { el.style.setProperty("--p", pct + "%"); });
    setAll("[data-overall-pct]", function (el) { el.textContent = pct + "%"; });
    setAll("[data-overall-progress]", function (el) { el.setAttribute("aria-valuenow", pct); });
    setAll("[data-xp]", function (el) { el.textContent = xp; });
    setAll("[data-xp-max]", function (el) { el.textContent = MAX_XP; });
    setAll("[data-level-num]", function (el) { el.textContent = lv.num; });
    setAll("[data-level-name]", function (el) { el.textContent = lv.name; });
    setAll("[data-xp-next]", function (el) {
      el.textContent = lv.next ? (xp - lv.min) + " of " + (lv.next - lv.min) + " XP toward Level " + (lv.num + 1) + ", " + LEVELS[lv.num].name : "You reached the top level.";
    });
    setAll("[data-xp-bar]", function (el) { el.style.setProperty("--p", lv.pct + "%"); });
    setAll("[data-xp-progress]", function (el) { el.setAttribute("aria-valuenow", lv.pct); });
    setAll("[data-empty]", function (el) { el.hidden = xp > 0; });
    document.documentElement.classList.toggle("is-new", xp === 0);
    document.documentElement.classList.toggle("has-progress", xp > 0);
    setAll("[data-backup-out]", function (el) { try { el.value = exportCode(p); } catch (e) { el.value = ""; } });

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
    // "Continue where you left off"
    const nx = nextStep(p);
    // Home course list: only the module you are on gets the filled button
    setAll("[data-module-btn]", function (el) {
      const m = el.getAttribute("data-module-btn"), k = IDS.indexOf(m) + 1;
      const n = moduleSteps(p, m);
      el.textContent = (n === 0 ? "Start" : n >= STEPS ? "Review" : "Continue") + " Module " + k;
      el.classList.toggle("secondary", !nx || nx.m !== m);
    });
    setAll("[data-continue]", function (el) {
      if (xp === 0) { el.textContent = "Start Module 1"; el.href = "module1.html"; }
      else if (nx) { el.textContent = "Continue: Module " + nx.n + ", " + nx.label; el.href = MODULES[nx.m].url + "#" + nx.hash; }
      else { el.textContent = "Get your certificate"; el.href = "progress.html#cert-h"; }
    });

    const nowEarned = BADGES.filter(function (b) { return hasBadge(p, b.id); }).map(function (b) { return b.id; });
    setAll("[data-badges]", function (shelf) {
      // Before any progress, the home page shows every badge in full colour as a preview of what you can earn
      const preview = shelf.hasAttribute("data-preview") && xp === 0;
      const was = !shownBadges && seen && seen.at && seen.badges;   // dashboard: badges shown at the last visit
      shelf.innerHTML = BADGES.map(function (b) {
        const earned = hasBadge(p, b.id);
        const isNew = earned && ((shownBadges && shownBadges.indexOf(b.id) < 0) || (was && was.indexOf(b.id) < 0));
        const date = p.earned[b.id] ? "Earned " + fmtDate(p.earned[b.id]) : "Earned";
        return '<div class="badge ' + (earned ? "earned" : "locked") + (isNew ? " pop" : "") + '">' +
          badgeSVG(b, 88, !earned && !preview) +
          '<div class="name">' + b.name + "</div>" +
          '<div class="how">' + (earned ? date : b.how) + "</div></div>";
      }).join("");
    });
    shownBadges = nowEarned;
    if (seen) saveSeen(p, xp, nowEarned);
    setAll("[data-badge-count]", function (el) { el.textContent = nowEarned.length + " of " + BADGES.length + " earned"; });
    setAll("[data-badge-n]", function (el) { el.textContent = nowEarned.length; });
    setAll("[data-mod-badges]", function (el) { el.textContent = IDS.filter(function (m) { return p[m].quiz >= PASS; }).length; });
    setAll("[data-cert-state]", function (el) { el.textContent = hasBadge(p, "all") ? "Certificate unlocked" : "Certificate locked"; });

    const table = document.querySelector("[data-progress-table]");
    if (table) {
      table.innerHTML = IDS.map(function (m, i) {
        const s = p[m];
        return "<tr><th scope=\"row\"><a href=\"" + MODULES[m].url + "\">" + (i + 1) + ". " + MODULES[m].title + "</a></th>" +
          '<td data-label="Lessons">' + s.lessons.length + " of 3</td><td data-label=\"Activity\">" + (s.demo ? "Done" : "Not yet") + "</td>" +
          '<td data-label="Best quiz">' + (s.quiz || s.tried ? s.quiz + " of 5" : "Not taken") + '</td><td class="num" data-label="XP">' + moduleXP(p, m) + "</td></tr>";
      }).join("");
    }

    // Certificate: unlocked when all 15 steps are done
    const cert = document.querySelector("[data-cert]");
    if (cert) {
      const unlocked = hasBadge(p, "all");
      cert.classList.toggle("locked", !unlocked);
      const lockMsg = cert.querySelector("[data-cert-locked]");
      const form = cert.querySelector("[data-cert-form]");
      if (lockMsg) lockMsg.hidden = unlocked;
      if (form) form.hidden = !unlocked;
      // Locked: a faded preview of the certificate shows what you are working toward
      const out = cert.querySelector("[data-cert-output]");
      // The three module badge patches stand at the top of the certificate
      const patches = cert.querySelector("[data-cert-patches]");
      if (patches && !patches.firstChild) {
        patches.innerHTML = BADGES.filter(function (b) { return MODULES[b.id]; }).map(function (b) { return badgeSVG(b, 56); }).join("");
      }
      if (out) {
        const printBtn = out.querySelector("[data-cert-print]");
        if (!unlocked) {
          out.hidden = false; out.removeAttribute("data-made"); out.setAttribute("aria-hidden", "true");
          out.querySelector("[data-cert-name]").textContent = "Your name";
          out.querySelector("[data-cert-date]").textContent = "the day you finish";
          out.querySelector("[data-cert-xp]").textContent = MAX_XP;
          if (printBtn) printBtn.hidden = true;
        } else {
          out.removeAttribute("aria-hidden");
          if (printBtn) printBtn.hidden = false;
          if (!out.hasAttribute("data-made")) out.hidden = true;
        }
      }
    }

    // Module page: step list, mark buttons, module XP, best score
    const mod = document.body.getAttribute("data-module");
    if (mod && p[mod]) {
      const s = p[mod];
      const before = shownSteps, now = {};
      setAll("[data-step]", function (li) {
        const id = li.getAttribute("data-step");
        const done = id === "demo" ? s.demo : id === "quiz" ? s.quiz >= PASS : s.lessons.indexOf(id) > -1;
        now[id] = done;
        li.classList.toggle("done", done);
        li.classList.toggle("just-done", !!(done && before && !before[id]));
        const dot = li.querySelector(".dot");
        if (dot) { dot.innerHTML = done ? CHECK : ""; dot.setAttribute("aria-hidden", "true"); }
        const a = li.querySelector("a");
        if (a) {
          let sr = a.querySelector(".sr-only");
          if (!sr) { sr = document.createElement("span"); sr.className = "sr-only"; a.appendChild(sr); }
          sr.textContent = done ? " (completed)" : "";
        }
      });
      setAll("[data-mark]", function (btn) {
        const id = btn.getAttribute("data-mark");
        const done = s.lessons.indexOf(id) > -1;
        btn.classList.toggle("done", done);
        btn.classList.toggle("just-done", !!(done && before && !before[id]));
        btn.innerHTML = done ? ICO_DONE + "<span>Lesson complete</span>" : ICO_TODO + "<span>Mark lesson complete (+" + XP.lesson + " XP)</span>";
        if (done) btn.setAttribute("aria-disabled", "true"); else btn.removeAttribute("aria-disabled");
        const row = btn.parentNode;
        const undo = row.querySelector("[data-unmark]"), next = row.querySelector(".next-link");
        if (undo) undo.hidden = !done;
        if (next) next.hidden = !done;
      });
      shownSteps = now;
      setAll("[data-module-xp]", function (el) { el.textContent = moduleXP(p, mod); });
      const best = document.querySelector("[data-best-score]");
      if (best) best.textContent = s.quiz || s.tried ? "Your best score: " + s.quiz + " of 5" : "";
    }
    // Let the guide (guide.js) know progress may have changed, so it can point to the next step
    try { document.dispatchEvent(new CustomEvent("np:progress")); } catch (e) {}
  }

  /* ---------- quiz ---------- */
  function scoreRing(score, total, pass) {
    const r = 26, c = 2 * Math.PI * r, off = c * (1 - score / total);
    const col = pass ? "#0d7680" : "#990f3d";
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="' + r + '" fill="#fff" stroke="' + (pass ? "#d6ecee" : "#f6d3de") + '" stroke-width="7"/>' +
      '<circle class="ring-fill" data-c="' + c.toFixed(2) + '" cx="32" cy="32" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' +
      c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 32 32)"' + (score === 0 ? ' stroke-opacity="0"' : "") + "/>" +
      '<text x="32" y="38" text-anchor="middle" font-size="17" font-weight="600" fill="#1a1817">' + score + "/" + total + "</text></svg>";
  }
  function shuffled(n) {
    const order = [];
    for (let i = 0; i < n; i++) order.push(i);
    for (let i = n - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); const t = order[i]; order[i] = order[k]; order[k] = t; }
    return order;
  }
  // Each module has a pool of about 10 questions. An attempt asks 5: the first attempt in a visit asks
  // the core 5 (the first five in the pool), and every retake draws a new mix with at least one question
  // from each lesson, leaving out the last attempt's questions where it can. Ruling out answers you got
  // wrong last time doesn't work when the next attempt asks different questions.
  function initQuiz(m, pool) {
    const form = document.querySelector("form.quiz");
    if (!form) return;
    const QN = Math.min(5, pool.length);
    const memo = { n: 0, prev: [] };
    const sKey = "neuralpath-quiz-" + m;
    // The tab's session storage keeps the count across reloads; the in-memory copy is only for browsers that
    // block storage. If storage works and the record is gone (cleared), the next attempt starts fresh.
    function readTries() {
      try {
        const raw = sessionStorage.getItem(sKey);
        if (raw === null) return memo.saved ? { n: 0, prev: [] } : memo;
        const v = JSON.parse(raw);
        if (v && typeof v.n === "number" && Array.isArray(v.prev)) return v;
        return { n: 0, prev: [] };
      } catch (e) { return memo; }
    }
    function saveTries(v) { memo.n = v.n; memo.prev = v.prev; try { sessionStorage.setItem(sKey, JSON.stringify(v)); memo.saved = true; } catch (e) { memo.saved = false; } }
    function draw(prev) {
      const all = shuffled(pool.length);
      const fresh = function (i) { return prev.indexOf(i) < 0; };
      const byFresh = function (a, b) { return (fresh(a) ? 0 : 1) - (fresh(b) ? 0 : 1); };
      const pick = [];
      [1, 2, 3].forEach(function (L) {
        const c = all.filter(function (i) { return Number(pool[i].lesson) === L; }).sort(byFresh);
        if (c.length && pick.length < QN) pick.push(c[0]);
      });
      all.filter(function (i) { return pick.indexOf(i) < 0; }).sort(byFresh).forEach(function (i) { if (pick.length < QN) pick.push(i); });
      // Lesson order, so the quiz walks through the module the way the lessons do
      return pick.sort(function (a, b) { return Number(pool[a].lesson) - Number(pool[b].lesson); });
    }
    let ids = [], questions = [];
    // Tally timers, so a retake mid-reveal stops the sounds and marks of the old attempt
    let timers = [];
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    // Options are shuffled on every attempt; each input keeps its original index as its value
    function build() {
      const t = readTries();
      ids = t.n === 0 ? pool.slice(0, QN).map(function (q, i) { return i; }) : draw(t.prev);
      questions = ids.map(function (i) { return pool[i]; });
      form.classList.remove("graded");
      form.innerHTML = questions.map(function (q, i) {
        return '<fieldset data-q="' + i + '" data-id="' + ids[i] + '"><legend>' + (i + 1) + ". " + q.q + "</legend>" +
          shuffled(q.options.length).map(function (j) {
            return '<label><input type="radio" name="q' + i + '" value="' + j + '" required><span>' + q.options[j] +
              '</span><span class="mark"></span></label>';
          }).join("") + '<p class="explain" hidden></p></fieldset>';
      }).join("") +
        '<div class="quiz-actions"><span class="quiz-count">Answered 0 of ' + questions.length + "</span>" +
        '<button class="btn" type="submit">Check my answers</button>' +
        '<button class="btn secondary" type="button" data-retake hidden>Retake quiz</button></div>' +
        '<div class="quiz-result"></div><p class="best-score" data-best-score></p>';
    }
    build();
    function answered() { return form.querySelectorAll("input:checked").length; }
    form.addEventListener("change", function () {
      form.querySelector(".quiz-count").textContent = "Answered " + answered() + " of " + questions.length;
    });
    form.addEventListener("click", function (e) {
      if (!e.target.closest("[data-retake]")) return;
      clearTimers();
      build(); render();
      form.querySelector("fieldset").scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
      const first = form.querySelector("input"); if (first) first.focus({ preventScroll: true });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      // One grade per attempt: changing answers after seeing the marks needs a retake (new shuffle)
      if (form.classList.contains("graded")) return;
      clearTimers();
      let score = 0;
      const marks = questions.map(function (q, i) {
        const pick = form.querySelector('[data-q="' + i + '"] input:checked');
        const ok = !!pick && Number(pick.value) === q.answer;
        if (ok) score++;
        return { ok: ok, pick: pick ? Number(pick.value) : -1 };
      });
      const passed = score >= PASS;
      const kept = load()[m].quiz >= PASS;   // passed before: the badge and best score are safe whatever this attempt scores
      const t = readTries(); saveTries({ n: t.n + 1, prev: ids.slice() });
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
          if (j === q.answer && (ok || passed)) { lab.classList.add("is-answer"); lab.querySelector(".mark").innerHTML = CHECK + '<span class="sr-only"> (correct answer)</span>'; }
          else if (marks[i].pick === j) { lab.classList.add("picked-wrong"); lab.querySelector(".mark").innerHTML = CROSS + '<span class="sr-only"> (your answer, incorrect)</span>'; }
        });
        const ex = fs.querySelector(".explain");
        ex.hidden = false;
        const ln = Number(q.lesson);
        if (!ok && !passed && ln >= 1 && ln <= 3) {
          ex.textContent = "Not quite. " + (q.hint ? "Hint: " + q.hint + " " : "");
          const back = document.createElement("a");
          back.href = "#" + m + "-l" + ln; back.textContent = "Reread Lesson " + ln;
          ex.appendChild(back);
          ex.appendChild(document.createTextNode(", then retake the quiz."));
        } else {
          ex.textContent = ok ? "Correct. " + q.why : passed ? "Not quite. " + q.why : "Not quite. Reread the lesson this question comes from, then retake the quiz.";
        }
      });
      const result = form.querySelector(".quiz-result");
      const near = !passed && score === PASS - 1;
      result.innerHTML = scoreRing(score, questions.length, passed) + '<div><p class="quiz-msg" tabindex="-1"><strong>You scored ' + score + " out of " + questions.length + ".</strong> " +
        (kept ? (passed ? "You passed again. Your badge and best score are saved." : "Your badge and best score are still saved. Check the questions marked wrong; each retake asks a new mix of questions.")
          : passed ? "You passed and earned the badge." : near ? "One more right answer earns the badge. Each retake asks a new mix of questions."
          : "You need " + PASS + " right to earn the badge. Check the questions marked wrong, reread those lessons, then retake the quiz.") +
        '</p><ol class="tally" aria-hidden="true">' + marks.map(function () { return "<li></li>"; }).join("") + "</ol></div>";
      // The tally lights up one answer at a time: each right answer plays the next note of the module tune
      // and fills the ring one step, so 5 out of 5 plays the whole tune. (With reduced motion the dots
      // still light up in turn, without movement, so the sounds keep their rhythm.)
      const pips = result.querySelectorAll(".tally li");
      const ring = result.querySelector(".ring-fill");
      const circ = ring ? Number(ring.getAttribute("data-c")) : 0;
      const gap = 150;
      let hits = 0;
      if (ring) { ring.style.strokeDashoffset = circ; ring.removeAttribute("stroke-opacity"); }
      marks.forEach(function (mk, i) {
        timers.push(setTimeout(function () {
          pips[i].className = mk.ok ? "hit" : "miss";
          if (mk.ok) { hits++; sfx("pip", { n: hits }); if (ring) ring.style.strokeDashoffset = (circ * (1 - hits / marks.length)).toFixed(1); }
          else sfx("miss");
        }, 250 + i * gap));
      });
      const settle = 250 + marks.length * gap + 120;
      if (ring && score === 0) timers.push(setTimeout(function () { ring.setAttribute("stroke-opacity", "0"); }, settle));
      result.style.setProperty("--ring-delay", settle + "ms");
      result.classList.toggle("pass", passed);
      result.classList.toggle("fail", !passed);
      form.classList.add("graded");
      form.querySelectorAll("fieldset").forEach(function (f) { f.disabled = true; });
      // Retake takes the place of the Check button, so it waits for the tally (a double-click can't hit it)
      const retakeBtn = form.querySelector("[data-retake]");
      retakeBtn.hidden = false; retakeBtn.disabled = true;
      timers.push(setTimeout(function () { retakeBtn.disabled = false; }, settle + (passed ? 700 : 0)));
      result.querySelector(".quiz-msg").focus({ preventScroll: true });
      result.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" });
      // A pass finishes a step (the badge dialog waits for the ring to settle); a fail stays quiet,
      // because the tally already said which answers were wrong
      const firstPass = passed && load()[m].quiz < PASS;
      update(function (p) { p[m].quiz = Math.max(p[m].quiz, score); p[m].tried = true; },
        firstPass ? { name: "step", n: moduleSteps(load(), m) + 1 } : passed ? "complete" : false, settle + (passed ? 650 : 0));
      const retake = form.querySelector("[data-retake]");
      retake.className = passed ? "btn secondary" : "btn";
    });
    render();
  }

  /* ---------- public API for module pages ---------- */
  window.NP = {
    PASS: PASS,
    toast: toast,
    sfx: sfx,
    sparks: sparks,
    // delay (ms, optional): the activity is saved at once, and only the celebration waits
    completeDemo: function (m, delay) {
      const now = load();
      if (now[m].demo) return;
      update(function (p) { p[m].demo = true; }, { name: "step", n: moduleSteps(now, m) + 1 }, delay || 0);
    },
    answer: answer,
    initQuiz: initQuiz,
    // Read-only helpers for the guide: saved progress, the next unfinished step, steps done in a module
    modules: MODULES,
    progress: function () { return load(); },
    next: function () { return nextStep(load()); },
    stepsDone: function (m) { return moduleSteps(load(), m); },
    overall: function () { return overall(load()); }
  };

  /* ---------- wiring ---------- */
  function wire() {
    // Mobile menu: icon toggle, closes on Escape, outside click, or picking a link
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.querySelector(".site-nav");
    // If the full navigation does not fit in the header (larger text, text spacing, zoom), use the menu button instead
    const hw = document.querySelector(".site-header .wrap"), hul = nav && nav.querySelector("ul");
    if (hw && "ResizeObserver" in window) {
      const root = document.documentElement;
      const over = function () { return hw.scrollWidth > hw.clientWidth + 1; };
      const fit = function () {
        root.classList.remove("nav-tight", "tools-tight", "logo-tight");
        if (window.innerWidth > 1190 && over()) root.classList.add("nav-tight");
        // Still too wide (large text on a small screen): the compact level chip and an icon-only menu button,
        // and as a last step the brand word goes (it is still read out as the home link's name)
        if (over()) root.classList.add("tools-tight");
        if (over()) root.classList.add("logo-tight");
      };
      const ro = new ResizeObserver(fit);
      ro.observe(hw); if (hul) ro.observe(hul);
      const tools = hw.querySelector(".header-tools"); if (tools) ro.observe(tools);   // text size changed while open
      fit();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    }
    if (toggle && nav) {
      toggle.innerHTML = MENU_ICONS + '<span class="label">Menu</span>';
      const label = toggle.querySelector(".label");
      const setOpen = function (open, focusFirst) {
        if (open !== nav.classList.contains("open")) sfx(open ? "open" : "close");
        nav.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        label.textContent = open ? "Close" : "Menu";
        if (open && focusFirst) { const first = nav.querySelector("a"); if (first) first.focus({ preventScroll: true }); }   // the menu is in the sticky header: no need to move the page
      };
      toggle.addEventListener("click", function () { setOpen(!nav.classList.contains("open"), true); });
      nav.addEventListener("focusout", function (e) {
        if (nav.classList.contains("open") && e.relatedTarget && !nav.contains(e.relatedTarget) && e.relatedTarget !== toggle) setOpen(false);
      });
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
        a.className = "btn next-link"; a.href = "#" + nextEl.id; a.hidden = true;
        a.textContent = "Next: " + (h ? h.childNodes[0].textContent.trim() : "the next section");   // without the "50 XP" tag
        row.appendChild(a);
      }
      // Lesson XP is earned, not self-reported: the lesson's check questions (or the
      // Module 1 sorter) must be answered correctly before the lesson can be marked complete.
      // If the student tries too early, the hint appears right above the activity still to do,
      // the page scrolls there and the activity flashes, so the reason is in view.
      const hint = document.createElement("p");
      hint.className = "mark-hint"; hint.hidden = true;
      hint.id = "hint-" + btn.getAttribute("data-mark");
      row.appendChild(hint);
      const gates = article ? Array.prototype.slice.call(article.querySelectorAll(".check, #sorter-box, #spot")) : [];
      let described = null;
      // Marking swaps in Undo under the pointer, so the second click of a double-click is ignored
      const tooSoon = function (e) { return !!e && e.detail > 1; };
      const clearHint = function () {
        hint.textContent = ""; hint.hidden = true; if (hint.parentNode !== row) row.appendChild(hint);
        if (described) { described.removeAttribute("aria-describedby"); described = null; }
      };
      btn.addEventListener("click", function (e) {
        const id = btn.getAttribute("data-mark");
        if (load()[mod].lessons.indexOf(id) > -1) return;
        const gate = gates.filter(function (g) { return !g.hasAttribute("data-passed"); })[0];
        if (gate) {
          hint.textContent = gate.id === "sorter-box" ? "First sort every example correctly in Check yourself, then mark the lesson complete."
            : gate.id === "spot" ? "First find all 3 planted mistakes in Spot the hallucination, then mark the lesson complete."
            : "First answer both Check yourself questions correctly, then mark the lesson complete.";
          hint.hidden = false;
          gate.parentNode.insertBefore(hint, gate);
          hint.scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
          gate.classList.remove("flash"); void gate.offsetWidth; gate.classList.add("flash");
          const open = Array.prototype.filter.call(gate.querySelectorAll(".scenario"), function (sc) { return !sc.querySelector(".right"); })[0];
          const target = (open || gate).querySelector("button");
          if (described) described.removeAttribute("aria-describedby");
          if (target) { target.setAttribute("aria-describedby", hint.id); described = target; target.focus({ preventScroll: true }); }
          else announce(hint.textContent);
          syncLock();
          return;
        }
        if (tooSoon(e)) return;
        clearHint();
        update(function (p) { p[mod].lessons.push(id); }, { name: "step", n: moduleSteps(load(), mod) + 1 });
      });
      // Until its activities are passed, the button looks locked (dashed, muted) and says so to screen
      // readers, but it still answers a click with the hint above
      // A finished lesson's button stays aria-disabled too (it reads "Lesson complete" and does nothing)
      const syncLock = function () {
        const done = load()[mod].lessons.indexOf(btn.getAttribute("data-mark")) > -1;
        const locked = !done && gates.some(function (g) { return !g.hasAttribute("data-passed"); });
        btn.classList.toggle("is-locked", locked);
        if (locked || done) btn.setAttribute("aria-disabled", "true"); else btn.removeAttribute("aria-disabled");
      };
      if (gates.length) {
        syncLock();
        document.addEventListener("np:check-passed", function (e) { if (gates.indexOf(e.detail) > -1) { clearHint(); setTimeout(syncLock, 0); } });
        document.addEventListener("np:progress", syncLock);
        document.addEventListener("np:check-unpassed", function (e) { if (gates.indexOf(e.detail) > -1) syncLock(); });
      }
      undo.addEventListener("click", function (e) {
        if (tooSoon(e)) return;
        const id = btn.getAttribute("data-mark");
        update(function (p) { const l = p[mod].lessons, i = l.indexOf(id); if (i > -1) l.splice(i, 1); });
        btn.focus();
      });
    });

    document.querySelectorAll(".steps ol").forEach(function (ol) {
      const edge = function () { ol.classList.toggle("at-end", ol.scrollLeft + ol.clientWidth >= ol.scrollWidth - 4); };
      ol.addEventListener("scroll", edge, { passive: true }); window.addEventListener("resize", edge); edge();
    });
    // Keyboard focus inside a sideways-scrolling row (the step strip, the glossary filters, the About contents,
    // the tool cards) brings the focused item fully into view, clear of the strip's faded right edge.
    document.addEventListener("focusin", function (e) {
      const el = e.target;
      if (!el || !el.getBoundingClientRect || el === document.body) return;
      let row = el.parentElement;
      while (row && row !== document.body) {
        if (row.scrollWidth > row.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(row).overflowX)) break;
        row = row.parentElement;
      }
      if (!row || row === document.body) return;
      const r = row.getBoundingClientRect(), a = el.getBoundingClientRect();
      const fade = row.matches(".steps ol") && !row.classList.contains("at-end") ? row.clientWidth * 0.18 : 0;
      const left = r.left + 8, right = r.right - fade - 8;
      let dx = 0;
      if (a.left < left || a.width > right - left) dx = a.left - left;
      else if (a.right > right) dx = a.right - right;
      if (Math.abs(dx) < 1) return;
      if (row.scrollBy) row.scrollBy({ left: dx, behavior: REDUCED ? "auto" : "smooth" }); else row.scrollLeft += dx;
    });
    // Highlight the lesson you are reading in the step list
    const stepLinks = Array.prototype.slice.call(document.querySelectorAll(".steps a[href^='#'], .doc-toc a[href^='#']"));
    if (stepLinks.length && "IntersectionObserver" in window) {
      const byId = {};
      stepLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
      // "On this page" list: the item you clicked stays highlighted while the page scrolls to it
      let tocLock = 0;
      stepLinks.forEach(function (a) {
        if (!a.closest(".doc-toc")) return;
        a.addEventListener("click", function () {
          tocLock = Date.now() + 1500;
          stepLinks.forEach(function (x) { x.removeAttribute("aria-current"); });
          a.setAttribute("aria-current", "true");
        });
      });
      const io = new IntersectionObserver(function (entries) {
        if (Date.now() < tocLock) return;
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          stepLinks.forEach(function (a) { a.removeAttribute("aria-current"); });
          const a = byId[en.target.id];
          if (!a) return;
          a.setAttribute("aria-current", a.closest(".doc-toc") ? "true" : "step");
          const ol = a.closest("ol");
          if (ol && ol.scrollWidth > ol.clientWidth) {
            const x = ol.scrollLeft + a.getBoundingClientRect().left - ol.getBoundingClientRect().left - (ol.clientWidth - a.offsetWidth) / 2;
            if (ol.scrollTo) ol.scrollTo({ left: Math.max(0, x), behavior: REDUCED ? "auto" : "smooth" }); else ol.scrollLeft = x;
          }
        });
      }, { rootMargin: "-35% 0px -60% 0px" });
      Object.keys(byId).forEach(function (id) { const el = document.getElementById(id); if (el) io.observe(el); });
    }

    // In-page links that would travel more than three screens jump instead of gliding
    document.addEventListener("click", function (e) {
      const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a || a.getAttribute("href").length < 2) return;
      let t = null;
      try { t = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1))); } catch (err) { t = null; }
      if (!t) return;
      if (Math.abs(t.getBoundingClientRect().top) > window.innerHeight * 3) {
        const r = document.documentElement;
        r.classList.add("np-gliding");
        setTimeout(function () { r.classList.remove("np-gliding"); }, 300);
      }
    }, true);

    // Dashboard: show what a finished course looks like, without saving anything
    const demoBtn = document.querySelector("[data-demo]");
    if (demoBtn) {
      const bar = demoBtn.closest("[data-demo-bar]"), text = bar && bar.querySelector("[data-demo-text]");
      const own = text ? text.textContent : "";
      const sample = function () {
        const m = function (id, q) { return { lessons: [id + "-l1", id + "-l2", id + "-l3"], demo: true, quiz: q, tried: true }; };
        return JSON.stringify({ earned: {}, m1: m("m1", 5), m2: m("m2", 5), m3: m("m3", 5) });
      };
      demoBtn.addEventListener("click", function () {
        const on = preview === null;
        preview = on ? sample() : null;
        document.body.classList.toggle("demo-on", on);
        demoBtn.textContent = on ? "Back to my progress" : "See a finished example";
        demoBtn.setAttribute("aria-pressed", on ? "true" : "false");
        if (text) text.textContent = on ? "This is an example of a finished course. It is not your progress, and nothing here is saved." : own;
        shownBadges = null;
        render();
      });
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
        else if (confirm("Reset all your lessons, quiz scores, XP, and badges? This can’t be undone.")) doReset();
      });
      if (dlg) {
        dlg.addEventListener("close", function () {
          if (dlg.returnValue === "reset") {
            doReset();
            const h = document.querySelector("main h1");
            if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
          } else reset.focus();
        });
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
          say("That code didn’t work. Copy the whole code, starting with NP2-, and try again.", false);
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
        const input = certForm.querySelector("input");
        const name = input.value.trim();
        const msg = certForm.querySelector(".cert-msg");
        input.setAttribute("aria-invalid", name ? "false" : "true");
        if (!name) { msg.textContent = "Type your name first."; input.value = ""; input.focus(); return; }
        msg.textContent = "";
        const out = document.querySelector("[data-cert-output]");
        out.querySelector("[data-cert-name]").textContent = name;
        out.querySelector("[data-cert-date]").textContent =
          new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
        out.querySelector("[data-cert-xp]").textContent = totalXP(load());
        out.hidden = false; out.setAttribute("data-made", ""); out.setAttribute("tabindex", "-1");
        sfx("complete");
        out.focus({ preventScroll: true });
        out.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      });
      const printBtn = document.querySelector("[data-cert-print]");
      if (printBtn) {
        printBtn.addEventListener("click", function () {
          document.body.classList.add("print-cert");
          window.print();
          // The page goes back to normal at the next tap or key press after printing
          setTimeout(function () {
            const clear = function () { document.body.classList.remove("print-cert"); };
            document.addEventListener("pointerdown", clear, { once: true });
            document.addEventListener("keydown", clear, { once: true });
          }, 0);
        });
      }
    }

    // Sound toggle in the header (saved in this browser; hidden if sounds can't load)
    setAll("[data-sound-toggle]", function (btn) {
      if (!window.NPSound) { btn.hidden = true; return; }
      const show = function () {
        const on = window.NPSound.enabled();
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.title = on ? "Sound is on (press to mute everything)" : "Sound is off";
      };
      show();
      btn.addEventListener("click", function () {
        const hadMusic = window.NPSound.music && window.NPSound.music.enabled();
        if (window.NPSound.toggle()) sfx("correct", { n: 1 });
        else if (hadMusic) toast("<div>Sound and music are off.</div>", "", "music");
      });
      window.addEventListener("npsoundchange", show);
    });
    // Sound effects start on. The first time a visitor taps or presses something (and hears a sound),
    // say so once, with a Mute button, so nobody is surprised in a quiet classroom.
    (function soundTip() {
      if (!window.NPSound || !window.NPSound.enabled() || !document.querySelector("[data-sound-toggle]")) return;
      try { if (localStorage.getItem("neuralpath-sound") !== null) return; } catch (e) { return; }
      function stop() { document.removeEventListener("pointerdown", first, true); document.removeEventListener("keydown", first, true); }
      function first(e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        stop();
        if (e.target.closest && e.target.closest("[data-sound-toggle]")) return;   // already found the switch
        let waited = 0;
        (function later() {
          // Wait for any XP or badge message to finish first: a phone shows only one at a time
          if (document.querySelector(".toast-stack .toast:not(.out)") && waited < 12) { waited++; setTimeout(later, 1000); return; }
          let stored = false;
          try { stored = localStorage.getItem("neuralpath-sound") !== null; localStorage.setItem("neuralpath-sound", window.NPSound.enabled() ? "on" : "off"); } catch (err) { return; }
          if (stored || !window.NPSound.enabled()) return;
          toast('<div><strong>Sound effects are on.</strong> The speaker button at the top turns them on and off.</div><button type="button" class="toast-act">Mute</button>', "", "sound");
          const t = document.querySelector('.toast[data-key="sound"]'), b = t && t.querySelector(".toast-act");
          if (b) b.addEventListener("click", function () { window.NPSound.setEnabled(false); t.querySelector(".toast-close").click(); });
        })();
      }
      document.addEventListener("pointerdown", first, true);
      document.addEventListener("keydown", first, true);
    })();
    // Background music toggle (off until the student turns it on; the choice is saved in this browser)
    setAll("[data-music-toggle]", function (btn) {
      if (!window.NPSound || !window.NPSound.music || !(window.AudioContext || window.webkitAudioContext)) { btn.hidden = true; return; }
      const show = function () {
        const on = window.NPSound.music.enabled();
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.title = on ? "Background music is on" : "Background music is off";
      };
      show();
      btn.addEventListener("click", function () {
        window.NPSound.music.toggle(); sfx("tap");
        // The icon alone is easy to miss, so say it in words once
        toast(window.NPSound.music.enabled() ? "<div><strong>Background music on.</strong> Press the music note again to stop it.</div>"
          : "<div>Background music off.</div>", "", "music");
      });
      window.addEventListener("npmusicchange", show);
    });

    // Press feel. Every control dips while it is held down (.is-pressed, kept for at least 120 ms so even a
    // quick tap shows) and springs back when let go. With a mouse its sound plays the moment the button goes
    // down; on touch screens it plays on the tap itself, so starting a scroll on a button stays silent.
    const PRESS = ".btn, .chip-btn, .xp-pill, .nav-toggle, .sort-item button, .scenario .opts button, .class-pick button, " +
      ".predict-pick button, .filter-row button, .toast-close, .quiz label, .site-nav a, .steps li a, .letter-index a, " +
      ".doc-toc .toc a, .link-btn, .brand, .spot-item";
    // These play their own sound when clicked (right or wrong, a finished step, a dialog, a fold-out)
    const OWN = "[data-sound-toggle], [data-music-toggle], .nav-toggle, .sort-item button, .scenario .opts button, .predict-pick button, [data-guess], " +
      "[type='submit'], [data-mark], .toast-close, #trainBtn, #testBtn, #pbScore, .celebrate [data-close], .spot-item, summary";
    const inactive = function (el) { return el.disabled || el.getAttribute("aria-disabled") === "true" || el.classList.contains("off"); };
    // Which sound a control makes: picks from a set play a note for their place in the set (1st, 2nd, ...)
    function pressSound(el) {
      if (el.matches(OWN) || inactive(el)) return null;
      if (el.matches(".quiz label")) {
        const input = el.querySelector("input");
        if (!input || input.matches(":disabled")) return null;   // a graded question is locked by its fieldset
        const all = el.closest("fieldset") ? Array.prototype.slice.call(el.closest("fieldset").querySelectorAll("label")) : [el];
        return ["select", { n: all.indexOf(el) + 1 }];
      }
      if (el.matches(".filter-row button, .class-pick button")) {
        return ["select", { n: Array.prototype.indexOf.call(el.parentNode.children, el) + 1 }];
      }
      if (el.matches("button, .btn, .chip-btn, .xp-pill")) return ["tap"];
      if (el.matches("a[href]")) return ["tock"];
      return null;
    }
    let held = null, heldAt = 0, sounded = null, soundedAt = 0;
    const letGo = function (now) {
      const el = held;
      if (!el) return;
      held = null;
      const wait = now ? 0 : Math.max(0, 120 - (performance.now() - heldAt));
      setTimeout(function () { el.classList.remove("is-pressed"); }, wait);
    };
    const playFor = function (el) {
      const snd = pressSound(el);
      if (!snd) return;
      sfx(snd[0], snd[1]);
      sounded = el; soundedAt = performance.now();
    };
    document.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || !e.target.closest) return;
      lastPoint = { x: e.clientX, y: e.clientY, t: performance.now() };
      const el = e.target.closest(PRESS + ", button, a[href]");
      if (!el) return;
      if (el.matches(PRESS) && !inactive(el)) { letGo(true); held = el; heldAt = performance.now(); el.classList.add("is-pressed"); }
      sounded = null;
      if (e.pointerType === "mouse") playFor(el);
    }, true);
    document.addEventListener("pointerup", function () { letGo(false); }, true);
    document.addEventListener("pointercancel", function () { letGo(true); }, true);
    window.addEventListener("blur", function () { letGo(true); });
    document.addEventListener("touchstart", function () {}, { passive: true });   // lets iPhones show :active
    // Remember what was pressed (for the XP float). Taps and keyboard presses get their sound here.
    document.addEventListener("click", function (e) {
      if (!e.target.closest) return;
      const hit = e.target.closest("button, a, label, canvas");
      if (hit) lastHit = hit;
      const el = e.target.closest(PRESS + ", button, a[href]");
      if (!el) return;
      // Enter or Space: show the same dip a pointer press would
      if (e.detail === 0 && el.matches(PRESS) && !inactive(el) && el !== held) {
        el.classList.add("is-pressed");
        setTimeout(function () { el.classList.remove("is-pressed"); }, 120);
      }
      // A label click also clicks its radio button: one sound for the pair
      if (sounded === el && performance.now() - soundedAt < 900) return;
      playFor(el);
    }, true);
    // Fold-out sections ("How is my prompt scored?") open with two notes up and close with two notes down
    document.addEventListener("toggle", function (e) {
      if (e.target && e.target.tagName === "DETAILS") sfx(e.target.open ? "unfold" : "fold");
    }, true);
    // Sliders click softly at each notch, higher toward the top of the range
    document.addEventListener("input", function (e) {
      const r = e.target;
      if (!r || r.type !== "range") return;
      const min = Number(r.min) || 0, max = r.max === "" ? 100 : Number(r.max);
      sfx("notch", { k: (Number(r.value) - min) / ((max - min) || 1) });
    }, true);

    setAll("[data-year]", function (el) { el.textContent = new Date().getFullYear(); });
    toastStack();
    // First render: bars and meters start where they are instead of growing in
    const root = document.documentElement;
    root.classList.add("np-boot");
    render();
    root.classList.add("np-ready");
    // Back/Forward can restore this page from memory, and another tab can change progress
    window.addEventListener("pageshow", function (e) { if (e.persisted) { visitSeen = null; render(); } });
    window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) render(); });
    reveals();
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove("np-boot"); root.classList.add("np-settled"); }); });
  }

  // Blocks below the first screen rise into place once as they scroll into view. Only blocks that start
  // off screen are hidden (so nothing on the first screen ever blinks), and nothing is hidden at all if this
  // script does not run, the browser lacks IntersectionObserver, or the visitor asked for less motion.
  // Groups (.rv-kids) bring their items in one after another.
  const REVEAL_ONE = ".band-head, .earn > .sheet, .grid-2 > .sheet, .lesson-head";
  const REVEAL_KIDS = ".course, .badge-shelf, .crisp, .techniques, .kpis, .meters";
  function reveals() {
    if (REDUCED || !("IntersectionObserver" in window)) return;
    const fold = window.innerHeight;
    const io = new IntersectionObserver(function (entries) {
      let n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        const el = en.target;
        io.unobserve(el);
        el.style.setProperty("--rv-d", Math.min(n++, 4) * 70 + "ms");
        el.classList.add("rv-in");
        // once it has arrived, drop the reveal classes so the block's own hover and press styles apply again
        setTimeout(function () { el.classList.remove("rv", "rv-kids", "rv-in"); el.style.removeProperty("--rv-d"); }, 1300);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    const watch = function (sel, cls) {
      document.querySelectorAll(sel).forEach(function (el) {
        if (el.closest(".rv, .rv-kids, .site-header, .site-footer, dialog, .toast-stack")) return;
        const r = el.getBoundingClientRect();
        if (r.height === 0 || r.top < fold) return;   // hidden, or already on the first screen
        el.classList.add(cls);
        io.observe(el);
      });
    };
    watch(REVEAL_KIDS, "rv-kids");
    watch(REVEAL_ONE, "rv");
    // A block waiting to rise in sits 32px low. A link that jumps to it (or into it) would measure it there and
    // land too high once it rises, so bring it in at once, without its animation, before the jump.
    const arrive = function (el) {
      io.unobserve(el);
      el.classList.add("rv-snap", "rv-in");
      setTimeout(function () { el.classList.remove("rv", "rv-kids", "rv-in", "rv-snap"); }, 60);
    };
    const settle = function (t) {
      for (let el = t; el && el !== document.body; el = el.parentElement) {
        if (el.classList.contains("rv") || el.classList.contains("rv-kids")) arrive(el);
      }
      const top = t.getBoundingClientRect().top;
      t.querySelectorAll(".rv, .rv-kids").forEach(function (el) {
        if (el.getBoundingClientRect().top - top < window.innerHeight) arrive(el);
      });
    };
    const targetOf = function (hash) {
      try { return hash && hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch (e) { return null; }
    };
    document.addEventListener("click", function (e) {
      const a = e.target.closest && e.target.closest("a[href*='#']");
      if (!a || a.pathname !== location.pathname) return;
      const t = targetOf(a.hash);
      if (t) settle(t);
    }, true);
    window.addEventListener("hashchange", function () { const t = targetOf(location.hash); if (t) settle(t); });
    const first = targetOf(location.hash);
    if (first) {
      settle(first);
      requestAnimationFrame(function () { try { first.scrollIntoView({ block: "start", behavior: "instant" }); } catch (e) { first.scrollIntoView(true); } });
    }
    // Printing shows everything at once
    window.addEventListener("beforeprint", function () {
      document.querySelectorAll(".rv, .rv-kids").forEach(function (el) { el.classList.add("rv-in"); io.unobserve(el); });
    });
  }

  // The script sits at the end of <body>, so render right away (before first paint) to avoid layout shift
  // (the footer is the last element before the scripts, so if it exists the page above it is ready)
  if (document.querySelector(".site-footer") || document.readyState !== "loading") wire();
  else document.addEventListener("DOMContentLoaded", wire);
  // Screen readers only follow a live region that was already on the page, so make it now, empty
  if (document.body) liveLog(); else document.addEventListener("DOMContentLoaded", liveLog);
})();
