/* NeuralPath - glossary: search box (forgiving of typos), module filter, module tags, letter index */
(function () {
  "use strict";
  var input = document.getElementById("gSearch");
  var terms = Array.prototype.slice.call(document.querySelectorAll(".term"));
  var count = document.getElementById("gCount");
  var none = document.getElementById("gNone");
  var index = document.querySelector(".letter-index");
  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
  var names = { "1": "Module 1", "2": "Module 2", "3": "Module 3" };
  var mod = "all";

  // Search only the term and its definition (not the module tag added below)
  var words = terms.map(function (t) {
    var name = t.querySelector("dt").textContent.trim();
    return { el: t, name: name, text: (name + " " + t.querySelector("dd").textContent).toLowerCase() };
  });
  terms.forEach(function (t) {
    var tag = document.createElement("span");
    tag.className = "term-tag m" + t.getAttribute("data-m");
    tag.textContent = names[t.getAttribute("data-m")];
    t.querySelector("dt").appendChild(tag);
  });

  // Edit distance, so "halucination" still finds "Hallucination"
  function dist(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function close(q, w) {
    var tokens = w.text.split(/[^a-z0-9]+/);
    var limit = q.length > 7 ? 2 : 1;
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i].length > 3 && Math.abs(tokens[i].length - q.length) <= limit && dist(q, tokens[i]) <= limit) return true;
    }
    return false;
  }

  function filter() {
    var q = input.value.trim().replace(/\s+/g, " ").toLowerCase();
    var shown = 0, fuzzy = false;
    var inMod = function (w) { return mod === "all" || w.el.getAttribute("data-m") === mod; };
    var hits = words.filter(function (w) { return inMod(w) && (!q || w.text.indexOf(q) > -1); });
    if (q.length > 3 && !hits.length) { hits = words.filter(function (w) { return inMod(w) && close(q, w); }); fuzzy = hits.length > 0; }
    words.forEach(function (w) { w.el.hidden = hits.indexOf(w) < 0; });
    shown = hits.length;
    // Hide letter groups (and their index links) that have no matching terms
    document.querySelectorAll(".g-group").forEach(function (g) {
      var any = g.querySelector(".term:not([hidden])");
      g.hidden = !any;
      var gid = "#" + g.querySelector(".g-letter").id;
      var link = document.querySelector('.letter-index a[href="' + gid + '"], .letter-index a[data-href="' + gid + '"]');
      if (link) {
        // A letter with no matching terms is not a link while it is off
        link.classList.toggle("off", !any);
        if (!link.getAttribute("data-href")) link.setAttribute("data-href", link.getAttribute("href"));
        if (any) { link.setAttribute("href", link.getAttribute("data-href")); link.removeAttribute("aria-disabled"); }
        else { link.removeAttribute("href"); link.setAttribute("aria-disabled", "true"); }
      }
    });
    if (index) index.hidden = !!q || shown === 0;
    count.textContent = fuzzy ? "No exact match. Showing " + shown + " close " + (shown === 1 ? "match" : "matches") + " for “" + input.value.trim() + "”"
      : "Showing " + shown + " of " + terms.length + " terms";
    none.hidden = shown > 0;
    if (!shown) {
      none.querySelector("[data-q]").textContent = q ? "“" + input.value.trim() + "”" : "this filter";
      none.querySelector("[data-suggest]").textContent = mod !== "all" ? "Try all modules, or a shorter word." : "Try a shorter word.";
    }
  }
  // Keep the module filter (?m=) and the search text (?q=) in the address, so a filtered list can be shared
  function syncURL() {
    if (!(window.history && history.replaceState)) return;
    var url = new URL(location.href);
    var q = input.value.trim();
    if (mod === "all") url.searchParams.delete("m"); else url.searchParams.set("m", mod);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    try { history.replaceState(null, "", url); } catch (e) { /* too many updates: the list still filters */ }
  }
  function setMod(m, push) {
    mod = names[m] ? m : "all";
    chips.forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-filter") === mod ? "true" : "false"); });
    if (push) syncURL();
    filter();
  }
  chips.forEach(function (b) {
    b.addEventListener("click", function () { setMod(b.getAttribute("data-filter"), true); });
  });
  none.querySelector("[data-show-all]").addEventListener("click", function () { input.value = ""; setMod("all", true); input.focus(); });
  var urlTimer = 0;
  input.addEventListener("input", function () {
    filter();
    // Update the address after a short pause, not on every keystroke
    window.clearTimeout(urlTimer);
    urlTimer = window.setTimeout(syncURL, 300);
  });
  var params = new URLSearchParams(location.search);
  if (params.get("q")) input.value = params.get("q");
  setMod(params.get("m") || "all", false);
})();
