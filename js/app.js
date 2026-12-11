/* NeuralPath - shared site logic: progress, XP, levels, badges, quizzes, certificate.
   Everything is saved in this browser with localStorage, so there is no login and no server. */
(function () {
  "use strict";

  const KEY = "neuralpath-progress-v2";
  const MODULES = {
    m1: { title: "AI Fundamentals", url: "module1.html", color: "#0e7490" },
    m2: { title: "Tools & Techniques", url: "module2.html", color: "#6d28d9" },
    m3: { title: "Ethical AI Use", url: "module3.html", color: "#be185d" }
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

  const BADGES = [
    { id: "first", name: "First Step", how: "Complete your first lesson", color: "#0f766e", icon: "flag" },
    { id: "m1", name: "Model Trainer", how: "Pass the Module 1 quiz", color: "#0e7490", icon: "network" },
    { id: "m2", name: "Prompt Pro", how: "Pass the Module 2 quiz", color: "#6d28d9", icon: "chat" },
    { id: "m3", name: "Ethics Guardian", how: "Pass the Module 3 quiz", color: "#be185d", icon: "shield" },
    { id: "perfect", name: "Perfect Score", how: "Get 5 out of 5 on any quiz", color: "#b45309", icon: "target" },
    { id: "all", name: "AI Explorer", how: "Earn all 3 module badges", color: "#a16207", icon: "star" }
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

  /* ---------- original SVG art ---------- */
  const ICONS = {
    flag: '<path d="M38 30v42" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M40 32h26l-6 9 6 9H40z" fill="#fff"/>',
    network: '<g stroke="#fff" stroke-width="3"><line x1="35" y1="38" x2="50" y2="50"/><line x1="35" y1="62" x2="50" y2="50"/><line x1="50" y1="50" x2="66" y2="38"/><line x1="50" y1="50" x2="66" y2="62"/><line x1="35" y1="38" x2="35" y2="62"/></g><circle cx="35" cy="38" r="6" fill="#fff"/><circle cx="35" cy="62" r="6" fill="#fff"/><circle cx="66" cy="38" r="6" fill="#fff"/><circle cx="66" cy="62" r="6" fill="#fff"/><circle cx="50" cy="50" r="7" fill="#fde68a"/>',
    chat: '<path d="M30 34h40a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H48l-10 9v-9h-8a4 4 0 0 1-4-4V38a4 4 0 0 1 4-4z" fill="#fff"/><path d="M50 40l2.5 5.5L58 48l-5.5 2.5L50 56l-2.5-5.5L42 48l5.5-2.5z" fill="COLOR"/>',
    shield: '<path d="M50 30l18 6v12c0 12-8 20-18 24-10-4-18-12-18-24V36z" fill="#fff"/><path d="M42 51l6 6 11-12" stroke="COLOR" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    target: '<circle cx="50" cy="50" r="20" fill="#fff"/><circle cx="50" cy="50" r="13" fill="COLOR"/><circle cx="50" cy="50" r="6" fill="#fff"/>',
    star: '<path d="M50 29l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#fff"/>'
  };
  function badgeSVG(b, size, locked) {
    return '<svg viewBox="0 0 100 100" width="' + (size || 96) + '" height="' + (size || 96) + '" role="img" aria-label="' +
      b.name + " badge" + (locked ? " (locked)" : "") + '">' +
      '<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="' + b.color + '"/>' +
      '<polygon points="50,12 83,31 83,69 50,88 17,69 17,31" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>' +
      ICONS[b.icon].replace(/COLOR/g, b.color) + "</svg>";
  }
  const BOLT = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>';
  const ICO_TODO = '<svg class="ring-ico" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const ICO_DONE = '<svg class="ring-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6L15.5 6.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MENU_ICONS = '<svg class="i-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
    '<svg class="i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  function ring(pct, color, label, size) {
    const r = 42, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
    return '<svg viewBox="0 0 100 100" width="' + (size || 112) + '" height="' + (size || 112) + '" role="img" aria-label="' + label + ": " + pct + '% complete">' +
      '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="#e3e6f0" stroke-width="10"/>' +
      '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 50 50)" class="ring-arc"' +
      (pct === 0 ? ' stroke-opacity="0"' : "") + "/>" +
      '<text x="50" y="57" text-anchor="middle" font-size="21" font-weight="700" fill="#14213d">' + pct + "%</text></svg>";
  }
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
    const colors = ["#0e7490", "#6d28d9", "#be185d", "#f59e0b", "#22c55e"];
    const bits = [];
    for (let i = 0; i < 140; i++) {
      bits.push({
        x: W / 2 + (Math.random() - 0.5) * 160, y: H * 0.42,
        vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
        s: Math.random() * 7 + 5, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        c: colors[i % colors.length]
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
        ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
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
    }
    const main = earned[0];
    const others = earned.slice(1).map(function (b) { return b.name; });
    d.innerHTML =
      '<div class="burst">' + badgeSVG(main, 130) + "</div>" +
      '<p class="eyebrow">Badge unlocked</p>' +
      '<h2 id="celebrate-title">' + main.name + "</h2>" +
      "<p>" + main.how + ".</p>" +
      (others.length ? "<p><strong>Also earned:</strong> " + others.join(", ") + "</p>" : "") +
      (gained > 0 ? '<p class="xp-gain">+' + gained + " XP" + (lvUp ? " &middot; Level up: " + lvUp : "") + "</p>" : "") +
      '<div class="actions"><button type="button" class="btn" data-close>Keep learning</button>' +
      '<a class="btn secondary" href="progress.html">View dashboard</a></div>';
    d.querySelector("[data-close]").addEventListener("click", function () { d.close(); });
    if (!d.open) d.showModal();
    d.querySelector("[data-close]").focus();
    confetti();
    return true;
  }
  function celebrate(before, after) {
    const gained = totalXP(after) - totalXP(before);
    const earned = BADGES.filter(function (b) { return !hasBadge(before, b.id) && hasBadge(after, b.id); });
    const lvBefore = level(totalXP(before)), lvAfter = level(totalXP(after));
    const lvUp = lvAfter.num > lvBefore.num ? lvAfter.name : "";
    // Module badges get the big celebration; "First Step" alone just gets a toast
    const big = earned.filter(function (b) { return b.id !== "first"; });
    if (big.length && showCelebration(big.concat(earned.filter(function (b) { return b.id === "first"; })), gained, lvUp)) return;
    if (gained <= 0 && !earned.length) return;
    let msg = earned.length ? badgeSVG(earned[0], 40) : '<span class="toast-xp">' + BOLT + "</span>";
    msg += "<div>";
    if (earned.length) msg += "<strong>Badge earned: " + earned.map(function (b) { return b.name; }).join(" + ") + "!</strong><br>";
    if (gained > 0) msg += "<strong>+" + gained + " XP</strong>";
    if (lvUp) msg += " &middot; Level up! You're now a <strong>" + lvUp + "</strong>";
    msg += ' &middot; <a href="progress.html">Dashboard</a></div>';
    toast(msg);
  }
  function update(fn) {
    const before = load();
    const after = JSON.parse(JSON.stringify(before));
    fn(after);
    BADGES.forEach(function (b) {
      if (hasBadge(after, b.id) && !after.earned[b.id]) after.earned[b.id] = new Date().toISOString();
      if (!hasBadge(after, b.id)) delete after.earned[b.id];
    });
    save(after);
    celebrate(before, after);
    render();
  }

  /* ---------- rendering ---------- */
  function setAll(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  let shownBadges = null;   // badges visible at the last render, so only new ones animate

  function render() {
    const p = load();
    const pct = overall(p);
    const xp = totalXP(p);
    const lv = level(xp);

    // XP pill in the header of every page
    let pill = document.querySelector(".xp-pill");
    const headerWrap = document.querySelector(".site-header .wrap");
    if (!pill && headerWrap) {
      pill = document.createElement("a");
      pill.className = "xp-pill"; pill.href = "progress.html";
      headerWrap.appendChild(pill);
    }
    if (pill) {
      // Visible text stays inside the accessible name (WCAG 2.5.3); the extra words are for screen readers
      pill.innerHTML = BOLT + "<span>Lv " + lv.num + "</span> <span class=\"xp-num\">" + xp + " XP</span>" +
        '<span class="sr-only">, ' + lv.name + ". Open your dashboard</span>";
    }

    setAll("[data-overall-bar]", function (el) { el.style.setProperty("--p", pct + "%"); });
    setAll("[data-overall-pct]", function (el) { el.textContent = pct + "%"; });
    setAll("[data-overall-progress]", function (el) { el.setAttribute("aria-valuenow", pct); });
    setAll("[data-xp]", function (el) { el.textContent = xp; });
    setAll("[data-xp-max]", function (el) { el.textContent = MAX_XP; });
    setAll("[data-level-num]", function (el) { el.textContent = lv.num; });
    setAll("[data-level-name]", function (el) { el.textContent = lv.name; });
    setAll("[data-xp-next]", function (el) {
      el.textContent = lv.next ? (lv.next - xp) + " XP to Level " + (lv.num + 1) + " (" + LEVELS[lv.num].name + ")" : "Top level reached!";
    });
    setAll("[data-xp-bar]", function (el) { el.style.setProperty("--p", lv.pct + "%"); });
    setAll("[data-xp-progress]", function (el) { el.setAttribute("aria-valuenow", lv.pct); });
    setAll("[data-empty]", function (el) { el.hidden = xp > 0; });
    setAll("[data-backup-out]", function (el) { el.value = exportCode(p); });

    setAll("[data-module-status]", function (el) {
      const m = el.getAttribute("data-module-status");
      const n = moduleSteps(p, m);
      const passed = p[m].quiz >= PASS;
      el.textContent = passed ? "Badge earned! " + moduleXP(p, m) + " XP" : n === 0 ? "Not started" : n + " of 5 steps done";
      el.classList.toggle("is-done", passed);
    });
    setAll("[data-module-bar]", function (el) {
      el.style.setProperty("--p", Math.round(moduleSteps(p, el.getAttribute("data-module-bar")) / STEPS * 100) + "%");
    });
    setAll("[data-module-progress]", function (el) {
      el.setAttribute("aria-valuenow", Math.round(moduleSteps(p, el.getAttribute("data-module-progress")) / STEPS * 100));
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
        const date = p.earned[b.id] ? "Earned " + fmtDate(p.earned[b.id]) : "Earned!";
        return '<div class="badge ' + (earned ? "earned" : "locked") + (isNew ? " pop" : "") + '">' +
          (earned ? "" : '<span class="lock">' + LOCK + "</span>") + badgeSVG(b, 88, !earned) +
          '<div class="name">' + b.name + "</div>" +
          '<div class="how">' + (earned ? date : b.how) + "</div></div>";
      }).join("");
    });
    shownBadges = nowEarned;
    setAll("[data-badge-count]", function (el) { el.textContent = nowEarned.length + " of " + BADGES.length; });

    setAll("[data-module-rings]", function (box) {
      box.innerHTML = IDS.map(function (m, i) {
        const n = moduleSteps(p, m), mp = Math.round(n / STEPS * 100);
        return '<a class="ring-card" href="' + MODULES[m].url + '">' + ring(mp, MODULES[m].color, MODULES[m].title) +
          '<span><span class="ring-title">Module ' + (i + 1) + ": " + MODULES[m].title + "</span><br>" +
          '<span class="ring-xp">' + n + " of 5 steps &middot; " + moduleXP(p, m) + " XP</span><br>" +
          '<span class="ring-next">' + (n === 0 ? "Start" : n >= STEPS ? "Complete. Review" : "Continue") + " &rarr;</span></span></a>";
      }).join("");
    });

    const table = document.querySelector("[data-progress-table]");
    if (table) {
      table.innerHTML = IDS.map(function (m, i) {
        const s = p[m];
        return "<tr><th scope=\"row\"><a href=\"" + MODULES[m].url + "\">" + (i + 1) + ". " + MODULES[m].title + "</a></th>" +
          "<td>" + s.lessons.length + " / 3</td><td>" + (s.demo ? "Done" : "Not yet") + "</td>" +
          "<td>" + (s.quiz ? s.quiz + " / 5" : "Not taken") + "</td><td>" + moduleXP(p, m) + "</td></tr>";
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
        btn.innerHTML = done ? ICO_DONE + "<span>Completed</span>" : ICO_TODO + "<span>Mark section complete (+" + XP.lesson + " XP)</span>";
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
    const col = pass ? "#15803d" : "#d97706";
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="' + r + '" fill="#fff" stroke="#e3e6f0" stroke-width="7"/>' +
      '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' +
      c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 32 32)"' + (score === 0 ? ' stroke-opacity="0"' : "") + "/>" +
      '<text x="32" y="38" text-anchor="middle" font-size="17" font-weight="800" fill="#14213d">' + score + "/" + total + "</text></svg>";
  }
  function initQuiz(m, questions) {
    const form = document.querySelector("form.quiz");
    if (!form) return;
    form.innerHTML = questions.map(function (q, i) {
      return '<fieldset data-q="' + i + '"><legend>' + (i + 1) + ". " + q.q + "</legend>" +
        q.options.map(function (o, j) {
          return '<label><input type="radio" name="q' + i + '" value="' + j + '" required><span>' + o +
            '</span><span class="mark" aria-hidden="true"></span></label>';
        }).join("") + '<p class="explain" hidden></p></fieldset>';
    }).join("") +
      '<div class="quiz-actions"><span class="quiz-count">Answered 0 of ' + questions.length + "</span>" +
      '<button class="btn" type="submit">Check my answers</button>' +
      '<button class="btn secondary" type="reset">Try again</button></div>' +
      '<div class="quiz-result" tabindex="-1" aria-live="polite"></div><p class="best-score" data-best-score></p>';

    const count = form.querySelector(".quiz-count");
    const result = form.querySelector(".quiz-result");
    function answered() { return form.querySelectorAll("input:checked").length; }
    form.addEventListener("change", function () { count.textContent = "Answered " + answered() + " of " + questions.length; });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      let score = 0;
      questions.forEach(function (q, i) {
        const fs = form.querySelector('[data-q="' + i + '"]');
        const pick = fs.querySelector("input:checked");
        const ok = !!pick && Number(pick.value) === q.answer;
        if (ok) score++;
        fs.classList.toggle("correct", ok);
        fs.classList.toggle("incorrect", !ok);
        fs.querySelectorAll("label").forEach(function (lab, j) {
          lab.classList.remove("is-answer", "picked-wrong");
          lab.querySelector(".mark").textContent = "";
          if (j === q.answer) { lab.classList.add("is-answer"); lab.querySelector(".mark").textContent = "✓"; }
          else if (pick && Number(pick.value) === j) { lab.classList.add("picked-wrong"); lab.querySelector(".mark").textContent = "✗"; }
        });
        const ex = fs.querySelector(".explain");
        ex.hidden = false;
        ex.textContent = (ok ? "Correct. " : "Not quite. ") + q.why;
      });
      const passed = score >= PASS;
      result.innerHTML = scoreRing(score, questions.length, passed) + "<div>You scored " + score + " out of " + questions.length + ". " +
        (passed ? "You passed!" : "You need " + PASS + " to earn the badge. Review the green answers and try again.") + "</div>";
      result.classList.toggle("pass", passed);
      result.classList.toggle("fail", !passed);
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" });
      update(function (p) { p[m].quiz = Math.max(p[m].quiz, score); });
    });
    form.addEventListener("reset", function () {
      form.querySelectorAll("fieldset").forEach(function (fs) {
        fs.classList.remove("correct", "incorrect");
        fs.querySelector(".explain").hidden = true;
        fs.querySelectorAll("label").forEach(function (lab) {
          lab.classList.remove("is-answer", "picked-wrong");
          lab.querySelector(".mark").textContent = "";
        });
      });
      result.innerHTML = ""; result.classList.remove("pass", "fail");
      count.textContent = "Answered 0 of " + questions.length;
      form.querySelector("fieldset").scrollIntoView({ block: "start", behavior: REDUCED ? "auto" : "smooth" });
    });
    render();
  }

  /* ---------- public API for module pages ---------- */
  window.NP = {
    PASS: PASS,
    toast: toast,
    completeDemo: function (m) {
      if (load()[m].demo) return;
      update(function (p) { p[m].demo = true; });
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
      undo.setAttribute("aria-label", "Undo: mark this section as not complete");
      row.appendChild(undo);
      const article = btn.closest("article");
      let nextEl = article && article.nextElementSibling;
      while (nextEl && nextEl.tagName !== "ARTICLE") nextEl = nextEl.nextElementSibling;
      if (nextEl && nextEl.id) {
        const h = nextEl.querySelector("h2");
        const a = document.createElement("a");
        a.className = "next-link"; a.href = "#" + nextEl.id; a.hidden = true;
        a.textContent = "Next: " + (h ? h.textContent : "next section") + " ↓";
        row.appendChild(a);
      }
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-mark");
        if (load()[mod].lessons.indexOf(id) > -1) return;
        update(function (p) { p[mod].lessons.push(id); });
      });
      undo.addEventListener("click", function () {
        const id = btn.getAttribute("data-mark");
        update(function (p) { const l = p[mod].lessons, i = l.indexOf(id); if (i > -1) l.splice(i, 1); });
        btn.focus();
      });
    });

    // Highlight the lesson you are reading in the step list
    const stepLinks = Array.prototype.slice.call(document.querySelectorAll(".steps a[href^='#']"));
    if (stepLinks.length && "IntersectionObserver" in window) {
      const byId = {};
      stepLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          stepLinks.forEach(function (a) { a.removeAttribute("aria-current"); });
          const a = byId[en.target.id];
          if (!a) return;
          a.setAttribute("aria-current", "step");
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
        save(blank()); shownBadges = null; render(); toast("<div>Progress reset. Start fresh any time!</div>");
      };
      reset.addEventListener("click", function () {
        if (dlg && typeof dlg.showModal === "function") { dlg.returnValue = ""; dlg.showModal(); }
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
        say(gained > 0 ? "Progress loaded! You gained " + gained + " XP and now have " + totalXP(merged) + " XP."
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
        out.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      });
      const printBtn = document.querySelector("[data-cert-print]");
      if (printBtn) {
        printBtn.addEventListener("click", function () { document.body.classList.add("print-cert"); window.print(); });
        window.addEventListener("afterprint", function () { document.body.classList.remove("print-cert"); });
      }
    }

    setAll("[data-year]", function (el) { el.textContent = new Date().getFullYear(); });
    render();
  }

  // The script sits at the end of <body>, so render right away (before first paint) to avoid layout shift
  // (the footer is the last element before the scripts, so if it exists the page above it is ready)
  if (document.querySelector(".site-footer") || document.readyState !== "loading") wire();
  else document.addEventListener("DOMContentLoaded", wire);
})();
