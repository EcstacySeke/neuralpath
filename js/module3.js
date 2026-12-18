/* NeuralPath - Module 3: "What would you do?" scenarios and the module quiz */
(function () {
  "use strict";
  const scenarios = [
    { s: "A chatbot gives you a great quote for your essay and says it’s from a famous scientist.",
      o: ["Ask the chatbot whether the quote is real, then use it.", "Use it, and cite the chatbot as where you found it.", "Search for the quote in a trusted source first."],
      a: 2, n: ["Asking the same chatbot isn’t checking. It can say a made-up quote is real.", "Citing the chatbot doesn’t make the quote real. AI can invent quotes.", ""], why: "AI can invent quotes, and asking the same chatbot is not checking. Find the quote in a trusted source before you use it." },
    { s: "An AI homework helper asks for your full name, school, and home address to “personalize” answers.",
      o: ["Don’t share them. It doesn’t need them to help you.", "Share them if the app has a privacy policy.", "Share your first name and school, but not your address."],
      a: 0, n: ["", "A privacy policy doesn’t mean the app needs your details.", "Even your name and school are more than a homework tool needs."], why: "Protect personal information. A homework tool doesn’t need your name, school, or address." },
    { s: "Your teacher allows AI for brainstorming on a project, and you used it to come up with ideas.",
      o: ["Say nothing, since AI was allowed for brainstorming.", "Mention how you used AI in a short AI use statement.", "Mention it only if your teacher asks you about it."],
      a: 1, n: ["Allowed doesn’t mean hidden. Teachers still want to know how you used it.", "", "Waiting to be asked isn’t being open about it."], why: "Being open about AI use is honest and follows the assignment rules." },
    { s: "A shocking video of a celebrity saying something awful is going viral.",
      o: ["Check whether trusted news sources confirm it first.", "Share it, but add a note that it might be fake.", "Trust it if a verified account posted it."],
      a: 0, n: ["", "A note doesn’t stop a fake from spreading once you share it.", "Verified accounts get fooled by deepfakes too."], why: "It could be a deepfake, and deepfakes look real. Check the source before you believe or share." },
    { s: "The syllabus says “no AI writing” on this essay. A friend says it’s fine to use AI “just to fix the wording.”",
      o: ["Use it. Fixing wording isn’t really AI writing.", "Use a grammar tool instead, since it isn’t a chatbot.", "First ask your teacher whether wording help counts."],
      a: 2, n: ["The rule says no AI writing, and wording help might count.", "Many grammar tools use AI too, and some rewrite whole paragraphs.", ""], why: "“No AI writing” could include wording help, so ask first. Grammar tools use AI too, and some rewrite whole paragraphs." },
    { s: "A classmate made a fake AI image of another student as a “joke” and asks you to share it in the group chat.",
      o: ["Share it only with friends who will get the joke.", "Don’t share it. Tell a trusted adult if it could hurt them.", "Reply that it isn’t funny, but leave it in the chat."],
      a: 1, n: ["Even a small group can spread it, and it can still hurt the person.", "", "Leaving it in the chat lets it keep spreading."], why: "Fake images of real people can cause real harm, and some are illegal. Don’t spread them, and get help from a trusted adult." }
  ];
  const box = document.getElementById("scenarios");
  const dots = document.getElementById("scenDots");
  const score = document.getElementById("scenScore");
  const right = new Set();

  function paint() {
    dots.innerHTML = scenarios.map(function (_, i) { return '<i class="' + (right.has(i) ? "on" : "") + '"></i>'; }).join("");
    score.textContent = right.size + " of " + scenarios.length + " situations handled responsibly";
    score.className = "feedback";
    let wasDone = false;
    try { wasDone = !!NP.progress().m3.demo; } catch (e) {}
    if (wasDone && right.size < scenarios.length) {
      score.className = "feedback good";
      score.textContent = "Activity complete. Replay any situation to practice.";
      return;
    }
    if (right.size === scenarios.length) {
      score.className = "feedback good";
      score.textContent += ". Activity complete.";
      // Let the right-answer chime finish before the module step sound plays
      NP.completeDemo("m3", 420);
    }
  }

  scenarios.forEach(function (sc, i) {
    const d = document.createElement("div");
    d.className = "scenario";
    d.innerHTML = "<h3>Situation " + (i + 1) + "</h3><p>" + sc.s + "</p><div class=\"opts\" role=\"group\" aria-label=\"Choices for situation " + (i + 1) + "\"></div><div class=\"scenario-live\" aria-live=\"polite\"><p class=\"feedback\"></p></div>";
    const opts = d.querySelector(".opts"), fb = d.querySelector(".feedback");
    sc.o.forEach(function (txt, j) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = txt; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        opts.querySelectorAll("button").forEach(function (x) { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        void b.offsetWidth;   // restart the shake/pop animation even when the same button is clicked again
        NP.answer(j === sc.a, b);
        if (j === sc.a) {
          b.classList.add("right"); fb.className = "feedback good"; fb.textContent = "Correct. " + sc.why; right.add(i);
        } else {
          b.classList.add("wrong"); fb.className = "feedback bad"; fb.textContent = "Not quite. " + sc.n[j] + " Try another choice."; right.delete(i);
        }
        paint();
      });
      opts.appendChild(b);
    });
    box.appendChild(d);
  });
  dots.innerHTML = scenarios.map(function () { return "<i></i>"; }).join("");

  NP.initQuiz("m3", [
    { q: "In the Gender Shades study, what is one likely reason the systems made far more mistakes on darker-skinned women?",
      options: ["The companies set the systems up to favor some groups", "The photos of darker-skinned women were lower quality", "The systems were older models that were never updated", "The face photo sets were mostly lighter-skinned"],
      answer: 3, lesson: 1, hint: "Bias often starts with who is in the data, not with anyone’s plan.", why: "The face photo sets the researchers checked were mostly lighter-skinned. When data leaves out a group, the AI is often weaker for that group." },
    { q: "A chatbot suggests a book for your report, with a title, an author, and a year. Your library and every bookstore site have no record of it. What is this?",
      options: ["A refusal, because the AI wasn’t sure of the answer", "A hallucination: a confident answer that was made up", "A deepfake, because the book information is fake", "Bias, because the AI prefers some kinds of books"],
      answer: 1, lesson: 2, hint: "Ask yourself: is this a fake photo or video, or a made-up fact?", why: "Believable but made-up information is a hallucination, like the fake court cases in Lesson 2. A deepfake is a realistic fake photo, video, or voice recording, not a made-up fact." },
    { q: "A chatbot gives you a statistic and a link for your report. What should you do first?",
      options: ["Ask the chatbot if it’s sure about the number", "Use it, since a link means the source must be real", "Open the link and check it says the same thing", "Ask a second chatbot the same question"],
      answer: 2, lesson: 2, hint: "Checking means going to the source, not asking again.", why: "Asking the same chatbot, or another one, is not checking. Open the source and confirm it exists and says the same thing." },
    { q: "Which is safe to type into an AI chatbot?",
      options: ["A question about how photosynthesis works", "Your home address, so it can plan your route", "A friend’s phone number for a group text", "Your school login, so it can see your grades"],
      answer: 0, lesson: 3, hint: "Pick the one that shares nothing private about you or anyone else.", why: "Ask about topics, not personal information about you or anyone else." },
    { q: "Your teacher allows AI for an assignment and you used it. What is the honest thing to do?",
      options: ["Nothing, since AI was allowed for this assignment", "Say how you used it, and cite any AI text you use", "Reword the AI text so you don’t need to cite it", "Mention it only if your teacher asks about it"],
      answer: 1, lesson: 3, hint: "Being allowed to use AI and being open about using it are two different things.", why: "Being allowed to use AI doesn’t mean hiding it. Write a short AI use statement, and cite AI text the same way you cite any other source." },
    // The pool: retakes draw from all of these
    { q: "Which is a good way to reduce bias in an AI system?",
      options: ["Train it only on the data that is easiest to collect", "Test how well it works for each group of people", "Keep its results hidden from the people it affects", "Let it decide with no person checking its work"],
      answer: 1, lesson: 1, hint: "Lesson 1 listed ways that catch uneven results before they hurt anyone.", why: "Diverse data, testing for each group, and human oversight all help reduce bias. Testing each group shows whether the system works worse for some people." },
    { q: "A face-unlock system learned from photos where 85% of the people were from Group A and 15% were from Group B. What is most likely?",
      options: ["It works about equally well for both groups", "It works better for Group B, since that data is newer", "It works better for Group A, the group it saw most", "It refuses to unlock for anyone in Group B"],
      answer: 2, lesson: 1, hint: "A model learns most about the examples it sees most.", why: "When one group fills most of the training data, the system usually works best for that group and makes more mistakes for the others, as in the Gender Shades study." },
    { q: "What happened to the lawyers in the real case from Lesson 2?",
      options: ["They won the case because the chatbot was right", "They were praised for using AI to work faster", "Nothing, because nobody checked the cases", "They were fined for citing cases a chatbot made up"],
      answer: 3, lesson: 2, hint: "The court checked the cases the lawyers cited.", why: "The lawyers cited court cases that a chatbot made up, and a judge fined them. Trusting a hallucination without checking it can cause real harm." },
    { q: "What is a deepfake?",
      options: ["A realistic fake photo, video, or voice made with AI", "A chatbot answer that includes a made-up fact", "A password that is very hard for AI to guess", "A news story that hasn’t been fact-checked yet"],
      answer: 0, lesson: 3, hint: "Lesson 3 separates fake media from made-up facts.", why: "A deepfake is a realistic fake photo, video, or voice recording made with AI. A made-up fact in a chatbot answer is a hallucination." },
    { q: "A friend wants to make a funny AI video of a classmate saying things they never said. What should you tell them?",
      options: ["It’s fine if they only share it in a group chat", "Don’t make it: never make deepfakes of real people", "It’s fine as long as they label it as a joke", "Ask the AI tool whether the video is allowed"],
      answer: 1, lesson: 3, hint: "Think about the classmate, not the tool.", why: "A fake video of a real person can hurt them and spread beyond a group chat. Never make deepfakes of real people, even as a joke." }
  ]);
})();
