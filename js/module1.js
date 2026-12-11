/* NeuralPath - Module 1: "AI or not?" quick check and the module quiz */
(function () {
  "use strict";
  const items = [
    { t: "A phone that unlocks by recognizing your face", ai: true, why: "It learned the patterns of your face from images." },
    { t: "A calculator adding 24 + 18", ai: false, why: "It follows fixed math rules. Nothing is learned." },
    { t: "A streaming app suggesting a show you might like", ai: true, why: "It predicts what you'll like from your history and millions of other viewers." },
    { t: "A microwave timer counting down from 2:00", ai: false, why: "It just counts down. A person programmed every step." },
    { t: "An email filter that catches new kinds of spam", ai: true, why: "It learned what spam looks like, so it can catch messages it has never seen." },
    { t: "A spreadsheet adding a column with =SUM()", ai: false, why: "A formula follows exact rules a person wrote." }
  ];
  const box = document.getElementById("sorter");
  const dots = document.getElementById("sortDots");
  const score = document.getElementById("sortScore");
  const correct = new Set();

  function paintDots() {
    dots.innerHTML = items.map(function (_, i) { return '<i class="' + (correct.has(i) ? "on" : "") + '"></i>'; }).join("");
  }

  items.forEach(function (it, i) {
    const row = document.createElement("div");
    row.className = "sort-item";
    row.innerHTML = '<span class="sort-text">' + it.t + '</span><span class="choices" role="group" aria-label="AI or not: ' + it.t + '">' +
      '<button type="button" data-v="1" aria-pressed="false">AI</button><button type="button" data-v="0" aria-pressed="false">Not AI</button></span>' +
      '<p class="why" hidden></p>';
    row.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        const ok = (b.getAttribute("data-v") === "1") === it.ai;
        row.querySelectorAll("button").forEach(function (x) { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); });
        b.classList.add(ok ? "right" : "wrong");
        b.setAttribute("aria-pressed", "true");
        const why = row.querySelector(".why");
        why.hidden = false;
        why.textContent = ok ? "Correct! " + it.why : "Not quite. Ask yourself: does it learn from examples, or follow a fixed rule a person wrote?";
        if (ok) correct.add(i); else correct.delete(i);
        score.textContent = correct.size + " of " + items.length + " correct" + (correct.size === items.length ? ". Nice work!" : "");
        score.className = "feedback" + (correct.size === items.length ? " good" : "");
        paintDots();
      });
    });
    box.appendChild(row);
  });
  paintDots();

  NP.initQuiz("m1", [
    { q: "What makes machine learning different from a regular program?", options: ["It runs faster", "It finds its own patterns from examples", "It never makes mistakes", "It doesn't need electricity"], answer: 1, why: "Machine learning learns rules from data instead of having every rule written by a person." },
    { q: "A spam filter is an example of which type of AI?", options: ["General AI (AGI)", "Narrow AI", "Conscious AI", "None of these"], answer: 1, why: "A spam filter is built for one specific job, which makes it narrow AI." },
    { q: "A model scores 99% on its training data but 55% on new data. This is called...", options: ["Overfitting", "Perfect learning", "Labeling", "Generative AI"], answer: 0, why: "It memorized the training data instead of learning the general pattern." },
    { q: "At its core, how does a large language model write a response?", options: ["It copies a stored answer from a database", "It predicts the next token over and over", "A person types the answer in real time", "It always searches the web first"], answer: 1, why: "LLMs generate text one token at a time by predicting what is likely to come next." },
    { q: "Why can a chatbot give an answer that sounds confident but is wrong?", options: ["It is trying to trick you", "It predicts likely-sounding text, which is not the same as checking facts", "Chatbots are never wrong", "It only happens on weekends"], answer: 1, why: "Fluent text is not proof of accuracy, so important facts should be verified." }
  ]);
})();
