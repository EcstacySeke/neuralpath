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
      answer: 3, lesson: 3, hint: "AI rules can change from class to class. When is the right time to ask?", why: "AI rules can differ by class and by assignment. When in doubt, ask before you use AI, not after, and say how you used it if it’s allowed." },
    // The pool: retakes draw from all of these
    { q: "What is true about the age rules for AI tools?",
      options: ["Every AI tool allows anyone who is 13 or older", "Each tool sets its own, so check before you sign up", "Age rules only apply to image generators", "Your school sets the age rules for every AI tool"],
      answer: 1, lesson: 1, hint: "Lesson 1 compared two chat assistants with different rules.", why: "Each company sets its own age rules in its terms of use. For example, Claude requires users to be 18 or older, and ChatGPT allows teens 13 and up with a parent’s permission." },
    { q: "You want notes from a guest speaker’s talk, so you plan to record it and use speech-to-text. What matters most?",
      options: ["Ask before you record, then check names and science terms", "Translate it first, then check the speaker’s idioms and tone", "Record quietly so the speaker talks naturally", "Trust the text as it is, since the recording got every word"],
      answer: 0, lesson: 1, hint: "Think about the speaker’s permission, and the words speech-to-text often gets wrong.", why: "Always ask permission before you record someone. Speech-to-text often mishears names and science terms, so check those against the talk or your notes." },
    { q: "Which prompt includes the most CRISP parts?",
      options: ["“Tell me about photosynthesis.”", "“Explain photosynthesis really, really well, please.”", "“I’m in 9th grade. As a patient tutor, explain photosynthesis in 5 short bullet points.”", "“Photosynthesis. Explain it. Keep it short.”"],
      answer: 2, lesson: 2, hint: "Look for context about you, a role, a clear job, limits, and a format.", why: "It gives Context (9th grade), a Role (patient tutor), an Instruction (explain photosynthesis), Specifics (short), and a Presentation (5 bullet points)." },
    { q: "In the 2025 study with nearly 1,000 high school math students, what happened to students who practiced with a plain ChatGPT-style tool?",
      options: ["They scored higher in practice and on the exam", "They did better in practice but worse on the exam", "They did worse in practice but better on the exam", "Their scores matched the students without AI"],
      answer: 1, lesson: 3, hint: "Their practice scores and their exam scores went in different directions.", why: "They did 48% better during practice but scored 17% lower on the exam, which they took without AI. Letting AI hand you answers can skip the learning." },
    { q: "Which use of AI helps you learn instead of doing the work for you?",
      options: ["Having it write the conclusion of your lab report", "Using it to answer questions during a quiz", "Pasting in its essay and changing a few words", "Asking it to quiz you with practice questions"],
      answer: 3, lesson: 3, hint: "Ask yourself: “Will I still learn this?”", why: "Practice questions make you do the thinking. The others turn in the AI’s work as yours or use AI where it isn’t allowed." }
  ]);
})();
