(() => {
  const $ = (id) => document.getElementById(id),
    key = "lxtMazeEscapeStats",
    media = matchMedia("(prefers-reduced-motion: reduce)");
  if(!GameUI.requireCanvas($("maze"))) return;
  GameUI.preferences("lxtMazeEscapeSettings", [
    "sound",
    "camera",
    "difficulty",
    "quality",
    "motion",
    "trail",
  ]);
  addEventListener("DOMContentLoaded", () =>
    $("expand").append(document.querySelector(".game-expand")),
  );
  let stats = { wins: 0, best: null };
  try {
    Object.assign(stats, JSON.parse(localStorage.getItem(key)));
  } catch {}
  stats.times ??= {};
  let mode = "escape",
    map,
    player,
    draw,
    phase,
    frame,
    held,
    start,
    elapsed,
    pausedAt,
    ping,
    zoom,
    touch;
  const fmt = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${((Math.floor(s * 10) % 600) / 10).toFixed(1).padStart(4, "0")}`;
  function select(m) {
    mode = m;
    $("description").textContent = {
      escape: "Reach the gate in the shortest time.",
      relaxed: "Explore at your own pace. No time record.",
      memory: "Study the walls. They fade after your first step.",
    }[m];
    for (const b of document.querySelectorAll("[data-mode]"))
      b.setAttribute("aria-pressed", b.dataset.mode === mode);
  }
  for (const b of document.querySelectorAll("[data-mode]"))
    b.onclick = () => select(b.dataset.mode);
  function screen(p) {
    phase = p;
    held = touch = null;
    player?.clear();
    const active = p === "play" || p === "pause";
    document.body.classList.toggle("active", active);
    document.body.classList.toggle("paused", p === "pause");
    $("menu").hidden = p !== "menu";
    $("flight").hidden = !active;
    $("directions").hidden = !active;
    $("result").hidden = p !== "result";
    $("rest").hidden = p !== "pause";
    $("pause-btn").textContent = p === "pause" ? "RESUME" : "PAUSE";
    for (const b of document.querySelectorAll("#hint-btn,#view,[data-dir]"))
      b.disabled = p !== "play";
  }
  function begin(p = "play", same = false) {
    if (!same) {
      map = labyrinth(+$("difficulty").value);
      draw = observatory($("maze"), map);
    }
    player = lantern(map, relicSound);
    zoom = $("camera").value === "Follow";
    ping = elapsed = 0;
    $("region").textContent =
      `${mode === "relaxed" ? "Explore" : mode.toUpperCase()} · ${map.n} × ${map.n}`;
    $("records").textContent =
      `${stats.wins} escapes · Overall best ${stats.best == null ? "—" : fmt(stats.best)}`;
    screen(p);
    if (p === "play") window.scrollTo(0, 0);
    start = performance.now();
    tick();
  }
  function victory(ms) {
    elapsed = ms;
    screen("result");
    relicSound("win");
    const k = mode + map.n,
      seconds = ms / 1000,
      steps = player.route.length - 1,
      min = map.path.length - 1;
    stats.wins++;
    if (mode !== "relaxed") {
      stats.best = Math.min(stats.best ?? Infinity, seconds);
      stats.times[k] = Math.min(stats.times[k] ?? Infinity, seconds);
    }
    try {
      localStorage.setItem(key, JSON.stringify(stats));
    } catch {}
    $("final-time").textContent = fmt(seconds);
    $("report").textContent =
      `${$("region").textContent}\n${steps} steps · ${min} shortest · ${steps - min} extra\n${((100 * min) / steps).toFixed(1)}% efficient · ${player.visited.size} cells visited${stats.times[k] ? `\nBest for this route class: ${fmt(stats.times[k])}` : ""}`;
    $("same").focus({ preventScroll: true });
  }
  function tick() {
    cancelAnimationFrame(frame);
    if (document.hidden || phase === "pause") return;
    const now = performance.now(),
      still = media.matches || $("motion").value === "Reduced";
    GameUI.graphics.sample(now);
    if (phase === "play") {
      elapsed = now - start;
      const arrival = player.advance(elapsed, held);
      if (arrival != null) victory(arrival);
      const steps = String(player.route.length - 1);
      if ($("steps").textContent !== steps) {
        $("steps").textContent = steps;
        document
          .querySelector(".dial")
          .style.setProperty("--angle", `${steps * 12}deg`);
      }
      const time = mode === "relaxed" ? "FREE" : fmt(elapsed / 1000);
      if ($("timer").textContent !== time) $("timer").textContent = time;
    }
    const win =
      phase === "result"
        ? still
          ? 1
          : Math.min(1, (now - start - elapsed) / 900)
        : 0;
    const view = zoom && ping <= elapsed ? "Map" : "Zoom";
    if ($("view").textContent !== view) $("view").textContent = view;
    draw(
      player,
      phase === "menu" ? now : elapsed,
      mode === "memory" && player.route.length > 1,
      zoom && phase === "play",
      ping - elapsed,
      win,
      still,
      GameUI.graphics.levels.light,
      mode === "relaxed" && $("trail").checked,
    );
    if (phase === "play" || (!still && win < 1 && (phase==="result" || !GameUI.graphics.still)))
      frame = requestAnimationFrame(tick);
  }
  function pause() {
    if (phase === "play") {
      pausedAt = performance.now();
      screen("pause");
      cancelAnimationFrame(frame);
    } else if (phase === "pause") {
      start += performance.now() - pausedAt;
      screen("play");
      tick();
    }
  }
  $("pause-btn").onclick = pause;
  $("hint-btn").onclick = () => {
    ping = performance.now() - start + 2500;
    relicSound("ping");
  };
  $("view").onclick = () => {
    zoom = ping > elapsed || !zoom;
    ping = 0;
  };
  $("start-btn").onclick = $("again-btn").onclick = () => begin();
  $("restart").onclick = $("same").onclick = () => begin("play", true);
  $("leave").onclick =
    $("modes-btn").onclick =
    $("difficulty").onchange =
      () => begin("menu");
  function move(d, hold = false) {
    if (phase !== "play") return;
    player.go(d, performance.now() - start);
    if (hold) held = d;
  }
  const keys = {
    w: 0,
    arrowup: 0,
    d: 1,
    arrowright: 1,
    s: 2,
    arrowdown: 2,
    a: 3,
    arrowleft: 3,
  };
  addEventListener("keydown", (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest(".game-choice") ||
      !["play", "pause"].includes(phase)
    )
      return;
    const d = keys[e.key.toLowerCase()];
    if (d != null) {
      e.preventDefault();
      if (!e.repeat) move(d, true);
    } else if (!e.repeat && ["Escape", "p", "P"].includes(e.key)) pause();
  });
  addEventListener("keyup", (e) => {
    if (held === keys[e.key.toLowerCase()]) held = null;
  });
  for (const b of document.querySelectorAll("[data-dir]")) {
    b.onpointerdown = (e) => {
      if (e.button === 0) {
        b.setPointerCapture(e.pointerId);
        move(+b.dataset.dir, true);
      }
    };
    b.onlostpointercapture = () => {
      if (held === +b.dataset.dir) held = null;
    };
    b.onclick = (e) => {
      if (!e.detail) move(+b.dataset.dir);
    };
  }
  $("maze").onpointerdown = (e) => {
    if(!e.isPrimary || e.button!==0) return;
    touch = e;
    $("maze").setPointerCapture(e.pointerId);
  };
  $("maze").onpointermove = (e) => {
    if (touch?.pointerId!==e.pointerId) return;
    const x = e.clientX - touch.clientX,
      y = e.clientY - touch.clientY;
    if (Math.max(Math.abs(x), Math.abs(y)) > 16) {
      move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
      touch = null;
    }
  };
  $("maze").onpointercancel=$("maze").onlostpointercapture = e => {
    if(touch?.pointerId===e.pointerId) touch=null;
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && phase === "play") pause();
    else tick();
  });
  addEventListener("blur", () => {
    if (phase === "play") pause();
  });
  media.addEventListener("change", tick);
  $("quality").addEventListener("change",tick);
  $("motion").onchange = tick;
  select(mode);
  begin("menu");
})();
