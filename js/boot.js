/* NeuralPath - runs in <head> before the page is drawn.
   It marks a brand-new visitor (no XP yet) so the first paint already matches their progress
   and nothing jumps when the main script loads at the end of the page. */
(function () {
  "use strict";
  var any = false;
  try {
    var p = JSON.parse(localStorage.getItem("neuralpath-progress-v2"));
    any = !!p && ["m1", "m2", "m3"].some(function (m) {
      var s = p[m];
      return !!s && ((s.lessons && s.lessons.length > 0) || !!s.demo || s.quiz > 0);
    });
  } catch (e) { any = false; }
  document.documentElement.classList.add(any ? "has-progress" : "is-new");
  // The page headline waits, hidden, for its entrance (motion.js), so it never shows and then vanishes.
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      document.documentElement.classList.add("tx-pre");
      setTimeout(function () { document.documentElement.classList.remove("tx-pre"); }, 1200);
    }
  } catch (e) { /* the headline is simply shown */ }
})();
