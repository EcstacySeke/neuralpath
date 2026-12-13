/* NeuralPath - Module 1: "AI or not?" quick check and the module quiz */
(function () {
  "use strict";
  const items = [
    { t: "A phone that unlocks by recognizing your face", ai: true, why: "It learned the patterns of your face from images." },
    { t: "A calculator adding 24 + 18", ai: false, why: "It follows fixed math rules. Nothing is learned." },
    { t: "A streaming app suggesting a show you might like", ai: true, why: "It predicts what you’ll like from your history and millions of other viewers." },
    { t: "An email filter that catches new kinds of spam", ai: true, why: "It learned what spam looks like, so it can catch messages it has never seen." },
    { t: "A microwave timer counting down from 2:00", ai: false, why: "It only counts down. A person programmed every step." },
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
        void b.offsetWidth;   // restart the shake/pop animation even when the same button is clicked again
        b.classList.add(ok ? "right" : "wrong");
        NP.answer(ok, b);
        b.setAttribute("aria-pressed", "true");
        const why = row.querySelector(".why");
        why.hidden = false;
        why.textContent = ok ? "Correct. " + it.why : "Not quite. Ask yourself: does it learn from examples, or follow a fixed rule a person wrote?";
        if (ok) correct.add(i); else correct.delete(i);
        score.textContent = (ok ? "Correct: " : "Not quite: ") + it.t + ". " + correct.size + " of " + items.length + " correct" + (correct.size === items.length ? ". Nice work." : "");
        score.className = "feedback" + (correct.size === items.length ? " good" : "");
        const box2 = document.getElementById("sorter-box");
        if (box2) {
          if (correct.size === items.length) { box2.setAttribute("data-passed", ""); document.dispatchEvent(new CustomEvent("np:check-passed", { detail: box2 })); }
          else box2.removeAttribute("data-passed");
        }
        paintDots();
      });
    });
    box.appendChild(row);
  });
  paintDots();

  NP.initQuiz("m1", [
    { q: "What makes machine learning different from a regular program?",
      options: ["It runs faster, so it can handle more data", "It follows every rule a programmer wrote", "It finds its own rules by studying examples", "It understands the task the way a person does"],
      answer: 2, lesson: 1, why: "In machine learning, the computer finds its own rules from lots of examples. In a regular program, a person writes every rule." },
    { q: "Your phone’s photo app sorts pictures into “pets,” “food” and “people.” It learned this from millions of labeled photos. Which type of AI is it?",
      options: ["Narrow AI, because it does one job it learned", "General AI, because it recognizes many things", "Generative AI, because it makes new albums", "Not AI, because it just sorts your photos"],
      answer: 0, lesson: 1, why: "Sorting photos is one specific job, so it is narrow AI, even though it knows many kinds of pictures. It learned the job from labeled examples." },
    { q: "Maya’s fruit sorter gets all 20 of its training examples right, but only 11 of 20 new fruits. What most likely happened?",
      options: ["It learned the pattern well, since it aced training", "It needs a faster computer to sort new fruit", "It made up new kinds of fruit, a hallucination", "It memorized its examples instead of the pattern"],
      answer: 3, lesson: 3, why: "Doing well on training data but badly on new data is overfitting. Testing on new examples catches it, and more varied examples help fix it." },
    { q: "At its core, how does a large language model write a response?",
      options: ["It copies a matching answer saved in a database", "It predicts a likely next token, over and over", "It searches the web and pastes in the top result", "It checks each fact before it writes a sentence"],
      answer: 1, lesson: 3, why: "An LLM writes one token at a time, each time predicting a likely next piece of text based on everything before it." },
    { q: "Why can a chatbot give an answer that sounds confident but is wrong?",
      options: ["It predicts likely text instead of checking facts", "It was designed to trick people on purpose", "Its stored database of answers has some typos in it", "It only makes mistakes on very hard questions"],
      answer: 0, lesson: 3, why: "A chatbot predicts likely-sounding text and doesn’t look facts up unless a tool connects it to a search. Fluent text is not proof, so check important facts." }
  ]);
})();
