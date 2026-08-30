(function () {
  "use strict";

  var DATA = window.GAME_DATA || { main: [], sub: [] };

  // Apply configurable game title
  var titleText = DATA.title || "Fun Employed";
  document.title = titleText;
  var brandTitleEl = document.getElementById("brand-title");
  if (brandTitleEl) brandTitleEl.textContent = titleText;

  var screens = {
    setup: document.getElementById("screen-setup"),
    game: document.getElementById("screen-game"),
    result: document.getElementById("screen-result"),
  };

  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].classList.toggle("active", key === name);
    });
  }

  // ---------------- State ----------------
  var state = null;
  var timerSeconds = 0;
  var timerIntervalId = null;

  function formatTimer(seconds) {
    var minutes = Math.floor(seconds / 60);
    var remainingSeconds = seconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(remainingSeconds).padStart(2, "0");
  }

  function renderTimer() {
    var timerEl = document.getElementById("round-timer-value");
    timerEl.textContent = formatTimer(timerSeconds);
    timerEl.dateTime = "PT" + Math.floor(timerSeconds / 60) + "M" + (timerSeconds % 60) + "S";
  }

  function stopTimer() {
    if (timerIntervalId !== null) {
      window.clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    document.getElementById("btn-timer-toggle").textContent = "Start";
  }

  function resetTimer() {
    stopTimer();
    timerSeconds = 0;
    renderTimer();
  }

  document.getElementById("btn-timer-toggle").addEventListener("click", function () {
    if (timerIntervalId !== null) {
      stopTimer();
      return;
    }
    timerIntervalId = window.setInterval(function () {
      timerSeconds += 1;
      renderTimer();
    }, 1000);
    this.textContent = "Stop";
  });

  function freshState(n, m, allowDupMain, allowDupSub) {
    return {
      n: n,
      m: m,
      allowDupMain: allowDupMain,
      allowDupSub: allowDupSub,
      usedMainIds: new Set(),
      usedSubIds: new Set(),
      round: 0,
      mainRedraws: 0,
      subRedraws: 0,
      currentMain: [],
      currentSub: [],
      history: [], // { round, main: [names], sub: [names] }
    };
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  // Draw `count` cards from pool, always distinct within this single draw.
  // When allowDup=false, cards already in usedSet (drawn earlier in the session)
  // are excluded from the candidate pool. On success, drawn cards are added to
  // usedSet immediately (so a card shown even briefly never reappears again
  // once duplicates are disallowed). Returns null if not enough cards remain.
  function drawCards(pool, count, usedSet, allowDup) {
    var available = allowDup ? pool : pool.filter(function (c) { return !usedSet.has(c.id); });
    if (available.length < count) return null;
    var picked = shuffle(available).slice(0, count);
    if (!allowDup) {
      picked.forEach(function (c) { usedSet.add(c.id); });
    }
    return picked;
  }

  function recordHistory() {
    var entry = {
      round: state.round,
      main: state.currentMain.map(function (c) { return c.name; }),
      sub: state.currentSub.map(function (c) { return c.name; }),
    };
    var existingIdx = state.history.findIndex(function (h) { return h.round === state.round; });
    if (existingIdx >= 0) state.history[existingIdx] = entry;
    else state.history.push(entry);
  }

  // ---------------- Card rendering ----------------
  function renderCardInto(container, cards) {
    container.innerHTML = "";
    cards.forEach(function (card) {
      var el = document.createElement("div");
      el.className = "game-card";

      var content = document.createElement("div");
      content.className = "card-content";

      var name = document.createElement("div");
      name.className = "card-name";
      name.textContent = card.name;
      content.appendChild(name);

      if (card.desc) {
        var desc = document.createElement("div");
        desc.className = "card-desc";
        desc.textContent = card.desc;
        content.appendChild(desc);
      }

      el.appendChild(content);
      container.appendChild(el);
    });
  }

  function renderGameScreen() {
    document.getElementById("round-number").textContent = state.round;
    document.getElementById("round-number-text").textContent = state.round;
    document.getElementById("count-redraw-main").textContent = state.mainRedraws;
    document.getElementById("count-redraw-sub").textContent = state.subRedraws;
    renderCardInto(document.getElementById("main-cards"), state.currentMain);
    renderCardInto(document.getElementById("sub-cards"), state.currentSub);
  }

  // ---------------- Modals ----------------
  var exhaustedModal = document.getElementById("modal-exhausted");
  var exhaustedText = document.getElementById("modal-exhausted-text");
  var endConfirmModal = document.getElementById("modal-endconfirm");
  var howToPlayModal = document.getElementById("modal-how-to-play");

  function hideHowToPlay() {
    howToPlayModal.classList.add("hidden");
  }

  document.getElementById("btn-how-to-play").addEventListener("click", function () {
    howToPlayModal.classList.remove("hidden");
    document.getElementById("btn-how-to-play-close").focus();
  });
  document.getElementById("btn-how-to-play-close").addEventListener("click", hideHowToPlay);
  howToPlayModal.addEventListener("click", function (event) {
    if (event.target === howToPlayModal) hideHowToPlay();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !howToPlayModal.classList.contains("hidden")) hideHowToPlay();
  });

  function showExhausted(message) {
    exhaustedText.innerHTML = message + "<br/>Restart from the beginning with the same settings?";
    exhaustedModal.classList.remove("hidden");
  }

  document.getElementById("btn-exhausted-restart").addEventListener("click", function () {
    exhaustedModal.classList.add("hidden");
    var s = state;
    state = freshState(s.n, s.m, s.allowDupMain, s.allowDupSub);
    startRound();
  });

  document.getElementById("btn-exhausted-cancel").addEventListener("click", function () {
    exhaustedModal.classList.add("hidden");
  });

  // ---------------- Round flow ----------------
  function startRound() {
    state.round += 1;
    var main = drawCards(DATA.main, state.n, state.usedMainIds, state.allowDupMain);
    if (main === null) { showExhausted("No more Job cards left to draw."); state.round -= 1; return; }
    var sub = drawCards(DATA.sub, state.m, state.usedSubIds, state.allowDupSub);
    if (sub === null) { showExhausted("No more Trait cards left to draw."); state.round -= 1; return; }
    state.currentMain = main;
    state.currentSub = sub;
    recordHistory();
    renderGameScreen();
  }

  document.getElementById("btn-next-round").addEventListener("click", function () {
    state.mainRedraws = 0;
    state.subRedraws = 0;
    resetTimer();
    startRound();
  });

  document.getElementById("btn-redraw-main").addEventListener("click", function () {
    var main = drawCards(DATA.main, state.n, state.usedMainIds, state.allowDupMain);
    if (main === null) { showExhausted("No more Job cards left to draw."); return; }
    state.currentMain = main;
    state.mainRedraws += 1;
    recordHistory();
    renderGameScreen();
  });

  document.getElementById("btn-redraw-sub").addEventListener("click", function () {
    var sub = drawCards(DATA.sub, state.m, state.usedSubIds, state.allowDupSub);
    if (sub === null) { showExhausted("No more Trait cards left to draw."); return; }
    state.currentSub = sub;
    state.subRedraws += 1;
    recordHistory();
    renderGameScreen();
  });

  // ---------------- Ending ----------------
  document.getElementById("btn-end-game").addEventListener("click", function () {
    endConfirmModal.classList.remove("hidden");
  });
  document.getElementById("btn-endconfirm-no").addEventListener("click", function () {
    endConfirmModal.classList.add("hidden");
  });
  document.getElementById("btn-endconfirm-yes").addEventListener("click", function () {
    endConfirmModal.classList.add("hidden");
    stopTimer();
    showResult();
  });

  function showResult() {
    document.getElementById("result-rounds").textContent = state.round;
    document.getElementById("result-redraw-main").textContent = state.mainRedraws;
    document.getElementById("result-redraw-sub").textContent = state.subRedraws;

    var list = document.getElementById("history-list");
    list.innerHTML = "";
    state.history
      .slice()
      .sort(function (a, b) { return a.round - b.round; })
      .forEach(function (h) {
        var row = document.createElement("div");
        row.className = "history-row";
        var roundEl = document.createElement("div");
        roundEl.className = "history-round";
        roundEl.textContent = "ROUND " + h.round;
        var cardsEl = document.createElement("div");
        cardsEl.className = "history-cards";
        cardsEl.innerHTML =
          '<span class="h-main">' + h.main.join(", ") + "</span>" +
          "  &middot;  " +
          '<span class="h-sub">' + h.sub.join(", ") + "</span>";
        row.appendChild(roundEl);
        row.appendChild(cardsEl);
        list.appendChild(row);
      });

    showScreen("result");
  }

  document.getElementById("btn-restart").addEventListener("click", function () {
    resetTimer();
    state = null;
    showScreen("setup");
  });

  // ---------------- Setup screen ----------------
  var form = document.getElementById("setup-form");
  var warning = document.getElementById("setup-warning");
  var btnStart = document.getElementById("btn-start");
  var inputN = document.getElementById("input-n");
  var inputM = document.getElementById("input-m");
  var inputDupMain = document.getElementById("input-dup-main");
  var inputDupSub = document.getElementById("input-dup-sub");

  function validateSetup() {
    var n = parseInt(inputN.value, 10);
    var m = parseInt(inputM.value, 10);
    var problems = [];

    if (!(n >= 1 && n <= 5)) problems.push("Number of Job cards must be between 1 and 5.");
    if (!(m >= 1 && m <= 5)) problems.push("Number of Trait cards must be between 1 and 5.");

    if (problems.length === 0) {
      if (DATA.main.length < n) {
        problems.push("Not enough Job cards (have " + DATA.main.length + ", need " + n + ").");
      }
      if (DATA.sub.length < m) {
        problems.push("Not enough Trait cards (have " + DATA.sub.length + ", need " + m + ").");
      }
    }

    if (problems.length > 0) {
      warning.textContent = problems.join(" ");
      warning.classList.remove("hidden");
      btnStart.disabled = true;
      return false;
    }
    warning.classList.add("hidden");
    btnStart.disabled = false;
    return true;
  }

  [inputN, inputM].forEach(function (el) {
    el.addEventListener("input", validateSetup);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validateSetup()) return;
    var n = parseInt(inputN.value, 10);
    var m = parseInt(inputM.value, 10);
    state = freshState(n, m, inputDupMain.checked, inputDupSub.checked);
    resetTimer();
    showScreen("game");
    startRound();
  });

  // ---------------- Init ----------------
  validateSetup();
  renderTimer();
  showScreen("setup");
})();
