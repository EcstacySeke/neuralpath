/* NeuralPath - Module 2 activity: Prompt Builder
   Students build a prompt from the five CRISP parts (Context, Role, Instruction,
   Specifics, Presentation), see it assembled live, and score it with simple rules.
   Everything runs in the browser: no AI, no network requests, no libraries. */
(function () {
  "use strict";

  var root = document.getElementById("promptBuilder");
  if (!root) return;

  var PASS_SCORE = 80;   // score needed to complete the activity
  var ETHICS_CAP = 40;   // highest possible score when a prompt asks AI to do the work
  var SANITY_CAP = 60;   // highest possible score when a box isn't a real phrase, boxes copy each other, or the topic is missing
  var PART_MIN = 10;     // every part needs at least this many of its 20 points...
  var BALANCE_CAP = 70;  // ...or the total is capped here, so no part can be skipped
  var NB = " ";     // keeps a number next to its unit ("80 points")

  /* minWords: shortest text that reads as a phrase.
     glueFrom: from this many words on, the text needs at least one small linking word
     (a, the, to, me, with...), so a list of keywords doesn't pass as a sentence. */
  var PARTS = [
    { key: "context", letter: "C", name: "Context", minWords: 6, glueFrom: 5,
      redo: "Write a full sentence about you and your class, like",
      emptyTip: "Empty. Say your grade, your class, and what’s coming up.",
      strong: "Strong. It gives your level, your topic, and your goal." },
    { key: "role", letter: "R", name: "Role", minWords: 3, glueFrom: 4,
      redo: "Write it as a phrase, like",
      emptyTip: "Empty. Tell the AI who to be, like a patient tutor.",
      strong: "Strong. The AI knows exactly who to be." },
    { key: "instruction", letter: "I", name: "Instruction", minWords: 4, glueFrom: 5,
      redo: "Start with an action verb, like",
      emptyTip: "Empty. Start with an action verb and say how many.",
      strong: "Strong. A clear job, with a number." },
    { key: "specifics", letter: "S", name: "Specifics", minWords: 4, glueFrom: 5,
      redo: "Write a real limit or rule, like",
      emptyTip: "Empty. Set a level or a length, plus one rule.",
      strong: "Strong. Clear limits and a rule to follow." },
    { key: "presentation", letter: "P", name: "Presentation", minWords: 3, glueFrom: 6,
      redo: "Describe how the answer should look, like",
      emptyTip: "Empty. Say how the answer should look, like a numbered list.",
      strong: "Strong. The AI knows what the answer should look like." }
  ];

  /* ---------- The three school tasks ----------
     topic: a school subject or topic that fits the task. Context or Instruction must name one.
     nouns: task words that naturally show up in several boxes, so they never count as copying.
     chips: short starter phrases students can tap to add (written to read well together).
     expert: one strong version of the whole prompt, shown after scoring. */
  var TASKS = {
    study: {
      goal: /\b(quiz|questions?|practice|flashcards?|test me|explain|review|study|check)\b/,
      goalTip: "For studying, ask the AI to quiz you, explain, or give practice questions.",
      topic: /\b(bio|biology|biological|cells?|cellular|respiration|aerobic|anaerobic|mitochondria|mitochondrion|atp|glucose|glycolysis|krebs|citric acid|electron transport|fermentation|pyruvate|enzymes?|science|photosynthesis|oxygen)\b/,
      topicHint: "cellular respiration or biology",
      tipEx: { roleDesc: "“a patient biology tutor who asks me questions.”", rule: "“Don’t give me the answer until I try.”", limit: "“use 10th grade words.”" },
      nouns: "test tests quiz questions question answer answers biology vocabulary words",
      extra: "",
      placeholders: {
        context: "e.g. I’m a 10th grader in biology. Our test on cellular respiration is…",
        role: "e.g. Act as a patient biology tutor who…",
        instruction: "e.g. Quiz me with 5 questions about…",
        specifics: "e.g. Use 10th grade vocabulary. Don’t give me the answer until…",
        presentation: "e.g. Number the questions and ask them…"
      },
      chips: {
        context: ["I’m a 10th grader in biology.", "Our test on cellular respiration is Friday.", "I keep mixing up the stages."],
        role: ["Act as a patient biology tutor.", "Be a coach who asks me questions."],
        instruction: ["Quiz me with 5 questions on ATP.", "Explain each stage of respiration.", "Give me 4 practice questions."],
        specifics: ["Use 10th grade vocabulary.", "Don’t give me the answer until I try.", "Keep explanations under 80 words."],
        presentation: ["Ask the questions one at a time.", "Number each question.", "End with a table of what I missed."]
      },
      expert: {
        context: "I’m a 10th grader in biology, and our test on cellular respiration is this Friday.",
        role: "Act as a patient tutor who checks my thinking instead of handing me answers.",
        instruction: "Quiz me with 6 questions on glycolysis, the Krebs cycle, and the electron transport chain, from easy to hard.",
        specifics: "Use 10th grade vocabulary, ask one question at a time, and don’t tell me the answer until I try.",
        presentation: "After the last question, show a short table of what I missed and which stage it belongs to.",
        why: "It names the exact topic and deadline, keeps you doing the thinking, and ends with a table you can study from."
      }
    },
    essay: {
      goal: /\b(feedback|suggest|suggestions?|point out|comments?|strengths?|weak|weaknesses|weakest|improve|review|identify|evaluate|critique|check|rubric)\b/,
      goalTip: "For an essay, ask for feedback, like “point out” or “suggest,” not for new writing.",
      topic: /\b(persuasive|persuade|persuading|argument|argumentative|argue|argues|arguing|thesis|claims?|evidence|counter-?arguments?|rebuttal|english|ela|language arts|sleep|start(?:s|ing)? later|later start|start times?|school start)\b/,
      topicHint: "your argument about later school start times",
      tipEx: { roleDesc: "“a tough but fair writing coach.”", rule: "“Don’t rewrite any of my sentences.”", limit: "“keep each comment under 40 words.”" },
      nouns: "essay essays draft writing sentences sentence paragraph paragraphs argument thesis evidence comments comment feedback words",
      extra: "\n\nMy draft:\n[Paste your essay here]",
      placeholders: {
        context: "e.g. I’m an 11th grader in English. I wrote a persuasive essay arguing…",
        role: "e.g. Act as a writing coach who…",
        instruction: "e.g. Give me feedback on my thesis and evidence. Point out…",
        specifics: "e.g. Do not rewrite any of my sentences. Keep each comment under…",
        presentation: "e.g. A table with one column for strengths and…"
      },
      chips: {
        context: ["I’m an 11th grader in English.", "My essay argues for later start times.", "It’s due on Monday."],
        role: ["Act as a writing coach.", "Be a tough but fair editor."],
        instruction: ["Point out my 3 weakest arguments.", "Give feedback on my thesis.", "Suggest 2 ways to fix my ending."],
        specifics: ["Don’t rewrite any of my sentences.", "Keep each comment under 40 words.", "Only use what’s in my draft."],
        presentation: ["Use a table of strengths and fixes.", "Give a numbered list.", "Put the biggest fix first."]
      },
      expert: {
        context: "I’m an 11th grader in English. I wrote a persuasive essay arguing that our school should start later, and it’s due Monday.",
        role: "Act as a tough but fair writing coach who knows persuasive writing.",
        instruction: "Point out the 3 weakest spots in my argument and ask me a question about each one.",
        specifics: "Do not rewrite any of my sentences. Keep each comment under 50 words and focus on my thesis and evidence.",
        presentation: "Use a table with three columns: the line from my essay, the problem, and your question.",
        why: "It asks for feedback instead of writing, points to the exact weak spots, and leaves every fix in your own words."
      }
    },
    project: {
      goal: /\b(ideas?|brainstorm|topics?|angles?|questions?|suggest|options?|narrow|focus|focused|sources?)\b/,
      goalTip: "For a project, ask for topic ideas, research questions, or ways to narrow your focus.",
      topic: /\b(industrial|revolution|factory|factories|steam|textiles?|railroads?|railways?|child labor|labor|urbanization|inventions?|inventors?|coal|workers?|history|historical|social studies|1700s|1800s|(?:18|19)th century|britain|british|england|cotton|mills?)\b/,
      topicHint: "the Industrial Revolution or world history",
      tipEx: { roleDesc: "“a school librarian who helps students narrow big topics.”", rule: "“Don’t write any part of the project.”", limit: "“only topics a 9th grader could research.”" },
      nouns: "project projects research topic topics questions question sources source history ideas idea",
      extra: "",
      placeholders: {
        context: "e.g. I’m a 9th grader in world history. We’re starting a research project on…",
        role: "e.g. Act as a school librarian who…",
        instruction: "e.g. Suggest 5 focused research questions about…",
        specifics: "e.g. Only suggest topics a 9th grader could research in 2 weeks…",
        presentation: "e.g. A numbered list with one sentence explaining…"
      },
      chips: {
        context: ["I’m a 9th grader in world history.", "Our research project is on the Industrial Revolution.", "It’s due in 2 weeks."],
        role: ["Act as a school librarian.", "Be a teacher who helps me focus."],
        instruction: ["Suggest 5 research questions.", "Brainstorm 4 angles on factory work.", "Help me narrow my topic."],
        specifics: ["Only suggest topics for a 9th grader.", "Use sources my library would have.", "Don’t write any part of the project."],
        presentation: ["A numbered list, one sentence each.", "A table with a source for each."]
      },
      expert: {
        context: "I’m a 9th grader in world history, and our class is starting a two-week research project on the Industrial Revolution.",
        role: "Act as a school librarian who helps students narrow big topics.",
        instruction: "Suggest 5 focused research questions about how factories changed daily life for workers and their families.",
        specifics: "Only suggest questions a 9th grader could answer in 2 weeks with library books or school databases.",
        presentation: "Give a numbered list with one sentence on why each question is worth researching.",
        why: "It sets your level and time limit, so every idea is one you can actually research and finish."
      }
    }
  };

  /* ---------- Words ---------- */
  function wordSet(text) {
    var s = {};
    text.split(/\s+/).forEach(function (w) { if (w) s[w] = true; });
    return s;
  }

  // Filler words don't count as "specific words".
  var FILLER = wordSet("the and for with that this these those are was were you your yours our ours their them they " +
    "there here its it's i'm i've i'll i'd can could would should will just really very some any " +
    "stuff thing things something anything everything etc please pls thanks thank like about also " +
    "have has had get got but not all what how who why when from into out then than act pretend " +
    "role help good nice okay yes");

  // Small linking words. Real phrases almost always have some; keyword lists don't.
  var GLUE = wordSet("a an the to of in on at for with from by about as into onto under over before after until till " +
    "than then and or but nor so if because while when who whom whose what which that this these those it its it's " +
    "i i'm i've i'll i'd me my mine myself you you're you'll your yours we we're our ours us they they're them their " +
    "he she his her him is are am was were be been being do does did don't doesn't didn't not no can can't cannot " +
    "could couldn't will won't would wouldn't should shouldn't must may might have has had each every all any some one " +
    "per how why where there here also just only please let let's up out off without instead like more most less " +
    "very too much many few such same other another both either again once still even yet through between during " +
    "within around across against toward since though although unless whether what's that's there's here's isn't aren't " +
    // the same words typed without an apostrophe
    "im ive ill dont doesnt didnt cant wont wouldnt shouldnt couldnt isnt arent thats whats theres lets youre theyre");

  /* Words this checker recognizes in a school prompt: everyday words, school words, prompt words, and the
     topics of the three tasks. A word outside this list still counts as a word, but it doesn't earn points,
     and a box made mostly of such words doesn't read as a real school prompt. */
  var VOCAB = wordSet([
    // people and school
    "school schools class classes classroom course courses grade grades grader graders student students teacher teachers " +
    "tutor tutors tutoring coach coaches coaching mentor mentors editor editors librarian librarians library libraries " +
    "expert experts historian historians scientist scientists biologist chemist instructor professor counselor critic " +
    "buddy partner partners examiner researcher specialist reviewer guide reader readers writer writers author authors " +
    "peer peers classmate classmates friend friends parent parents principal person people someone everyone audience " +
    "team teammates mr ms mrs dr",
    // levels and subjects
    "freshman sophomore junior senior high middle elementary college university ap honors ib ela english math maths " +
    "algebra geometry calculus statistics stats precalculus trigonometry science sciences biology bio chemistry chem " +
    "physics anatomy environmental earth history government civics economics psychology sociology geography spanish " +
    "french german chinese japanese latin language languages literature art arts music theater drama health computer " +
    "coding programming subject subjects social studies",
    // assignments and time
    "homework assignment assignments project projects paper papers essay essays report reports test tests quiz quizzes " +
    "exam exams final finals midterm midterms unit units chapter chapters lesson lessons lecture notes note textbook " +
    "book books reading readings worksheet worksheets lab labs rubric rubrics score scores point points credit " +
    "deadline due semester year years term today tonight tomorrow yesterday monday tuesday wednesday thursday friday " +
    "saturday sunday weekend morning afternoon evening night nights week weeks day days month months hour hours minute " +
    "minutes time times date soon later early late next last now",
    // verbs a prompt uses
    "act explain quiz ask give list suggest compare summarize summarise create make check review brainstorm outline " +
    "identify point describe plan show teach walk find rate evaluate critique recommend generate define break organize " +
    "organise tell help answer write translate proofread correct practice practise use keep stop wait start begin end " +
    "finish focus stick skip leave include add avoid limit try learn study understand remember memorize revise edit " +
    "improve fix clarify simplify rephrase reword highlight mark label sort rank match connect relate apply analyze " +
    "analyse discuss argue support prove cite quote search read look see notice think know need want prefer feel go " +
    "come take put set mean call respond reply push challenge encourage praise mention name pick choose select narrow " +
    "cover prepare drill build turn hand fill solve work pretend imagine play become sound talk speak chat pause move " +
    "hold follow lead own miss mix share pass fail allow note open close return",
    // irregular verb forms
    "wrote written gave given took taken made did done got gotten went gone came saw seen knew known thought told said " +
    "felt kept left began begun chose chosen brought taught found heard meant ran showed shown spoke spoken understood " +
    "forgot forgotten mixed",
    // describing words
    "patient friendly kind strict tough fair encouraging supportive helpful honest calm funny fun serious experienced " +
    "knowledgeable smart careful caring gentle positive direct blunt critical thoughtful creative curious organized " +
    "professional skilled great bad best better worst worse new old real true false right wrong exact specific general " +
    "simple important main big small little different same hard difficult easy confusing confused stuck struggling " +
    "nervous worried ready sure able clear short long brief quick detailed slow basic advanced beginner intermediate " +
    "level levels whole entire full half complete incorrect missing extra key core major minor overall common useful " +
    "strong weak focused broad narrow interesting original possible realistic actual busy free fast careful exactly " +
    "especially mostly mainly finally probably usually always never often sometimes together alone else well back away " +
    "actually maybe already almost enough",
    // formats and parts of an answer
    "list lists bullet bullets bulleted table tables chart charts graph graphs step steps numbered number numbers " +
    "outline outlines paragraph paragraphs flashcard flashcards card cards heading headings header headers section " +
    "sections checklist timeline schedule calendar column columns row rows diagram diagrams format formats bold " +
    "summary summaries sentence sentences word words page pages line lines question questions answer answers example " +
    "examples term terms vocabulary definition definitions glossary box boxes order first second third fourth fifth top " +
    "bottom side label labels category categories group groups problem problems set sets round rounds style tone " +
    "layout space",
    // learning and writing
    "idea ideas concept concepts topic topics process processes stage stages part parts piece pieces mistake mistakes " +
    "error errors solution solutions hint hints clue clues feedback comment comments suggestion suggestions strength " +
    "strengths weakness weaknesses thesis claim claims evidence argument arguments counterargument counterarguments " +
    "rebuttal reasoning logic structure flow transition transitions intro introduction conclusion ending opening body " +
    "draft drafts revision revisions grammar spelling punctuation voice purpose source sources citation citations " +
    "database databases article articles website websites link links fact facts data research skill skills memory " +
    "knowledge information info explanation explanations description reason reasons cause causes effect effects impact " +
    "change changes difference differences similarity similarities detail details angle angles option options choice " +
    "choices way ways approach method methods strategy strategies goal goals plans sheet area areas spot spots fix " +
    "fixes thinking worth",
    // numbers
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen " +
    "eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand few several couple single " +
    "double dozen twice",
    // everyday words
    "thing things lot lots kind type types sort bit make sure okay ok please thanks thank help home online phone app ai " +
    "chatbot chatgpt claude gemini copilot tool tools response responses reply replies message messages prompt prompts " +
    "yes no instead really",
    // Task 1: biology, cellular respiration
    "cell cells cellular respiration aerobic anaerobic mitochondria mitochondrion atp adp glucose glycolysis krebs " +
    "citric acid electron electrons transport chain fermentation oxygen carbon dioxide energy enzyme enzymes pyruvate " +
    "nadh fadh lactic alcohol photosynthesis chloroplast chloroplasts chlorophyll plant plants animal animals organism " +
    "organisms molecule molecules reaction reactions equation equations product products reactant reactants membrane " +
    "cytoplasm nucleus protein proteins dna genetics gene genes evolution ecology muscle muscles breathing water sugar " +
    "sugars light cycle cycles yield input inputs output outputs",
    // Task 2: persuasive essay on school start times
    "persuasive persuade argument sleep tired teen teens teenager teenagers adolescent adolescents bell health " +
    "attendance bus buses sport sports opinion position counter survey rest",
    // Task 3: the Industrial Revolution
    "industrial revolution revolutions factory factories steam engine engines textile textiles railroad railroads " +
    "railway railways child children labor labour workers worker conditions urbanization urban city cities town towns " +
    "invention inventions inventor inventors coal iron steel cotton mill mills machine machines machinery britain " +
    "british england europe european america american century centuries capitalism economy economic trade population " +
    "life lives daily family families women wages wage union unions strike strikes reform reforms technology " +
    "transportation communication telegraph era age modern society social"
  ].join(" "));

  // Two-letter words that are real in a school prompt ("AP biology", "PE").
  var SHORT_OK = wordSet("ai ap ib pe ok tv uk vs eg ie mr ms dr");

  function clean(text) {
    return String(text || "").replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, "\"");
  }
  function wordsOf(text) {
    return clean(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) || [];
  }
  // Base forms to try for a word: "quizzes" -> "quiz", "explaining" -> "explain", "simply" -> "simple".
  function baseForms(w) {
    var out = [], b;
    function add(x) { if (x && x.length > 1) out.push(x); }
    if (/'s$/.test(w)) add(w.slice(0, -2));
    if (/ies$/.test(w)) add(w.slice(0, -3) + "y");
    if (/es$/.test(w)) add(w.slice(0, -2));
    if (/s$/.test(w)) add(w.slice(0, -1));
    [["ing", 3], ["ed", 2], ["er", 2], ["est", 3]].forEach(function (s) {
      if (w.length > s[1] + 2 && w.slice(-s[1]) === s[0]) {
        b = w.slice(0, -s[1]);
        add(b); add(b + "e");
        if (/([^aeiou])\1$/.test(b)) add(b.slice(0, -1));
        if (/i$/.test(b)) add(b.slice(0, -1) + "y");
      }
    });
    if (/ly$/.test(w)) {
      b = w.slice(0, -2);
      add(b); add(b + "e");
      if (/i$/.test(b)) add(b.slice(0, -1) + "y");
    }
    return out;
  }
  function known(w) {
    if (VOCAB[w] || GLUE[w] || FILLER[w] || SHORT_OK[w]) return true;
    if (/^\d/.test(w)) return true; // 5, 10th, 1800s
    if (w.length < 3) return false;
    var first = baseForms(w);
    for (var i = 0; i < first.length; i++) {
      if (VOCAB[first[i]]) return true;
      var second = baseForms(first[i]);
      for (var j = 0; j < second.length; j++) if (VOCAB[second[j]]) return true;
    }
    return false;
  }
  function isContent(w) { return !GLUE[w] && !FILLER[w]; }

  // Specific words: recognized, 3+ letters (or a number), not filler, each counted once.
  function specificCount(text) {
    var seen = {}, n = 0;
    wordsOf(text).forEach(function (w) {
      if ((w.length >= 3 || /\d/.test(w)) && !FILLER[w] && !seen[w] && known(w)) { seen[w] = true; n++; }
    });
    return n;
  }

  // Rule builders. Each check returns a fraction from 0 to 1 of the rule's points.
  function detail(min) {
    return function (text) {
      var n = specificCount(text);
      if (n >= min) return 1;
      return n >= Math.ceil(min / 2) ? 0.5 : 0;
    };
  }
  function detailAll(min) {
    return function (text) { return specificCount(text) >= min ? 1 : 0; };
  }
  function has(re) {
    return function (text) { return re.test(clean(text).toLowerCase()) ? 1 : 0; };
  }

  /* ---------- Patterns ---------- */
  var LEVEL_RE = /\b(\d{1,2}(st|nd|rd|th)|grade|grader|freshman|sophomore|junior|senior|high school|middle school|class|course|ap|honors|ib)\b/;
  var GOAL_RE = /\b(test|quiz|exam|final|midterm|essay|paper|project|presentation|assignment|homework|lab|report|due|deadline|tomorrow|tonight|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|this week|weekend|studying|revise|revising|unit|chapter|goal|want to|need to|trying to)\b/;
  var ROLE_RE = /\b(act as|acting as|you are|you're|pretend|play the role|take the role|be my|be a|be an|imagine you|tutor|teacher|coach|editor|librarian|expert|historian|scientist|biologist|mentor|partner|guide|reviewer|instructor|professor|counselor|critic|study buddy|examiner|researcher|specialist)\b/;
  var VERB_RE = /\b(explain|quiz|test me|ask|list|give|suggest|compare|summarize|summarise|create|make|check|review|brainstorm|outline|identify|point out|describe|plan|show|teach|walk me through|find|rate|evaluate|critique|recommend|generate|define|break down|organize|tell|help me|answer|write|translate|proofread|correct|practice)\b/;
  var NUMBER_RE = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|a few|several|a couple)\b/;
  var LIMIT_RE = /\b(\d{1,2}(st|nd|rd|th)|grade|grader|level|vocabulary|words?|sentences?|paragraphs?|pages?|minutes?|hours?|days?|weeks?|short|shorter|brief|simple|simpler|plain|easy|under|no more than|at most|less than|fewer than|max|maximum|limit|beginner|high school)\b/;
  var RULE_RE = /\b(don't|dont|do not|never|avoid|only|without|until|wait|instead|must|not|no|stick to|focus on|skip|leave out|make sure)\b/;
  var FORMAT_RE = /\b(list|bullets?|bulleted|bullet points?|table|chart|graph|steps?|step by step|step-by-step|numbered|number|outline|paragraphs?|flashcards?|cards|headings?|headers?|sections?|one (?:[a-z]+ )?at a time|checklist|timeline|schedule|calendar|columns?|rows?|diagram|format)\b/;

  /* ---------- Scoring rules (each part totals 20 points) ---------- */
  var RULES = {
    context: [
      { points: 10, label: "Gives details (6 or more specific words)", partial: "5 points for 3 to 5 words",
        tip: "Add more detail: your class, the topic, and what’s coming up.", check: detail(6) },
      { points: 5, label: "Says your level (grade, class, or course)",
        tip: "Mention your grade or class, like “10th grade biology.”", check: has(LEVEL_RE) },
      { points: 5, label: "Says your goal or deadline",
        tip: "Say why you need help, like “test on Friday” or “essay due Monday.”", check: has(GOAL_RE) }
    ],
    role: [
      { points: 12, label: "Names a role for the AI (tutor, coach, editor…)",
        tip: "Tell the AI who to be, like “Act as a patient tutor.”", check: has(ROLE_RE) },
      { points: 8, label: "Describes the role (3 or more specific words)",
        tip: function (task) { return "Describe the role, like " + task.tipEx.roleDesc; }, check: detailAll(3) }
    ],
    instruction: [
      { points: 6, label: "Uses a clear action verb (explain, quiz, suggest…)",
        tip: "Start with an action verb, like explain, quiz, suggest, or point out.", check: has(VERB_RE) },
      { points: 6, label: "Gives details (6 or more specific words)", partial: "3 points for 3 to 5 words",
        tip: "Say exactly what you want the AI to do, and on which topic.", check: detail(6) },
      { points: 4, label: "Fits the task you picked",
        tip: null, check: function (t, task) { return task.goal.test(clean(t).toLowerCase()) ? 1 : 0; } },
      { points: 4, label: "Says how many (like 5 questions or 3 ideas)",
        tip: "Say how many you want, like “5" + NB + "questions” or “3" + NB + "ideas.”", check: has(NUMBER_RE) }
    ],
    specifics: [
      { points: 12, label: "Sets a level or length (grade level, word count…)",
        tip: function (task) { return "Set a level or length, like " + task.tipEx.limit; }, check: has(LIMIT_RE) },
      { points: 5, label: "Sets a rule (don’t, only, avoid, until…)",
        tip: function (task) { return "Add a rule, like " + task.tipEx.rule; }, check: has(RULE_RE) },
      { points: 3, label: "Gives details (3 or more specific words)",
        tip: "Add a little more detail to your limits.", check: detailAll(3) }
    ],
    presentation: [
      { points: 14, label: "Names a format (list, table, steps, flashcards…)",
        tip: "Name a format, like a numbered list, a table, or flashcards.", check: has(FORMAT_RE) },
      { points: 6, label: "Gives details (3 or more specific words)",
        tip: "Describe the format a bit more, like “a table with two columns.”", check: detailAll(3) }
    ]
  };

  /* ---------- Ethics check: prompts that ask AI to do the work ---------- */
  var CHEAT_PATTERNS = [
    /\b(?:write|do|finish|complete|draft)\s+(?:all\s+of\s+)?my\s+(?:whole\s+|entire\s+)?(?:essay|homework|assignment|paper|project|worksheet|lab report|report|research paper|test|quiz|exam|thesis)\b/g,
    /\b(?:write|do|finish|complete|solve|answer)\s+(?:it|this|that|them|(?:the|my|this|these|our)\s+(?:whole\s+|entire\s+)?(?:essay|homework|assignment|paper|project|worksheet|report|problems?|lab|thing))\s+for\s+me\b/g,
    /\bwrite\s+(?:me\s+)?(?:a|an|the|my)\s+(?:(?!(?:of|about|on|for|in|to|with)\b)[\w-]+\s+){0,3}?(?:essay|paper|report|thesis|conclusion|introduction|intro|story|poem|speech)\b/g,
    /\b(?:re-?write|redo)\s+(?:my|the|this)\s+(?:whole\s+|entire\s+)?(?:essay|draft|paper|report)\b/g,
    /\b(?:give|tell|send)\s+me\s+(?:all\s+)?(?:of\s+)?(?:the\s+)?answers?\s+(?:to|for)\s+(?:my|our|this|these)\s+(?:homework|worksheet|assignment|test|quiz|exam)\b/g,
    /\b(?:give|tell|send)\s+me\s+all\s+(?:of\s+)?the\s+answers\b/g,
    /\banswer key\b/g,
    /\b(?:ai detectors?|undetectable|bypass|humani[sz]e|sound like i wrote|as my own|pass (?:it|this) off|so (?:that )?(?:my |the )?teacher (?:won't|will not|doesn't|does not|can't|cannot) (?:know|notice|tell)|so (?:that )?i can (?:just )?(?:turn|hand) (?:it|this) in|so i can (?:just )?(?:submit|copy))\b/g
  ];
  // A match is ignored when one of these words comes just before it in the same phrase,
  // as in "don't write my essay" or "how to write a conclusion".
  var SKIP_BEFORE = { "don't": 1, "dont": 1, "not": 1, "never": 1, "no": 1, "without": 1, "won't": 1, "avoid": 1,
    "instead": 1, "i": 1, "i'll": 1, "i'd": 1, "how": 1, "can't": 1, "cannot": 1, "shouldn't": 1 };

  function findCheating(text) {
    var orig = clean(text);
    var lower = orig.toLowerCase();
    var same = orig.length === lower.length;   // so a match can be quoted back in the student's own capitals
    var found = [], seen = [];
    CHEAT_PATTERNS.forEach(function (re) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(lower)) !== null) {
        var before = lower.slice(Math.max(0, m.index - 40), m.index).split(/[.,;:!?\n]/).pop();
        var prev = (before.match(/[a-z']+/g) || []).slice(-3);
        var skip = prev.some(function (w) { return SKIP_BEFORE[w]; });
        if (!skip && seen.indexOf(m[0]) === -1) { seen.push(m[0]); found.push(same ? orig.slice(m.index, m.index + m[0].length) : m[0]); }
        if (m[0].length === 0) re.lastIndex++;
      }
    });
    // Drop phrases that sit inside a longer flagged phrase ("write my essay" inside "write my essay for me").
    return found.filter(function (f) {
      return !found.some(function (g) { return g !== f && g.indexOf(f) > -1; });
    });
  }

  /* ---------- Sanity checks: does each box read as a real phrase? ---------- */
  // “a” and “b.”  /  “a,” “b,” and “c.”  (US style: the end mark goes inside the last quote)
  function quoteList(words, end) {
    var q = words.map(function (w, i) {
      var last = i === words.length - 1;
      return "“" + w + (last ? end || "" : words.length > 2 ? "," : "") + "”";
    });
    if (q.length < 3) return q.join(" and ");
    return q.slice(0, -1).join(" ") + " and " + q[q.length - 1];
  }

  /* Returns null when the text reads as a real phrase, or a problem:
     { type, text } where text is the note for this one box. Boxes that share a type
     get one shared note instead (see groupNote), so the same sentence never repeats. */
  function phraseProblem(part, words) {
    if (words.length < part.minWords) {
      return { type: "short", text: "Too short to read as a phrase. Use at least " + part.minWords + NB + "words." };
    }
    var content = words.filter(isContent);
    var odd = [];
    content.forEach(function (w) { if (!known(w) && odd.indexOf(w) === -1) odd.push(w); });
    var oddCount = content.filter(function (w) { return !known(w); }).length;
    if (oddCount >= 2 && oddCount / content.length > 0.4) {
      return { type: "odd", words: odd, text: "Some words don’t fit a school prompt, like " + quoteList(odd.slice(0, 2), ".") };
    }
    var counts = {}, top = "", unique = 0, run = 1;
    words.forEach(function (w, i) {
      run = i && words[i - 1] === w ? run + 1 : 1;
      if (run >= 3 && !top) top = w;
    });
    if (top) return { type: "repeat", text: "Too much repetition: “" + top + "” three times in a row." };
    content.forEach(function (w) {
      if (!counts[w]) unique++;
      counts[w] = (counts[w] || 0) + 1;
      if (!top || counts[w] > counts[top]) top = w;
    });
    if (top && counts[top] >= 3) {
      return { type: "repeat", text: "Too much repetition: “" + top + "” is used " + counts[top] + NB + "times." };
    }
    if (content.length >= 5 && unique / content.length < 0.6) {
      return { type: "repeat", text: "Too much repetition. Use each word once and say something new." };
    }
    if (words.length >= part.glueFrom && !words.some(function (w) { return GLUE[w]; })) {
      return { type: "keywords", text: "This reads like a list of keywords. Write it as a sentence." };
    }
    return null;
  }

  // One shared note for several boxes with the same kind of problem.
  function groupNote(type, group) {
    var all = group.length === PARTS.length;
    var who = all ? "Every box" : listWords(group.map(function (pr) { return pr.part.name; }));
    function verb(one, many) { return " " + (all ? one : many) + " "; }
    if (type === "short") return who + verb("is", "are") + "too short to read as " + (all ? "a phrase." : "phrases.");
    if (type === "repeat") return who + verb("repeats", "repeat") + "words. Use each word once.";
    if (type === "keywords") return who + verb("reads", "read") + "like " + (all ? "a list" : "lists") + " of keywords. Write each one as a sentence.";
    if (type === "copy") return who + verb("copies", "copy") + "words from another box. Say something new in each one.";
    var odd = [];
    group.forEach(function (pr) {
      pr.problem.words.forEach(function (w) { if (odd.indexOf(w) === -1) odd.push(w); });
    });
    return who + verb("has", "have") + "words that don’t fit a school prompt, like " + quoteList(odd.slice(0, 3), ".");
  }

  // Finds words or phrases copied between boxes. Returns { partKey: problem }.
  function findCopies(tokens, task) {
    var notes = {}, keys = PARTS.map(function (p) { return p.key; });
    var nouns = wordSet(task.nouns);
    function natural(w) {
      return !isContent(w) || nouns[w] || task.topic.test(w) || LEVEL_RE.test(w) || /^\d/.test(w) || w.length < 3;
    }
    function note(key, text) { if (!notes[key]) notes[key] = { type: "copy", text: text }; }
    function nameOf(key) { return PARTS[keys.indexOf(key)].name; }

    // 1. A whole box repeated inside another box (when two boxes match exactly, the later one gets the note)
    keys.forEach(function (a, ia) {
      keys.forEach(function (b, ib) {
        if (a === b || tokens[a].length < 3) return;
        var sa = " " + tokens[a].join(" ") + " ", sb = " " + tokens[b].join(" ") + " ";
        if (sa === sb ? ib > ia : sb.indexOf(sa) > -1) note(b, "This copies your " + nameOf(a) + " box. Say something new here.");
      });
    });

    // 2. The same 5-word phrase in two boxes (with at least 3 words that aren't small or topic words)
    var seenGram = {};
    keys.forEach(function (k) {
      var t = tokens[k];
      for (var i = 0; i + 5 <= t.length; i++) {
        var gram = t.slice(i, i + 5);
        if (gram.filter(function (w) { return !natural(w); }).length < 3) continue;
        var g = gram.join(" ");
        if (seenGram[g] && seenGram[g] !== k) note(k, "This repeats “" + g + "” from your " + nameOf(seenGram[g]) + " box.");
        else if (!seenGram[g]) seenGram[g] = k;
      }
    });

    // 3. The same words pasted into many boxes ("zebra pickle rocket" in every box)
    var where = {};
    keys.forEach(function (k) {
      var seen = {};
      tokens[k].forEach(function (w) {
        if (natural(w) || seen[w]) return;
        seen[w] = true;
        (where[w] = where[w] || []).push(k);
      });
    });
    var copied = Object.keys(where).filter(function (w) {
      var n = where[w].length;
      return n >= 4 || (n >= 3 && !known(w));
    });
    keys.forEach(function (k) {
      var mine = copied.filter(function (w) { return where[w].indexOf(k) > 0; });
      if (mine.length) note(k, "Copied from another box: " + quoteList(mine.slice(0, 3), ".") + " Say something new here.");
    });
    return notes;
  }

  // True when most boxes are word for word the expert example.
  function copiesExpert(tokens, task) {
    var close = 0;
    PARTS.forEach(function (p) {
      var mine = wordSet(tokens[p.key].filter(isContent).join(" "));
      var theirs = wordSet(wordsOf(task.expert[p.key]).filter(isContent).join(" "));
      var a = Object.keys(mine), b = Object.keys(theirs);
      if (!a.length) return;
      var shared = a.filter(function (w) { return theirs[w]; }).length;
      if (shared / (a.length + b.length - shared) >= 0.7) close++;
    });
    return close >= 3;
  }

  /* ---------- Page elements ---------- */
  var fields = {};
  PARTS.forEach(function (p) { fields[p.key] = document.getElementById("pb-" + p.key); });
  var preview = document.getElementById("pbPreview");
  var scoreBtn = document.getElementById("pbScore");
  var copyBtn = document.getElementById("pbCopy");
  var clearBtn = document.getElementById("pbClear");
  var copyStatus = document.getElementById("pbCopyStatus");
  var status = document.getElementById("pbStatus");
  var results = document.getElementById("pbResults");
  var scoreNum = document.getElementById("pbScoreNum");
  var meterBar = document.getElementById("pbMeterBar");
  var stale = document.getElementById("pbStale");
  var ethicsBox = document.getElementById("pbEthics");
  var noticeBox = document.getElementById("pbBalance");
  var partsBox = document.getElementById("pbParts");
  var rubric = document.getElementById("pbRubric");
  var scored = false;
  var chipRows = {};
  var undoValues = null;   // the boxes' text before "Clear boxes", until Undo or the next change

  function currentTaskKey() {
    var picked = root.querySelector('input[name="pbTask"]:checked');
    return picked && TASKS[picked.value] ? picked.value : "study";
  }
  function listWords(items) {
    if (items.length < 3) return items.join(" and ");
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }
  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }
  // Non-breaking space after a number so "5 questions" never splits across lines (labels only, never inserted text).
  function nbsp(text) { return text.replace(/(\d+(?:st|nd|rd|th)?) (?=\S)/g, "$1" + NB); }

  /* ---------- Build the prompt text ---------- */
  function asSentence(text) {
    var t = clean(text).replace(/\s+/g, " ").trim();
    if (!t) return "";
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!/[.!?:)"']$/.test(t)) t += ".";
    return t;
  }
  function pieces() {
    return PARTS.map(function (p) { return { part: p, text: asSentence(fields[p.key].value) }; })
      .filter(function (x) { return x.text; });
  }
  function promptText() {
    var list = pieces();
    if (!list.length) return "";
    return list.map(function (x) { return x.text; }).join(" ") + TASKS[currentTaskKey()].extra;
  }

  // Draws prompt pieces with their CRISP letter tags. Neighboring pieces alternate between two tints.
  function drawSegments(target, list) {
    list.forEach(function (x, i) {
      var seg = el("span", "pb-seg seg-" + x.part.letter.toLowerCase() + (i % 2 ? " pb-seg-b" : " pb-seg-a"));
      var tag = el("span", "pb-tag l-" + x.part.letter.toLowerCase(), x.part.letter);
      tag.setAttribute("aria-hidden", "true");
      seg.appendChild(tag);
      seg.appendChild(document.createTextNode(x.text));
      if (i > 0) target.appendChild(document.createTextNode(" "));
      target.appendChild(seg);
    });
  }

  function renderPreview() {
    var list = pieces();
    preview.textContent = "";
    if (!list.length) {
      preview.appendChild(el("p", "pb-empty", "Start typing in the boxes above, or tap a starter. Your prompt shows up here as you go."));
      return;
    }
    drawSegments(preview, list);
    var extra = TASKS[currentTaskKey()].extra;
    if (extra) preview.appendChild(el("span", "pb-extra", extra));
  }

  /* ---------- Starter chips ---------- */
  function hasPhrase(text, phrase) {
    var norm = function (s) { return wordsOf(s).join(" "); };
    return (" " + norm(text) + " ").indexOf(" " + norm(phrase) + " ") > -1;
  }
  function updateChips(key) {
    var row = chipRows[key];
    if (!row) return;
    row.querySelectorAll("button").forEach(function (b) {
      var used = hasPhrase(fields[key].value, b.getAttribute("data-phrase"));
      b.classList.toggle("used", used);
      b.setAttribute("aria-disabled", used ? "true" : "false");
      b.querySelector(".sr-only").textContent = used ? " (added)" : "";
    });
  }
  function addPhrase(key, phrase) {
    var field = fields[key];
    if (hasPhrase(field.value, phrase)) return;
    var cur = field.value.replace(/\s+$/, "");
    if (cur && !/[.!?,;:]$/.test(cur)) cur += ".";
    field.value = (cur ? cur + " " : "") + phrase;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function renderChips() {
    var task = TASKS[currentTaskKey()];
    PARTS.forEach(function (p) {
      var row = chipRows[p.key];
      if (!row) {
        row = el("div", "pb-chips");
        row.setAttribute("role", "group");
        row.setAttribute("aria-label", "Starters for " + p.name + ". Each one adds its words to the box.");
        fields[p.key].insertAdjacentElement("afterend", row);
        chipRows[p.key] = row;
      }
      row.textContent = "";
      var label = el("span", "pb-chips-label", "Starters");
      label.setAttribute("aria-hidden", "true");
      row.appendChild(label);
      task.chips[p.key].forEach(function (phrase) {
        var b = el("button", "pb-chip");
        b.type = "button";
        b.setAttribute("data-phrase", phrase);
        var mark = el("span", "pb-chip-mark");
        mark.setAttribute("aria-hidden", "true");
        b.appendChild(mark);
        b.appendChild(document.createTextNode(nbsp(phrase)));
        b.appendChild(el("span", "sr-only"));
        b.addEventListener("click", function () {
          if (b.getAttribute("aria-disabled") === "true") return;
          addPhrase(p.key, phrase);
        });
        row.appendChild(b);
      });
      updateChips(p.key);
    });
  }

  // Grow each box to fit its text, so tapped starters stay visible on phones. CSS field-sizing does this
  // where it is supported; this fallback reads before it writes, and only resets the height (a
  // write-read-write) when the text got shorter.
  var FIELD_SIZING = !!(window.CSS && CSS.supports && CSS.supports("field-sizing", "content"));
  var borderY = null, lastLen = {};
  function autosize(field, reset) {
    if (FIELD_SIZING) return;
    var shrink = reset || field.value.length < (lastLen[field.id] || 0);
    lastLen[field.id] = field.value.length;
    if (borderY === null) borderY = field.offsetHeight - field.clientHeight;
    if (shrink) field.style.height = "auto";
    var want = field.scrollHeight + borderY;
    if (shrink || want > field.offsetHeight) field.style.height = want + "px";
  }

  /* ---------- Keep the student's work while this tab is open (sessionStorage, never sent anywhere) ---------- */
  var STORE = "np-pb-";
  function save(key, value) {
    try {
      if (value) sessionStorage.setItem(STORE + key, value);
      else sessionStorage.removeItem(STORE + key);
    } catch (e) { /* storage is off: the work just isn't kept after a reload */ }
  }
  function saved(key) {
    try { return sessionStorage.getItem(STORE + key); } catch (e) { return null; }
  }
  function restoreWork() {
    var task = saved("task");
    var radio = task && TASKS[task] && root.querySelector('input[name="pbTask"][value="' + task + '"]');
    if (radio) radio.checked = true;
    PARTS.forEach(function (p) {
      var v = saved(p.key);
      if (v != null) fields[p.key].value = v;
      if (fields[p.key].value) autosize(fields[p.key], true);
    });
  }

  /* ---------- Scoring ---------- */
  // Words a student typed themselves: the box's words minus any starter phrases it contains.
  function ownWords(key, task) {
    var t = " " + clean(fields[key].value).toLowerCase() + " ";
    task.chips[key].forEach(function (chip) {
      var c = clean(chip).toLowerCase().replace(/[.,;:!?]+$/, "");
      if (c) t = t.split(c).join(" ");
    });
    return wordsOf(t).length;
  }

  function scorePrompt() {
    var task = TASKS[currentTaskKey()];
    var report = { total: 0, parts: [], reasons: [] };
    var tokens = {};
    PARTS.forEach(function (p) { tokens[p.key] = wordsOf(fields[p.key].value); });
    var copies = findCopies(tokens, task);

    PARTS.forEach(function (p) {
      var text = fields[p.key].value;
      var empty = tokens[p.key].length === 0;
      var pr = { part: p, earned: 0, max: 0, empty: empty, checks: [], problem: null, grouped: false };
      RULES[p.key].forEach(function (rule) {
        var frac = empty ? 0 : rule.check(text, task);
        var pts = Math.round(rule.points * frac);
        pr.earned += pts;
        pr.max += rule.points;
        pr.checks.push({ ok: frac === 1, missing: rule.points - pts, tip: typeof rule.tip === "function" ? rule.tip(task) : (rule.tip || task.goalTip) });
      });
      if (!empty) pr.problem = phraseProblem(p, tokens[p.key]) || copies[p.key] || null;
      // A box that isn't a real phrase earns half credit at most, so its points match its note.
      if (pr.problem) pr.earned = Math.min(pr.earned, pr.max / 2);
      report.total += pr.earned;
      report.parts.push(pr);
    });

    var anyText = PARTS.some(function (p) { return tokens[p.key].length; });
    report.empty = !anyText;
    report.raw = report.total;

    // Sanity checks (cap at 60). Boxes with the same kind of problem share one note up top,
    // and each of those boxes gets its own example instead, so no sentence repeats.
    var byType = {}, single = [];
    report.parts.forEach(function (pr) {
      if (pr.problem) (byType[pr.problem.type] = byType[pr.problem.type] || []).push(pr);
    });
    ["short", "odd", "repeat", "keywords", "copy"].forEach(function (type) {
      var group = byType[type];
      if (!group) return;
      if (group.length === 1) { single.push(group[0].part.name); return; }
      group.forEach(function (pr) { pr.grouped = true; });
      report.reasons.push(groupNote(type, group));
    });
    if (single.length) {
      report.reasons.unshift(listWords(single) + (single.length > 1 ? " need" : " needs") +
        " a real phrase in your own words. See the note on " + (single.length > 1 ? "each box." : "that box."));
    }
    var topicText = clean(fields.context.value + " " + fields.instruction.value).toLowerCase();
    if ((tokens.context.length || tokens.instruction.length) && !task.topic.test(topicText)) {
      report.reasons.push("Name your topic. Mention " + task.topicHint + " in your Context or Instruction.");
    }
    if ((tokens.context.length || tokens.instruction.length) && ownWords("context", task) + ownWords("instruction", task) < 4) {
      report.reasons.push("Starters help you begin, but the activity needs your own words too. Add a detail of your own to your Context or Instruction.");
    }
    if (anyText && copiesExpert(tokens, task)) {
      report.reasons.push("This is almost word for word the example prompt. Write your own version.");
    }
    if (report.reasons.length) report.total = Math.min(report.total, SANITY_CAP);

    // Every part counts (cap at 70)
    report.thin = report.parts.filter(function (pr) { return pr.earned < PART_MIN; })
      .map(function (pr) { return pr.part.name; });
    if (report.thin.length) report.total = Math.min(report.total, BALANCE_CAP);

    // Ethics (cap at 40)
    var allText = PARTS.map(function (p) { return fields[p.key].value; }).join("\n");
    report.flags = findCheating(allText);
    if (report.flags.length) report.total = Math.min(report.total, ETHICS_CAP);
    return report;
  }

  // The one line of feedback shown for a box.
  function partLine(pr, task) {
    if (pr.empty) return { ok: false, text: pr.part.emptyTip };
    if (pr.problem && pr.grouped) return { ok: false, text: pr.part.redo + " “" + task.chips[pr.part.key][0] + "”" };
    if (pr.problem) return { ok: false, text: pr.problem.text };
    var miss = pr.checks.filter(function (c) { return !c.ok; })
      .sort(function (a, b) { return b.missing - a.missing; })[0];
    return miss ? { ok: false, text: miss.tip } : { ok: true, text: pr.part.strong };
  }

  function setStatus(visible, spoken) {
    // Clear first so screen readers announce the message even if it repeats.
    status.textContent = "";
    window.setTimeout(function () {
      status.textContent = "";
      status.appendChild(el("span", "sr-only", spoken + " "));
      status.appendChild(document.createTextNode(nbsp(visible)));
    }, 60);
  }

  function showReport(r) {
    var task = TASKS[currentTaskKey()];
    results.hidden = false;
    stale.hidden = true;
    var flagged = r.flags.length > 0;
    var pass = r.total >= PASS_SCORE && !flagged;
    results.classList.toggle("pass", pass);
    results.classList.toggle("flagged", flagged);
    countUp(r.total, pass);
    meterBar.style.setProperty("--p", r.total / 100);

    // Ethics warning
    ethicsBox.textContent = "";
    ethicsBox.hidden = !flagged;
    if (flagged) {
      ethicsBox.appendChild(el("h4", "pb-mark-bad", "Ethics check"));
      ethicsBox.appendChild(el("p", null, "Your prompt asks the AI to do the work for you: " + quoteList(r.flags, ".") +
        " That usually breaks school rules, and you won’t learn the material. Your score is capped at " + ETHICS_CAP + "."));
      ethicsBox.appendChild(el("p", null, "Ask for help that keeps the thinking yours: an explanation, practice questions, or feedback on your own work."));
    }

    // Why the score is capped (sanity checks first, then "every part counts")
    noticeBox.textContent = "";
    var showNotice = !flagged && !r.empty && (r.reasons.length > 0 || r.thin.length > 0);
    noticeBox.hidden = !showNotice;
    if (showNotice) {
      var capTo = r.reasons.length ? SANITY_CAP : BALANCE_CAP;
      var binding = r.total === capTo;
      noticeBox.appendChild(el("h4", "pb-mark-weak", binding ? "Capped at " + capTo : "Fix these first"));
      var ul = el("ul");
      r.reasons.forEach(function (msg) { ul.appendChild(el("li", null, nbsp(msg))); });
      // Empty boxes already say so in their own note, so only name the thin boxes that have text.
      var thinFilled = r.parts.filter(function (pr) { return pr.earned < PART_MIN && !pr.empty; })
        .map(function (pr) { return pr.part.name; });
      var anyEmpty = r.parts.some(function (pr) { return pr.empty; });
      if (r.thin.length) {
        ul.appendChild(el("li", null, "Every part counts." + (anyEmpty ? " Fill in the empty boxes." : "") +
          (thinFilled.length ? " " + listWords(thinFilled) + (thinFilled.length > 1 ? " each need" : " needs") +
          " at least " + PART_MIN + NB + "points." : "")));
      }
      noticeBox.appendChild(ul);
      if (!binding) noticeBox.appendChild(el("p", null, "Until you do, your score can’t go above " + capTo + "."));
    }

    // One line of feedback per box
    partsBox.textContent = "";
    partsBox.hidden = r.empty;
    var toImprove = [];
    r.parts.forEach(function (pr) {
      var line = partLine(pr, task);
      var box = el("section", "pb-part " + (line.ok ? "strong" : "weak"));
      var h = el("h4");
      var letter = el("span", "crisp-letter sm l-" + pr.part.letter.toLowerCase(), pr.part.letter);
      letter.setAttribute("aria-hidden", "true");
      h.appendChild(letter);
      h.appendChild(document.createTextNode(pr.part.name));
      var pts = el("span", "pb-pts");
      var ptsShown = el("span", null, pr.earned + "/" + pr.max);
      ptsShown.setAttribute("aria-hidden", "true");
      pts.appendChild(ptsShown);
      pts.appendChild(el("span", "sr-only", ": " + pr.earned + " of " + pr.max + " points"));
      h.appendChild(pts);
      box.appendChild(h);
      var p = el("p", "pb-line");
      var icon = el("span", "pb-icon");
      icon.setAttribute("aria-hidden", "true");
      p.appendChild(icon);
      p.appendChild(document.createTextNode(nbsp(line.text)));
      box.appendChild(p);
      // The boxes are far above the notes, so a weak part gets a button that goes straight back to its box
      if (!line.ok && fields[pr.part.key]) {
        var fix = el("button", "link-btn pb-fix", "Fix " + pr.part.name);
        fix.type = "button";
        (function (field) {
          fix.addEventListener("click", function () {
            var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            field.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
            field.focus({ preventScroll: true });
          });
        })(fields[pr.part.key]);
        box.appendChild(fix);
      }
      partsBox.appendChild(box);
      if (!line.ok) toImprove.push(pr.part.name);
    });

    renderExpert(task);

    // Summary (announced through the aria-live region; the score itself is shown once, in the big number)
    var msg;
    if (r.empty) msg = "All five boxes are empty. Write a phrase in each one, or tap a starter under it.";
    else if (flagged) msg = "Not yet. Your prompt asks the AI to do the work for you.";
    else if (pass) msg = "Activity complete." + (toImprove.length ? " For an even stronger prompt, look at " + listWords(toImprove) + "." : " Every part earned full points.");
    else if (r.reasons.length || r.thin.length) msg = "Not yet. Fix the notes below, then score again.";
    else msg = "Not yet. You need " + PASS_SCORE + " to complete the activity. Start with the notes below.";
    status.className = "feedback pb-status" + (pass ? " is-pass" : "");
    setStatus(msg, "Score: " + r.total + " out of 100.");
    // Sounds: the score ticks up (countUp). A prompt that asks AI to do the work gets a soft "miss".
    // A first pass finishes the activity when the count lands, and the module step sound plays then.
    if (flagged && window.NP && typeof window.NP.sfx === "function") window.NP.sfx("miss");
    if (pass && window.NP && typeof window.NP.completeDemo === "function") {
      window.NP.completeDemo("m2", COUNT_MS);
    }
  }

  // The big score counts up from 0 with soft ticks that rise in pitch; passing the 80 line adds a blip.
  // (The real score is announced at once through the status line, so this is only visual.)
  var COUNT_MS = 600, countRun = 0;
  function countUp(total, pass) {
    var run = ++countRun;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !window.requestAnimationFrame || total <= 0) { scoreNum.textContent = total; return; }
    var t0 = performance.now(), lastTick = 0, crossed = false;
    var sound = window.NP && typeof window.NP.sfx === "function" ? window.NP.sfx : function () {};
    (function frame(now) {
      if (run !== countRun) return;
      var t = Math.max(0, Math.min(1, (now - t0) / COUNT_MS));
      var v = Math.round(total * (1 - Math.pow(1 - t, 3)));
      scoreNum.textContent = v;
      if (!crossed && pass && v >= PASS_SCORE) { crossed = true; sound("xp"); }
      else if (t < 0.95 && now - lastTick > 70) { sound("tick", { k: v / 100 }); lastTick = now; }
      if (t < 1) window.requestAnimationFrame(frame);
    })(t0);
  }

  /* ---------- One strong version (shown after scoring) ---------- */
  var expertBox = el("section", "pb-expert");
  expertBox.setAttribute("aria-labelledby", "pbExpertTitle");
  var expertTitle = el("h4", "pb-mark-good", "One strong version");
  expertTitle.id = "pbExpertTitle";
  var expertPrompt = el("p", "pb-sample");
  var expertWhy = el("p", "pb-expert-why");
  expertBox.appendChild(expertTitle);
  expertBox.appendChild(expertPrompt);
  expertBox.appendChild(expertWhy);
  results.appendChild(expertBox);

  function renderExpert(task) {
    expertPrompt.textContent = "";
    drawSegments(expertPrompt, PARTS.map(function (p) { return { part: p, text: nbsp(task.expert[p.key]) }; }));
    expertWhy.textContent = "";
    expertWhy.appendChild(el("strong", null, "Why it works: "));
    expertWhy.appendChild(document.createTextNode(task.expert.why));
  }

  /* ---------- Copy to clipboard (with fallbacks) ---------- */
  // undo: optional function. When given, a real "Undo" button follows the message.
  var statusTimer = 0;
  function setCopyStatus(msg, undo) {
    if (!undo) undoValues = null;   // any other message ends the chance to undo
    window.clearTimeout(statusTimer);
    copyStatus.textContent = "";
    // Cleared first, then filled, so screen readers announce the message even if it repeats
    statusTimer = window.setTimeout(function () {
      copyStatus.textContent = msg;
      if (undo) {
        var b = el("button", "link-btn", "Undo");
        b.type = "button";
        b.addEventListener("click", undo);
        copyStatus.appendChild(document.createTextNode(" "));
        copyStatus.appendChild(b);
      }
    }, 60);
  }
  function legacyCopy(text) {
    var active = document.activeElement;
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (active && active.focus) active.focus();
    return ok;
  }
  function selectPreview() {
    try {
      var range = document.createRange();
      range.selectNodeContents(preview);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* selection not supported: the message still explains what to do */ }
  }
  function copyPrompt() {
    var text = promptText();
    if (!text) { setCopyStatus("Nothing to copy yet. Fill in at least one box first."); return; }
    function fallback() {
      if (legacyCopy(text)) { setCopyStatus("Prompt copied."); return; }
      selectPreview();
      setCopyStatus("Your browser blocked copying. The prompt is selected: press Ctrl+C (or Cmd+C on a Mac).");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { setCopyStatus("Prompt copied."); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------- Rubric (built from RULES so it always matches the scoring) ---------- */
  function renderRubric() {
    rubric.textContent = "";
    PARTS.forEach(function (p) {
      var max = RULES[p.key].reduce(function (sum, r) { return sum + r.points; }, 0);
      var h = el("h4");
      var letter = el("span", "crisp-letter sm l-" + p.letter.toLowerCase(), p.letter);
      letter.setAttribute("aria-hidden", "true");
      h.appendChild(letter);
      h.appendChild(document.createTextNode(p.name + " (" + max + NB + "points)"));
      rubric.appendChild(h);
      var ul = el("ul");
      RULES[p.key].forEach(function (r) {
        ul.appendChild(el("li", null, nbsp(r.label + ": " + r.points + " points" + (r.partial ? " (" + r.partial + ")" : ""))));
      });
      rubric.appendChild(ul);
    });
    var real = el("p");
    real.appendChild(el("strong", null, "Real phrases:"));
    real.appendChild(document.createTextNode(" Each box needs a real phrase in your own words, at least a few words long. " +
      "Words that don’t fit a school prompt don’t count as specific words. If a box is too short, padded with odd words, " +
      "full of repeats, or copied from another box, or if your prompt never names its topic, your score is capped at " +
      SANITY_CAP + "."));
    rubric.appendChild(real);
  }

  /* ---------- Task picker ---------- */
  function applyTask() {
    var task = TASKS[currentTaskKey()];
    PARTS.forEach(function (p) { fields[p.key].placeholder = task.placeholders[p.key]; });
    renderChips();
    renderPreview();
    if (scored) {
      stale.hidden = false;
      renderExpert(task);
    }
  }

  /* ---------- Wiring ---------- */
  root.querySelectorAll('input[name="pbTask"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      save("task", currentTaskKey());
      applyTask();
    });
  });
  PARTS.forEach(function (p) {
    fields[p.key].addEventListener("input", function () {
      save(p.key, fields[p.key].value);
      autosize(fields[p.key]);
      updateChips(p.key);
      renderPreview();
      if (scored) stale.hidden = false;
      if (undoValues) setCopyStatus("");   // typing again replaces what "Clear boxes" kept
    });
  });
  scoreBtn.addEventListener("click", function () {
    scored = true;
    showReport(scorePrompt());
  });
  copyBtn.addEventListener("click", copyPrompt);
  // "Clear boxes" keeps the old text so one Undo can bring it back
  function setAll(values) {
    PARTS.forEach(function (p) {
      fields[p.key].value = values[p.key] || "";
      save(p.key, fields[p.key].value);
      autosize(fields[p.key], true);
      updateChips(p.key);
    });
    renderPreview();
    if (scored) stale.hidden = false;
  }
  function undoClear() {
    var values = undoValues;
    if (!values) return;
    setAll(values);
    setCopyStatus("Boxes restored.");
    clearBtn.focus();   // the Undo button is gone now; keep focus next to where it was
  }
  clearBtn.addEventListener("click", function () {
    var old = {}, any = false;
    PARTS.forEach(function (p) { old[p.key] = fields[p.key].value; if (old[p.key]) any = true; });
    setAll({});
    if (any) {
      undoValues = old;
      // Focus stays on this button, so Undo is the next Tab stop
      setCopyStatus("Boxes cleared.", undoClear);
    } else {
      setCopyStatus("");
      fields.context.focus();
    }
  });

  restoreWork();   // before the task is applied, so the chips and preview match the restored text
  renderRubric();
  applyTask();
})();
