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
})();
