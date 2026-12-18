/* NeuralPath - "Check yourself": two quick questions at the end of a lesson.
   Fills every <div class="check" data-check="m2-l1"></div> on the page.
   Uses the same markup and classes as the Module 3 "What would you do?"
   scenarios (.scenario, .opts, .feedback), so it needs no extra CSS.
   No XP of its own: answering both correctly unlocks the lesson's
   "Mark lesson complete" button (app.js checks data-passed). Nothing is saved,
   and wrong answers can be retried. */
(function () {
  "use strict";
  const CHECKS = {
    "m1-l1": [
      { q: "In machine learning, where do the rules come from?",
        o: ["A programmer writes every single rule by hand", "The computer finds them by studying examples", "The user picks them in the app’s settings"],
        a: 1, n: ["That’s how a regular program works. Machine learning gets its rules another way.", "", "Settings change how an app behaves, but they don’t teach it anything."], why: "In machine learning, the computer finds its own rules from lots of examples, while a regular program follows rules a person wrote." },
      { q: "Face unlock and spam filters are examples of which type of AI?",
        o: ["General AI (AGI)", "Generative AI", "Narrow AI"],
        a: 2, n: ["General AI would handle any task a person can, and experts still debate whether it is here yet.", "Generative AI makes new text or images. These tools don’t create anything.", ""], why: "Narrow AI is built to do one specific job very well, and most of the AI you use every day is narrow AI." }
    ],
    "m1-l2": [
      { q: "In a spam filter, what is the label for each email?",
        o: ["Who sent it and which words it uses", "How many people the email went to", "Whether it is “spam” or “not spam”"],
        a: 2, n: ["The sender and the words are features: clues the model looks at. The label is the answer it should learn.", "That’s another clue about the email, so it’s a feature, not the label.", ""], why: "The label is the right answer for each example, while details like the sender and the words are features." },
      { q: "What happens each time a model goes through the training loop?",
        o: ["It guesses, checks the right answer, and adjusts", "It saves every example so it can look them up later", "A person rewrites the rules it got wrong"],
        a: 0, n: ["", "Saving examples isn’t the loop. In the loop, the model changes itself a little each time.", "In machine learning, people don’t rewrite the rules. The model adjusts itself."], why: "Each time, the model makes a guess, checks it against the right answer, and adjusts to be a little less wrong." }
    ],
    "m1-l3": [
      { q: "A model gets 40 out of 50 new test photos right. What is its accuracy?",
        o: ["40%", "80%", "90%"],
        a: 1, n: ["40 is how many it got right, not the percent. Divide 40 by 50.", "", "Check the math: 40 out of 50 is the same as 8 out of 10."], why: "Accuracy is the percent of test examples a model gets right, and 40 out of 50 is 80%." },
      { q: "In a chatbot, what is a token?",
        o: ["A fact the chatbot looked up on the web for you", "A point the chatbot earns for giving a good answer", "A small chunk of text, like a word or part of one"],
        a: 2, n: ["Chatbots don’t look things up unless a tool connects them to a search.", "Chatbots don’t earn points. Think about the pieces of text a model reads and writes.", ""], why: "A token is a small chunk of text that a model reads and writes, which can be a whole word, part of a word, or a single character." }
    ],
    "m2-l1": [
      { q: "You used speech-to-text to turn a recorded interview into notes. What should you check most carefully?",
        o: ["Names and science terms it may mishear", "The punctuation, since it never adds any", "Nothing, since it types exactly what it hears"],
        a: 0, n: ["", "Punctuation is easy to fix later. Which words are easy to mishear?", "Speech-to-text makes mistakes, especially with unusual words."], why: "Speech-to-text often mishears names and science terms, so check them, and always ask permission before you record someone." },
      { q: "Which is one of the three questions to ask before you use any AI tool?",
        o: ["Is it the most popular tool?", "How will I check its work?", "Does it have a free version?"],
        a: 1, n: ["Popular doesn’t mean right for the job.", "", "Price isn’t one of the three. One of them is about making sure the answer is right."], why: "The three questions are whether AI is allowed, whether it’s the right tool for the job, and how you will check its work." }
    ],
    "m2-l2": [
      { q: "Which part of this prompt is the Role? “I’m a 9th grader with a quiz Friday. Act as a patient tutor. Quiz me with 3 questions.”",
        o: ["“I’m a 9th grader with a quiz Friday.”", "“Quiz me with 3 questions.”", "“Act as a patient tutor.”"],
        a: 2, n: ["That sentence tells the AI about you and your situation, so it’s the Context.", "That sentence tells the AI what to do, so it’s the Instruction.", ""], why: "The Role tells the AI who to act as, while the other two parts are the Context and the Instruction." },
      { q: "You aren’t sure what kind of help you need for an assignment. Which technique fits best?",
        o: ["Ask the AI to ask you questions first", "Ask for sources, then verify them", "Give the AI an example of what you want"],
        a: 0, n: ["", "Asking for sources helps you check facts, but it won’t work out what help you need.", "To give an example, you’d already need to know what you want."], why: "When you aren’t sure what you need, flip it around and have the AI ask you a few questions so its help fits." }
    ],
    "m2-l3": [
      { q: "In the 2025 study of high school math students, what happened to those who practiced with a plain ChatGPT-style tool?",
        o: ["They did better on both practice and the exam", "They did better in practice but worse on the exam", "They did worse in practice but better on the exam"],
        a: 1, n: ["Look again at the exam, which was taken without AI.", "", "Practice with the tool went well. The surprise came on the exam."], why: "They did 48% better during practice but scored 17% lower on the exam, which was taken without AI." },
      { q: "Which request helps you learn instead of crossing the line?",
        o: ["“Here are my homework questions. Just give me the answers.”", "“Make this AI-written paragraph sound more like me.”", "“Quiz me on the French Revolution. Wait for my answers.”"],
        a: 2, n: ["Copying answers lets the AI do the thinking for you, which crosses the line.", "Passing off AI writing as your own crosses the line, even if it sounds like you.", ""], why: "Asking AI to quiz you keeps you doing the thinking, while copying answers or disguising AI text crosses the line." }
    ],
    "m3-l1": [
      { q: "What does it mean when an AI system is biased?",
        o: ["It works better for some groups of people than others", "It shares its own opinions about politics and the news", "It was built by people who wanted it to be unfair"],
        a: 0, n: ["", "Bias isn’t about opinions. It’s about who the AI works well for.", "Bias can happen even when no one means it, for example from the data."], why: "Bias is when an AI system works better for some groups than others or treats people unfairly, even if no one meant it to." },
      { q: "Which step does NIST’s 2023 framework suggest to reduce bias?",
        o: ["Check only the AI’s average accuracy for everyone", "Let the AI make big decisions so no person adds bias", "Test how well the AI works for each group of people"],
        a: 2, n: ["An average can hide a group the AI does badly for.", "NIST says the opposite: keep humans in charge of important decisions.", ""], why: "Testing each group, not just the average, shows who the AI works worse for, and NIST also says to keep humans in charge of important decisions." }
    ],
    "m3-l2": [
      { q: "What happened to the lawyers in the 2023 New York court case?",
        o: ["They won their case by having AI do all the research", "They were fined for citing court cases a chatbot made up", "They were fined for letting a chatbot argue for them in court"],
        a: 1, n: ["They didn’t win. The cases the chatbot gave them had a big problem.", "", "The chatbot didn’t argue in court. The problem was in the cases they cited."], why: "The court cases a chatbot suggested did not exist, and the judge fined the lawyers $5,000." },
      { q: "What is lateral reading?",
        o: ["Leaving the page to see what other sources say", "Reading the AI’s answer slowly, line by line", "Asking the chatbot to double-check its own work"],
        a: 0, n: ["", "Reading slowly keeps you on the same page. Lateral means going sideways to other sources.", "A chatbot can be confidently wrong about its own work, so check somewhere else."], why: "Fact-checkers open new tabs to see what other sources say, which helps them reach better conclusions faster." }
    ],
    "m3-l3": [
      { q: "Why should you keep private details out of AI tools?",
        o: ["AI tools delete every chat as soon as you close it", "Only the photos you upload are ever saved", "What you type may be stored and used to improve it"],
        a: 2, n: ["Many tools keep chats unless you change the settings.", "Text you type can be saved too, not just photos.", ""], why: "What you type or upload may be stored and used to improve the tool, so keep out passwords, addresses, and other people’s details." },
      { q: "What does the TAKE IT DOWN Act require websites to do?",
        o: ["Put a label on every AI-made image they show", "Take down reported intimate images within 48 hours", "Delete every AI-made video within 48 hours of posting"],
        a: 1, n: ["The law isn’t about labels. It’s about removing certain images when a person asks.", "", "The law isn’t about every AI video. It covers intimate images posted without consent."], why: "Since May 2026, websites must take down intimate images posted without consent within 48 hours after the person asks." }
    ]
  };

  function build(slot) {
    const id = slot.getAttribute("data-check");
    const questions = CHECKS[id];
    if (!questions || slot.hasAttribute("data-built")) return;
    slot.setAttribute("data-built", "");

    const head = document.createElement("h3");
    head.textContent = "Check yourself";
    slot.appendChild(head);
    const intro = document.createElement("p");
    intro.className = "check-intro";
    intro.textContent = "Answer both correctly to unlock Mark lesson complete. You can try again as many times as you need.";
    slot.appendChild(intro);
    const right = new Set();

    questions.forEach(function (item, i) {
      const qid = "check-" + id + "-q" + (i + 1);
      const d = document.createElement("div");
      d.className = "scenario";
      // The live region is a wrapper that is always rendered: the empty .feedback inside it is hidden by CSS,
      // so putting the live region on the wrapper means only its text changes and every answer is announced.
      d.innerHTML = "<h4 id=\"" + qid + "\"></h4><div class=\"opts\" role=\"group\" aria-labelledby=\"" + qid + "\"></div><div class=\"check-live\" aria-live=\"polite\"><p class=\"feedback\"></p></div>";
      d.querySelector("h4").textContent = item.q;
      const opts = d.querySelector(".opts"), fb = d.querySelector(".feedback");
      item.o.forEach(function (txt, j) {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = txt; b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () {
          const ok = j === item.a;
          opts.querySelectorAll("button").forEach(function (x) { x.classList.remove("right", "wrong"); x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          void b.offsetWidth;   // restart the shake/pop animation even when the same button is clicked again
          b.classList.add(ok ? "right" : "wrong");
          fb.className = "feedback " + (ok ? "good" : "bad");
          fb.textContent = ok ? "Correct. " + item.why : "Not quite. " + (item.n && item.n[j] ? item.n[j] + " " : "Look back at this lesson. ") + "Try another answer.";
          if (ok) right.add(i); else right.delete(i);
          if (right.size === questions.length) {
            slot.setAttribute("data-passed", "");
            document.dispatchEvent(new CustomEvent("np:check-passed", { detail: slot }));
          } else if (slot.hasAttribute("data-passed")) {
            // A right answer changed to a wrong one: the lesson's button locks again
            slot.removeAttribute("data-passed");
            document.dispatchEvent(new CustomEvent("np:check-unpassed", { detail: slot }));
          }
          if (window.NP && NP.answer) NP.answer(ok, b); else if (window.NP && NP.sfx) NP.sfx(ok ? "correct" : "wrong");
        });
        opts.appendChild(b);
      });
      slot.appendChild(d);
    });
  }

  function init() {
    document.querySelectorAll(".check[data-check]").forEach(build);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
