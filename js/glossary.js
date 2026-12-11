/* NeuralPath - glossary search filter and module tags */
(function () {
  "use strict";
  var input = document.getElementById("gSearch");
  var terms = Array.prototype.slice.call(document.querySelectorAll(".term"));
  var count = document.getElementById("gCount");
  var none = document.getElementById("gNone");
  var names = { "1": "Module 1", "2": "Module 2", "3": "Module 3" };
  terms.forEach(function (t) {
    var tag = document.createElement("span");
    tag.className = "term-tag m" + t.getAttribute("data-m");
    tag.textContent = names[t.getAttribute("data-m")];
    t.querySelector("dt").appendChild(tag);
  });
  function filter() {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    terms.forEach(function (t) {
      var match = !q || t.textContent.toLowerCase().indexOf(q) > -1;
      t.hidden = !match;
      if (match) shown++;
    });
    count.textContent = "Showing " + shown + " of " + terms.length + " terms";
    none.hidden = shown > 0;
  }
  input.addEventListener("input", filter);
  filter();
})();
