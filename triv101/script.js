"use strict";

/*
 * TRIV101: the host-run game.
 * Everything that matters lives in one plain object, `game`, so undo is
 * "put the last copy back" and a refresh is "read the saved copy". Questions
 * come from window.TRIV101.getQuestions() (survey.js).
 *
 * openModal / closeModal stay global: survey.js uses them.
 */

var SAVE_KEY = "triv101_game_v1";
var SEEN_KEY = "triv101_seen_v1";
var NUMBERS = [3, 17, 2, 15, 10, 6, 13, 4, 18, 1, 20, 5, 12, 9, 14, 11, 8, 16, 7, 19];
var MAX_TEAMS = 24;
var MAX_UNDO = 30;

var $ = function (sel) { return document.querySelector(sel); };
var esc = function (s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
};
var pts = function (n) { return n + (n === 1 ? " point" : " points"); };

/* ---- Storage: a blocked or full store must never stop the game ------ */
var store = {
  get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  drop: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/* ---- One tap, one action --------------------------------------------
 * A double tap on "Take points" used to pay the next team as well. Every
 * game action goes through here, and a second tap inside 450ms is dropped. */
var lastTap = 0;
var tap = function (fn) {
  return function (event) {
    var t = Date.now();
    if (t - lastTap < 450) return;
    lastTap = t;
    fn(event);
  };
};

/* ---- Sound -------------------------------------------------------------
 * The owner's original sounds, played where the first version of the game
 * played them: the theme on START, a dart on every number, then points, wrong
 * or win. takepoints.mp3 is a stand-in, the original file is lost: replace
 * that one file to swap it. */
var MUTE_KEY = "triv101_muted_v1";
var muted = store.get(MUTE_KEY) === true;
var sounds = {
  theme: new Audio("assets/audio/themesong.mp3"),
  dart: new Audio("assets/audio/throwdart.mp3"),
  points: new Audio("assets/audio/takepoints.mp3"),
  wrong: new Audio("assets/audio/wrong.mp3"),
  win: new Audio("assets/audio/win.wav")
};
Object.keys(sounds).forEach(function (k) { sounds[k].preload = "auto"; });

var hush = function () { Object.keys(sounds).forEach(function (k) { sounds[k].pause(); }); };

// One sound at a time, always from the start. Never lets audio stop the game.
var playSound = function (name) {
  hush();
  if (muted) return;
  var a = sounds[name];
  try { a.currentTime = 0; } catch (e) {}
  var p = a.play();
  if (p && p.catch) p.catch(function () {});
};

var showMute = function () {
  $("#mute").textContent = muted ? "Sound: off" : "Sound: on";
  $("#mute").setAttribute("aria-pressed", String(!muted));
};
$("#mute").addEventListener("click", function () {
  muted = !muted;
  store.set(MUTE_KEY, muted);
  if (muted) hush();
  showMute();
});
showMute();

/* ---- Modal ----------------------------------------------------------- */
var modal = $(".modal");
var modalContent = $(".modal-content");
var modalTimer = null;
var focusBack = null;

var openModal = function (html, options) {
  clearTimeout(modalTimer);
  if (modal.style.display !== "flex") focusBack = document.activeElement;
  modal.style.display = "flex";
  if (html) modalContent.innerHTML = html;
  modalContent.classList.toggle("full-modal", !!(options && options.full));
  modalTimer = setTimeout(function () {
    modalContent.classList.remove("modal-closing");
    modalContent.classList.add("modal-opening");
    modal.style.backgroundColor = "rgba(0, 0, 0, 0.6)";
  }, 20);
  modalContent.focus();
};

var closeModal = function () {
  clearTimeout(modalTimer);
  modal.style.backgroundColor = "rgba(0, 0, 0, 0)";
  modalContent.classList.add("modal-closing");
  modalContent.classList.remove("modal-opening");
  modalTimer = setTimeout(function () {
    modal.style.display = "none";
    modalContent.innerHTML = "";
    if (focusBack && focusBack.focus) focusBack.focus({ preventScroll: true });
  }, 250);
};

// buttons: [label, colour class, function]
var card = function (html, buttons, options) {
  openModal('<div class="default-modal-container">' + html + '<div class="modal-buttons">' +
    buttons.map(function (b) { return '<button type="button" class="button ' + b[1] + '">' + b[0] + "</button>"; }).join("") +
    "</div></div>", options);
  modalContent.querySelectorAll(".modal-buttons button").forEach(function (el, i) {
    el.addEventListener("click", tap(buttons[i][2]));
  });
};

var notice = function (text) {
  card("<p>" + esc(text) + "</p>", [["OK", "success-bg", closeModal]]);
};

var showRules = function () {
  card('<h2 class="modal-title">How to play</h2><ol class="rules">' +
    "<li>The team that's up picks a number on the board.</li>" +
    "<li>Read the question. They guess the most popular survey answer, then you reveal it.</li>" +
    "<li>Got it? Take the number in points, or press your luck: the second answer pays double, the third pays triple.</li>" +
    "<li>A wrong guess scores nothing, even if they had points waiting.</li>" +
    "<li>Points come off your score. First team to land on exactly zero wins. Go past zero and it's a bust: the score stays put and the next team is up.</li>" +
    "</ol>", [["Got it", "success-bg", closeModal]]);
};

/* ---- Setup screen ---------------------------------------------------- */
var newTeam = $("#new-team");
var names = [];

var renderNames = function () {
  var list = $(".game-options-teams");
  list.innerHTML = names.map(function (n) {
    return '<div class="team-name"><p>' + esc(n) + '</p><button type="button" class="icon-button" aria-label="Remove ' +
      esc(n) + '"><img src="assets/x.svg" alt=""></button></div>';
  }).join("");
  list.querySelectorAll("button").forEach(function (b, i) {
    b.addEventListener("click", function () { names.splice(i, 1); renderNames(); });
  });
};

// Returns false only when there was a name and it could not be used.
var addTeam = function () {
  var name = newTeam.value.trim().replace(/\s+/g, " ");
  if (!name) { newTeam.value = ""; newTeam.focus(); return true; }
  if (names.some(function (n) { return n.toLowerCase() === name.toLowerCase(); })) {
    notice(name + " is already playing. Pick another name.");
    return false;
  }
  if (names.length >= MAX_TEAMS) {
    notice("That's the limit: " + MAX_TEAMS + " teams.");
    return false;
  }
  names.push(name);
  newTeam.value = "";
  renderNames();
  return true;
};

newTeam.addEventListener("keydown", function (event) {
  if (event.key === "Enter") addTeam();
});

var goFullScreen = function () {
  var body = document.body;
  if (body.requestFullscreen) body.requestFullscreen().catch(function () {});
};
if (!document.body.requestFullscreen) $("#fullscreen").style.display = "none"; // iPhone has none

/* ---- Game state ------------------------------------------------------ */
var game = null; // { teams:[{name,score}], turn, used:[20 bools], infinite, start, last, undo:[] }

var freshBoard = function () { return NUMBERS.map(function () { return false; }); };

var snapshot = function () {
  return {
    scores: game.teams.map(function (t) { return t.score; }),
    turn: game.turn, used: game.used.slice(), last: game.last
  };
};

var save = function () { store.set(SAVE_KEY, game); };

var validSave = function (g) {
  return !!(g && Array.isArray(g.teams) && g.teams.length > 1 && g.teams[g.turn] &&
    Array.isArray(g.used) && g.used.length === NUMBERS.length && Array.isArray(g.undo) &&
    (g.infinite || g.used.indexOf(false) >= 0) &&
    g.teams.every(function (t) { return t && typeof t.name === "string" && t.score > 0; }));
};

var startGame = function () {
  if (!addTeam()) return; // a name typed but not added still counts
  var start = Number($("#starting-score").value.trim());
  if (names.length < 2) return notice("You need at least 2 teams to play.");
  if (!(start >= 1 && start <= 9999 && start === Math.floor(start))) {
    return notice("The starting score needs to be a whole number from 1 to 9999.");
  }
  game = {
    teams: names.map(function (n) { return { name: n, score: start }; }),
    turn: 0, used: freshBoard(), infinite: $("[name=infinite]").checked, start: start, last: "", undo: []
  };
  showBoard();
  save();
  playSound("theme");
};

var showBoard = function () {
  $(".container").classList.add("playing");
  window.scrollTo(0, 0);
  positionButtons();
  render();
};

var render = function () {
  var up = game.teams[game.turn];
  $("#turn-name").textContent = up.name;
  $("#turn-score").textContent = up.score + " to go";
  $("#last-play").textContent = game.last;
  $("#undo").disabled = !game.undo.length;
  $(".team-stats-container").innerHTML = game.teams.map(function (t, i) {
    var on = i === game.turn;
    return '<div class="team-stats' + (on ? " is-up" : "") + '" id="team-' + i + '"' + (on ? ' aria-current="true"' : "") +
      "><p>" + (on ? "&#9656; " : "") + esc(t.name) + '</p><p id="team-' + i + '-score">' + t.score + "</p></div>";
  }).join("");
  document.querySelectorAll(".game-button").forEach(function (b, i) {
    b.disabled = !game.infinite && game.used[i];
    b.classList.toggle("used", b.disabled);
  });
};

// Finish the current team's turn, taking `points` off (0 for wrong or bust).
var endTurn = function (points, last) {
  var team = game.teams[game.turn];
  game.undo.push(snapshot());
  if (game.undo.length > MAX_UNDO) game.undo.shift();
  team.score -= points;
  game.last = last;
  if (!game.infinite) game.used[question.index] = true;
  question = null;
  if (team.score === 0) {
    render();
    store.drop(SAVE_KEY);
    playSound("win");
    return showWin(team);
  }
  game.turn = (game.turn + 1) % game.teams.length;
  render();
  save();
};

// Closes the card, unless that was the last number on the board.
var backToBoard = function () {
  if (game.infinite || game.used.indexOf(false) >= 0) return closeModal();
  var low = Math.min.apply(null, game.teams.map(function (t) { return t.score; }));
  var close = game.teams.filter(function (t) { return t.score === low; }).map(function (t) { return t.name; });
  store.drop(SAVE_KEY);
  card('<p class="big">The board is empty!</p><p>Nobody hit zero. Closest: <strong>' + esc(close.join(" and ")) +
    "</strong>, with " + low + " to go.</p>", endButtons());
};

var endButtons = function () {
  return [["Play again", "success-bg", playAgain], ["Change teams", "warning-bg", restartGame], ["Undo last turn", "plain-bg", undoTurn]];
};

var showWin = function (team) {
  card('<p class="big">' + esc(team.name) + " wins!</p><p>Exactly zero.</p>", endButtons());
};

var undoTurn = function () {
  var s = game.undo.pop();
  if (!s) return;
  game.teams.forEach(function (t, i) { t.score = s.scores[i]; });
  game.turn = s.turn;
  game.used = s.used;
  game.last = "Undone. " + game.teams[s.turn].name + " is up again.";
  question = null;
  closeModal();
  render();
  save();
};

var playAgain = function () {
  game.teams.forEach(function (t) { t.score = game.start; });
  game.turn = 0;
  game.used = freshBoard();
  game.last = "";
  game.undo = [];
  closeModal();
  render();
  save();
};

var restartGame = function () {
  // Back to the setup screen with the same names, ready to edit.
  store.drop(SAVE_KEY);
  names = game.teams.map(function (t) { return t.name; });
  game = null;
  hush();
  closeModal();
  renderNames();
  $(".container").classList.remove("playing");
  window.scrollTo(0, 0);
};

var askNewGame = function () {
  card("<p>End this game and set up a new one?</p>",
    [["Keep playing", "success-bg", closeModal], ["End game", "error-bg", restartGame]]);
};

/* ---- The board -------------------------------------------------------- */
var center = $("#center");
NUMBERS.forEach(function (n, i) {
  var b = document.createElement("button");
  b.type = "button";
  b.className = "game-button";
  b.id = i + "-btn";
  b.innerHTML = "<p>" + n + "</p>";
  b.addEventListener("click", tap(function () { press(i); }));
  center.appendChild(b);
});

// Percentages of the smaller viewport side (vmin), so the ring stays on the
// dartboard in portrait. The button's own size comes from the CSS.
var positionButtons = function () {
  var base = Math.min(window.innerWidth, window.innerHeight);
  NUMBERS.forEach(function (n, i) {
    var theta = i / NUMBERS.length * 2 * Math.PI;
    var btn = document.getElementById(i + "-btn");
    var half = btn.offsetWidth / 2;
    btn.style.top = 0.39 * Math.cos(theta) * base - half + "px";
    btn.style.left = 0.39 * Math.sin(theta) * base - half + "px";
  });
};
var repositionTimer;
window.addEventListener("resize", function () {
  clearTimeout(repositionTimer);
  repositionTimer = setTimeout(positionButtons, 150);
});

/* ---- A question -------------------------------------------------------- */
var question = null; // { index, number, text, answers, shown }

// No repeats until every question has been asked, across games on this device.
var drawQuestion = function () {
  var pool = window.TRIV101.getQuestions();
  var seen = store.get(SEEN_KEY);
  if (!Array.isArray(seen)) seen = drawQuestion.seen || [];
  var left = pool.filter(function (q) { return seen.indexOf(q.question) < 0; });
  if (!left.length) { left = pool; seen = []; }
  var q = left[Math.floor(Math.random() * left.length)];
  seen.push(q.question);
  drawQuestion.seen = seen;
  store.set(SEEN_KEY, seen);
  return q;
};

var press = function (index) {
  if (!game || question || (!game.infinite && game.used[index])) return;
  var q = drawQuestion();
  question = { index: index, number: NUMBERS[index], text: q.question, answers: q.answers.slice(0, 3), shown: 0 };
  playSound("dart");
  showQuestion();
};

var answerRows = function (shown) {
  return question.answers.map(function (a, i) {
    return '<div class="answer-container"><p>' + (i + 1) + '.</p><p class="answer">' +
      (i < shown ? esc(a) : '<span class="covered" role="img" aria-label="Hidden answer"></span>') +
      '</p><p class="points">' + pts(question.number * (i + 1)) + "</p></div>";
  }).join("");
};

var showQuestion = function () {
  var team = game.teams[game.turn];
  var worth = question.shown * question.number;
  var bust = worth > team.score;
  var buttons = [];
  if (question.shown < 3 && !bust) {
    buttons.push(["Reveal " + ["first", "second", "third"][question.shown] + " answer", "success-bg", function () {
      question.shown++;
      showQuestion();
    }]);
  }
  if (question.shown) buttons.push([bust ? "Bust: next team" : "Take " + pts(worth), "warning-bg", takePoints]);
  buttons.push(["Wrong answer", "error-bg", wrongAnswer]);
  if (!question.shown) {
    buttons.push(["Back to the board", "plain-bg", function () { question = null; closeModal(); }]);
  }
  card('<p class="who">' + esc(team.name) + ", " + team.score + ' to go</p><p class="question">' + esc(question.text) + "</p>" +
    answerRows(question.shown) +
    (bust ? '<p class="note">' + pts(worth) + " is past zero. " + esc(team.name) + " needed " + team.score + " or less.</p>" : ""),
    buttons, { full: true });
};

var takePoints = function () {
  var team = game.teams[game.turn];
  var worth = question.shown * question.number;
  if (worth > team.score) {
    playSound("wrong");
    return settle("Bust!", team.name + " went past zero, so the score stays at " + team.score + ".", team.name + " went bust.");
  }
  endTurn(worth, team.name + " took " + pts(worth) + ".");
  if (team.score) {
    playSound("points");
    backToBoard();
  }
};

var wrongAnswer = function () {
  var team = game.teams[game.turn];
  playSound("wrong");
  settle("Not this time", "No points. " + team.name + " stays at " + team.score + ".", team.name + " got it wrong.");
};

// Wrong and bust both show the room what the survey said, then move on.
var settle = function (title, text, last) {
  var rows = answerRows(3);
  var q = question.text;
  endTurn(0, last);
  card('<p class="big">' + title + "</p><p>" + esc(text) + '</p><p class="question">' + esc(q) + "</p>" + rows,
    [["Next up: " + esc(game.teams[game.turn].name), "success-bg", backToBoard], ["Undo", "plain-bg", undoTurn]], { full: true });
};

/* ---- Side panel, and picking up where you left off ---------------------- */
$("#undo").addEventListener("click", tap(undoTurn));
$("#new-game").addEventListener("click", tap(askNewGame));
document.querySelectorAll(".show-rules").forEach(function (b) { b.addEventListener("click", tap(showRules)); });

(function () {
  var g = store.get(SAVE_KEY);
  if (!validSave(g)) return;
  card('<h2 class="modal-title">Pick up where you left off?</h2><p>' + g.teams.map(function (t) {
    return esc(t.name) + ": " + Number(t.score);
  }).join("<br>") + "</p>", [
    ["Resume game", "success-bg", function () { game = g; closeModal(); showBoard(); }],
    ["Start a new game", "plain-bg", function () { store.drop(SAVE_KEY); closeModal(); }]
  ]);
})();
