/* NeuralPath - Module 2 quiz */
(function () {
  "use strict";
  NP.initQuiz("m2", [
    { q: "You need to understand a news article written in Spanish for a history project. Which tool fits best, and what should you watch out for?",
      options: ["An image generator, because images can look fake", "A coding assistant, because code can have bugs", "A translation tool, because it can miss idioms and tone", "A speech-to-text tool, because it can mishear names"],
      answer: 2, why: "Translation tools are made for this job, but they can miss idioms, tone, and context. Double-check any part you plan to quote." },
    { q: "In the CRISP method, what does the P (Presentation) part tell the AI?",
      options: ["Who it should act as", "Your grade and class", "Which websites to search", "What the answer should look like, such as a table or a numbered list"],
      answer: 3, why: "Presentation is the format of the answer. Context is who you are, Role is who the AI acts as, Instruction is the job, and Specifics are your limits." },
    { q: "An AI's first explanation of a topic is too advanced for you. What is the best next step?",
      options: ["Follow up with something like \"Explain that again for a 9th grader using a sports example.\"", "Give up, because AI can't help with this topic", "Copy the answer into your notes anyway", "Ask the exact same question again, word for word"],
      answer: 0, why: "Iterating is a key technique. Treat the first answer as a draft and refine it with a follow-up prompt." },
    { q: "Your teacher allows AI feedback on essays, but not AI writing. Which request stays within the rules?",
      options: ["\"Rewrite my essay so it sounds better.\"", "\"Point out my 3 weakest paragraphs and explain why, without rewriting them.\"", "\"Write a conclusion I can paste in.\"", "\"Reword my essay so it passes an AI detector.\""],
      answer: 1, why: "Asking for feedback keeps the ideas and the writing yours. The other choices have the AI do the writing or hide AI use." },
    { q: "You aren't sure whether AI is allowed for brainstorming on a new assignment. What should you do?",
      options: ["Use it and hope it's fine", "Use it, but don't mention it", "Ask your teacher before you use it", "Assume every class has the same rules"],
      answer: 2, why: "AI rules can differ by class and by assignment. When in doubt, ask first, and say how you used AI if it's allowed." }
  ]);
})();
