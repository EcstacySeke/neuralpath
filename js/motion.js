/* NeuralPath headline entrance: each word of the page's h1 rises from behind its own mask,
   then the lines under it follow, so the page head arrives as one movement.
   Original code for this site. No libraries. Does nothing when reduced motion is asked for. */
(function () {
  "use strict";
  var STEP = 50;      // ms between words
  var WORD = 520;     // ms one word takes (matches tx-word in the CSS)
  var LATE = 150;     // ms: if the headline has been on screen longer than this, leave it alone

  function ready() {
    if (!window.matchMedia || !document.querySelector || !window.requestAnimationFrame) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (!window.CSS || !CSS.supports || !CSS.supports("clip-path", "inset(0 0 -1em 0)")) return false;
    // Never hide words the reader has already seen: skip when the first paint is old news.
    try {
      var paints = performance.getEntriesByType("paint");
      for (var i = 0; i < paints.length; i++) {
        if (paints[i].name === "first-contentful-paint" && performance.now() - paints[i].startTime > LATE) return false;
      }
    } catch (e) { /* no paint timing: carry on */ }
    return true;
  }

  // Swap the heading's single text node for word spans with real spaces between them,
  // so textContent, the accessible name and the line breaks stay exactly as written.
  function split(h1) {
    var text = h1.firstChild.nodeValue;
    var parts = text.split(/(\s+)/);
    var frag = document.createDocumentFragment();
    var words = [];
    parts.forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      var mask = document.createElement("span");
      var word = document.createElement("span");
      mask.className = "tx-m";
      word.className = "tx-w";
      word.style.setProperty("--tx-d", words.length * STEP + "ms");
      word.textContent = part;
      mask.appendChild(word);
      frag.appendChild(mask);
      words.push(word);
    });
    if (!words.length) return null;
    h1.classList.add("tx-h");
    h1.replaceChild(frag, h1.firstChild);
    return { text: text, words: words };
  }

  // The dek, meta line and buttons that sit under the heading come in after the words.
  function followers(h1, start) {
    var el = h1.nextElementSibling;
    var n = 0;
    while (el && n < 3) {
      var tag = el.tagName;
      if ((tag === "P" || tag === "DIV" || tag === "UL") && el.getAttribute("aria-hidden") !== "true") {
        el.style.setProperty("--tx-d", start + n * 70 + "ms");
        el.classList.add("tx-f");
        n++;
      }
      el = el.nextElementSibling;
    }
  }

  function run() {
    if (!ready()) return;
    var h1 = document.querySelector(".hero h1, .module-hero h1, .page-head h1, .lost h1");
    // Only a plain one-sentence heading is split; anything richer is left as it is.
    if (!h1 || h1.childNodes.length !== 1 || h1.firstChild.nodeType !== 3) return;
    var made = split(h1);
    if (!made) return;
    var landed = (made.words.length - 1) * STEP;
    followers(h1, Math.min(landed, 300) + 80);

    var done = false;
    function tidy() {
      if (done) return;
      done = true;
      // Back to one plain text node: selecting, copying and find-in-page work as before.
      // tx-h stays on so the older entrance rule for this heading cannot start over.
      h1.textContent = made.text;
    }
    var last = made.words[made.words.length - 1];
    last.addEventListener("animationend", tidy);
    last.addEventListener("animationcancel", tidy);
    window.setTimeout(tidy, landed + WORD + 400);
  }

  try { run(); } catch (e) { /* the heading is simply shown as written */ }
  document.documentElement.classList.remove("tx-pre");
})();

/* Drawings: the looping parts of each picture play one loop when it scrolls into view, then rest.
   Pointing at a picture plays it for as long as the pointer stays, and it finishes its loop after. */
(function () {
  "use strict";
  var figs = document.querySelectorAll(".module-art, .head-art, .lost-art, .fig");
  if (!figs.length || !("IntersectionObserver" in window) || !document.body.getAnimations) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var timers = new WeakMap();
  // let every looping animation in the figure finish the loop it is on, then stop
  function wind(f) {
    f.getAnimations({ subtree: true }).forEach(function (a) {
      try {
        var t = a.effect.getComputedTiming();
        if (t.iterations === Infinity) a.effect.updateTiming({ iterations: Math.floor(t.currentIteration || 0) + 1 });
      } catch (e) { /* leave it */ }
    });
    clearTimeout(timers.get(f));
    timers.set(f, setTimeout(function () { f.classList.remove("art-go"); }, 9500));
  }
  function play(f, once) {
    clearTimeout(timers.get(f));
    f.classList.remove("art-go");
    void f.offsetWidth;
    f.classList.add("art-go");
    if (once) requestAnimationFrame(function () { wind(f); });
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      if (en.isIntersecting) play(en.target, true);
      else { clearTimeout(timers.get(en.target)); en.target.classList.remove("art-go"); }
    });
  }, { threshold: 0.35 });
  Array.prototype.forEach.call(figs, function (f) {
    io.observe(f);
    f.addEventListener("pointerenter", function () { play(f, false); });
    f.addEventListener("pointerleave", function () { wind(f); });
  });
})();
