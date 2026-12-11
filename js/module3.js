/* NeuralPath - Module 3: "What would you do?" scenarios and the module quiz */
(function () {
  "use strict";
  const scenarios = [
    { s: "A chatbot gives you a great quote for your essay and says it’s from a famous scientist.",
      o: ["Ask the chatbot whether the quote is real, then use it.", "Use it, and cite the chatbot as where you found it.", "Search for the quote in a trusted source first."],
      a: 2, why: "AI can invent quotes, and asking the same chatbot is not checking. Find the quote in a trusted source before you use it." },
    { s: "An AI homework helper asks for your full name, school, and home address to “personalize” answers.",
      o: ["Don’t share them. It doesn’t need them to help you.", "Share them if the app has a privacy policy.", "Share your first name and school, but not your address."],
      a: 0, why: "Protect personal information. A homework tool doesn’t need your name, school, or address." },
    { s: "Your teacher allows AI for brainstorming on a project, and you used it to come up with ideas.",
      o: ["Say nothing, since AI was allowed for brainstorming.", "Mention how you used AI in a short AI use statement.", "Mention it only if your teacher asks you about it."],
      a: 1, why: "Being open about AI use is honest and follows the assignment rules." },
    { s: "A shocking video of a celebrity saying something awful is going viral.",
      o: ["Check whether trusted news sources confirm it first.", "Share it, but add a note that it might be fake.", "Trust it if a verified account posted it."],
      a: 0, why: "It could be a deepfake, and deepfakes look real. Check the source before you believe or share." },
    { s: "The syllabus says no AI on this essay. A friend says it’s fine to use AI “just to fix the wording.”",
      o: ["Use it. Fixing wording isn’t really AI writing.", "Use a grammar tool instead, since it isn’t a chatbot.", "Ask your teacher whether wording help counts first."],
      a: 2, why: "When the rule isn’t clear, ask before you use any AI. Grammar tools use AI too, and some rewrite whole paragraphs." },
    { s: "A classmate made a fake AI image of another student as a “joke” and asks you to share it in the group chat.",
      o: ["Share it only with friends who will get the joke.", "Don’t share it. Tell a trusted adult if it could hurt them.", "Reply that it isn’t funny, but leave it in the chat."],
      a: 1, why: "Fake images of real people can cause real harm, and some are illegal. Don’t spread them, and get help from a trusted adult." }
  ];
  const box = document.getElementById("scenarios");
  const dots = document.getElementById("scenDots");
  const score = document.getElementById("scenScore");
  const right = new Set();

  function paint() {
    dots.innerHTML = scenarios.map(function (_, i) { return '<i class="' + (right.has(i) ? "on" : "") + '"></i>'; }).join("");
    score.textContent = right.size + " of " + scenarios.length + " situations handled responsibly";
    score.className = "feedback";
    if (right.size === scenarios.length) {
      score.className = "feedback good";
      score.textContent += ". Activity complete.";
      NP.completeDemo("m3");
    }
  }

  scenarios.forEach(function (sc, i) {
    const d = document.createElement("div");
    d.className = "scenario";
    d.innerHTML = "<h3>Situation " + (i + 1) + "</h3><p>" + sc.s + "</p><div class=\"opts\" role=\"group\" aria-label=\"Choices for situation " + (i + 1) + "\"></div><p class=\"feedback\" aria-live=\"polite\"></p>";
    const opts = d.querySelector(".opts"), fb = d.querySelector(".feedback");
    sc.o.forEach(function (txt, j) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = txt; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        opts.querySelectorAll("button").forEach(function (x) { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        NP.sfx(j === sc.a ? "correct" : "wrong");
        if (j === sc.a) {
          b.classList.add("right"); fb.className = "feedback good"; fb.textContent = "Correct. " + sc.why; right.add(i);
        } else {
          b.classList.add("wrong"); fb.className = "feedback bad"; fb.textContent = "Not quite. Which choice is honest and keeps people safe?"; right.delete(i);
        }
        paint();
      });
      opts.appendChild(b);
    });
    box.appendChild(d);
  });
  dots.innerHTML = scenarios.map(function () { return "<i></i>"; }).join("");

  NP.initQuiz("m3", [
    { q: "In the Gender Shades study, why did face-analysis systems make far more mistakes on darker-skinned women?",
      options: ["The companies set the systems up to favor some groups", "AI is just math, so the testers must have made errors", "The systems were older models that were never updated", "Their photo data had far fewer darker-skinned faces"],
      answer: 3, why: "The photos used to build and test such systems included far fewer darker-skinned faces. Unbalanced data is one of the most common causes of AI bias." },
    { q: "A chatbot suggests a book for your report, with a title, an author and a year. Your library and every bookstore site have no record of it. What is this?",
      options: ["A refusal, because the AI wasn’t sure of the answer", "A hallucination: a confident answer that was made up", "A deepfake, because the book information is fake", "Bias, because the AI prefers some kinds of books"],
      answer: 1, why: "Believable but made-up information is a hallucination, like the fake court cases in Lesson 2. A deepfake is fake media that someone made on purpose." },
    { q: "A chatbot gives you a statistic and a link for your report. What should you do first?",
      options: ["Ask the chatbot if it’s sure about the number", "Use it, since a link means the source must be real", "Open the link and check it says the same thing", "Ask a second chatbot the same question"],
      answer: 2, why: "Asking the same chatbot, or another one, is not checking. Open the source and confirm it exists and says the same thing." },
    { q: "Which is safe to type into an AI chatbot?",
      options: ["A question about how photosynthesis works", "Your home address, so it can plan your route", "A friend’s phone number for a group text", "Your school login, so it can see your grades"],
      answer: 0, why: "Ask about topics, not personal information about you or anyone else." },
    { q: "Your teacher allows AI for an assignment and you used it. What is the honest thing to do?",
      options: ["Nothing, since AI was allowed for this assignment", "Say how you used it, and cite any AI text you use", "Reword the AI text so you don’t need to cite it", "Mention it only if your teacher asks about it"],
      answer: 1, why: "Being allowed to use AI doesn’t mean hiding it. An AI use statement and a citation are like citing any other source." }
  ]);
})();
