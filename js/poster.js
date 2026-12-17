/* NeuralPath home poster: the flying fruit shifts a little with the pointer (near fruit more, far fruit less).
   Sets two numbers, --px and --py (-0.5 to 0.5), on the hero; the CSS does the rest.
   Does nothing with reduced motion or on touch screens. Original code for this site. */
(function () {
  "use strict";
  var hero = document.querySelector(".hero");
  if (!hero || !hero.querySelector(".pp-fly") || !window.matchMedia) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var raf = 0, x = 0, y = 0;
  function paint() { raf = 0; hero.style.setProperty("--px", x.toFixed(3)); hero.style.setProperty("--py", y.toFixed(3)); }
  function ask() { if (!raf) raf = requestAnimationFrame(paint); }
  hero.addEventListener("pointermove", function (e) {
    var r = hero.getBoundingClientRect();
    x = (e.clientX - r.left) / r.width - 0.5; y = (e.clientY - r.top) / r.height - 0.5; ask();
  }, { passive: true });
  hero.addEventListener("pointerleave", function () { x = 0; y = 0; ask(); });
})();
