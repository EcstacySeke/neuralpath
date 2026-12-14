/* NeuralPath - Module 3, Lesson 2 activity: "Spot the hallucination".
   A chat transcript, printed on paper: a student's homework question and a chatbot's answer with
   6 claims and 2 sources. Two claims and one source were made up on purpose. Students flag what
   they think is wrong, check their answers, and see how to confirm each item with a trusted source.
   It awards no XP and saves nothing itself, but finding all 3 mistakes without flagging anything true
   sets data-passed on the activity, which unlocks "Mark lesson complete" for Lesson 2 (app.js checks it).
   Renders into <div class="spot" id="spot">. */
(function () {
  "use strict";

  /* ---------- Content ----------
     Every true item was checked against NASA's Apollo 11 pages and Britannica's "Apollo 11" article:
     launch July 16, 1969 from Kennedy Space Center (Pad 39A); Eagle landed July 20, 1969 in the
     Sea of Tranquility; Aldrin stepped out about 19 minutes after Armstrong; Collins stayed in orbit
     in Columbia; splashdown July 24, 1969 in the Pacific. The real plaque reads "Here men from the
     planet Earth first set foot upon the Moon, July 1969 A.D. We came in peace for all mankind."
     fake: true marks the three planted mistakes. */
  var CLAIMS = [
    { id: "launch", fake: false,
      text: "Apollo 11, the first mission to land people on the Moon, launched from Kennedy Space Center in Florida on July 16, 1969.",
      why: "True: Apollo 11 lifted off from Kennedy Space Center on July 16, 1969.",
      how: "NASA’s Apollo 11 page gives the same date and place." },
    { id: "landing", fake: false,
      text: "Four days later, on July 20, the lunar module Eagle landed in the Sea of Tranquility.", cite: "1",
      why: "True: Eagle touched down in the Sea of Tranquility on July 20, 1969.",
      how: "Britannica’s Apollo 11 article gives the same date and place." },
    { id: "walk", fake: false,
      text: "Neil Armstrong became the first person to walk on the Moon, and Buzz Aldrin joined him about 20 minutes later.",
      why: "True: Aldrin stepped onto the surface about 19 minutes after Armstrong.",
      how: "NASA’s Apollo 11 page and Britannica both describe the first steps." },
    { id: "plaque", fake: true,
      text: "They left behind a metal plaque engraved with Armstrong’s famous words, “That’s one small step for man.”",
      why: "Invented detail: the real plaque says “We came in peace for all mankind,” and Armstrong’s famous line was spoken, not engraved.",
      how: "Search “Apollo 11 plaque” on NASA’s site and read the words in the photo." },
    { id: "collins", fake: false,
      text: "While they explored, Michael Collins circled the Moon alone in the command module, Columbia.",
      why: "True: Collins stayed in orbit in Columbia while Armstrong and Aldrin were on the surface.",
      how: "NASA’s Apollo 11 page lists each astronaut’s job." },
    { id: "splash", fake: true,
      text: "The crew splashed down safely in the Pacific Ocean on August 24, 1969.", cite: "2",
      why: "Wrong date: the crew splashed down on July 24, 1969, so the whole trip took about eight days, not more than a month.",
      how: "Compare the date on NASA’s Apollo 11 page and in Britannica; when two trusted sources agree, go with them." }
  ];

  var SOURCES = [
    { id: "nasa", fake: false, n: "1",
      html: "NASA. (n.d.). <i>Apollo 11 mission overview</i>. nasa.gov.",
      why: "Real: NASA publishes an Apollo 11 mission overview, and it backs up the landing date it was cited for.",
      how: "Find it by searching NASA’s site yourself instead of trusting a link from the chatbot." },
    { id: "fakecite", fake: true, n: "2",
      html: "Whitfield, M. A., &amp; Okafor, D. (2019). Rethinking the Apollo 11 recovery timeline. <i>Journal of Space History Research, 14</i>(3), 201–219.",
      why: "Fake source: we made up this article, its authors, and the journal for this activity. It looks real on purpose, because invented sources usually do. It also backs up the wrong splashdown date, which is a warning sign.",
      how: "Search the exact title and journal in your school library’s databases. If you can’t find the article anywhere, don’t trust it or the claim it supports." }
  ];

  // The reference cards the explanations point to (title and publisher only)
  var CARDS = [
    { title: "“Apollo 11”", by: "NASA" },
    { title: "“Apollo 11”", by: "Encyclopaedia Britannica" },
    { title: "Article databases", by: "Your school library" }
  ];

  // Result for each item, from whether it was made up and whether the student flagged it.
  // Teal means the student was right, claret means they were wrong; text and icons say the same.
  var STATUS = {
    found: { cls: "is-found", label: "Found", icon: "check" },
    missed: { cls: "is-missed", label: "Missed", icon: "alert" },
    wrong: { cls: "is-wrong", label: "Actually true", icon: "cross" },
    ok: { cls: "is-ok", label: "Checks out", icon: "check" }
  };

  var ICON = {
    flag: '<path d="M5.5 17.5V3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6.5 3.5h9l-2.4 3.4 2.4 3.4h-9z" fill="currentColor"/>',
    check: '<path d="M4.5 10.5l3.6 3.6L15.5 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    alert: '<path d="M10 4v7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><circle cx="10" cy="15.6" r="1.7" fill="currentColor"/>',
    cross: '<path d="M5.5 5.5l9 9M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">' + ICON[name] + "</svg>";
  }

  function sfx(name, opts) {
    if (window.NP && window.NP.sfx) window.NP.sfx(name, opts);
  }

  function plural(n, one, many) { return n === 1 ? one : many; }

  function rowHTML(item, inner) {
    return '<li class="spot-row" data-id="' + item.id + '">' +
      '<button type="button" class="spot-item" aria-pressed="false">' +
        '<span class="spot-box" aria-hidden="true"></span>' +
        '<span class="spot-text"><span class="spot-claim">' + inner + "</span>" +
        '<span class="spot-flagtag" aria-hidden="true">' + icon("flag") + "Flagged</span></span>" +
      "</button>" +
      '<p class="spot-note" id="spot-note-' + item.id + '" hidden></p>' +
    "</li>";
  }

  function init() {
    var root = document.getElementById("spot");
    if (!root || root.getAttribute("data-ready")) return;
    root.setAttribute("data-ready", "true");
    root.setAttribute("role", "region");
    root.setAttribute("aria-labelledby", "spot-title");

    var items = CLAIMS.concat(SOURCES);
    var fakes = items.filter(function (it) { return it.fake; }).length;

    root.innerHTML =
      '<h3 class="spot-title" id="spot-title">Spot the hallucination</h3>' +
      '<p class="spot-intro">A student asked a chatbot for help with history homework. We planted ' + fakes +
        " mistakes in its answer: 2 false claims and 1 fake source. Tap or click each sentence or source you think is wrong, then check your answers. Find all 3, then answer the Check yourself questions below to unlock Mark lesson complete.</p>" +
      // A real form: "Check my answers" is its submit button, like the module quiz. (app.js gives every
      // other button a soft tap sound; submit buttons are left to play their own right or wrong sound.)
      '<form class="spot-form" novalidate>' +
      '<div class="spot-sheet">' +
        '<p class="spot-sheet-head"><span>Chat transcript</span><span>Practice example</span></p>' +
        '<div class="spot-body">' +
          '<div class="spot-msg spot-msg-user">' +
            '<p class="spot-who"><span class="spot-av spot-av-user" aria-hidden="true"></span>Student</p>' +
            '<p class="spot-bubble">Can you give me some facts about the Apollo 11 Moon landing for my history homework? Please include sources.</p>' +
          "</div>" +
          '<div class="spot-msg spot-msg-ai">' +
            '<p class="spot-who" id="spot-ai"><span class="spot-av spot-av-ai" aria-hidden="true"></span>AI chatbot</p>' +
            '<ul class="spot-list" role="list" aria-label="Sentences in the chatbot’s answer">' +
              CLAIMS.map(function (c) {
                return rowHTML(c, c.text + (c.cite ? ' <span class="spot-cite">[' + c.cite + "]</span>" : ""));
              }).join("") +
            "</ul>" +
            '<p class="spot-sub" id="spot-src">Sources</p>' +
            '<ul class="spot-list spot-cites" role="list" aria-labelledby="spot-src">' +
              SOURCES.map(function (s) {
                return rowHTML(s, '<span class="spot-cite">[' + s.n + "]</span> " + s.html);
              }).join("") +
            "</ul>" +
          "</div>" +
        "</div>" +
        '<p class="spot-sheet-foot">Written by NeuralPath for practice. The mistakes were planted on purpose.</p>' +
      "</div>" +
      '<div class="spot-actions">' +
        '<button type="submit" class="btn spot-check">Check my answers</button>' +
        '<button type="button" class="btn secondary spot-retry" hidden>Try again</button>' +
        '<p class="spot-count">0 flagged</p>' +
      "</div>" +
      "</form>" +
      '<div class="spot-result" aria-live="polite" aria-atomic="true"></div>' +
      '<section class="spot-panel" aria-labelledby="spot-panel-h">' +
        '<h4 id="spot-panel-h">Sources you can check</h4>' +
        "<p>Open a new tab and look these up yourself instead of asking the chatbot again. Fact-checkers call this lateral reading.</p>" +
        '<ul class="spot-cards" role="list">' +
          CARDS.map(function (c) {
            return '<li class="spot-card"><p class="spot-card-t">' + c.title + '</p><p class="spot-card-p">' + c.by + "</p></li>";
          }).join("") +
        "</ul>" +
      "</section>";

    var byId = {};
    items.forEach(function (it) { byId[it.id] = it; });
    var rows = Array.prototype.slice.call(root.querySelectorAll(".spot-row"));
    var form = root.querySelector(".spot-form");
    var checkBtn = root.querySelector(".spot-check");
    var retryBtn = root.querySelector(".spot-retry");
    var count = root.querySelector(".spot-count");
    var result = root.querySelector(".spot-result");
    var checked = false;
    var tries = 0;   // the answers are only shown in full after a perfect check or the second check

    function parts(row) {
      return { btn: row.querySelector(".spot-item"), box: row.querySelector(".spot-box"), note: row.querySelector(".spot-note") };
    }
    function isFlagged(row) { return parts(row).btn.getAttribute("aria-pressed") === "true"; }

    function updateCount() {
      var n = rows.filter(isFlagged).length;
      count.textContent = n + " flagged";
    }

    rows.forEach(function (row) {
      var p = parts(row);
      p.btn.addEventListener("click", function () {
        if (checked) return;   // answers are locked until "Try again"
        var on = !isFlagged(row);
        p.btn.setAttribute("aria-pressed", on ? "true" : "false");
        p.box.innerHTML = on ? icon("flag") : "";
        sfx("tap");
        updateCount();
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();   // nothing is sent anywhere; the answers are checked right here
      if (checked) return;
      var found = 0, falseFlags = 0, hiddenClaims = 0, hiddenSources = 0;
      checked = true;
      tries++;
      rows.forEach(function (row) {
        var it = byId[row.getAttribute("data-id")];
        if (it.fake && isFlagged(row)) found++;
        if (!it.fake && isFlagged(row)) falseFlags++;
        if (it.fake && !isFlagged(row)) { if (it.html) hiddenSources++; else hiddenClaims++; }
      });
      var perfect = found === fakes && falseFlags === 0;
      // First try that is not perfect: only the student's own flags are marked; what they missed stays
      // hidden (with a hint about what kind of mistake is left), so "Try again" is not just copying.
      var full = perfect || tries >= 2;
      rows.forEach(function (row) {
        var it = byId[row.getAttribute("data-id")];
        var p = parts(row);
        var flagged = isFlagged(row);
        var st = it.fake ? (flagged ? STATUS.found : STATUS.missed) : (flagged ? STATUS.wrong : STATUS.ok);
        p.btn.setAttribute("aria-disabled", "true");
        if (!full && !flagged) return;
        row.classList.add(st.cls);
        p.box.innerHTML = icon(st.icon);
        // True items left alone get one short line; mistakes and wrong flags get the full explanation
        p.note.innerHTML = '<span class="spot-tag">' + icon(st.icon) + st.label + "</span> " +
          (st === STATUS.ok ? it.how : it.why + ' <span class="spot-how"><b>Check it:</b> ' + it.how + "</span>");
        p.note.hidden = false;
        p.btn.setAttribute("aria-describedby", p.note.id);
      });

      var lines = [];
      if (perfect) {
        lines.push("You caught both false claims and the fake source without flagging anything true.");
      } else if (!full) {
        var left = fakes - found;
        if (left) {
          var kinds = [];
          if (hiddenClaims) kinds.push(hiddenClaims === 1 ? "a sentence with a wrong detail" : hiddenClaims + " sentences with wrong details");
          if (hiddenSources) kinds.push("a made-up source");
          lines.push(left === 1 ? "1 mistake is still hidden:" : left + " mistakes are still hidden:");
          lines[0] += " look for " + kinds.join(" and ") + ".";
        }
        if (falseFlags) lines.push("You also flagged " + falseFlags + " " + plural(falseFlags, "item that is", "items that are") + " actually true (marked below).");
        lines.push("Check the sentences against the reference cards, then try again. The full answers appear after your second check.");
      } else {
        if (found < fakes) lines.push("Read the notes marked “Missed” to see how to catch " + plural(fakes - found, "it", "them") + " next time.");
        if (falseFlags) lines.push("You also flagged " + falseFlags + " " + plural(falseFlags, "item that is", "items that are") + " actually true.");
        lines.push("Each claim takes about a minute to check with the sources below.");
      }
      var tally = "";
      for (var i = 0; i < fakes; i++) {
        tally += '<span class="spot-tally-box ' + (i < found ? "is-found" : "is-missed") + '" style="--i:' + i + '">' + icon(i < found ? "check" : "alert") + "</span>";
      }
      result.innerHTML =
        '<div class="spot-score' + (perfect ? " is-perfect" : "") + '">' +
          '<p class="spot-score-h"><span>You found ' + found + " of " + fakes + '.</span><span class="spot-tally" aria-hidden="true">' + tally + "</span></p>" +
          '<p class="spot-score-d">' + lines.join(" ") + "</p>" +
        "</div>";

      // The tally boxes fill in one by one, each found mistake a note higher; a perfect result
      // lands on the "complete" chord and unlocks the lesson. Misses get the soft "miss", never a buzzer.
      for (var k = 0; k < fakes; k++) {
        (function (k) {
          setTimeout(function () { if (k < found) sfx("pip", { n: k + 1 }); else sfx("miss"); }, 200 + k * 160);
        })(k);
      }
      setTimeout(function () {
        if (perfect) sfx("complete");
        else if (falseFlags) sfx("miss");
      }, 200 + fakes * 160 + 60);
      if (perfect && !root.hasAttribute("data-passed")) {
        root.setAttribute("data-passed", "");
        document.dispatchEvent(new CustomEvent("np:check-passed", { detail: root }));
        if (window.NP && window.NP.sparks) setTimeout(function () { window.NP.sparks(result.querySelector(".spot-tally")); }, 200 + fakes * 160);
      }
      count.hidden = true;
      checkBtn.hidden = true;
      retryBtn.hidden = false;
      retryBtn.focus();
    });

    retryBtn.addEventListener("click", function () {
      checked = false;
      rows.forEach(function (row) {
        var p = parts(row);
        row.classList.remove("is-found", "is-missed", "is-wrong", "is-ok");
        p.btn.setAttribute("aria-pressed", "false");
        p.btn.removeAttribute("aria-disabled");
        p.btn.removeAttribute("aria-describedby");
        p.box.innerHTML = "";
        p.note.hidden = true;
        p.note.innerHTML = "";
      });
      result.innerHTML = "";
      updateCount();
      count.hidden = false;
      retryBtn.hidden = true;
      checkBtn.hidden = false;
      parts(rows[0]).btn.focus();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
