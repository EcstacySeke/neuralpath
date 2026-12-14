/* NeuralPath - Module 2 quiz */
(function () {
  "use strict";
  NP.initQuiz("m2", [
    { q: "You need to understand a news article written in Spanish for a history project. Which tool fits best, and what should you watch out for?",
      options: ["Translation, but it can’t handle a whole article", "Translation, but it can miss idioms and tone", "Speech-to-text, but it often mishears names", "Writing feedback, but it can erase your voice"],
      answer: 1, lesson: 1, hint: "Pick the tool made for written text in another language, then think about what can get lost.", why: "Translation tools are made for this job, but they can miss idioms, tone, and context. Double-check any part you plan to quote." },
    { q: "In the CRISP method, what does the P (Presentation) part tell the AI?",
      options: ["Who it should act as, such as a patient tutor", "Who you are, such as your grade and class", "Your limits, such as length or words to avoid", "How the answer should look, such as a table"],
      answer: 3, lesson: 2, hint: "Each CRISP letter covers a different part of a prompt. Two of these choices describe Context and Role.", why: "Presentation is the format of the answer. Context is who you are, Role is who the AI acts as, Instruction is the job, and Specifics are your limits." },
    { q: "An AI’s first explanation of a topic is too advanced for you. What is the best next step?",
      options: ["Follow up and ask it to explain at your level", "Ask the same question again, word for word", "Open a new chat and hope it comes out simpler", "Copy it into your notes and reread it later"],
      answer: 0, lesson: 2, hint: "Treat the first answer as a draft. What gets you a better second one?", why: "Iterating is a key technique. Treat the first answer as a draft and follow up, like “Explain that again for a 9th grader using a sports example.”" },
    { q: "Your teacher allows AI feedback on essays, but not AI writing. Which request stays within the rules?",
      options: ["“Reword my essay so it reads more smoothly.”", "“Write a stronger conclusion from my ideas.”", "“Tell me which paragraph is weakest and why.”", "“Rewrite my intro so it sounds more like me.”"],
      answer: 2, lesson: 3, hint: "Look for the request that leaves all of the writing to you.", why: "Asking for feedback keeps the ideas and the writing yours. The other requests have the AI write part of the essay." },
    { q: "You aren’t sure whether AI is allowed for brainstorming on a new assignment. What should you do?",
      options: ["Use it, since brainstorming isn’t really writing", "Follow the AI rules from your last class", "Use it now and ask your teacher afterward", "Ask your teacher before you use any AI"],
      answer: 3, lesson: 3, hint: "AI rules can change from class to class. When is the right time to ask?", why: "AI rules can differ by class and by assignment. When in doubt, ask before you use AI, not after, and say how you used it if it’s allowed." }
  ]);
})();
