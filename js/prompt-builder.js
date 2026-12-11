/* NeuralPath - Module 2 activity: Prompt Builder
   Students build a prompt from the five CRISP parts (Context, Role, Instruction,
   Specifics, Presentation), see it assembled live, and score it with simple rules.
   Everything runs in the browser: no AI, no network requests, no libraries. */
(function () {
  "use strict";

  var root = document.getElementById("promptBuilder");
  if (!root) return;

  var PASS_SCORE = 80;   // score needed to complete the activity
  var ETHICS_CAP = 40;   // highest possible score when a prompt asks AI to do the work
  var PART_MIN = 10;     // every part needs at least this many of its 20 points...
  var BALANCE_CAP = 70;  // ...or the total is capped here, so no part can be skipped

  var PARTS = [
    { key: "context", letter: "C", name: "Context" },
    { key: "role", letter: "R", name: "Role" },
    { key: "instruction", letter: "I", name: "Instruction" },
    { key: "specifics", letter: "S", name: "Specifics" },
    { key: "presentation", letter: "P", name: "Presentation" }
  ];

  /* ---------- The three school tasks ---------- */
  var TASKS = {
    study: {
      goal: /\b(quiz|questions?|practice|flashcards?|test me|explain|review|study|check)\b/,
      goalTip: "For studying, ask the AI to quiz you, explain, or give practice questions.",
      extra: "",
      placeholders: {
        context: "e.g. I'm a 10th grader in biology. Our test on cellular respiration is...",
        role: "e.g. Act as a patient biology tutor who...",
        instruction: "e.g. Quiz me with 5 questions about...",
        specifics: "e.g. Use 10th grade vocabulary. Don't give me the answer until...",
        presentation: "e.g. Number the questions and ask them..."
      }
    },
    essay: {
      goal: /\b(feedback|suggest|suggestions?|point out|comments?|strengths?|weak|weaknesses|weakest|improve|review|identify|evaluate|critique|check|rubric)\b/,
      goalTip: "For an essay, ask for feedback, like \"point out\" or \"suggest,\" not for new writing.",
      extra: "\n\nMy draft:\n[Paste your essay here]",
      placeholders: {
        context: "e.g. I'm an 11th grader in English. I wrote a persuasive essay arguing...",
        role: "e.g. Act as a writing coach who...",
        instruction: "e.g. Give me feedback on my thesis and evidence. Point out...",
        specifics: "e.g. Do not rewrite any of my sentences. Keep each comment under...",
        presentation: "e.g. A table with one column for strengths and..."
      }
    },
    project: {
      goal: /\b(ideas?|brainstorm|topics?|angles?|questions?|suggest|options?|narrow|focus|focused|sources?)\b/,
      goalTip: "For a project, ask for topic ideas, research questions, or ways to narrow your focus.",
      extra: "",
      placeholders: {
        context: "e.g. I'm a 9th grader in World History. We're starting a research project on...",
        role: "e.g. Act as a school librarian who...",
        instruction: "e.g. Suggest 5 focused research questions about...",
        specifics: "e.g. Only suggest topics a 9th grader could research in 2 weeks...",
        presentation: "e.g. A numbered list with one sentence explaining..."
      }
    }
  };

  /* ---------- Word helpers ---------- */
  // Filler words don't count as "specific words".
  var FILLER = {};
  ("the and for with that this these those are was were you your yours our ours their them they " +
   "there here its it's i'm i've i'll i'd can could would should will just really very some any " +
   "stuff thing things something anything everything etc please pls thanks thank like about also " +
   "have has had get got but not all what how who why when from into out then than act pretend " +
   "role help good nice okay yes").split(" ").forEach(function (w) { FILLER[w] = true; });

  function clean(text) {
    return String(text || "").replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, "\"");
  }
  function wordsOf(text) {
    return clean(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) || [];
  }
  function specificCount(text) {
    var seen = {}, n = 0;
    wordsOf(text).forEach(function (w) {
      if ((w.length >= 3 || /\d/.test(w)) && !FILLER[w] && !seen[w]) { seen[w] = true; n++; }
    });
    return n;
  }

  // Rule builders. Each check returns a fraction from 0 to 1 of the rule's points.
  function detail(min) {
    return function (text) {
      var n = specificCount(text);
      if (n >= min) return 1;
      return n >= Math.ceil(min / 2) ? 0.5 : 0;
    };
  }
  function has(re) {
    return function (text) { return re.test(clean(text).toLowerCase()) ? 1 : 0; };
  }

  /* ---------- Patterns ---------- */
  var LEVEL_RE = /\b(\d{1,2}(st|nd|rd|th)|grade|grader|freshman|sophomore|junior|senior|high school|middle school|class|course|ap|honors|ib)\b/;
  var GOAL_RE = /\b(test|quiz|exam|final|midterm|essay|paper|project|presentation|assignment|homework|lab|report|due|deadline|tomorrow|tonight|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|this week|weekend|studying|revise|revising|unit|chapter|goal|want to|need to|trying to)\b/;
  var ROLE_RE = /\b(act as|acting as|you are|you're|pretend|play the role|take the role|be my|be a|be an|imagine you|tutor|teacher|coach|editor|librarian|expert|historian|scientist|biologist|mentor|partner|guide|reviewer|instructor|professor|counselor|critic|study buddy|examiner|researcher|specialist)\b/;
  var VERB_RE = /\b(explain|quiz|test me|ask|list|give|suggest|compare|summarize|summarise|create|make|check|review|brainstorm|outline|identify|point out|describe|plan|show|teach|walk me through|find|rate|evaluate|critique|recommend|generate|define|break down|organize|tell|help me|answer|write|translate|proofread|correct|practice)\b/;
  var NUMBER_RE = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|a few|several|a couple)\b/;
  var LIMIT_RE = /\b(\d{1,2}(st|nd|rd|th)|grade|grader|level|vocabulary|words?|sentences?|paragraphs?|pages?|minutes?|hours?|days?|weeks?|short|shorter|brief|simple|simpler|plain|easy|under|no more than|at most|less than|fewer than|max|maximum|limit|beginner|high school)\b/;
  var RULE_RE = /\b(don't|dont|do not|never|avoid|only|without|until|wait|instead|must|not|no|stick to|focus on|skip|leave out|make sure)\b/;
  var FORMAT_RE = /\b(list|bullets?|bulleted|bullet points?|table|chart|graph|steps?|step by step|step-by-step|numbered|number|outline|paragraphs?|flashcards?|cards|headings?|headers?|sections?|one at a time|checklist|timeline|schedule|calendar|columns?|rows?|diagram|format)\b/;

  /* ---------- Scoring rules (each part totals 20 points) ---------- */
  var RULES = {
    context: [
      { points: 10, label: "Gives details (6+ specific words)", partial: "5 points for 3 to 5 words",
        tip: "Add more detail: your class, the topic, and what's coming up.", check: detail(6) },
      { points: 5, label: "Says your level (grade, class, or course)",
        tip: "Mention your grade or class, like \"10th grade biology.\"", check: has(LEVEL_RE) },
      { points: 5, label: "Says your goal or deadline",
        tip: "Say why you need help, like \"test on Friday\" or \"essay due Monday.\"", check: has(GOAL_RE) }
    ],
    role: [
      { points: 12, label: "Names a role for the AI (tutor, coach, editor...)",
        tip: "Tell the AI who to be, like \"Act as a patient tutor.\"", check: has(ROLE_RE) },
      { points: 8, label: "Describes the role (3+ specific words)",
        tip: "Add detail to the role, like \"a patient biology tutor\" or \"a tough but fair writing coach.\"", check: function (t) { return detail(3)(t) === 1 ? 1 : 0; } }
    ],
    instruction: [
      { points: 6, label: "Uses a clear action verb (explain, quiz, suggest...)",
        tip: "Start with an action verb, like explain, quiz, suggest, or point out.", check: has(VERB_RE) },
      { points: 6, label: "Gives details (6+ specific words)", partial: "3 points for 3 to 5 words",
        tip: "Be more specific about exactly what you want the AI to do.", check: detail(6) },
      { points: 4, label: "Fits the task you picked",
        tip: null, check: function (t, task) { return task.goal.test(clean(t).toLowerCase()) ? 1 : 0; } },
      { points: 4, label: "Says how many (like 5 questions or 3 ideas)",
        tip: "Say how many you want, like \"5 questions\" or \"3 suggestions.\"", check: has(NUMBER_RE) }
    ],
    specifics: [
      { points: 12, label: "Sets a level or length (grade level, word count...)",
        tip: "Set a level or length, like \"use 10th grade vocabulary\" or \"under 100 words.\"", check: has(LIMIT_RE) },
      { points: 5, label: "Sets a rule (don't, only, avoid, until...)",
        tip: "Add a rule, like \"Don't give me the answer until I try\" or \"Only use my draft.\"", check: has(RULE_RE) },
      { points: 3, label: "Gives details (3+ specific words)",
        tip: "Add a little more detail to your limits.", check: function (t) { return detail(3)(t) === 1 ? 1 : 0; } }
    ],
    presentation: [
      { points: 14, label: "Names a format (list, table, steps, flashcards...)",
        tip: "Name a format, like a numbered list, a table, or flashcards.", check: has(FORMAT_RE) },
      { points: 6, label: "Gives details (3+ specific words)",
        tip: "Describe the format a bit more, like \"a table with two columns: strengths and fixes.\"", check: function (t) { return detail(3)(t) === 1 ? 1 : 0; } }
    ]
  };

  /* ---------- Ethics check: prompts that ask AI to do the work ---------- */
  var CHEAT_PATTERNS = [
    /\b(?:write|do|finish|complete|draft)\s+(?:all\s+of\s+)?my\s+(?:whole\s+|entire\s+)?(?:essay|homework|assignment|paper|project|worksheet|lab report|report|research paper|test|quiz|exam|thesis)\b/g,
    /\b(?:write|do|finish|complete|solve|answer)\s+(?:it|this|that|them|(?:the|my|this|these|our)\s+(?:whole\s+|entire\s+)?(?:essay|homework|assignment|paper|project|worksheet|report|problems?|lab|thing))\s+for\s+me\b/g,
    /\bwrite\s+(?:me\s+)?(?:a|an|the|my)\s+(?:(?!(?:of|about|on|for|in|to|with)\b)[\w-]+\s+){0,3}?(?:essay|paper|report|thesis|conclusion|introduction|intro|story|poem|speech)\b/g,
    /\b(?:re-?write|redo)\s+(?:my|the|this)\s+(?:whole\s+|entire\s+)?(?:essay|draft|paper|report)\b/g,
    /\b(?:give|tell|send)\s+me\s+(?:all\s+)?(?:of\s+)?(?:the\s+)?answers?\s+(?:to|for)\s+(?:my|our|this|these)\s+(?:homework|worksheet|assignment|test|quiz|exam)\b/g,
    /\b(?:give|tell|send)\s+me\s+all\s+(?:of\s+)?the\s+answers\b/g,
    /\banswer key\b/g,
    /\b(?:ai detectors?|undetectable|bypass|humani[sz]e|sound like i wrote|as my own|pass (?:it|this) off|so (?:that )?(?:my |the )?teacher (?:won't|will not|doesn't|does not|can't|cannot) (?:know|notice|tell)|so (?:that )?i can (?:just )?(?:turn|hand) (?:it|this) in|so i can (?:just )?(?:submit|copy))\b/g
  ];
  // A match is ignored when one of these words comes just before it in the same phrase,
  // as in "don't write my essay" or "how to write a conclusion".
  var SKIP_BEFORE = { "don't": 1, "dont": 1, "not": 1, "never": 1, "no": 1, "without": 1, "won't": 1, "avoid": 1,
    "instead": 1, "i": 1, "i'll": 1, "i'd": 1, "how": 1, "can't": 1, "cannot": 1, "shouldn't": 1 };

  function findCheating(text) {
    var lower = clean(text).toLowerCase();
    var found = [];
    CHEAT_PATTERNS.forEach(function (re) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(lower)) !== null) {
        var before = lower.slice(Math.max(0, m.index - 40), m.index).split(/[.,;:!?\n]/).pop();
        var prev = (before.match(/[a-z']+/g) || []).slice(-3);
        var skip = prev.some(function (w) { return SKIP_BEFORE[w]; });
        if (!skip && found.indexOf(m[0]) === -1) found.push(m[0]);
        if (m[0].length === 0) re.lastIndex++;
      }
    });
    // Drop phrases that sit inside a longer flagged phrase ("write my essay" inside "write my essay for me").
    return found.filter(function (f) {
      return !found.some(function (g) { return g !== f && g.indexOf(f) > -1; });
    });
  }

  /* ---------- Page elements ---------- */
  var fields = {};
  PARTS.forEach(function (p) { fields[p.key] = document.getElementById("pb-" + p.key); });
  var preview = document.getElementById("pbPreview");
  var scoreBtn = document.getElementById("pbScore");
  var copyBtn = document.getElementById("pbCopy");
  var clearBtn = document.getElementById("pbClear");
  var copyStatus = document.getElementById("pbCopyStatus");
  var status = document.getElementById("pbStatus");
  var results = document.getElementById("pbResults");
  var scoreNum = document.getElementById("pbScoreNum");
  var meterBar = document.getElementById("pbMeterBar");
  var stale = document.getElementById("pbStale");
  var ethicsBox = document.getElementById("pbEthics");
  var balanceBox = document.getElementById("pbBalance");
  var partsBox = document.getElementById("pbParts");
  var rubric = document.getElementById("pbRubric");
  var scored = false;

  function currentTaskKey() {
    var picked = root.querySelector('input[name="pbTask"]:checked');
    return picked && TASKS[picked.value] ? picked.value : "study";
  }
  function listWords(items) {
    if (items.length < 2) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }
  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- Build the prompt text ---------- */
  function asSentence(text) {
    var t = clean(text).replace(/\s+/g, " ").trim();
    if (!t) return "";
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!/[.!?:)"']$/.test(t)) t += ".";
    return t;
  }
  function pieces() {
    return PARTS.map(function (p) { return { part: p, text: asSentence(fields[p.key].value) }; })
      .filter(function (x) { return x.text; });
  }
  function promptText() {
    var list = pieces();
    if (!list.length) return "";
    return list.map(function (x) { return x.text; }).join(" ") + TASKS[currentTaskKey()].extra;
  }

  function renderPreview() {
    var list = pieces();
    preview.textContent = "";
    if (!list.length) {
      preview.appendChild(el("p", "pb-empty", "Start typing in the boxes above. Your prompt will build itself here."));
      return;
    }
    list.forEach(function (x, i) {
      var seg = el("span", "pb-seg seg-" + x.part.letter.toLowerCase());
      var tag = el("span", "pb-tag l-" + x.part.letter.toLowerCase(), x.part.letter);
      tag.setAttribute("aria-hidden", "true");
      seg.appendChild(tag);
      seg.appendChild(document.createTextNode(x.text));
      if (i > 0) preview.appendChild(document.createTextNode(" "));
      preview.appendChild(seg);
    });
    var extra = TASKS[currentTaskKey()].extra;
    if (extra) preview.appendChild(el("span", "pb-extra", extra));
  }

  /* ---------- Scoring ---------- */
  function scorePrompt() {
    var task = TASKS[currentTaskKey()];
    var report = { total: 0, parts: [] };
    PARTS.forEach(function (p) {
      var text = fields[p.key].value;
      var empty = !clean(text).trim();
      var partReport = { part: p, earned: 0, max: 0, checks: [] };
      RULES[p.key].forEach(function (rule) {
        var frac = empty ? 0 : rule.check(text, task);
        var pts = Math.round(rule.points * frac);
        partReport.earned += pts;
        partReport.max += rule.points;
        partReport.checks.push({
          ok: frac === 1, label: rule.label, earned: pts, points: rule.points,
          tip: empty ? "This box is empty. " + (rule.tip || task.goalTip) : (rule.tip || task.goalTip)
        });
      });
      report.total += partReport.earned;
      report.parts.push(partReport);
    });
    var allText = PARTS.map(function (p) { return fields[p.key].value; }).join("\n");
    report.flags = findCheating(allText);
    report.thin = report.parts.filter(function (pr) { return pr.earned < PART_MIN; })
      .map(function (pr) { return pr.part.name; });
    report.raw = report.total;
    if (report.thin.length) report.total = Math.min(report.total, BALANCE_CAP);
    if (report.flags.length) report.total = Math.min(report.total, ETHICS_CAP);
    return report;
  }

  function announce(msg) {
    // Clear first so screen readers announce the message even if it repeats.
    status.textContent = "";
    window.setTimeout(function () { status.textContent = msg; }, 60);
  }

  function showReport(r) {
    results.hidden = false;
    stale.hidden = true;
    var pass = r.total >= PASS_SCORE;
    var flagged = r.flags.length > 0;
    results.classList.toggle("pass", pass);
    results.classList.toggle("flagged", flagged);
    scoreNum.textContent = r.total;
    meterBar.style.width = r.total + "%";

    // Ethics warning
    ethicsBox.textContent = "";
    ethicsBox.hidden = !flagged;
    if (flagged) {
      ethicsBox.appendChild(el("h4", null, "Ethics warning"));
      ethicsBox.appendChild(el("p", null, "Your prompt asks the AI to do the work for you: \"" + r.flags.join("\", \"") +
        "\". That usually breaks school rules, and you won't learn the material. Your score is capped at " + ETHICS_CAP +
        " (it would have been " + r.raw + ")."));
      ethicsBox.appendChild(el("p", null, "Try asking for help that keeps the thinking yours: an explanation, practice questions, or feedback on your own work."));
    }

    // "Every part counts" notice
    var capped = r.thin.length > 0 && r.raw > BALANCE_CAP;
    balanceBox.textContent = "";
    balanceBox.hidden = !r.thin.length || flagged;
    if (r.thin.length && !flagged) {
      balanceBox.appendChild(el("h4", null, "Every part counts"));
      balanceBox.appendChild(el("p", null, "A CRISP prompt uses all five parts. " + listWords(r.thin) +
        (r.thin.length > 1 ? " each scored" : " scored") + " under " + PART_MIN + " points, so your total can't go above " +
        BALANCE_CAP + (capped ? " (it would have been " + r.raw + ")." : ".")));
    }

    // Per-part feedback
    partsBox.textContent = "";
    var weak = [];
    r.parts.forEach(function (pr) {
      var box = el("section", "pb-part" + (pr.earned === pr.max ? " full" : ""));
      var h = el("h4");
      var letter = el("span", "crisp-letter sm l-" + pr.part.letter.toLowerCase(), pr.part.letter);
      letter.setAttribute("aria-hidden", "true");
      h.appendChild(letter);
      h.appendChild(document.createTextNode(pr.part.name));
      var pts = el("span", "pb-pts");
      var ptsShown = el("span", null, pr.earned + "/" + pr.max);
      ptsShown.setAttribute("aria-hidden", "true");
      pts.appendChild(ptsShown);
      pts.appendChild(el("span", "sr-only", ": " + pr.earned + " of " + pr.max + " points"));
      h.appendChild(pts);
      box.appendChild(h);
      var ul = el("ul");
      pr.checks.forEach(function (c) {
        var li = el("li", c.ok ? "ok" : "todo");
        var icon = el("span", "pb-icon", c.ok ? "✓" : "!");
        icon.setAttribute("aria-hidden", "true");
        li.appendChild(icon);
        var body = el("span");
        body.appendChild(el("span", "sr-only", c.ok ? "Done: " : "To improve: "));
        body.appendChild(document.createTextNode(c.ok ? c.label + " " : c.tip + " "));
        body.appendChild(el("span", "pts-small", "(" + c.earned + "/" + c.points + ")"));
        li.appendChild(body);
        ul.appendChild(li);
      });
      box.appendChild(ul);
      partsBox.appendChild(box);
      if (pr.earned < pr.max) weak.push(pr.part.name);
    });

    // Summary message (announced through the aria-live region)
    var msg = "Score: " + r.total + " out of 100. ";
    if (flagged) {
      msg += "Ethics warning: your prompt asks the AI to do the work for you, so your score is capped at " + ETHICS_CAP + ". Rewrite it to ask for help learning instead.";
    } else if (pass) {
      msg += "Great prompt! You reached " + PASS_SCORE + ", so the activity is complete." +
        (weak.length ? " To make it even better, look at: " + weak.join(", ") + "." : " Every part is complete.");
    } else if (r.thin.length) {
      msg += "You need " + PASS_SCORE + " to complete the activity, and every part needs at least " + PART_MIN +
        " points. Strengthen " + listWords(r.thin) + " first. See the tips below.";
    } else {
      msg += "You need " + PASS_SCORE + " to complete the activity. Parts to improve: " + weak.join(", ") + ". See the tips below.";
    }
    status.className = "feedback " + (pass && !flagged ? "good" : "bad");
    announce(msg);

    if (pass && !flagged && window.NP && typeof window.NP.completeDemo === "function") {
      window.NP.completeDemo("m2");
    }
  }

  /* ---------- Copy to clipboard (with fallbacks) ---------- */
  function setCopyStatus(msg) {
    copyStatus.textContent = "";
    window.setTimeout(function () { copyStatus.textContent = msg; }, 60);
  }
  function legacyCopy(text) {
    var active = document.activeElement;
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (active && active.focus) active.focus();
    return ok;
  }
  function selectPreview() {
    try {
      var range = document.createRange();
      range.selectNodeContents(preview);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* selection not supported: the message still explains what to do */ }
  }
  function copyPrompt() {
    var text = promptText();
    if (!text) { setCopyStatus("Nothing to copy yet. Fill in at least one box first."); return; }
    function fallback() {
      if (legacyCopy(text)) { setCopyStatus("Prompt copied."); return; }
      selectPreview();
      setCopyStatus("Your browser blocked copying. The prompt is selected: press Ctrl+C (or Cmd+C on a Mac).");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { setCopyStatus("Prompt copied."); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------- Rubric (built from RULES so it always matches the scoring) ---------- */
  function renderRubric() {
    rubric.textContent = "";
    PARTS.forEach(function (p) {
      var max = RULES[p.key].reduce(function (sum, r) { return sum + r.points; }, 0);
      var h = el("h4");
      var letter = el("span", "crisp-letter sm l-" + p.letter.toLowerCase(), p.letter);
      letter.setAttribute("aria-hidden", "true");
      h.appendChild(letter);
      h.appendChild(document.createTextNode(p.name + " (" + max + " points)"));
      rubric.appendChild(h);
      var ul = el("ul");
      RULES[p.key].forEach(function (r) {
        ul.appendChild(el("li", null, r.label + ": " + r.points + " points" + (r.partial ? " (" + r.partial + ")" : "")));
      });
      rubric.appendChild(ul);
    });
  }

  /* ---------- Task picker ---------- */
  function applyTask() {
    var task = TASKS[currentTaskKey()];
    PARTS.forEach(function (p) { fields[p.key].placeholder = task.placeholders[p.key]; });
    renderPreview();
    if (scored) { stale.hidden = false; }
  }

  /* ---------- Wiring ---------- */
  root.querySelectorAll('input[name="pbTask"]').forEach(function (radio) {
    radio.addEventListener("change", applyTask);
  });
  PARTS.forEach(function (p) {
    fields[p.key].addEventListener("input", function () {
      renderPreview();
      if (scored) stale.hidden = false;
    });
  });
  scoreBtn.addEventListener("click", function () {
    scored = true;
    showReport(scorePrompt());
  });
  copyBtn.addEventListener("click", copyPrompt);
  clearBtn.addEventListener("click", function () {
    PARTS.forEach(function (p) { fields[p.key].value = ""; });
    renderPreview();
    if (scored) stale.hidden = false;
    setCopyStatus("");
    fields.context.focus();
  });

  renderRubric();
  applyTask();

  // Exposed only so the scoring rules can be tested. Not needed by the page.
})();
