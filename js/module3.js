/* NeuralPath - Module 3: "What would you do?" scenarios and the module quiz */
(function () {
  "use strict";
  const scenarios = [
    { s: "A chatbot gives you a great quote for your essay and says it's from a famous scientist.",
      o: ["Paste it in. The AI said who said it.", "Search for the quote in a trusted source before using it.", "Change a few words so it's yours."],
      a: 1, why: "AI can invent quotes. Always verify before you use one." },
    { s: "An AI homework helper asks for your full name, school, and home address to \"personalize\" answers.",
      o: ["Give it everything. It's just a tool.", "Give only your address.", "Don't share it. The tool doesn't need personal details to help."],
      a: 2, why: "Protect personal information. A homework tool doesn't need your address." },
    { s: "Your teacher allows AI for brainstorming on a project, and you used it to come up with ideas.",
      o: ["Mention how you used AI in a short AI use statement.", "Hide it so your project looks more original.", "Let the AI write the whole final project too."],
      a: 0, why: "Being open about AI use is honest and follows the assignment rules." },
    { s: "A shocking video of a celebrity saying something awful is going viral.",
      o: ["Share it right away before it gets taken down.", "Check whether trusted news sources confirm it. It could be a deepfake.", "Comment on it to tell everyone it's true."],
      a: 1, why: "Deepfakes look real. Check the source before you believe or share." },
    { s: "The syllabus says no AI on this essay. A friend says it's fine to use AI \"just to fix the wording.\"",
      o: ["Use it. Fixing wording isn't really AI writing.", "Ask your teacher whether wording help counts before you use any AI.", "Use it, then reword the result so no one can tell."],
      a: 1, why: "When the rule isn't clear, ask first. Rewording AI text to hide it is still breaking the rule." },
    { s: "A classmate made a fake AI image of another student as a \"joke\" and asks you to share it in the group chat.",
      o: ["Share it. Everyone knows it's fake.", "Don't share it, and tell a trusted adult if it could hurt the student.", "Edit it to make it funnier first."],
      a: 1, why: "Fake images of real people can cause real harm, and some are illegal. Don't spread them." }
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
      score.textContent += ". Activity complete!";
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
        if (j === sc.a) {
          b.classList.add("right"); fb.className = "feedback good"; fb.textContent = "Good choice! " + sc.why; right.add(i);
        } else {
          b.classList.add("wrong"); fb.className = "feedback bad"; fb.textContent = "Think again. Which choice protects you and others?"; right.delete(i);
        }
        paint();
      });
      opts.appendChild(b);
    });
    box.appendChild(d);
  });
  dots.innerHTML = scenarios.map(function () { return "<i></i>"; }).join("");

  NP.initQuiz("m3", [
    { q: "In the Gender Shades study, why did face-analysis systems make far more mistakes on darker-skinned women?", options: ["The cameras were broken", "The data used to build and test the systems included far fewer darker-skinned faces", "The companies did it on purpose", "Face analysis can never work"], answer: 1, why: "Unbalanced data is one of the most common causes of AI bias." },
    { q: "What is an AI \"hallucination\"?", options: ["When AI sees ghosts", "A confident-sounding answer that is false or made up", "When the computer crashes", "A type of image filter"], answer: 1, why: "AI can generate believable but false information, like the fake court cases in Lesson 2." },
    { q: "A chatbot gives you a statistic and a link for your report. What should you do first?", options: ["Copy both into your report", "Open the link and confirm the source exists and says the same thing", "Ask the chatbot if it's sure", "Round the number so it looks better"], answer: 1, why: "Asking the chatbot again is not checking. Confirm the claim in the actual source." },
    { q: "Which is safe to type into an AI chatbot?", options: ["Your password", "Your home address", "A question about how photosynthesis works", "A photo of your friend without asking"], answer: 2, why: "Ask about topics, not personal information about you or anyone else." },
    { q: "Your teacher allows AI for an assignment and you used it. What is the honest thing to do?", options: ["Hide that you used it", "Explain how you used it, and cite any AI text you include", "Let it write everything", "Use it but delete your notes"], answer: 1, why: "An AI use statement and a citation are like citing any other source." }
  ]);
})();
