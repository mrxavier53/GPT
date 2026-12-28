(() => {
  "use strict";
  if(!GameUI.requireCanvas(document.getElementById("game"))) return;
  const $ = (id) => document.getElementById(id);
  GameUI.preferences("lxtGravityShiftSettings", [
    "difficulty",
    "quality",
    "motion",
    "sound",
    "guide",
    "shake",
  ]);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = () => !GameUI.graphics.still && $("motion").value !== "Reduced";
  const sectors = [
    "Launch Chamber",
    "Compression Hall",
    "Power Relay",
    "Fracture Zone",
    "Extraction Core",
  ];
  const patterns = ["0011", "0101", "011001", "01001101", "01101001"];
  let frame,
    carry,
    travelled,
    index,
    side,
    warningTimer,
    shake = 0;
  function announce(text) {
    clearTimeout(warningTimer);
    ui.warning.textContent = text;
    ui.warning.classList.add("show");
    warningTimer = setTimeout(() => ui.warning.classList.remove("show"), 1050);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused)
      document.getElementById("pause-btn").click();
  });
  const c = document.getElementById("game"),
    x = c.getContext("2d"),
    W = c.width,
    H = c.height,
    KEY = "lxtGravityShiftStats",
    ui = {
      level: document.getElementById("level"),
      distance: document.getElementById("distance"),
      score: document.getElementById("score"),
      shield: document.getElementById("shield"),
      energy: document.getElementById("energy-fill"),
      saved: document.getElementById("saved-level"),
      best: document.getElementById("best-distance"),
      menu: document.getElementById("menu"),
      result: document.getElementById("result"),
      warning: document.getElementById("warning"),
    };
  let stats = load(),
    player,
    objects,
    distance,
    score,
    level,
    energy,
    mode,
    difficulty,
    speed,
    running = false,
    paused = false,
    last = 0,
    spawnAt = 0,
    timeLeft = 0;
  const world = flightRenderer(x),
    tone = flightAudio(() => $("sound").checked);
  let ending = 0;
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function muteLabel() {
    $("mute").textContent = $("sound").checked ? "Sound" : "Muted";
    $("mute").setAttribute("aria-pressed", String($("sound").checked));
  }
  muteLabel();
  $("mute").onclick = () => $("sound").click();
  $("sound").addEventListener("change", () => {
    muteLabel();
    tone.sync();
    tone(540);
  });
  let demoTime = 0,
    demoLast = 0,
    demoCarry = 0;
  const drone = { x: 190, y: 490, g: 1, vy: 0 };
  function preview(now = performance.now()) {
    if (ui.menu.classList.contains("hidden") || document.hidden) return;
    cancelAnimationFrame(frame);
    const plan = document.querySelector(".mode.active").dataset.mode;
    const sector =
      plan === "campaign" ? Math.min(stats.level, 5) : plan === "time" ? 3 : 5;
    text(
      $("location"),
      `${String(sector).padStart(2, "0")} / ${sectors[sector - 1]}`,
    );
    demoCarry += motion()
      ? Math.max(0, Math.min(0.05, (now - demoLast) / 1000))
      : 0;
    demoLast = now;
    while (demoCarry >= 1 / 120) {
      demoCarry -= 1 / 120;
      demoTime += 1 / 120;
      drone.g = Math.floor(demoTime / 3) % 2 ? -1 : 1;
      const impact = flightPhysics.advance(drone);
      if (impact)
        world.hit(205, drone.g === 1 ? 519 : 21, "#fdd391", impact, -drone.g);
    }
    world.draw({
      p: drone,
      objects: [
        { type: "orb", x: 460, y: 504, r: 10 },
        { type: "hazard", x: 750, y: 0, h: 232, w: 58 },
      ],
      level: sector,
      distance: demoTime * 16,
      motion: motion(),
      preview: true,
    });
    if (motion()) frame = requestAnimationFrame(preview);
  }
  document.addEventListener("visibilitychange", () => {
    if (!running) preview();
  });
  $("menu").addEventListener("change", () => preview());
  reduced.addEventListener("change", () => preview());
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { level: 1, best: 0 };
    } catch {
      return { level: 1, best: 0 };
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(stats));
    } catch {}
  }
  function records() {
    ui.saved.textContent = String(stats.level).padStart(2, "0");
    ui.best.textContent = `${stats.best}m`;
  }
  function start() {
    world.reset();
    tone(295);
    document.body.classList.add("flying");
    ui.warning.classList.remove("show");
    $("flip-btn").firstElementChild.textContent = "↑ FLIP UP";
    cancelAnimationFrame(frame);
    carry = travelled = index = shake = 0;
    side = Math.random() < 0.5;
    $("rest").hidden = true;
    $("pause-btn").disabled = false;
    $("flip-btn").disabled = false;
    mode = document.querySelector(".mode.active").dataset.mode;
    text(
      $("flight-mode"),
      document.querySelector(".mode.active b").textContent,
    );
    difficulty = document.getElementById("difficulty").value;
    level = mode === "campaign" ? Math.min(stats.level, 5) : 1;
    distance = 0;
    score = 0;
    energy = 100;
    speed =
      { easy: 230, normal: 285, hard: 340 }[difficulty] + (level - 1) * 22;
    player = { x: 190, y: H - 50, w: 30, h: 30, vy: 0, g: 1, shield: 0 };
    objects = [];
    spawnAt = 15;
    timeLeft = mode === "time" ? 70 : 0;
    running = true;
    paused = false;
    last = performance.now();
    ui.menu.classList.add("hidden");
    ui.result.classList.add("hidden");
    document.getElementById("pause-btn").textContent = "PAUSE";
    announce(
      mode === "campaign"
        ? sectors[level - 1]
        : mode === "time"
          ? "1,500 m / 70 s"
          : "Endless flight",
    );
    c.tabIndex = 0;
    c.focus({ preventScroll: true });
    fit();
    hud();
    draw();
    frame = requestAnimationFrame(loop);
  }
  function spawn() {
    const pattern = patterns[Math.min(level - 1, 4)];
    if (index && index % pattern.length === 0) side = Math.random() < 0.5;
    const fromTop =
      mode === "campaign"
        ? (pattern[index % pattern.length] === "1") !== side
        : Math.random() > 0.5;
    const height = 100 + Math.random() * Math.min(195, 90 + level * 22),
      width = 38 + Math.random() * 30;
    index++;
    objects.push({
      type: "hazard",
      x: W + 30,
      y: fromTop ? 0 : H - height,
      w: width,
      h: height,
    });
    if (Math.random() < 0.42 || (level === 3 && index % 2 === 0))
      objects.push({
        type: "orb",
        x: W + 150,
        y: fromTop ? H - 35 : 35,
        r: 10,
      });
    if (Math.random() < 0.1)
      objects.push({
        type: "shield",
        x: W + 260,
        y: fromTop ? H - 35 : 35,
        r: 13,
      });
    const safePixels = flightPhysics.gap(
      Math.min(560, speed + 22),
      width,
      level,
    );
    spawnAt =
      distance +
      Math.max(
        safePixels / 7,
        88 - Math.min(level * 6, 33) + Math.random() * 32,
      );
  }
  function flip() {
    if (!running || paused) return;
    if (energy < 8) return announce("Low energy · wait for 8");
    player.g *= -1;
    if (motion()) world.hit(player.x + 15, player.y + 15, "#ff9b88", 0.44);
    energy -= 8;
    $("flip-btn").firstElementChild.textContent =
      player.g < 0 ? "↓ FLIP DOWN" : "↑ FLIP UP";
    tone(420);
  }
  function step(dt) {
    distance += (speed * dt) / 7;
    travelled += (speed * dt) / 7;
    score += (speed * dt) / 3;
    energy = Math.min(100, energy + 9 * dt);
    if (distance > spawnAt) spawn();
    const impact = flightPhysics.advance(player, dt);
    if (impact) {
      if (motion())
        world.hit(
          player.x + 15,
          player.g > 0 ? 519 : 21,
          "#ffdb9b",
          impact,
          -player.g,
        );
      tone(128, 0.55 * impact);
    }
    objects.forEach((o) => (o.x -= speed * dt));
    objects.forEach((o) => {
      if (!running || o.dead) return;
      if (o.type === "hazard" && flightPhysics.contact(player, o, speed * dt)) {
        if (player.shield > 0) {
          o.dead = true;
          player.shield = 0;
          shake = 0.12;
          announce("Shield absorbed impact");
          world.hit(Math.max(o.x, player.x), player.y + 15, "#a7f9ff");
          tone(120);
        } else {
          world.hit(
            Math.max(o.x, player.x),
            Math.max(o.y, Math.min(o.y + o.h, player.y + 15)),
            "#ff7154",
          );
          end(false, "IMPACT DETECTED");
        }
      }
      if (
        (o.type === "orb" || o.type === "shield") &&
        Math.hypot(
          Math.max(0, Math.abs(player.x + 15 - o.x) - 15),
          Math.max(0, Math.abs(player.y + 15 - o.y) - 15),
        ) <= o.r
      ) {
        o.dead = true;
        if (o.type === "orb") {
          score += 500;
          energy = Math.min(100, energy + 24);
          world.hit(o.x, o.y, "#ffdc73", 0.65);
          tone(660);
        } else {
          player.shield = 1;
          announce("Shield online");
          world.hit(o.x, o.y, "#8deaff", 0.7);
          tone(820);
        }
      }
    });
    if (!running) return;
    shake = Math.max(0, shake - dt);
    objects = objects.filter((o) => !o.dead && o.x > -100);
    const goal =
      mode === "campaign"
        ? 800 + level * 260
        : mode === "time"
          ? 1500
          : Infinity;
    if (distance >= goal) {
      if (mode === "campaign" && level < 5) {
        stats.level = Math.max(stats.level, level + 1);
        level++;
        index = 0;
        announce(`Sector ${level} · ${sectors[level - 1]}`);
        stats.best = Math.max(stats.best, Math.floor(travelled));
        records();
        distance = 0;
        spawnAt = 15;
        objects = [];
        speed += 22;
        world.hit(205, player.y + 15, "#ffe7ac", 0.8);
        save();
        tone(900);
      } else if (mode !== "endless")
        end(
          true,
          mode === "campaign" ? "EXTRACTION COMPLETE" : "TARGET REACHED",
        );
    }
    if (mode === "endless") {
      level = 1 + Math.floor(distance / 900);
      speed = Math.min(
        560,
        { easy: 230, normal: 285, hard: 340 }[difficulty] + (level - 1) * 22,
      );
    }
  }
  function hud() {
    text(ui.level, String(level).padStart(2, "0"));
    text(
      ui.distance,
      mode === "time"
        ? `${Math.floor(distance)}m / ${Math.ceil(timeLeft)}s`
        : `${Math.floor(distance)}m`,
    );
    text(ui.score, String(Math.floor(score)).padStart(5, "0"));
    text(ui.shield, player.shield ? "ON" : "OFF");
    const goal =
      mode === "campaign"
        ? 800 + level * 260
        : mode === "time"
          ? 1500
          : 900 * level;
    const segment = mode === "endless" ? 900 : goal;
    text($("flight-sector"), sectors[(level - 1) % 5]);
    text($("polarity"), player.g < 0 ? "↑ CEILING" : "↓ FLOOR");
    text(
      $("target-distance"),
      `${Math.ceil(Math.max(0, goal - distance))} m to ${mode === "time" ? "target" : "sector end"}`,
    );
    const progress = Math.max(
      0,
      Math.min(100, Math.floor(100 * (1 - (goal - distance) / segment))),
    );
    if ($("route").value !== progress) $("route").value = progress;
    const fill = `${Math.floor(energy)}%`;
    if (ui.energy.style.width !== fill) ui.energy.style.width = fill;
    text(
      $("sector"),
      `${mode === "campaign" ? sectors[level - 1] + " · " : ""}Energy ${fill}`,
    );
  }
  function draw() {
    const alpha = running ? Math.min(1, carry * 120) : 1;
    world.draw({
      p: player,
      objects,
      level,
      distance: travelled * 7,
      alpha,
      dx: ((1 - alpha) * speed) / 120,
      motion: motion(),
      guide: $("guide").checked,
      shake: $("shake").checked ? shake : 0,
    });
  }
  function tick(now) {
    const dt = Math.max(0, now - last) / 1000;
    last = Math.max(now, last);
    if (mode === "time" && (timeLeft -= dt) <= 0) {
      timeLeft = 0;
      hud();
      return end(false, "CORE SHUTDOWN");
    }
    carry += Math.min(0.18, dt);
    while (running && carry >= 1 / 120) {
      step(1 / 120);
      carry -= 1 / 120;
    }
  }
  function loop(now) {
    if (!running || paused) return;
    tick(now);
    hud();
    draw();
    if (running) frame = requestAnimationFrame(loop);
  }
  function end(success, title) {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    $("pause-btn").disabled = $("flip-btn").disabled = true;
    stats.best = Math.max(stats.best, Math.floor(travelled));
    save();
    records();
    document.getElementById("result-title").textContent = title;
    document.getElementById("final-distance").textContent =
      `${Math.floor(travelled)}m`;
    document.getElementById("result-copy").textContent =
      `Sector ${level} · ${Math.floor(distance)} m in sector · ${Math.floor(score)} pts`;
    ui.result.classList.remove("hidden");
    ui.warning.classList.remove("show");
    hud();
    if (success) world.hit(205, player.y + 15, "#ffdf89");
    ending = performance.now() + 610;
    function settle(now) {
      if (running || document.hidden || ui.result.classList.contains("hidden"))
        return;
      draw();
      if (now < ending) frame = requestAnimationFrame(settle);
    }
    if (motion()) frame = requestAnimationFrame(settle);
    $("again-btn").focus({ preventScroll: true });
    tone(success ? 860 : 80);
  }
  document.querySelectorAll(".mode").forEach(
    (b) =>
      (b.onclick = () => {
        document
          .querySelectorAll(".mode")
          .forEach((v) => v.classList.remove("active"));
        b.classList.add("active");
        preview();
        tone(360, 0.55);
        document
          .querySelectorAll(".mode")
          .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
      }),
  );
  document.getElementById("start-btn").onclick = start;
  document.getElementById("again-btn").onclick = start;
  document.getElementById("modes-btn").onclick = () => {
    cancelAnimationFrame(frame);
    paused = running = false;
    $("rest").hidden = true;
    $("pause-btn").textContent = "PAUSE";
    $("pause-btn").disabled = $("flip-btn").disabled = true;
    ui.result.classList.add("hidden");
    ui.menu.classList.remove("hidden");
    document.body.classList.remove("flying");
    preview();
    $("start-btn").focus();
  };
  document.getElementById("flip-btn").onclick = flip;
  c.addEventListener("pointerdown", (e) => {
    if (e.button === 0 && e.isPrimary) flip();
  });
  document.getElementById("pause-btn").onclick = () => {
    if (!running) return;
    if (!paused) tick(performance.now());
    if (!running) return;
    paused = !paused;
    tone(paused ? 255 : 480, 0.6);
    cancelAnimationFrame(frame);
    $("rest").hidden = !paused;
    if (paused) ui.warning.classList.remove("show");
    if (paused) $("resume").focus({ preventScroll: true });
    $("flip-btn").disabled = paused;
    if (!paused) {
      c.focus({ preventScroll: true });
      frame = requestAnimationFrame(loop);
    }
    document.getElementById("pause-btn").textContent = paused
      ? "RESUME"
      : "PAUSE";
    last = performance.now();
  };
  addEventListener("keydown", (e) => {
    if (
      e.repeat ||
      e.target.closest("dialog,input,.game-choice") ||
      (e.key === " " && e.target.closest("button"))
    )
      return;
    if (running && !e.repeat && [" ", "w", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      flip();
    }
    if ((e.key === "p" || e.key === "Escape") && running)
      document.getElementById("pause-btn").click();
  });
  function fit() {
    if (running)
      c.closest(".console").scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
  }
  addEventListener("resize", () => requestAnimationFrame(fit));
  $("pause-btn").disabled = $("flip-btn").disabled = true;
  $("resume").onclick = () => $("pause-btn").click();
  $("restart").onclick = async () => {
    if (
      await GameUI.confirm(
        mode === "campaign"
          ? "Restart from your checkpoint?"
          : "Restart this flight?",
        "Restart",
      )
    )
      start();
  };
  $("quit").onclick = async () => {
    if (await GameUI.confirm("Leave this flight?", "Leave"))
      $("modes-btn").click();
  };
  GameUI.scaleCanvas(c, W, H, () => {
    if (!ui.menu.classList.contains("hidden")) preview();
    else if (player) draw();
  });
  document.querySelector(".mode.active").click();
  records();
})();
