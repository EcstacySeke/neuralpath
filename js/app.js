/* NeuralPath - shared site logic
   Progress is saved in the browser with localStorage, so no login or server is needed. */
(function () {
  "use strict";

  const KEY = "neuralpath-progress-v1";
  const MODULES = {
    m1: { title: "What Is AI?", url: "module1.html", lessons: ["m1-l1", "m1-l2", "m1-l3"] },
    m2: { title: "How AI Learns", url: "module2.html", lessons: ["m2-l1", "m2-l2", "m2-l3"] },
    m3: { title: "Using AI Responsibly", url: "module3.html", lessons: ["m3-l1", "m3-l2", "m3-l3"] }
  };
  const PASS = 4; // quiz score needed (out of 5) to earn a badge
  const STEPS_PER_MODULE = 5; // 3 lessons + demo + quiz

  const BADGES = [
    { id: "m1", name: "AI Spotter", how: "Pass the Module 1 quiz", color: "#0891b2", icon: "eye" },
    { id: "m2", name: "Model Trainer", how: "Pass the Module 2 quiz", color: "#7c3aed", icon: "brain" },
    { id: "m3", name: "Ethics Guardian", how: "Pass the Module 3 quiz", color: "#db2777", icon: "shield" },
    { id: "all", name: "AI Explorer", how: "Earn all 3 module badges", color: "#d97706", icon: "star" }
  ];

  /* ---------- storage ---------- */
  function blank() {
    const p = {};
    Object.keys(MODULES).forEach(function (m) { p[m] = { lessons: [], demo: false, quiz: 0 }; });
    return p;
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (!saved) return blank();
      const p = blank();
      Object.keys(p).forEach(function (m) { if (saved[m]) Object.assign(p[m], saved[m]); });
      return p;
    } catch (e) { return blank(); }
  }
  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: progress just won't persist */ }
  }

  function moduleSteps(p, m) {
    const s = p[m];
    return s.lessons.length + (s.demo ? 1 : 0) + (s.quiz >= PASS ? 1 : 0);
  }
  function hasBadge(p, id) {
    if (id === "all") return ["m1", "m2", "m3"].every(function (m) { return p[m].quiz >= PASS; });
    return p[id].quiz >= PASS;
  }
  function overall(p) {
    let done = 0;
    Object.keys(MODULES).forEach(function (m) { done += moduleSteps(p, m); });
    return Math.round((done / (STEPS_PER_MODULE * 3)) * 100);
  }

  /* ---------- badge art (original SVG, drawn in code) ---------- */
  const ICONS = {
    eye: '<path d="M30 50c8-12 32-12 40 0-8 12-32 12-40 0z" fill="#fff"/><circle cx="50" cy="50" r="7" fill="COLOR"/>',
    brain: '<g stroke="#fff" stroke-width="3"><line x1="35" y1="38" x2="50" y2="50"/><line x1="35" y1="62" x2="50" y2="50"/><line x1="50" y1="50" x2="66" y2="38"/><line x1="50" y1="50" x2="66" y2="62"/><line x1="35" y1="38" x2="35" y2="62"/></g><circle cx="35" cy="38" r="6" fill="#fff"/><circle cx="35" cy="62" r="6" fill="#fff"/><circle cx="66" cy="38" r="6" fill="#fff"/><circle cx="66" cy="62" r="6" fill="#fff"/><circle cx="50" cy="50" r="7" fill="#fde68a"/>',
    shield: '<path d="M50 30l18 6v12c0 12-8 20-18 24-10-4-18-12-18-24V36z" fill="#fff"/><path d="M42 51l6 6 11-12" stroke="COLOR" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    star: '<path d="M50 29l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#fff"/>'
  };
  function badgeSVG(b) {
    return '<svg viewBox="0 0 100 100" role="img" aria-label="' + b.name + ' badge">' +
      '<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="' + b.color + '"/>' +
      '<polygon points="50,12 83,31 83,69 50,88 17,69 17,31" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>' +
      ICONS[b.icon].replace(/COLOR/g, b.color) + "</svg>";
  }

  /* ---------- toast ---------- */
  function toast(html) {
    let t = document.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.innerHTML = html;
    requestAnimationFrame(function () { t.classList.add("show"); });
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove("show"); }, 4200);
  }
  function celebrate(before, after) {
    const earned = BADGES.filter(function (b) { return !hasBadge(before, b.id) && hasBadge(after, b.id); });
    if (!earned.length) return;
    toast(earned.map(badgeSVG).join("") + "<div><strong>Badge" + (earned.length > 1 ? "s" : "") + " earned: " +
      earned.map(function (b) { return b.name; }).join(" + ") + "!</strong><br>See " + (earned.length > 1 ? "them" : "it") +
      " on your <a href=\"progress.html\">progress page</a>.</div>");
  }
  function update(fn) {
    const before = load();
    const after = JSON.parse(JSON.stringify(before));
    fn(after);
    save(after);
    celebrate(before, after);
    render();
  }

  /* ---------- page rendering ---------- */
  function render() {
    const p = load();
    const pct = overall(p);

    document.querySelectorAll("[data-overall-bar]").forEach(function (el) { el.style.width = pct + "%"; });
    document.querySelectorAll("[data-overall-pct]").forEach(function (el) { el.textContent = pct + "%"; });
    document.querySelectorAll("[data-overall-progress]").forEach(function (el) { el.setAttribute("aria-valuenow", pct); });

    // Module cards on home page
    document.querySelectorAll("[data-module-status]").forEach(function (el) {
      const m = el.getAttribute("data-module-status");
      const n = moduleSteps(p, m);
      el.textContent = p[m].quiz >= PASS ? "Badge earned! (" + n + "/5 steps)" : n === 0 ? "Not started" : n + " of 5 steps done";
      el.style.color = p[m].quiz >= PASS ? "var(--good)" : "";
    });
    document.querySelectorAll("[data-module-btn]").forEach(function (el) {
      const m = el.getAttribute("data-module-btn");
      const n = moduleSteps(p, m);
      el.textContent = n === 0 ? "Start module" : n >= 5 ? "Review module" : "Continue";
    });

    // Badge shelves
    document.querySelectorAll("[data-badges]").forEach(function (shelf) {
      shelf.innerHTML = BADGES.map(function (b) {
        const earned = hasBadge(p, b.id);
        return '<div class="card badge ' + (earned ? "earned" : "locked") + '">' + badgeSVG(b) +
          '<div class="name">' + b.name + "</div>" +
          '<div class="how">' + (earned ? "Earned!" : "Locked: " + b.how) + "</div></div>";
      }).join("");
    });

    // Module page: step list and mark-done buttons
    const mod = document.body.getAttribute("data-module");
    if (mod) {
      const s = p[mod];
      document.querySelectorAll("[data-step]").forEach(function (li) {
        const id = li.getAttribute("data-step");
        const done = id === "demo" ? s.demo : id === "quiz" ? s.quiz >= PASS : s.lessons.indexOf(id) > -1;
        li.classList.toggle("done", done);
        const dot = li.querySelector(".dot");
        if (dot) dot.textContent = done ? "✓" : "";
      });
      document.querySelectorAll("[data-mark]").forEach(function (btn) {
        const id = btn.getAttribute("data-mark");
        const done = s.lessons.indexOf(id) > -1;
        btn.classList.toggle("done", done);
        btn.textContent = done ? "✓ Section complete" : "Mark section complete";
        btn.setAttribute("aria-pressed", done);
      });
      const best = document.querySelector("[data-best-score]");
      if (best) best.textContent = s.quiz ? "Your best score: " + s.quiz + "/5" : "";
    }

    // Progress page table
    const table = document.querySelector("[data-progress-table]");
    if (table) {
      table.innerHTML = Object.keys(MODULES).map(function (m) {
        const s = p[m];
        return "<tr><td><a href=\"" + MODULES[m].url + "\">" + MODULES[m].title + "</a></td>" +
          "<td>" + s.lessons.length + " / 3</td><td>" + (s.demo ? "Done" : "Not yet") + "</td>" +
          "<td>" + (s.quiz ? s.quiz + " / 5" : "Not taken") + "</td></tr>";
      }).join("");
    }
  }

  /* ---------- public API for module pages ---------- */
  window.NP = {
    PASS: PASS,
    completeDemo: function (m) {
      if (load()[m].demo) return;
      update(function (p) { p[m].demo = true; });
      toast("<div><strong>Activity complete!</strong> One step closer to your badge.</div>");
    },
    initQuiz: function (m, questions) {
      const form = document.querySelector("form.quiz");
      if (!form) return;
      form.innerHTML = questions.map(function (q, i) {
        return '<fieldset data-q="' + i + '"><legend>' + (i + 1) + ". " + q.q + "</legend>" +
          q.options.map(function (o, j) {
            return '<label><input type="radio" name="q' + i + '" value="' + j + '" required> ' + o + "</label>";
          }).join("") + '<p class="explain" hidden></p></fieldset>';
      }).join("") +
        '<button class="btn" type="submit">Check my answers</button> ' +
        '<button class="btn secondary" type="reset">Try again</button>' +
        '<p class="quiz-result" aria-live="polite"></p><p data-best-score></p>';

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        let score = 0;
        questions.forEach(function (q, i) {
          const fs = form.querySelector('[data-q="' + i + '"]');
          const pick = form.querySelector('input[name="q' + i + '"]:checked');
          const ok = pick && Number(pick.value) === q.answer;
          if (ok) score++;
          fs.classList.toggle("correct", !!ok);
          fs.classList.toggle("incorrect", !ok);
          const ex = fs.querySelector(".explain");
          ex.hidden = false;
          ex.textContent = (ok ? "Correct. " : "Not quite. ") + q.why;
        });
        const result = form.querySelector(".quiz-result");
        result.textContent = "You scored " + score + " out of " + questions.length + ". " +
          (score >= PASS ? "You passed!" : "You need " + PASS + " to earn the badge. Review the lessons and try again.");
        result.style.color = score >= PASS ? "var(--good)" : "var(--bad)";
        update(function (p) { p[m].quiz = Math.max(p[m].quiz, score); });
      });
      form.addEventListener("reset", function () {
        form.querySelectorAll("fieldset").forEach(function (fs) {
          fs.classList.remove("correct", "incorrect");
          fs.querySelector(".explain").hidden = true;
        });
        form.querySelector(".quiz-result").textContent = "";
      });
      render();
    }
  };

  /* ---------- wiring ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.querySelector(".site-nav");
    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        const open = nav.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open);
      });
    }

    const mod = document.body.getAttribute("data-module");
    document.querySelectorAll("[data-mark]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-mark");
        update(function (p) {
          const l = p[mod].lessons, i = l.indexOf(id);
          if (i > -1) l.splice(i, 1); else l.push(id);
        });
      });
    });

    const reset = document.querySelector("[data-reset]");
    if (reset) {
      reset.addEventListener("click", function () {
        if (confirm("Reset all your progress and badges? This cannot be undone.")) {
          save(blank()); render(); toast("<div>Progress reset. Start fresh any time!</div>");
        }
      });
    }

    const year = document.querySelector("[data-year]");
    if (year) year.textContent = new Date().getFullYear();

    render();
  });
})();
