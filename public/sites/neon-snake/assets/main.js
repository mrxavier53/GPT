(() => {
  "use strict";
  if(!GameUI.requireCanvas(document.getElementById("game-canvas"))) return;
  const $ = (id) => document.getElementById(id);
  GameUI.preferences("lxtNeonSnakeSettings", [
    "difficulty",
    "quality",
    "movement",
    "grid",
    "effects",
    "sound",
  ]);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame, previous, carry, peak, crash;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused)
      document.getElementById("pause-btn").click();
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const screen = signalRenderer(ctx),
    beep = snakeAudio(() => $("sound").checked);
  function syncMute() {
    $("mute").textContent = $("sound").checked ? "Sound" : "Muted";
    $("mute").setAttribute("aria-pressed", String($("sound").checked));
  }
  syncMute();
  $("mute").onclick = () => $("sound").click();
  $("sound").addEventListener("change", () => {
    syncMute();
    beep.sync();
    beep(530);
  });
  function settings() {
    return {
      grid: $("grid").value,
      motion: !reduced.matches,
      effects: $("effects").value,
    };
  }
  function demo() {
    if (ui.menu.classList.contains("hidden")) return;
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    screen.demo({
      ...settings(),
      mode: document.querySelector(".choice.active").dataset.mode,
      timer: 9,
    });
    if (!GameUI.graphics.still) frame = requestAnimationFrame(demo);
  }
  document.addEventListener("visibilitychange", demo);
  reduced.addEventListener("change", demo);
  $("menu-screen").addEventListener("change", demo);
  const ui = {
    score: document.getElementById("score"),
    combo: document.getElementById("combo"),
    mode: document.getElementById("mode-label"),
    best: document.getElementById("best-score"),
    runs: document.getElementById("run-count"),
    menu: document.getElementById("menu-screen"),
    result: document.getElementById("result-screen"),
    resultScore: document.getElementById("result-score"),
    resultKicker: document.getElementById("result-kicker"),
    resultDetail: document.getElementById("result-detail"),
  };
  const KEY = "lxtNeonSnakeStats";
  let stats = readStats();
  let snake,
    direction,
    turns,
    food,
    score,
    combo,
    mode = "classic",
    timer,
    running = false,
    paused = false,
    lastMove = 0,
    interval = 105,
    touchStart = null;

  function readStats() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { best: 0, runs: 0 };
    } catch {
      return { best: 0, runs: 0 };
    }
  }
  function saveStats() {
    try {
      localStorage.setItem(KEY, JSON.stringify(stats));
    } catch {}
  }
  function updateStats() {
    ui.best.textContent = String(stats.best).padStart(4, "0");
    ui.runs.textContent = String(stats.runs).padStart(2, "0");
  }
  function randomCell() {
    const free = new Uint8Array(576).fill(1);
    for (const part of snake) free[part.y * 24 + part.x] = 0;
    let n = Math.floor(Math.random() * (576 - snake.length));
    for (let i = 0; i < free.length; i++)
      if (free[i] && n-- === 0) return { x: i % 24, y: Math.floor(i / 24) };
  }
  function setDirection(next) {
    if (!running || paused) return;
    const last = turns.at(-1) || direction;
    if (turns.length < 2 && last.x * next.x + last.y * next.y === 0)
      turns.push(next);
  }
  function start() {
    $("pause-btn").setAttribute("aria-label", "Pause game");
    cancelAnimationFrame(frame);
    screen.reset();
    beep(485);
    document.body.classList.add("live");
    carry = 0;
    peak = 1;
    turns = [];
    crash = touchStart = null;
    $("rest").hidden = true;
    $("pause-btn").disabled = false;
    const speeds = { easy: 135, normal: 100, hard: 72 };
    mode = document.querySelector(".choice.active").dataset.mode;
    interval = speeds[document.getElementById("difficulty").value];
    snake = [
      { x: 12, y: 12 },
      { x: 11, y: 12 },
      { x: 10, y: 12 },
    ];
    direction = { x: 1, y: 0 };
    previous = snake.slice();
    food = randomCell();
    score = 0;
    combo = 1;
    timer = mode === "blitz" ? 60 : null;
    running = true;
    paused = false;
    lastMove = performance.now();
    ui.menu.classList.add("hidden");
    ui.result.classList.add("hidden");
    ui.mode.textContent = mode.toUpperCase();
    document.getElementById("pause-btn").textContent = "PAUSE";
    updateHud();
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
    fit();
    draw();
    frame = requestAnimationFrame(loop);
  }
  function move() {
    previous = snake.slice();
    direction = turns.shift() || direction;
    let head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    if (mode === "zen") {
      head.x = (head.x + 24) % 24;
      head.y = (head.y + 24) % 24;
    }
    const wall = head.x < 0 || head.x >= 24 || head.y < 0 || head.y >= 24;
    const self = snake
      .slice(0, -1)
      .some((part) => part.x === head.x && part.y === head.y);
    if (wall || self) {
      crash = wall ? snake[0] : head;
      return end(wall ? "WALL IMPACT" : "TRAIL COLLISION");
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      combo = Math.min(9, combo + 1);
      peak = Math.max(peak, combo);
      screen.pickup(food, Math.round(score + 10 * combo) - Math.round(score));
      score += 10 * combo;
      if (snake.length === 576) return end("GRID COMPLETE");
      food = randomCell();
      beep(620 + combo * 35);
      if (mode !== "zen") interval = Math.max(48, interval - 2);
    } else {
      snake.pop();
      combo = Math.max(1, combo - 0.04);
    }
    updateHud();
  }
  function loop(now) {
    if (!running || paused) return;
    advance(now);
    draw();
    if (running) frame = requestAnimationFrame(loop);
  }
  function advance(now) {
    const elapsed = Math.max(0, now - lastMove);
    lastMove = Math.max(lastMove, now);
    if (timer !== null && (timer -= elapsed / 1000) <= 0) {
      timer = 0;
      updateHud();
      return end("TIME COMPLETE");
    }
    carry += Math.min(elapsed, interval * 3);
    while (running && carry >= interval) {
      carry -= interval;
      move();
    }
  }
  function draw() {
    const progress =
      running && !reduced.matches && $("movement").value === "Smooth"
        ? Math.min(1, carry / interval)
        : 1;
    screen.draw({
      ...settings(),
      snake,
      previous,
      food,
      mode,
      timer,
      progress,
      direction,
    });
  }
  function updateHud() {
    ui.score.textContent = String(Math.round(score)).padStart(4, "0");
    ui.combo.textContent = `×${combo.toFixed(1)}`;
    if (timer !== null)
      ui.mode.textContent = `${mode.toUpperCase()} ${Math.max(0, Math.ceil(timer))}s`;
  }
  function end(label) {
    if (!running) return;
    const record = Math.round(score) > stats.best;
    running = false;
    cancelAnimationFrame(frame);
    $("pause-btn").disabled = true;
    screen.finish(crash || snake[0], snake.length === 576);
    updateHud();
    draw();
    stats.runs++;
    stats.best = Math.max(stats.best, Math.round(score));
    saveStats();
    updateStats();
    ui.resultKicker.textContent = label;
    ui.resultScore.textContent = String(Math.round(score)).padStart(4, "0");
    const cores = snake.length - 3;
    ui.resultDetail.textContent = `${record ? "New record · " : ""}Best ${stats.best} · ${mode.toUpperCase()} / ${$("difficulty").selectedOptions[0].text} · ${cores} ${cores === 1 ? "core" : "cores"} · Length ${snake.length} · Peak ×${peak.toFixed(1)}`;
    ui.result.classList.remove("hidden");
    $("restart-btn").focus({ preventScroll: true });
    beep(snake.length === 576 ? 1080 : 170);
    const until = performance.now() + 670;
    function settle(now) {
      if (running || ui.result.classList.contains("hidden") || document.hidden)
        return;
      draw();
      if (now < until) frame = requestAnimationFrame(settle);
    }
    if (!reduced.matches) frame = requestAnimationFrame(settle);
  }
  document.querySelectorAll(".choice").forEach((button) =>
    button.addEventListener("click", () => {
      document
        .querySelectorAll(".choice")
        .forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      demo();
      beep(380);
      document
        .querySelectorAll(".choice")
        .forEach((el) =>
          el.setAttribute("aria-pressed", String(el === button)),
        );
    }),
  );
  document.getElementById("start-btn").addEventListener("click", start);
  document.getElementById("restart-btn").addEventListener("click", start);
  document.getElementById("menu-btn").addEventListener("click", () => {
    cancelAnimationFrame(frame);
    running = paused = false;
    $("rest").hidden = true;
    $("pause-btn").disabled = true;
    $("pause-btn").textContent = "PAUSE";
    ui.result.classList.add("hidden");
    ui.menu.classList.remove("hidden");
    document.body.classList.remove("live");
    screen.reset();
    demo();
    $("start-btn").focus();
  });
  document.getElementById("pause-btn").addEventListener("click", () => {
    if (!running) return;
    if (!paused) advance(performance.now());
    if (!running) return;
    paused = !paused;
    beep(paused ? 275 : 510);
    turns = [];
    touchStart = null;
    $("rest").hidden = !paused;
    if (paused) $("resume").focus({ preventScroll: true });
    cancelAnimationFrame(frame);
    $("pause-btn").setAttribute(
      "aria-label",
      paused ? "Resume game" : "Pause game",
    );
    if (!paused) {
      canvas.focus({ preventScroll: true });
      frame = requestAnimationFrame(loop);
    }
    document.getElementById("pause-btn").textContent = paused
      ? "RESUME"
      : "PAUSE";
    if (!paused) lastMove = performance.now();
  });
  const dirs = {
    ArrowUp: { x: 0, y: -1 },
    w: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    d: { x: 1, y: 0 },
  };
  addEventListener("keydown", (event) => {
    if (event.repeat || event.target.closest("dialog,input,.game-choice"))
      return;
    if (running && dirs[event.key]) {
      event.preventDefault();
      setDirection(dirs[event.key]);
    }
    if ((event.key === "p" || event.key === "Escape") && running)
      document.getElementById("pause-btn").click();
  });
  document.querySelectorAll("[data-dir]").forEach((button) => {
    const name = button.dataset.dir;
    const turn = () =>
      setDirection(dirs["Arrow" + name[0].toUpperCase() + name.slice(1)]);
    button.addEventListener("pointerdown", (e) => {
      if (e.button === 0 && e.isPrimary) {
        e.preventDefault();
        turn();
      }
    });
    button.addEventListener("click", (e) => {
      if (!e.detail) turn();
    });
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!running || paused || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    touchStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if(touchStart?.id===e.pointerId) touchStart=null;
  };
  function steer(event) {
    if (touchStart?.id !== event.pointerId) return;
    const dx = event.clientX - touchStart.x,
      dy = event.clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
      setDirection(
        Math.abs(dx) > Math.abs(dy)
          ? { x: Math.sign(dx), y: 0 }
          : { x: 0, y: Math.sign(dy) },
      );
      touchStart = null;
    }
  }
  canvas.addEventListener("pointermove", steer);
  canvas.addEventListener("pointerup", (e) => {
    steer(e);
    if (e.pointerId === touchStart?.id) touchStart = null;
  });
  function fit() {
    if (running)
      canvas
        .closest(".arcade-panel")
        .scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  addEventListener("resize", () => requestAnimationFrame(fit));
  $("pause-btn").disabled = true;
  $("resume").onclick = () => $("pause-btn").click();
  $("restart").onclick = async () => {
    if (await GameUI.confirm("Restart this run?", "Restart")) start();
  };
  $("quit").onclick = async () => {
    if (await GameUI.confirm("Leave this run?", "Leave")) $("menu-btn").click();
  };
  GameUI.scaleCanvas(canvas, 720, 720, () => {
    if (!ui.menu.classList.contains("hidden")) demo();
    else if (snake) draw();
  });
  document.querySelector(".choice.active").click();
  updateStats();
})();
