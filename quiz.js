(function () {
  "use strict";

  var app = document.getElementById("app");
  var hud = document.getElementById("hud");
  var hudProgress = document.getElementById("hudProgress");
  var hudScore = document.getElementById("hudScore");
  var hudTimer = document.getElementById("hudTimer");
  var timerBar = document.getElementById("timerBar");
  var timerFill = timerBar.querySelector("i");

  var MISSED_KEY = "ce26_missed_v1";
  var LETTERS = ["A", "B", "C", "D"];
  var TIME_LIMIT = 15;

  // ---------- helpers ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function loadMissed() {
    try { return JSON.parse(localStorage.getItem(MISSED_KEY)) || []; } catch (e) { return []; }
  }
  function saveMissed(list) {
    try { localStorage.setItem(MISSED_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable */ }
  }
  function recordResult(q, correct) {
    var m = loadMissed();
    var i = m.indexOf(q[1]);
    if (correct && i >= 0) m.splice(i, 1);
    if (!correct && i < 0) m.push(q[1]);
    saveMissed(m);
  }
  function fmt(n) { return (n > 0 ? "+" : "") + n; }

  // ---------- timer ----------
  var tick = null, tLeft = 0, tUseful = false, onExpire = null;
  function stopTimer() {
    if (tick) clearInterval(tick);
    tick = null;
    hudTimer.hidden = true;
    timerBar.hidden = true;
  }
  function startTimer(cb) {
    stopTimer();
    if (!state.timer) return;
    tLeft = TIME_LIMIT; onExpire = cb;
    hudTimer.hidden = false; timerBar.hidden = false;
    draw();
    tick = setInterval(function () {
      tLeft -= 0.25;
      draw();
      if (tLeft <= 0) { stopTimer(); onExpire(); }
    }, 250);
    function draw() {
      var s = Math.max(0, Math.ceil(tLeft));
      hudTimer.textContent = s + "s";
      hudTimer.classList.toggle("low", s <= 5);
      timerFill.style.width = Math.max(0, (tLeft / TIME_LIMIT) * 100) + "%";
    }
  }

  // ---------- state ----------
  var state = null;
  var setup = { mode: "practice", cat: "ALL", count: 20, timer: false };

  function makeItem(q, points) {
    var correct = q[2][0];
    var opts = shuffle(q[2]);
    return { q: q, opts: opts, ci: opts.indexOf(correct), points: points || 1, picked: null, wager: null, done: false, right: false, delta: 0 };
  }

  function buildSession() {
    var pool = QUESTIONS.slice();
    var items = [];
    var mode = setup.mode;
    if (mode === "lightning") {
      shuffle(pool).slice(0, 18).forEach(function (q, i) { items.push(makeItem(q, i < 6 ? 2 : i < 12 ? 4 : 6)); });
    } else if (mode === "wager") {
      shuffle(pool.filter(function (q) { return q[0] !== "MY"; })).slice(0, 12).forEach(function (q) { items.push(makeItem(q, 0)); });
    } else if (mode === "missed") {
      var m = loadMissed();
      pool.filter(function (q) { return m.indexOf(q[1]) >= 0; }).forEach(function (q) { items.push(makeItem(shuffleOne(q), 1)); });
      items = shuffle(items);
    } else {
      if (setup.cat !== "ALL") pool = pool.filter(function (q) { return q[0] === setup.cat; });
      pool = shuffle(pool);
      if (setup.count > 0) pool = pool.slice(0, setup.count);
      pool.forEach(function (q) { items.push(makeItem(q, 1)); });
    }
    return {
      mode: mode, items: items, i: 0, score: 0, abstains: 0, timer: setup.timer,
      title: { practice: "Practice", lightning: "Lightning Round", wager: "Wager Round", missed: "Missed Questions" }[mode]
    };
  }
  function shuffleOne(q) { return q; }

  // ---------- screens ----------
  function home() {
    stopTimer(); state = null;
    hud.hidden = true;
    var missed = loadMissed().length;
    var catOpts = '<option value="ALL">All categories (' + QUESTIONS.length + ' questions)</option>';
    Object.keys(CATS).forEach(function (k) {
      var n = QUESTIONS.filter(function (q) { return q[0] === k; }).length;
      catOpts += '<option value="' + k + '"' + (setup.cat === k ? " selected" : "") + ">" + CATS[k] + " (" + n + ")</option>";
    });
    function mode(id, title, desc) {
      return '<button class="mode' + (setup.mode === id ? " sel" : "") + '" data-mode="' + id + '"><b>' + title + "</b><small>" + desc + "</small></button>";
    }
    app.innerHTML =
      "<h1>Current Events 2026 Quiz</h1>" +
      '<p class="lead">' + QUESTIONS.length + " multiple-choice questions from the Senior Division study guide (Jan 1 – Sep 30, 2026). Every question has four answers, and the wrong ones are built from the guide's near-miss traps.</p>" +
      '<div class="grid">' +
      mode("practice", "Practice", "Pick a category and length. Instant feedback with the fact behind every answer.") +
      mode("lightning", "Lightning Round", "18 questions. Q1-6 worth 2, Q7-12 worth 4, Q13-18 worth 6. No penalty, so always answer.") +
      mode("wager", "Wager Round", "12 questions. Category shown first; wager 2, 4 or 6. Wrong costs half. Abstain only twice.") +
      mode("missed", "Review Missed" + (missed ? " (" + missed + ")" : ""), missed ? "Retake every question you've missed on this device." : "Nothing missed yet. Questions you get wrong will collect here.") +
      "</div>" +
      '<div class="card" style="margin-top:16px">' +
      '<div class="row" id="practiceOpts"' + (setup.mode === "practice" ? "" : " hidden") + '>' +
      '<label>Category <select id="cat">' + catOpts + "</select></label>" +
      '<label>Length <select id="count">' +
      [10, 20, 40, 0].map(function (n) { return '<option value="' + n + '"' + (setup.count === n ? " selected" : "") + ">" + (n ? n + " questions" : "All") + "</option>"; }).join("") +
      "</select></label></div>" +
      '<div class="row"><label class="chk"><input type="checkbox" id="timer"' + (setup.timer ? " checked" : "") + '> 15-second timer per question (like the real game)</label></div>' +
      '<div class="row"><button class="btn" id="start"' + (setup.mode === "missed" && !missed ? " disabled" : "") + ">Start</button></div>" +
      "</div>" +
      '<p class="hint">Tip: keys A–D (or 1–4) answer, Enter moves on. In the Wager Round press 2, 4 or 6 to wager and 0 to abstain.</p>';

    app.querySelectorAll(".mode").forEach(function (b) {
      b.onclick = function () { setup.mode = b.dataset.mode; home(); };
    });
    var t = document.getElementById("timer");
    t.onchange = function () { setup.timer = t.checked; };
    var c = document.getElementById("cat"); c.onchange = function () { setup.cat = c.value; };
    var n = document.getElementById("count"); n.onchange = function () { setup.count = +n.value; };
    document.getElementById("start").onclick = function () {
      state = buildSession();
      if (!state.items.length) return home();
      show();
    };
  }

  function updateHud() {
    hud.hidden = false;
    hudProgress.textContent = state.title + " · " + (state.i + 1) + "/" + state.items.length;
    hudScore.textContent = "Score " + state.score;
  }

  function show() {
    var it = state.items[state.i];
    updateHud();
    if (state.mode === "wager" && it.wager === null) return wagerScreen(it);
    questionScreen(it);
  }

  function wagerScreen(it) {
    stopTimer();
    var left = Math.max(0, 2 - state.abstains);
    app.innerHTML =
      '<div class="card"><span class="cat">' + esc(CATS[it.q[0]]) + "</span>" +
      '<div class="qtext">Category: ' + esc(CATS[it.q[0]]) + "</div>" +
      "<p>Place your wager before you see the question. Right: win the wager. Wrong: lose half (−1 / −2 / −3).</p>" +
      '<div class="wager">' +
      [2, 4, 6].map(function (w) { return '<button class="btn" data-w="' + w + '">Wager ' + w + "</button>"; }).join("") +
      '<button class="btn abs" data-w="0">Abstain (' + (left ? left + " free left" : "−3 penalty") + ")</button>" +
      "</div></div>";
    app.querySelectorAll("[data-w]").forEach(function (b) { b.onclick = function () { placeWager(it, +b.dataset.w); }; });
  }
  function placeWager(it, w) {
    if (w === 0) {
      var penalty = state.abstains >= 2 ? -3 : 0;
      state.abstains++;
      it.wager = 0; it.picked = -1; it.done = true; it.right = false; it.delta = penalty; it.abstained = true;
      state.score += penalty;
      return reveal(it, "abstain");
    }
    it.wager = w; it.points = w;
    questionScreen(it);
  }

  function questionScreen(it) {
    var q = it.q;
    var ptsTag = state.mode === "lightning" ? '<span class="pts">' + it.points + " pts</span>" : state.mode === "wager" ? '<span class="pts">Wager ' + it.wager + "</span>" : "";
    app.innerHTML =
      '<div class="card"><span class="cat">' + esc(CATS[q[0]]) + "</span>" + ptsTag +
      '<div class="qtext">' + esc(q[1]) + "</div>" +
      '<div class="opts">' +
      it.opts.map(function (o, i) {
        return '<button class="opt" data-i="' + i + '"><span class="k">' + LETTERS[i] + "</span><span>" + esc(o) + "</span></button>";
      }).join("") +
      '</div><div id="fb"></div><div class="next" id="nx"></div></div>';
    app.querySelectorAll(".opt").forEach(function (b) { b.onclick = function () { answer(it, +b.dataset.i); }; });
    startTimer(function () { answer(it, -1); });
  }

  function answer(it, idx) {
    if (it.done) return;
    stopTimer();
    it.done = true; it.picked = idx;
    it.right = idx === it.ci;
    var delta;
    if (state.mode === "wager") delta = it.right ? it.wager : -Math.ceil(it.wager / 2);
    else delta = it.right ? it.points : 0;
    it.delta = delta;
    state.score += delta;
    recordResult(it.q, it.right);
    reveal(it, idx === -1 ? "timeout" : "answered");
  }

  function reveal(it, how) {
    updateHud();
    if (how === "abstain") {
      // render question with answer shown, no result recorded as missed
      app.innerHTML =
        '<div class="card"><span class="cat">' + esc(CATS[it.q[0]]) + '</span><span class="pts">Abstained</span>' +
        '<div class="qtext">' + esc(it.q[1]) + "</div>" +
        '<div class="opts">' + optsHtml(it) + "</div>" +
        '<div class="fb ok"><b>Abstained (' + fmt(it.delta) + ")</b>Answer: " + esc(it.q[2][0]) + ". " + esc(it.q[3]) + "</div>" +
        '<div class="next" id="nx"></div></div>';
    } else {
      app.querySelectorAll(".opt").forEach(function (b, i) {
        b.disabled = true;
        if (i === it.ci) b.classList.add("ok");
        else if (i === it.picked) b.classList.add("no");
      });
      var head = how === "timeout" ? "Time's up" : it.right ? "Correct" : "Not quite";
      var pts = state.mode === "practice" || state.mode === "missed" ? "" : " (" + fmt(it.delta) + ")";
      document.getElementById("fb").innerHTML =
        '<div class="fb ' + (it.right ? "ok" : "no") + '"><b>' + head + pts + "</b>" + (it.right ? "" : "Answer: " + esc(it.q[2][0]) + ". ") + esc(it.q[3]) + "</div>";
    }
    var last = state.i === state.items.length - 1;
    var nx = document.getElementById("nx");
    nx.innerHTML = '<button class="btn" id="go">' + (last ? "See results" : "Next question") + "</button>";
    var go = document.getElementById("go");
    go.onclick = advance; go.focus();
  }
  function optsHtml(it) {
    return it.opts.map(function (o, i) {
      return '<button class="opt' + (i === it.ci ? " ok" : "") + '" disabled><span class="k">' + LETTERS[i] + "</span><span>" + esc(o) + "</span></button>";
    }).join("");
  }

  function advance() {
    if (state.i < state.items.length - 1) { state.i++; show(); }
    else results();
  }

  function results() {
    stopTimer(); hud.hidden = true;
    var items = state.items;
    var answered = items.filter(function (i) { return !i.abstained; });
    var right = items.filter(function (i) { return i.right; }).length;
    var maxPts = state.mode === "lightning" ? 6 * 2 + 6 * 4 + 6 * 6 : state.mode === "wager" ? 12 * 6 : items.length;
    var by = {};
    items.forEach(function (it) {
      var c = it.q[0];
      by[c] = by[c] || { n: 0, r: 0 };
      by[c].n++; if (it.right) by[c].r++;
    });
    var rows = Object.keys(by).map(function (c) {
      return "<tr><td>" + CATS[c] + '</td><td class="n">' + by[c].r + " / " + by[c].n + '</td><td class="n">' + Math.round(100 * by[c].r / by[c].n) + "%</td></tr>";
    }).join("");
    var wrong = items.filter(function (i) { return !i.right && !i.abstained; });
    var scoreLine = state.mode === "practice" || state.mode === "missed"
      ? '<div class="score">' + right + "<small> / " + items.length + "</small></div>"
      : '<div class="score">' + state.score + "<small> pts (max " + maxPts + ")</small></div><p class=\"lead\">" + right + " of " + items.length + " correct" + (state.mode === "wager" ? ", " + state.abstains + " abstention" + (state.abstains === 1 ? "" : "s") : "") + ".</p>";
    var verdict = "";
    var pct = answered.length ? right / items.length : 0;
    if (state.mode === "practice" || state.mode === "missed") {
      verdict = pct >= 0.85 ? "Tournament-ready. Keep drilling the traps." : pct >= 0.65 ? "Solid. Re-read the categories where you missed 2+." : "Go back to the Big 10 stories and the timeline, then retake.";
    }
    app.innerHTML =
      "<h1>" + state.title + " complete</h1>" + scoreLine + (verdict ? '<p class="lead">' + verdict + "</p>" : "") +
      '<div class="card"><h2>By category</h2><table><tr><th>Category</th><th class="n">Correct</th><th class="n">%</th></tr>' + rows + "</table></div>" +
      '<div class="row"><button class="btn" id="again">Play again</button><button class="btn alt" id="home">Main menu</button>' +
      (wrong.length ? '<button class="btn ghost" id="rm">Drill the ' + wrong.length + " I missed</button>" : "") + "</div>" +
      (wrong.length
        ? "<h2 style=\"margin-top:22px\">What you missed</h2>" + wrong.map(function (it) {
            return '<div class="miss"><b>' + esc(it.q[1]) + '</b><br><span class="a">✔ ' + esc(it.q[2][0]) + "</span>" +
              (it.picked >= 0 ? '<br><span class="y">✘ You said: ' + esc(it.opts[it.picked]) + "</span>" : '<br><span class="y">✘ No answer (time expired)</span>') +
              '<br><span class="hint">' + esc(it.q[3]) + "</span></div>";
          }).join("")
        : '<p class="lead">No misses. Clean sheet!</p>');
    document.getElementById("again").onclick = function () { state = buildSession(); if (state.items.length) show(); else home(); };
    document.getElementById("home").onclick = home;
    var rm = document.getElementById("rm");
    if (rm) rm.onclick = function () {
      var qs = wrong.map(function (it) { return it.q; });
      state = { mode: "missed", title: "Drill Missed", items: shuffle(qs).map(function (q) { return makeItem(q, 1); }), i: 0, score: 0, abstains: 0, timer: setup.timer };
      show();
    };
    window.scrollTo(0, 0);
  }

  // ---------- keyboard ----------
  document.addEventListener("keydown", function (e) {
    if (!state || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "select" || tag === "input") return;
    var it = state.items[state.i];
    if (!it) return;
    var k = e.key.toLowerCase();
    if (state.mode === "wager" && it.wager === null && !it.done) {
      if (k === "2" || k === "4" || k === "6") placeWager(it, +k);
      else if (k === "0") placeWager(it, 0);
      return;
    }
    if (!it.done) {
      var idx = "abcd".indexOf(k);
      if (idx < 0) idx = "1234".indexOf(k);
      if (idx >= 0) answer(it, idx);
    } else if (k === "enter" || k === " ") {
      var go = document.getElementById("go");
      if (go && document.activeElement !== go) { e.preventDefault(); advance(); }
    }
  });

  document.getElementById("homeLink").onclick = function (e) { e.preventDefault(); home(); };
  home();
})();
