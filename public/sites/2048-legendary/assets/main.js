(() => {
  "use strict";
  let soundContext;
  const $ = (id) => document.getElementById(id);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  addEventListener("resize", () =>
    requestAnimationFrame(() => {
      if (running && !settings.open)
        boardEl
          .closest(".game-card")
          .scrollIntoView({ block: "nearest", behavior: "instant" });
    }),
  );
  let deadline = 0,
    pausedAt = 0,
    busy = false,
    queued = null,
    session = 0,
    counted = false;
  const settings = $("settings");
  const duration = () =>
    reduced.matches || $("motion").value === "Off"
      ? 0
      : $("motion").value === "Subtle"
        ? 55
        : 95;
  function feedback(merged) {
    if (merged && $("haptic").checked) navigator.vibrate?.(14);
    if (!$("sound").checked) return;
    try {
      const ctx = (soundContext ??= new AudioContext()),
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = merged ? 580 : 310;
      gain.gain.value = 0.045;
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {}
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused)
      document.getElementById("pause-btn").click();
  });

  const boardEl = document.getElementById("board"),
    KEY = "lxt2048LegendaryStats",
    ui = {
      score: document.getElementById("score"),
      best: document.getElementById("best"),
      runBest: document.getElementById("run-best"),
      games: document.getElementById("games"),
      counter: document.getElementById("time-value"),
      label: document.getElementById("time-label"),
      menu: document.getElementById("menu"),
      result: document.getElementById("result"),
    };
  let stats = read(),
    board = [],
    previous = null,
    size = 4,
    score = 0,
    moves = 0,
    mode = "classic",
    seconds = 0,
    timerId = null,
    running = false,
    paused = false,
    won = false,
    touch = null;
  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { best: 0, games: 0 };
    } catch {
      return { best: 0, games: 0 };
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(stats));
    } catch {}
  }
  function records() {
    ui.best.textContent = stats.best;
    ui.games.textContent = stats.games;
    ui.runBest.textContent = Math.max(stats.best, score);
    $("history").replaceChildren(
      ...(stats.history || []).map((entry) => {
        const li = document.createElement("li");
        li.textContent = entry;
        return li;
      }),
    );
    if (!$("history").childElementCount)
      $("history").textContent = "Finish a board to start your history.";
    $("reset").disabled = running || !ui.result.classList.contains("hidden");
  }
  function empty() {
    const cells = [];
    board.forEach((v, i) => {
      if (!v) cells.push(i);
    });
    return cells;
  }
  function add() {
    const cells = empty();
    if (!cells.length) return;
    const index = cells[Math.floor(Math.random() * cells.length)];
    board[index] = Math.random() < 0.9 ? 2 : 4;
    return index;
  }
  function start() {
    queued = null;
    session++;
    busy = false;
    counted = false;
    touch = null;
    $("rest").hidden = true;
    boardEl.tabIndex = 0;
    clearInterval(timerId);
    mode = document.querySelector(".choice.active").dataset.mode;
    size = Number(document.getElementById("difficulty").value);
    board = Array(size * size).fill(0);
    score = 0;
    moves = 0;
    seconds = mode === "timed" ? 180 : 0;
    previous = null;
    won = false;
    paused = false;
    running = true;
    add();
    add();
    boardEl.style.filter = "";
    boardEl.style.setProperty("--size", size);
    ui.menu.classList.add("hidden");
    ui.result.classList.add("hidden");
    document.getElementById("pause-btn").textContent = "PAUSE";
    deadline = performance.now() + 180000;
    if (mode === "timed") timerId = setInterval(clock, 80);
    render();
    boardEl.focus({ preventScroll: true });
    boardEl.closest(".game-card").scrollIntoView({ block: "nearest" });
  }
  function clock() {
    if (!running || paused || mode !== "timed") return false;
    seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    hud();
    if (!seconds && !busy) finish(false, "TIME COMPLETE");
    return !seconds;
  }
  function lines(direction) {
    const result = [];
    for (let i = 0; i < size; i++) {
      const line = [];
      for (let j = 0; j < size; j++) {
        let r = i,
          c = j;
        if (direction === "right") {
          r = i;
          c = size - 1 - j;
        }
        if (direction === "up") {
          r = j;
          c = i;
        }
        if (direction === "down") {
          r = size - 1 - j;
          c = i;
        }
        line.push(r * size + c);
      }
      result.push(line);
    }
    return result;
  }
  // Plan each line from its leading edge. A merged pair consumes both sources.
  async function move(direction) {
    if (!running || paused || settings.open || clock()) return;
    if (busy) {
      queued = direction;
      return;
    }
    const next = board.map(() => 0),
      paths = [],
      merges = new Set();
    let gain = 0;
    for (const line of lines(direction)) {
      const sources = line.filter((i) => board[i]);
      let dest = 0;
      for (let j = 0; j < sources.length; j++) {
        const from = sources[j],
          to = line[dest++];
        next[to] = board[from];
        if (from !== to) paths.push([from, to]);
        if (board[from] === board[sources[j + 1]]) {
          paths.push([sources[++j], to]);
          next[to] *= 2;
          gain += next[to];
          merges.add(to);
        }
      }
    }
    if (!paths.length) return;
    const run = session,
      ms = duration();
    busy = true;
    touch = null;
    previous = { board, score, moves };
    board = next;
    score += gain;
    moves++;
    const spawn = add();
    feedback(gain > 0);
    if (ms) GameUI.graphics.observe(560);
    if (gain && ms && !GameUI.graphics.still) {
      $("gain").textContent = `+${gain}`;
      $("gain")
        .getAnimations()
        .forEach((a) => a.cancel());
      $("gain").animate(
        [
          { opacity: 1, translate: "0 0" },
          { opacity: 0, translate: GameUI.graphics.levels.effects < 2 ? "0 -12px" : "0 -22px" },
        ],
        520,
      );
    }
    hud();
    if (ms) {
      const cells = Array.from(boardEl.children);
      const positions = cells.map((el) => [el.offsetLeft, el.offsetTop]);
      paths.forEach(([i]) => (cells[i].style.zIndex = "1"));
      await Promise.all(
        paths.map(([a, b]) => {
          const dx = positions[b][0] - positions[a][0],
            dy = positions[b][1] - positions[a][1];
          return cells[a]
            .animate(
              [
                { transform: "none" },
                { transform: `translate(${dx}px,${dy}px)` },
              ],
              { duration: ms, easing: "ease-out", fill: "forwards" },
            )
            .finished.catch(() => {});
        }),
      );
    }
    if (run !== session) return;
    render();
    if (ms)
      await Promise.all(
        [...merges, spawn].map((i) =>
          boardEl.children[i]
            .animate(
              i === spawn
                ? [
                    { opacity: 0, transform: "scale(.6)" },
                    { opacity: 1, transform: "none" },
                  ]
                : [
                    { transform: "scale(.94)" },
                    { transform: `scale(${ms > 80 ? 1.1 : 1.03})` },
                    { transform: "none" },
                  ],
              ms * 0.8,
            )
            .finished.catch(() => {}),
        ),
      );
    if (run !== session) return;
    busy = false;
    hud();
    if (board.includes(2048) && !won && mode !== "zen") {
      won = true;
      render();
      return finish(true, "NUMBER FORGED");
    }
    if (!empty().length && !canMove()) return finish(false, "NO MOVES");
    clock();
    const nextDirection = queued;
    queued = null;
    if (nextDirection && running && !paused) move(nextDirection);
  }
  function canMove() {
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++) {
        const v = board[r * size + c];
        if (c < size - 1 && v === board[r * size + c + 1]) return true;
        if (r < size - 1 && v === board[(r + 1) * size + c]) return true;
      }
    return false;
  }
  function render() {
    if (boardEl.childElementCount !== board.length)
      boardEl.replaceChildren(
        ...board.map(() => document.createElement("div")),
      );
    board.forEach((value, i) => {
      const cell = boardEl.children[i];
      cell.style.zIndex = "";
      cell.getAnimations().forEach((a) => a.cancel());
      if (cell.dataset.value === String(value)) return;
      cell.className = "tile" + (value > 2048 ? " high" : "");
      cell.dataset.value = value;
      cell.textContent = value || "";
      cell.style.setProperty("--digits", String(value).length);
      cell.style.setProperty("--tone", (Math.log2(value || 1) * 23) % 360);
    });
    hud();
  }
  function hud() {
    $("undo-btn").disabled = !running || !previous || paused || busy;
    $("restart-btn").disabled = !running || busy;
    $("pause-btn").disabled = !running;
    ui.score.textContent = score;
    ui.runBest.textContent = Math.max(stats.best, score);
    ui.label.textContent = mode === "timed" ? "TIME" : "MOVES";
    ui.counter.textContent =
      mode === "timed"
        ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        : moves;
  }
  function finish(success, title) {
    if (!running) return;
    running = false;
    queued = null;
    $("big-tile").textContent = Math.max(...board);
    paused = false;
    $("rest").hidden = true;
    boardEl.style.filter = "";
    clearInterval(timerId);
    if (!counted) stats.games++;
    boardEl.tabIndex = -1;
    stats.history ??= [];
    if (counted) stats.history.shift();
    stats.history.unshift(
      `${mode} · ${size}×${size} · ${score} pts · ${moves} moves · tile ${Math.max(...board)}`,
    );
    stats.history.length = Math.min(5, stats.history.length);
    counted = true;
    stats.best = Math.max(stats.best, score);
    save();
    records();
    document.getElementById("result-title").textContent = title;
    document.getElementById("final-score").textContent = score;
    $("result-copy").textContent =
      `${success ? "2048 achieved. " : ""}${moves} moves · Highest tile ${Math.max(...board)}`;
    ui.result.classList.toggle("victory", success);
    document.getElementById("continue-btn").style.display = success
      ? "inline-block"
      : "none";
    ui.result.classList.remove("hidden");
    hud();
    $("again-btn").focus({ preventScroll: true });
  }
  const dirs = {
    ArrowLeft: "left",
    a: "left",
    ArrowRight: "right",
    d: "right",
    ArrowUp: "up",
    w: "up",
    ArrowDown: "down",
    s: "down",
  };
  addEventListener("keydown", (e) => {
    if (settings.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (running && dirs[e.key]) {
      e.preventDefault();
      move(dirs[e.key]);
    }
    if ((e.key === "p" || e.key === "Escape") && running)
      document.getElementById("pause-btn").click();
  });
  boardEl.addEventListener("pointerdown", (e) => {
    if (!running || paused || !e.isPrimary || e.button !== 0) return;
    boardEl.setPointerCapture(e.pointerId);
    touch = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  boardEl.onpointercancel = boardEl.onlostpointercapture = e => {
    if(touch?.id===e.pointerId) touch=null;
  };
  boardEl.addEventListener("pointerup", (e) => {
    if (touch?.id !== e.pointerId) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24)
      move(
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up",
      );
    touch = null;
  });
  document.querySelectorAll(".choice").forEach(
    (b) =>
      (b.onclick = () => {
        document.querySelectorAll(".choice").forEach((x) => {
          x.classList.remove("active");
          x.setAttribute("aria-pressed", String(x === b));
        });
        b.classList.add("active");
      }),
  );
  document.getElementById("start-btn").onclick = start;
  document.getElementById("again-btn").onclick = start;
  document.getElementById("restart-btn").onclick = async () => {
    const resume = !paused;
    if (resume) $("pause-btn").click();
    if (!running) return;
    if (await GameUI.confirm("Restart this board?", "Restart")) start();
    else if (resume && !document.hidden) $("pause-btn").click();
  };
  document.getElementById("undo-btn").onclick = () => {
    if (!previous || !running || paused || busy || clock()) return;
    board = previous.board;
    queued = null;
    $("gain")
      .getAnimations()
      .forEach((a) => a.cancel());
    score = previous.score;
    moves = previous.moves;
    previous = null;
    render();
  };
  document.getElementById("pause-btn").onclick = () => {
    if (!running || clock()) return;
    touch = null;
    if (paused) deadline += performance.now() - pausedAt;
    else pausedAt = performance.now();
    paused = !paused;
    queued = null;
    $("rest").hidden = !paused;
    hud();
    document.getElementById("pause-btn").textContent = paused
      ? "RESUME"
      : "PAUSE";
    boardEl.style.filter = paused ? "blur(10px)" : "";
  };
  document.getElementById("continue-btn").onclick = () => {
    running = true;
    mode = "zen";
    boardEl.tabIndex = 0;
    boardEl.focus({ preventScroll: true });
    previous = null;
    hud();
    ui.result.classList.add("hidden");
    if (!empty().length && !canMove()) finish(false, "NO MOVES");
  };
  document.getElementById("modes-btn").onclick = () => {
    ui.result.classList.add("hidden");
    ui.menu.classList.remove("hidden");
  };
  $("resume").onclick = () => $("pause-btn").click();
  $("rest-options").onclick = () => $("options").click();
  $("focus-options").onclick = () => $("options").click();
  $("change").onclick = async () => {
    if (
      !(await GameUI.confirm(
        "Leave this board and choose a new table?",
        "Leave",
      ))
    )
      return;
    session++;
    running = paused = busy = false;
    boardEl.tabIndex = -1;
    clearInterval(timerId);
    $("rest").hidden = true;
    ui.menu.classList.remove("hidden");
    $("pause-btn").textContent = "PAUSE";
    hud();
  };
  $("options").onclick = () => {
    if (running && !paused) $("pause-btn").click();
    records();
    settings.showModal();
  };
  $("reset").onclick = async () => {
    if (
      !running &&
      ui.result.classList.contains("hidden") &&
      (await GameUI.confirm(
        "Permanently clear 2048 scores, history and games played?",
        "Clear",
      ))
    ) {
      stats = { best: 0, games: 0, history: [] };
      score = 0;
      save();
      records();
      hud();
    }
  };
  $("vibration").hidden = !navigator.vibrate;
  const prefs = KEY + ".preferences";
  try {
    const saved = JSON.parse(localStorage.getItem(prefs));
    if (saved) {
      $("motion").value = saved.motion;
      $("sound").checked = saved.sound;
      $("haptic").checked = saved.haptic;
    }
  } catch {}
  settings.onchange = () => {
    try {
      localStorage.setItem(
        prefs,
        JSON.stringify({
          motion: $("motion").value,
          sound: $("sound").checked,
          haptic: $("haptic").checked,
        }),
      );
    } catch {}
  };
  document.querySelector(".choice.active").click();
  records();
  board = Array(16).fill(0);
  render();
})();
