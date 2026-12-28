(() => {
  "use strict";
  if(!GameUI.requireCanvas(document.getElementById("game"))) return;
  let soundContext;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused)
      document.getElementById("pause-btn").click();
  });

  const canvas = document.getElementById("game"),
    ctx = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height,
    KEY = "lxtBrickBreakerStats";
  const ui = {
    score: document.getElementById("score"),
    combo: document.getElementById("combo"),
    lives: document.getElementById("lives"),
    level: document.getElementById("level"),
    best: document.getElementById("best-score"),
    bestCombo: document.getElementById("best-combo"),
    menu: document.getElementById("menu"),
    result: document.getElementById("result"),
  };
  let stats = load(),
    mode = "classic",
    difficulty = "normal",
    paddle,
    balls,
    bricks,
    powerups,
    score,
    lives,
    combo,
    level,
    running = false,
    paused = false,
    timeLeft,
    last = 0,
    keys = {};
  const $ = (id) => document.getElementById(id);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const knobs = [
    "difficulty",
    "speed",
    "particles",
    "sensitivity",
    "shake",
    "sound",
  ].map($);
  const selected = () => document.querySelector(".mode.active").dataset.mode;
  const preset = () =>
    [selected(), $("difficulty").value, $("speed").value].join("/");
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  let frame = 0,
    accumulator = 0,
    wide = 0,
    slow = 0,
    serve = 0,
    peak = 1,
    goal = null,
    activePreset;
  let sparks = [],
    labels = [],
    shake = 0,
    cleared = 0;
  const fixed = 1 / 180;
  addEventListener("resize", () =>
    requestAnimationFrame(() => {
      if (running)
        canvas
          .closest(".machine")
          .scrollIntoView({ block: "nearest", behavior: "instant" });
    }),
  );
  const preferenceKey = KEY + ".settings";
  function configure() {
    const prefs = Object.fromEntries(
      knobs.map((k) => [k.id, k.type === "checkbox" ? k.checked : k.value]),
    );
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(prefs));
    } catch {}
    $("preset-best").textContent =
      `Preset best · ${stats.presets?.[preset()] ?? 0}`;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey)) || {};
    for (const k of knobs) {
      if (k.type === "checkbox") {
        if (typeof saved[k.id] === "boolean") k.checked = saved[k.id];
      } else if (
        (k.type === "range" && saved[k.id]) ||
        Array.from(k.options || []).some((o) => o.value === saved[k.id])
      )
        k.value = saved[k.id];
    }
  } catch {}
  knobs.forEach((k) => (k.onchange = configure));
  const ballSpeed = () =>
    Math.min(
      850,
      ({ easy: 400, normal: 470, hard: 550 }[difficulty] + (level - 1) * 21) *
        Number($("speed").value),
    );
  const baseWidth = () => ({ easy: 180, normal: 150, hard: 132 })[difficulty];
  function burst(x, y, text) {
    if (reduced.matches) return;
    if ($("shake").checked && !GameUI.graphics.still) shake = 0.095;
    labels.push({ x, y, text, life: 0.55 });
    const stride=[3,2,1,1,1][GameUI.graphics.levels.particles];
    const count=GameUI.graphics.still ? 0 : Math.ceil(Number($("particles").value)/stride);
    for (
      let i = 0;
      i < count && sparks.length < 120;
      i++
    ) {
      sparks.push({
        x,
        y,
        vx: GameUI.randomFX() * 270 - 135,
        vy: -GameUI.randomFX() * 185,
        life: 0.2 + GameUI.randomFX() * 0.28,
      });
    }
  }
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { best: 0, combo: 0 };
    } catch {
      return { best: 0, combo: 0 };
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(stats));
    } catch {}
  }
  function records() {
    ui.best.textContent = stats.best;
    ui.bestCombo.textContent = `x${stats.combo}`;
  }
  function makeLevel() {
    bricks = [];
    const rows = Math.min(5 + level, 10),
      cols = 9,
      gap = 7,
      bw = (W - 54 - gap * (cols - 1)) / cols;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const column = Math.abs(c - 4);
        if (
          mode === "endless"
            ? (r * 3 + column + level) % 6 === 0
            : level > 1 && (r + column + level) % 7 === 0
        )
          continue;
        bricks.push({
          x: 27 + c * (bw + gap),
          y: 80 + r * 34,
          w: bw,
          h: 23,
          hp:
            r <
            Math.min(4, (difficulty === "hard" ? 2 : 0) + Math.floor(level / 3))
              ? 2
              : 1,
          hue: 18 + r * 3,
        });
      }
  }
  let notice = "";
  function resetBall(message = "") {
    notice = message;
    slow = wide = 0;
    goal = null;
    powerups = [];
    serve = mode === "rush" ? 0.65 : 1.15;
    const speed = ballSpeed();
    paddle = {
      x: (W - baseWidth()) / 2,
      y: H - 70,
      w: baseWidth(),
      h: 18,
      speed: (720 * Number($("sensitivity").value)) / 100,
    };
    balls = [
      {
        x: W / 2,
        y: H - 92,
        r: 9,
        vx: (level % 2 ? 1 : -1) * speed * Math.sin(0.46),
        vy: -speed * Math.cos(0.46),
        stuck: true,
      },
    ];
  }
  function start() {
    cancelAnimationFrame(frame);
    accumulator = shake = cleared = 0;
    peak = 1;
    activePreset = preset();
    keys = {};
    sparks = [];
    labels = [];
    $("break").hidden = true;
    $("pause-btn").disabled = false;
    $("pause-btn").textContent = "PAUSE";
    mode = document.querySelector(".mode.active").dataset.mode;
    difficulty = document.getElementById("difficulty").value;
    score = 0;
    lives = difficulty === "hard" ? 2 : 3;
    combo = 1;
    level = 1;
    powerups = [];
    timeLeft = mode === "rush" ? 90 : null;
    makeLevel();
    resetBall();
    running = true;
    paused = false;
    last = performance.now();
    ui.menu.classList.add("hidden");
    ui.result.classList.add("hidden");
    update();
    $("level-name").textContent = mode === "rush" ? "TIME" : "LEVEL";
    canvas.closest(".machine").scrollIntoView({ block: "nearest" });
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
    draw();
    frame = requestAnimationFrame(loop);
  }
  function loop(now) {
    if (!running || paused) return;
    GameUI.graphics.sample(now);
    const dt = Math.max(0, (now - last) / 1000);
    last = Math.max(last, now);
    // Rush uses real active time; bound physics catch-up after a stalled frame.
    if (timeLeft !== null && (timeLeft -= dt) <= 0)
      return finish("SHIFT COMPLETE");
    accumulator += Math.min(dt, 0.15);
    while (accumulator >= fixed && running && !paused) {
      step(fixed);
      accumulator -= fixed;
    }
    if (!running) return;
    update();
    draw();
    frame = requestAnimationFrame(loop);
  }
  function deflect(ball, brick) {
    const dx = ball.x - clamp(ball.x, brick.x, brick.x + brick.w);
    const dy = ball.y - clamp(ball.y, brick.y, brick.y + brick.h);
    const dist = Math.hypot(dx, dy);
    if (!dist || dist >= ball.r) return false;
    const nx = dx / dist,
      ny = dy / dist;
    const approach = ball.vx * nx + ball.vy * ny;
    if (approach >= 0) return false;
    ball.x += nx * (ball.r - dist + 0.01);
    ball.y += ny * (ball.r - dist + 0.01);
    ball.vx -= 2 * approach * nx;
    ball.vy -= 2 * approach * ny;
    // Prevent horizontal stalls without adding energy to the bounce.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (Math.abs(ball.vy) < speed * 0.2) {
      ball.vy = (Math.sign(ball.vy) || 1) * speed * 0.2;
      ball.vx = Math.sign(ball.vx) * Math.sqrt(speed ** 2 - ball.vy ** 2);
    }
    return true;
  }
  function expire(items,dt) {
    let count=0;
    for(const item of items) if((item.life-=dt)>0) items[count++]=item;
    items.length=count;
  }
  function step(dt) {
    for (const brick of bricks) if (brick.flash > 0) brick.flash -= dt;
    shake = Math.max(0, shake - dt);
    slow = Math.max(0, slow - dt);
    if (wide > 0 && (wide -= dt) <= 0) {
      paddle.x += (paddle.w - baseWidth()) / 2;
      paddle.w = baseWidth();
    }
    if (serve > 0 && (serve -= dt) <= 0) release();
    expire(sparks,dt);
    for (const p of sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
    }
    expire(labels,dt);
    let dir =
      (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (dir) goal = null;
    const travel = paddle.speed * dt;
    const delta =
      goal === null
        ? dir * travel
        : clamp(goal - paddle.w / 2 - paddle.x, -travel * 2, travel * 2);
    paddle.x = clamp(paddle.x + delta, 0, W - paddle.w);
    balls.forEach((ball) => {
      if (ball.stuck) {
        ball.x = paddle.x + paddle.w / 2;
        return;
      }
      const elapsed = dt * (slow > 0 ? 0.77 : 1);
      ball.x += ball.vx * elapsed;
      ball.y += ball.vy * elapsed;
      if (ball.x < ball.r || ball.x > W - ball.r) {
        ball.vx *= -1;
        ball.x = Math.max(ball.r, Math.min(W - ball.r, ball.x));
      }
      if (ball.y < ball.r) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
      }
      if (
        ball.vy > 0 &&
        ball.y + ball.r >= paddle.y &&
        ball.y <= paddle.y &&
        Math.hypot(
          ball.x - clamp(ball.x, paddle.x, paddle.x + paddle.w),
          ball.y - paddle.y,
        ) <= ball.r
      ) {
        const angle =
          clamp(((ball.x - paddle.x) * 2) / paddle.w - 1, -1, 1) * 1.08;
        ball.y = paddle.y - ball.r;
        ball.vy = -ballSpeed() * Math.cos(angle);
        ball.vx = ballSpeed() * Math.sin(angle);
        combo = 1;
      }
      for (const brick of bricks) {
        if (brick.dead) continue;
        if (
          ball.x + ball.r > brick.x &&
          ball.x - ball.r < brick.x + brick.w &&
          ball.y + ball.r > brick.y &&
          ball.y - ball.r < brick.y + brick.h &&
          deflect(ball, brick)
        ) {
          brick.hp--;
          brick.flash = 0.12;
          if (brick.hp <= 0) {
            brick.dead = true;
            score += 100 * combo;
            cleared++;
            burst(ball.x, ball.y, `×${combo}  +${100 * combo}`);
            combo = Math.min(12, combo + 1);
            if (Math.random() < 0.14)
              powerups.push({
                x: brick.x + brick.w / 2,
                y: brick.y,
                type: ["wide", "multi", "slow"][Math.floor(Math.random() * 3)],
              });
          }
          peak = Math.max(peak, combo);
          beep(180 + combo * 25);
          // A second face may still be approaching after a corner bounce.
          // deflect rejects separating contacts.
        }
      }
    });
    balls = balls.filter((ball) => ball.y < H + 30);
    if (!balls.length) {
      lives--;
      combo = 1;
      if (lives <= 0) return finish("FOUNDRY COLD");
      resetBall(`${lives} ${lives === 1 ? "LIFE" : "LIVES"} LEFT`);
    }
    powerups.forEach((p) => {
      p.y += 170 * dt;
      if (
        p.y + 14 > paddle.y &&
        p.y < paddle.y + paddle.h + 18 &&
        p.x + 18 > paddle.x &&
        p.x - 18 < paddle.x + paddle.w
      ) {
        p.dead = true;
        if (p.type === "wide") {
          const width = baseWidth() + 55;
          paddle.x = clamp(paddle.x + (paddle.w - width) / 2, 0, W - width);
          paddle.w = width;
          wide = 12;
        }
        if (p.type === "slow") slow = 8;
        if (p.type === "multi" && balls.length < 4) {
          const source = balls[0],
            angle = (source.vx > 0 ? -1 : 1) * (0.36 + 0.12 * balls.length);
          balls.push({
            ...source,
            vx: ballSpeed() * Math.sin(angle),
            vy: -ballSpeed() * Math.cos(angle),
            stuck: false,
          });
        }
        burst(p.x, paddle.y - 24, p.type.toUpperCase());
        score += 250;
      }
    });
    powerups = powerups.filter((p) => !p.dead && p.y < H);
    if (bricks.every((b) => b.dead)) {
      score += 1000;
      if (mode === "classic" && level === 8) return finish("FOUNDRY MASTERED");
      level++;
      if (mode === "rush") timeLeft += 8;
      makeLevel();
      resetBall(
        `SECTOR ${level - 1} CLEAR  +1000${mode === "rush" ? "  +8s" : ""}`,
      );
    }
  }
  function draw() {
    ctx.save();
    if (shake > 0 && !reduced.matches)
      ctx.translate(0, Math.sin(shake * 146) * shake * 30);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#120b02";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#41280e";
    for (let y = 40; y < H; y += 38)
      for (let x = 18; x < W; x += 38) ctx.fillRect(x, y, 2, 2);
    bricks.forEach((b) => {
      if (b.dead) return;
      ctx.fillStyle = `hsl(${b.hue} 100% ${b.hp > 1 ? 68 : 54}%)`;
      ctx.shadowColor = "#ff8d17";
      ctx.shadowBlur = [0,2,5,5,5][GameUI.graphics.levels.light];
      ctx.fillRect(b.x, b.y, b.w, b.h);
      if (b.flash > 0) {
        ctx.fillStyle = "#fff7c4";
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.fillRect(b.x, b.y, b.w, 3);
      ctx.fillStyle = "#571c0080";
      ctx.fillRect(b.x, b.y + b.h - 4, b.w, 4);
      if (b.hp > 1) {
        ctx.fillStyle = "#442000";
        for (let i = 0; i < 3; i++)
          ctx.fillRect(b.x + b.w / 2 - 10 + i * 8, b.y + 7, 4, 8);
      }
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffe36b";
    ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.fillStyle = "#cd5515";
    ctx.fillRect(paddle.x + 8, paddle.y + 6, paddle.w - 16, 9);
    ctx.fillStyle = "#fff9d2";
    ctx.fillRect(paddle.x + paddle.w / 2 - 16, paddle.y, 32, 16);
    balls.forEach((b) => {
      ctx.fillStyle = "#fff";
      ctx.shadowColor = "#ffb629";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });
    powerups.forEach((p) => {
      ctx.fillStyle = { multi: "#fff", wide: "#ffc738", slow: "#76e6df" }[
        p.type
      ];
      ctx.fillRect(p.x - 18, p.y - 14, 36, 28);
      ctx.fillStyle = "#120900";
      ctx.font = "bold 20px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        { wide: "↔", multi: "•••", slow: "Ⅱ" }[p.type],
        p.x,
        p.y + 6,
      );
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffe89f";
    for (const spark of sparks) ctx.fillRect(spark.x, spark.y, 4, 4);
    ctx.textAlign = "center";
    ctx.font = "bold 24px monospace";
    for (const p of labels)
      ctx.fillText(p.text, clamp(p.x, 52, W - 52), p.y - 35 + 40 * p.life);
    if (serve > 0 && notice) ctx.fillText(notice, W / 2, H * 0.58);
    if (serve > 0)
      ctx.fillText(
        `SECTOR ${level}  /  TAP OR SPACE TO LAUNCH`,
        W / 2,
        H * 0.65,
      );
    ctx.restore();
  }
  function update() {
    GameUI.text(ui.score,String(Math.round(score)).padStart(6, "0"));
    GameUI.text(ui.combo,`x${combo}`);
    GameUI.text(ui.lives,lives);
    GameUI.text(ui.level,
      timeLeft === null
        ? String(level).padStart(2, "0")
        : `${Math.ceil(timeLeft)}s`);
    GameUI.text($("buff"),[
      wide > 0 ? `W ${Math.ceil(wide)}s` : "",
      slow > 0 ? `S ${Math.ceil(slow)}s` : "",
      balls.length > 1 ? `${balls.length} balls` : "",
    ]
      .filter(Boolean)
      .join(" · "));
  }
  function finish(label) {
    if (!running) return;
    running = false;
    canvas.tabIndex = -1;
    cancelAnimationFrame(frame);
    $("pause-btn").disabled = true;
    timeLeft = timeLeft === null ? null : Math.max(0, timeLeft);
    update();
    stats.presets ??= {};
    const record = score > (stats.presets[activePreset] || 0);
    stats.presets[activePreset] = Math.max(
      stats.presets[activePreset] || 0,
      score,
    );
    if ($("speed").value === "1") {
      stats.best = Math.max(stats.best, Math.round(score));
      stats.combo = Math.max(stats.combo, peak);
    }
    save();
    records();
    document.getElementById("result-label").textContent = label;
    document.getElementById("final-score").textContent = Math.round(score);
    document.getElementById("result-copy").textContent =
      `${record ? "New preset best · " : ""}${cleared} bricks · ×${peak} peak · Sector ${level}`;
    ui.result.classList.remove("hidden");
    $("again-btn").focus({ preventScroll: true });
    beep(90);
  }
  function release() {
    if (!running || paused) return;
    serve = 0;
    balls.forEach((b) => (b.stuck = false));
  }
  function aim(e) {
    if (!running || paused || !e.isPrimary) return;
    const r = e.currentTarget.getBoundingClientRect();
    goal = clamp(((e.clientX - r.left) * W) / r.width, 0, W);
  }
  function beep(f) {
    if (!$("sound").checked) return;
    try {
      const a = (soundContext ??= new AudioContext()),
        o = a.createOscillator(),
        g = a.createGain();
      o.type = "sawtooth";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.025, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.07);
      o.connect(g).connect(a.destination);
      o.start();
      o.stop(a.currentTime + 0.07);
    } catch {}
  }
  document.querySelectorAll(".mode").forEach(
    (b) =>
      (b.onclick = () => {
        document
          .querySelectorAll(".mode")
          .forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        document
          .querySelectorAll(".mode")
          .forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        configure();
      }),
  );
  document.getElementById("start-btn").onclick = start;
  document.getElementById("again-btn").onclick = start;
  document.getElementById("modes-btn").onclick = () => {
    cancelAnimationFrame(frame);
    running = paused = false;
    canvas.tabIndex = -1;
    $("pause-btn").textContent = "PAUSE";
    $("pause-btn").disabled = true;
    $("break").hidden = true;
    configure();
    ui.result.classList.add("hidden");
    ui.menu.classList.remove("hidden");
    $("start-btn").focus({ preventScroll: true });
  };
  document.getElementById("pause-btn").onclick = () => {
    if (!running) return;
    if (!paused && timeLeft !== null) {
      timeLeft -= Math.max(0, performance.now() - last) / 1000;
      if (timeLeft <= 0) return finish("SHIFT COMPLETE");
    }
    paused = !paused;
    cancelAnimationFrame(frame);
    keys = {};
    goal = null;
    $("break").hidden = !paused;
    document.getElementById("pause-btn").textContent = paused
      ? "RESUME"
      : "PAUSE";
    last = performance.now();
    if (!paused) {
      canvas.focus({ preventScroll: true });
      frame = requestAnimationFrame(loop);
    }
  };
  $("resume").onclick = () => $("pause-btn").click();
  $("restart").onclick = async () => {
    if (await GameUI.confirm("Restart this run?", "Restart")) start();
  };
  $("quit").onclick = async () => {
    if (await GameUI.confirm("Leave this run?", "Leave"))
      $("modes-btn").click();
  };
  addEventListener("keydown", (e) => {
    if (!running || e.repeat) return;
    if (e.key === " " && e.target.tagName === "BUTTON") return;
    if (!paused) keys[e.key] = true;
    if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    if (e.key === " ") release();
    if ((e.key === "p" || e.key === "Escape") && running)
      document.getElementById("pause-btn").click();
  });
  addEventListener("keyup", (e) => (keys[e.key] = false));
  canvas.tabIndex = -1;
  for (const area of [canvas, $("touch-rail")]) {
    area.addEventListener("pointercancel",e=>{if(e.isPrimary) goal=null;});
    area.addEventListener("pointermove", aim);
    area.addEventListener("pointerdown", (e) => {
      if (!running || paused || !e.isPrimary) return;
      area.setPointerCapture(e.pointerId);
      aim(e);
      if (area === canvas) release();
    });
  }
  window.addEventListener("blur", () => {
    keys = {};
    goal = null;
  });
  $("pause-btn").disabled = true;
  GameUI.scaleCanvas(canvas, W, H, () => {
    if (paddle) draw();
  });
  document.querySelector(".mode.active").click();
  records();
  ctx.fillStyle = "#080501";
  ctx.fillRect(0, 0, W, H);
})();
