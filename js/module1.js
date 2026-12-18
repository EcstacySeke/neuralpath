/* NeuralPath - Module 1: "AI or not?" quick check and the module quiz */
(function () {
  "use strict";
  const items = [
    { t: "A phone that unlocks by recognizing your face", ai: true, why: "It learned the patterns of your face from images.", no: "Could anyone write a rule for every face? It studied photos of you." },
    { t: "A calculator adding 24 + 18", ai: false, why: "It follows fixed math rules. Nothing is learned.", no: "24 + 18 is always 42. Does a calculator need to learn that?" },
    { t: "A streaming app suggesting a show you might like", ai: true, why: "It predicts what you’ll like from your history and millions of other viewers.", no: "How could it know your taste without learning from what you watch?" },
    { t: "An email filter that catches new kinds of spam", ai: true, why: "It learned what spam looks like, so it can catch messages it has never seen.", no: "Catching new kinds of spam takes more than a fixed list of rules." },
    { t: "A microwave timer counting down from 2:00", ai: false, why: "It only counts down. A person programmed every step.", no: "Counting down is the same fixed steps every time. What would it learn?" },
    { t: "A spreadsheet adding a column with =SUM()", ai: false, why: "A formula follows exact rules a person wrote.", no: "=SUM() does exactly the same thing every time. What would it learn?" }
  ];
  // Figure 3: pick the next token. The sentence grows by the chosen token, and a note says what that choice means.
  const tokBox = document.querySelector(".token-demo");
  const tokOut = document.getElementById("tokOut");
  if (tokBox && tokOut) {
    const said = tokBox.querySelector(".tok-said");
    const NOTES = [
      "The model picks “Paris,” the most likely token. A real chatbot then predicts the next token the same way, one piece at a time, until the answer is done. Try the other two tokens to see what changes.",
      "“Lyon” is possible but unlikely. Chatbots usually pick a likely token, but not always the top one, so the same question can get different answers. A less likely pick is one way mistakes slip in.",
      "“a” still fits, because the sentence could go on: “a city on the Seine.” The model only needs a likely next piece of text, not a fact it looked up."
    ];
    let added = null;
    tokBox.querySelectorAll("[data-tok]").forEach(function (b) {
      b.addEventListener("click", function () {
        const i = Number(b.getAttribute("data-tok"));
        tokBox.querySelectorAll("[data-tok]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        if (!added) { added = document.createElement("span"); added.className = "tok tok-new"; said.appendChild(added); }
        added.textContent = b.firstChild.textContent.trim();
        added.classList.remove("pop"); void added.offsetWidth; added.classList.add("pop");
        tokOut.textContent = NOTES[i];
        if (window.NP && NP.sfx) NP.sfx("select", { n: i + 1 });
      });
    });
  }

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
    // The explanation goes under the item's own text, beside the buttons, so the rows below do not jump
    row.innerHTML = '<span class="sort-main"><span class="sort-text">' + it.t + '</span><span class="why" hidden></span></span>' +
      '<span class="choices" role="group" aria-label="AI or not: ' + it.t + '">' +
      '<button type="button" data-v="1" aria-pressed="false">AI</button><button type="button" data-v="0" aria-pressed="false">Not AI</button></span>';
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
        why.textContent = ok ? "Correct. " + it.why : "Not quite. " + it.no;
        if (ok) correct.add(i); else correct.delete(i);
        score.textContent = correct.size + " of " + items.length + " correct" + (correct.size === items.length ? ". Nice work." : ". Get all " + items.length + " right to finish this check.");
        score.className = "feedback" + (correct.size === items.length ? " good" : "");
        const box2 = document.getElementById("sorter-box");
        if (box2) {
          if (correct.size === items.length) { box2.setAttribute("data-passed", ""); document.dispatchEvent(new CustomEvent("np:check-passed", { detail: box2 })); }
          else if (box2.hasAttribute("data-passed")) { box2.removeAttribute("data-passed"); document.dispatchEvent(new CustomEvent("np:check-unpassed", { detail: box2 })); }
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
      answer: 2, lesson: 1, hint: "Think about where the rules come from: a person, or the examples.", why: "In machine learning, the computer finds its own rules from lots of examples. In a regular program, a person writes every rule." },
    { q: "Your phone’s photo app sorts pictures into “pets,” “food,” and “people.” It learned this from millions of labeled photos. Which type of AI is it?",
      options: ["Narrow AI, because it does one job it learned", "General AI, because it recognizes many things", "Generative AI, because it makes new albums", "Not AI, because it just sorts your photos"],
      answer: 0, lesson: 1, hint: "Count how many jobs it does, and ask whether it makes anything new.", why: "Sorting photos is one specific job, so it is narrow AI, even though it knows many kinds of pictures. It learned the job from labeled examples." },
    { q: "Maya’s fruit sorter gets all 20 of its training examples right, but only 11 of 20 new fruits. What most likely happened?",
      options: ["It learned the pattern well, since it aced training", "It needs a faster computer to sort new fruit", "It made up new kinds of fruit, a hallucination", "It memorized its examples instead of the pattern"],
      answer: 3, lesson: 3, hint: "It was great on the examples it studied and poor on new ones. Lesson 3 has a word for that.", why: "Doing well on training data but badly on new data is overfitting. Testing on new examples catches it, and more varied examples help fix it." },
    { q: "At its core, how does a large language model write a response?",
      options: ["It copies a matching answer saved in a database", "It predicts a likely next token, over and over", "It searches the web and pastes in the top result", "It checks each fact before it writes a sentence"],
      answer: 1, lesson: 3, hint: "Remember Figure 3, “The capital of France is…”. What is the model doing at each step?", why: "An LLM writes one token at a time, each time predicting a likely next piece of text based on everything before it." },
    { q: "A spam filter learns from emails labeled “spam” or “not spam.” What are its features?",
      options: ["Details it looks at, like the sender and the words", "The right answers, “spam” or “not spam”", "The finished pattern it learned from the emails", "New emails it has not seen during training"],
      answer: 0, lesson: 2, hint: "The label is the right answer. Features are what the model looks at to find it.", why: "Features are the details a model pays attention to, like who sent an email and which words it uses. The label is the right answer, and the model is the finished pattern." },
    // The pool: retakes draw from all of these
    { q: "Why can a chatbot give an answer that sounds confident but is wrong?",
      options: ["It predicts likely text instead of checking facts", "It was designed to trick people on purpose", "Its stored database of answers has some typos in it", "It only makes mistakes on very hard questions"],
      answer: 0, lesson: 3, hint: "Does a chatbot look facts up, or does it do something else?", why: "A chatbot predicts likely-sounding text and doesn’t look facts up unless a tool connects it to a search. Fluent text is not proof, so check important facts." },
    { q: "Which list shows the training loop in the right order?",
      options: ["Check, guess, adjust, then stop", "Adjust, check, guess, then repeat", "Guess, check, adjust, then repeat", "Guess, adjust, repeat, then check"],
      answer: 2, lesson: 2, hint: "The model has to make a prediction before there is anything to check.", why: "Training repeats guess, check, and adjust, often millions of times. Each round makes the model a little less wrong, and the finished pattern is the model." },
    { q: "A team trains a pet-photo sorter, but by mistake half of its cat photos are labeled “dog.” What will most likely happen?",
      options: ["It will notice the bad labels and fix them itself", "It will learn the wrong pattern and mix up cats and dogs", "It will be fine, since most of the dog labels are right", "It will refuse to train until someone fixes the labels"],
      answer: 1, lesson: 2, hint: "A model can only learn from the examples it is given.", why: "Garbage in, garbage out: a model copies the patterns in its data, mistakes included. Wrong labels teach it wrong answers." },
    { q: "Which of these is generative AI?",
      options: ["A bank app that flags a strange purchase as fraud", "A spam filter that sorts email into two folders", "A streaming app that recommends your next show", "A tool that writes a new poem from a short prompt"],
      answer: 3, lesson: 1, hint: "Generative AI makes something new. Which one creates content?", why: "Generative AI creates new text, images, audio, or code. The others flag, sort, or recommend, which are predicting jobs, not creating ones." },
    { q: "Why should a model be tested on examples it did not train on?",
      options: ["Testing on new examples makes the model train faster", "New examples are always easier than the training ones", "It shows whether it learned the pattern or just memorized", "It lets the model copy the answers from the new examples"],
      answer: 2, lesson: 3, hint: "A student who memorized last year’s answer key can still fail a new test.", why: "New examples show whether the model learned the real pattern. A model that only memorized its training data, called overfitting, does well in training and poorly on new data." }
  ]);
})();
