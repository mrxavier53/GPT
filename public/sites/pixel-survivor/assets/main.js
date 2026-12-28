GameUI.preferences("pixel-survivor-display", [
  "graphics",
  "motion",
  "particles",
  "shake",
]);
const motionOff = () =>
  GameUI.graphics.still ||
  document.getElementById("motion").value === "Reduced";
function applyMotion() {
  document.body.classList.toggle("quiet", motionOff());
}
document.addEventListener("change", applyMotion);
applyMotion();
matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
  "change",
  applyMotion,
);
import { sprite } from "./sprites.js";
const arenaContext=GameUI.requireCanvas(document.getElementById("arena"),{alpha:false});
if(arenaContext) ["basic", "fast", "tank", "zigzag", "orbit"].forEach((type, i) =>
  document
    .querySelectorAll(".mini-enemy")[0]
    .replaceWith(
      sprite(
        type,
        ["#ff5570", "#ffb45d", "#aa73ff", "#c9ff59", "#61f6ff"][i],
        0,
      ),
    ),
);
import { terrain } from "./environment.js";
import { actors } from "./renderer.js";
import { impact } from "./physics.js";
import { mix } from "./audio.js";
import { UPGRADES, preview, emblem } from "./upgrades.js";
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("arena");
  const ctx = arenaContext;
  if(!ctx) return;
  const gameEl = $("game");
  const screens = {
    menu: $("menu-screen"),
    how: $("how-screen"),
    paused: $("pause-screen"),
    upgrading: $("upgrade-screen"),
    gameover: $("gameover-screen"),
  };
  const hud = $("hud");
  const dom = {
    healthText: $("health-text"),
    healthFill: $("health-fill"),
    level: $("level-value"),
    xpText: $("xp-text"),
    xpFill: $("xp-fill"),
    time: $("time-value"),
    score: $("score-value"),
    kills: $("kills-value"),
    bestScore: $("best-score"),
    bestTime: $("best-time"),
    bestLevel: $("best-level"),
    choices: $("upgrade-choices"),
    upgradeLevel: $("upgrade-level"),
    finalScore: $("final-score"),
    finalTime: $("final-time"),
    finalLevel: $("final-level"),
    finalKills: $("final-kills"),
    recordFlash: $("record-flash"),
    gameoverCard: $("gameover-card"),
    soundIcon: $("sound-icon"),
    soundLabel: $("sound-label"),
    soundButton: $("sound-btn"),
    announcement: $("announcement"),
    joystick: $("joystick"),
    stickKnob: $("stick-knob"),
  };

  const STORAGE = {
    bestTime: "legendary_pixel_survivor_best_time",
    bestScore: "legendary_pixel_survivor_best_score",
    highestLevel: "legendary_pixel_survivor_highest_level",
    music: "legendary_pixel_survivor_music",
  };
  const FIXED_STEP = 1 / 60;
  const MAX_ENEMIES = 180;
  const MAX_PROJECTILES = 150;
  const MAX_DROPS = 140;
  const MAX_PARTICLES = 260;
  const MAX_POPUPS = 36;

  const DROP_LIFETIME = 24;
  const ENTITY_MARGIN = 80;
  const TAU = Math.PI * 2;

  const safeGet = (key, fallback) => {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  };
  const safeSet = (key, value) => {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      /* Storage can be unavailable. */
    }
  };
  const savedNumber = (key) => {
    const value = Number(safeGet(key, 0));
    return Number.isFinite(value) && value > 0 ? value : 0;
  };

  const records = {
    bestTime: savedNumber(STORAGE.bestTime),
    bestScore: savedNumber(STORAGE.bestScore),
    highestLevel: savedNumber(STORAGE.highestLevel),
    music: safeGet(STORAGE.music, "on") !== "off",
  };

  const run = {
    state: "menu",
    elapsed: 0,
    score: 0,
    kills: 0,
    level: 1,
    xp: 0,
    xpNeeded: 10,
    spawnClock: 0,
    pendingLevels: 0,
    uiClock: 0,
    shake: 0,
    pickupFlash: 0,
    player: null,
    enemies: [],
    projectiles: [],
    drops: [],
    particles: [],
    popups: [],
  };
  const input = {
    keys: new Set(),
    stickX: 0,
    stickY: 0,
    pointerId: null,
  };
  let width = 0;
  let height = 0;
  let dpr = 1;

  let rafId = null;
  let lastFrame = 0;
  let accumulator = 0;
  let entityId = 0;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = motionOff();

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);
  const distanceSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const formatTime = (seconds) => {
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  };
  const formatScore = (score) =>
    Math.max(0, Math.floor(score)).toLocaleString("en-US");
  const xpForLevel = (level) => 10 + Math.round((level - 1) ** 1.22 * 5);
  const compact = (items, keep) => {
    let write = 0;
    for (let read = 0; read < items.length; read += 1) {
      const item = items[read];
      if (keep(item)) items[write++] = item;
    }
    items.length = write;
  };

  const audio = mix(run, records);
  const landscape = terrain(ctx);
  const atlas = actors(ctx);
  // Backing pixels only. A budget change must never reproject actors or grant immunity.
  function resolution() {
    dpr = GameUI.graphics.levels.resolution>=3
      ? Math.max(1,Math.min(2,Math.round(devicePixelRatio),Math.floor(Math.sqrt(6500000/(width*height)))))
      : 1;
    GameUI.canvasSize(canvas,width,height,dpr);
    ctx.imageSmoothingEnabled=false;
  }
  GameUI.graphics.onChange(b=>{
    if(b==="resolution" || b==="profile") resolution();
  });
  function resize() {
    const previousWidth = width,
      previousHeight = height;
    const inset = hud.hidden ? 0 : hud.offsetTop + hud.offsetHeight + 6;
    canvas.style.top = inset + "px";

    width = Math.max(1, gameEl.clientWidth);
    height = Math.max(1, gameEl.clientHeight - inset);
    if (
      run.player &&
      previousWidth &&
      previousHeight &&
      (previousWidth !== width || previousHeight !== height)
    ) {
      for (const item of [
        run.player,
        ...run.enemies,
        ...run.drops,
        ...run.projectiles,
        ...run.particles,
        ...run.popups,
      ]) {
        item.x *= width / previousWidth;
        item.y *= height / previousHeight;
      }
      if (run.state === "playing")
        run.player.invulnerable = Math.max(0.65, run.player.invulnerable);
    }
    resolution();
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.imageSmoothingEnabled = false;
    if (run.player) {
      const marginX = Math.min(run.player.radius + 6, width / 2);
      const marginY = Math.min(run.player.radius + 6, height / 2);
      run.player.x = clamp(run.player.x, marginX, width - marginX);
      run.player.y = clamp(run.player.y, marginY, height - marginY);
    }
    for (const enemy of run.enemies) {
      enemy.x = clamp(enemy.x, -ENTITY_MARGIN, width + ENTITY_MARGIN);
      enemy.y = clamp(enemy.y, -ENTITY_MARGIN, height + ENTITY_MARGIN);
    }
    for (const drop of run.drops) {
      drop.x = clamp(
        drop.x,
        drop.radius,
        Math.max(drop.radius, width - drop.radius),
      );
      drop.y = clamp(
        drop.y,
        drop.radius,
        Math.max(drop.radius, height - drop.radius),
      );
    }
    compact(
      run.projectiles,
      (item) =>
        item.x >= -20 &&
        item.x <= width + 20 &&
        item.y >= -20 &&
        item.y <= height + 20,
    );
    compact(
      run.particles,
      (item) =>
        item.x >= -ENTITY_MARGIN &&
        item.x <= width + ENTITY_MARGIN &&
        item.y >= -ENTITY_MARGIN &&
        item.y <= height + ENTITY_MARGIN,
    );
    compact(
      run.popups,
      (item) =>
        item.x >= -ENTITY_MARGIN &&
        item.x <= width + ENTITY_MARGIN &&
        item.y >= -ENTITY_MARGIN &&
        item.y <= height + ENTITY_MARGIN,
    );
    requestFrame();
  }

  function focusActiveScreen() {
    if (document.hidden) return;
    const screen = screens[run.state];
    screen
      ?.querySelector(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )
      ?.focus({ preventScroll: true });
  }

  function setState(next) {
    run.state = next;
    gameEl.dataset.state = next;
    gameEl.classList.remove("is-low-health", "is-hit");
    Object.entries(screens).forEach(([name, element]) => {
      element.hidden = name !== next;
    });
    hud.hidden = !["playing", "paused", "upgrading"].includes(next);
    if (next !== "playing") {
      input.keys.clear();
      resetJoystick();
    }
    if (next === "menu" || next === "how") resize();
    accumulator = 0;
    queueMicrotask(focusActiveScreen);
    requestFrame();
  }

  function createPlayer() {
    return {
      x: width / 2,
      y: height / 2,
      radius: 13,
      angle: -Math.PI / 2,
      health: 100,
      maxHealth: 100,
      speed: 205,
      recovery: 0,
      damage: 20,
      attackRate: 2.15,
      attackClock: 0,
      range: 330,
      projectileSpeed: 540,
      multishot: 1,
      xpRange: 115,
      shieldChance: 0,
      critChance: 0.05,
      invulnerable: 0,
      upgrades: Object.create(null),
    };
  }

  function resetRun() {
    run.elapsed = 0;
    run.defeats = {};
    run.damageTaken = 0;
    run.collected = 0;
    run.steps = 0;
    run.score = 0;
    run.kills = 0;
    run.level = 1;
    run.xp = 0;
    run.xpNeeded = xpForLevel(1);
    run.spawnClock = 0.35;
    run.pendingLevels = 0;
    run.uiClock = 0;
    run.shake = 0;
    run.pickupFlash = 0;
    run.enemies.length = 0;
    run.projectiles.length = 0;
    run.drops.length = 0;
    run.particles.length = 0;
    run.popups.length = 0;
    run.player = createPlayer();
    updateHud(true);
  }

  function beginRun() {
    audio.stopAll();
    run.player = null;
    setState("playing");
    resize();
    resetRun();
    lastFrame = performance.now();
    audio.ensure();
    audio.startMusic();
    dom.announcement.textContent = "Run started";
  }

  function showMenu() {
    setState("menu");
    audio.stopAll();
    audio.suspend();
    input.keys.clear();
    renderRecords();
  }

  function pauseGame(automatic = false) {
    if (run.state !== "playing") return;
    setState("paused");
    audio.stopAll();
    audio.suspend();
    screens.paused.querySelector(".kicker").textContent = automatic
      ? "SIGNAL INTERRUPTED"
      : "SYSTEM HOLD";
    screens.paused.querySelector("p:not(.kicker)").textContent = automatic
      ? "Play was interrupted. Your run was paused safely."
      : "The arena is frozen. Your run is safe.";
  }

  function resumeGame() {
    if (run.state !== "paused") return;
    setState("playing");
    lastFrame = performance.now();
    audio.startMusic();
    requestFrame();
  }

  function togglePause() {
    if (run.state === "playing") pauseGame();
    else if (run.state === "paused") resumeGame();
  }

  function renderRecords() {
    dom.bestScore.textContent = String(Math.floor(records.bestScore)).padStart(
      6,
      "0",
    );
    dom.bestTime.textContent = formatTime(records.bestTime);
    dom.bestLevel.textContent = String(
      Math.floor(records.highestLevel),
    ).padStart(2, "0");
  }

  function updateHud(force = false) {
    if (!run.player) return;
    if (!force && run.uiClock < 0.08) return;
    run.uiClock = 0;
    const player = run.player;
    dom.healthText.textContent = `${Math.ceil(player.health)} / ${Math.floor(player.maxHealth)}`;
    dom.healthFill.style.width = `${clamp((player.health / player.maxHealth) * 100, 0, 100)}%`;
    gameEl.classList.toggle(
      "is-low-health",
      run.state === "playing" && player.health / player.maxHealth <= 0.3,
    );
    dom.level.textContent = run.level;
    dom.xpText.textContent = `${Math.floor(run.xp)} / ${run.xpNeeded} XP`;
    dom.xpFill.style.width = `${clamp((run.xp / run.xpNeeded) * 100, 0, 100)}%`;
    dom.time.textContent = formatTime(run.elapsed);
    dom.score.textContent = formatScore(run.score);
    dom.kills.textContent = run.kills;
  }

  function spawnEnemy() {
    if (run.enemies.length >= MAX_ENEMIES) return;
    const time = run.elapsed;
    const pool = ["basic", "basic", "basic"];
    if (time >= 10) pool.push("fast", "fast");
    if (time >= 24) pool.push("tank");
    if (time >= 37) pool.push("zigzag", "zigzag");
    if (time >= 50) pool.push("orbit");
    if (time >= 90) pool.push("tank", "orbit", "fast");
    const type = pool[Math.floor(Math.random() * pool.length)];
    const edge = Math.floor(Math.random() * 4);
    const pad = 34;
    let x;
    let y;
    if (edge === 0) {
      x = random(0, width);
      y = -pad;
    } else if (edge === 1) {
      x = width + pad;
      y = random(0, height);
    } else if (edge === 2) {
      x = random(0, width);
      y = height + pad;
    } else {
      x = -pad;
      y = random(0, height);
    }
    const templates = {
      basic: {
        radius: 14,
        health: 30,
        speed: 62,
        damage: 13,
        xp: 2,
        value: 90,
        color: "#ff5570",
      },
      fast: {
        radius: 10,
        health: 16,
        speed: 112,
        damage: 9,
        xp: 2,
        value: 120,
        color: "#ffb45d",
      },
      tank: {
        radius: 23,
        health: 105,
        speed: 37,
        damage: 23,
        xp: 7,
        value: 260,
        color: "#a56eff",
      },
      zigzag: {
        radius: 13,
        health: 42,
        speed: 72,
        damage: 15,
        xp: 4,
        value: 180,
        color: "#c5ff56",
      },
      orbit: {
        radius: 15,
        health: 58,
        speed: 83,
        damage: 17,
        xp: 5,
        value: 220,
        color: "#5cf7ff",
      },
    };
    const template = templates[type];
    const healthScale = 1 + time * 0.011 + Math.max(0, run.level - 1) * 0.035;
    const speedScale = 1 + Math.min(0.55, time * 0.0026);
    const health = template.health * healthScale;
    run.enemies.push({
      id: ++entityId,
      type,
      x,
      y,
      radius: template.radius,
      health,
      maxHealth: health,
      speed: template.speed * speedScale,
      damage: template.damage * (1 + time * 0.003),
      xp: template.xp,
      value: template.value,
      color: template.color,
      phase: Math.random() * TAU,
      orbitDirection: Math.random() < 0.5 ? -1 : 1,
      attackClock: random(0, 0.35),
      flash: 0,
      spawn: 0.8,
      angle: 0,
      dead: false,
    });
  }

  function addParticle(x, y, color, count = 5, speed = 90) {
    if ($("particles").value === "Off") return;
    if (
      reducedMotion ||
      $("particles").value === "Light" ||
      GameUI.graphics.levels.particles < 2
    )
      count = Math.min(count, 2);
    const room = MAX_PARTICLES - run.particles.length;
    for (let i = 0; i < Math.min(count, room); i += 1) {
      const angle = GameUI.randomFX() * TAU;
      const velocity = speed*(.3+.7*GameUI.randomFX());
      run.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: .22+.33*GameUI.randomFX(),
        maxLife: 0.55,
        size: 2+3*GameUI.randomFX(),
        color,
      });
    }
  }

  function addPopup(x, y, text, color) {
    if (run.popups.length >= MAX_POPUPS) run.popups.shift();
    run.popups.push({ x, y, text, color, life: 0.7 });
  }

  function nearestTarget() {
    const player = run.player;
    const rangeSq = player.range ** 2;
    let nearest = null;
    let nearestSq = rangeSq;
    for (const enemy of run.enemies) {
      const dSq = distanceSq(player, enemy);
      if (!enemy.dead && dSq < nearestSq) {
        nearest = enemy;
        nearestSq = dSq;
      }
    }
    return nearest;
  }

  function fireVolley(target) {
    const player = run.player;
    if (!target || run.projectiles.length >= MAX_PROJECTILES) return;
    const baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
    player.angle = baseAngle;
    player.recoil = 0.1;
    const count = Math.min(
      player.multishot,
      MAX_PROJECTILES - run.projectiles.length,
    );
    const spread = count > 1 ? Math.min(0.48, 0.095 * (count - 1)) : 0;
    for (let i = 0; i < count; i += 1) {
      const offset = count === 1 ? 0 : -spread / 2 + (spread * i) / (count - 1);
      const angle = baseAngle + offset;
      const critical = Math.random() < player.critChance;
      run.projectiles.push({
        x: player.x + Math.cos(angle) * 17,
        y: player.y + Math.sin(angle) * 17,
        vx: Math.cos(angle) * player.projectileSpeed,
        vy: Math.sin(angle) * player.projectileSpeed,
        radius: 4,
        damage: player.damage * (critical ? 2 : 1),
        critical,
        life: player.range / player.projectileSpeed + 0.14,
        dead: false,
      });
    }
    addParticle(
      player.x + Math.cos(baseAngle) * 18,
      player.y + Math.sin(baseAngle) * 18,
      "#5cf7ff",
      2,
      55,
    );
    audio.sfx("shot");
  }

  function updatePlayer(dt) {
    const player = run.player;
    let x =
      (input.keys.has("ArrowRight") || input.keys.has("KeyD") ? 1 : 0) -
      (input.keys.has("ArrowLeft") || input.keys.has("KeyA") ? 1 : 0) +
      input.stickX;
    let y =
      (input.keys.has("ArrowDown") || input.keys.has("KeyS") ? 1 : 0) -
      (input.keys.has("ArrowUp") || input.keys.has("KeyW") ? 1 : 0) +
      input.stickY;
    const magnitude = Math.hypot(x, y);
    if (magnitude > 1) {
      x /= magnitude;
      y /= magnitude;
    }
    const marginX = Math.min(player.radius + 6, width / 2);
    const marginY = Math.min(player.radius + 6, height / 2);
    const blend = 1 - Math.exp(-dt * 36);
    player.dx = (player.dx || 0) * (1 - blend) + x * blend;
    player.dy = (player.dy || 0) * (1 - blend) + y * blend;
    player.recoil = Math.max(0, (player.recoil || 0) - dt);
    player.stride =
      (player.stride || 0) + dt * Math.hypot(player.dx, player.dy) * 10;
    player.x = clamp(
      player.x + player.dx * player.speed * dt,
      marginX,
      width - marginX,
    );
    player.y = clamp(
      player.y + player.dy * player.speed * dt,
      marginY,
      height - marginY,
    );
    if (magnitude > 0.05 && !player.recoil) player.angle = Math.atan2(y, x);
    player.health = Math.min(
      player.maxHealth,
      player.health + player.recovery * dt,
    );
    player.invulnerable = Math.max(0, player.invulnerable - dt);
  }

  function updateAttack(dt) {
    const player = run.player;
    player.attackClock -= dt;
    if (player.attackClock <= 0) {
      const target = nearestTarget();
      if (target) {
        fireVolley(target);
        player.attackClock = 1 / player.attackRate;
      } else {
        player.attackClock = Math.max(player.attackClock, -0.12);
      }
    }
  }

  function updateEnemies(dt) {
    const player = run.player;
    for (const enemy of run.enemies) {
      if (enemy.dead) continue;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / distance;
      const ny = dy / distance;
      let moveX = nx;
      let moveY = ny;
      if (enemy.type === "zigzag") {
        const wave = Math.sin(run.elapsed * 5.2 + enemy.phase) * 0.82;
        moveX = nx - ny * wave;
        moveY = ny + nx * wave;
        const length = Math.hypot(moveX, moveY) || 1;
        moveX /= length;
        moveY /= length;
      } else if (enemy.type === "orbit") {
        const radial = distance > 155 ? 0.78 : distance < 78 ? -0.28 : 0.2;
        moveX = nx * radial + -ny * enemy.orbitDirection;
        moveY = ny * radial + nx * enemy.orbitDirection;
        const length = Math.hypot(moveX, moveY) || 1;
        moveX /= length;
        moveY /= length;
      }
      enemy.x += moveX * enemy.speed * dt;
      enemy.y += moveY * enemy.speed * dt;
      enemy.angle = Math.atan2(moveY, moveX);
      enemy.attackClock -= dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.spawn = Math.max(0, enemy.spawn - dt);
      if (
        distanceSq(player, enemy) < (player.radius + enemy.radius) ** 2 &&
        enemy.attackClock <= 0 &&
        player.invulnerable <= 0
      ) {
        enemy.attackClock = 0.62;
        if (Math.random() < player.shieldChance) {
          player.invulnerable = 0.18;
          addPopup(player.x, player.y - 25, "BLOCK", "#5cf7ff");
          addParticle(player.x, player.y, "#5cf7ff", 12, 130);
          audio.sfx("shield");
        } else {
          run.damageTaken += Math.min(player.health, enemy.damage);
          player.health -= enemy.damage;
          player.invulnerable = 0.42;
          run.shake =
            reducedMotion || $("shake").value === "Off"
              ? 0
              : Math.min(10, run.shake + 5);
          gameEl.classList.remove("is-hit");
          if (!reducedMotion) {
            void gameEl.offsetWidth;
            gameEl.classList.add("is-hit");
          }
          addPopup(
            player.x,
            player.y - 25,
            `-${Math.ceil(enemy.damage)}`,
            "#ff5570",
          );
          addParticle(player.x, player.y, "#ff5570", 14, 160);
          audio.sfx("hurt");
          if (player.health <= 0) return false;
        }
      }
    }
    return true;
  }

  function killEnemy(enemy, critical) {
    if (enemy.dead) return;
    enemy.dead = true;
    run.defeats[enemy.type] = (run.defeats[enemy.type] || 0) + 1;
    run.kills += 1;
    run.score += enemy.value;
    addParticle(
      enemy.x,
      enemy.y,
      enemy.color,
      enemy.type === "tank" ? 18 : 10,
      165,
    );
    const pieces = Math.min(
      MAX_DROPS - run.drops.length,
      enemy.xp >= 7 ? 3 : 1,
    );
    if (run.drops.length >= MAX_DROPS) {
      const oldest = run.drops[0];
      oldest.dead = false;
      oldest.value += enemy.xp;
      oldest.life = DROP_LIFETIME;
    } else {
      for (let i = 0; i < pieces && run.drops.length < MAX_DROPS; i += 1) {
        const radius = enemy.type === "tank" ? 6 : 5;
        run.drops.push({
          x: clamp(
            enemy.x + random(-8, 8),
            radius,
            Math.max(radius, width - radius),
          ),
          y: clamp(
            enemy.y + random(-8, 8),
            radius,
            Math.max(radius, height - radius),
          ),
          value: enemy.xp / pieces,
          radius,
          phase: Math.random() * TAU,
          life: DROP_LIFETIME,
          dead: false,
        });
      }
    }
    if (critical) addPopup(enemy.x, enemy.y - 18, "CRIT", "#ffdf5d");
  }

  function updateProjectiles(dt) {
    for (const projectile of run.projectiles) {
      if (projectile.dead) continue;
      const duration = Math.min(dt, projectile.life);
      const dx = projectile.vx * duration,
        dy = projectile.vy * duration;
      const hit = impact(projectile, dx, dy, run.enemies);
      projectile.x += dx * (hit?.time ?? 1);
      projectile.y += dy * (hit?.time ?? 1);
      projectile.life -= dt;
      if (hit) {
        const enemy = hit.enemy;
        projectile.dead = true;
        enemy.health -= projectile.damage;
        enemy.flash = 0.07;
        addParticle(
          projectile.x,
          projectile.y,
          projectile.critical ? "#ffdf5d" : "#ffffff",
          4,
          90,
        );
        audio.sfx("hit");
        if (enemy.health <= 0) killEnemy(enemy, projectile.critical);
      } else if (
        projectile.life <= 0 ||
        projectile.x < -20 ||
        projectile.y < -20 ||
        projectile.x > width + 20 ||
        projectile.y > height + 20
      )
        projectile.dead = true;
    }
  }
  function collectXp(value) {
    run.collected += value;
    run.xp += value;
    run.score += Math.ceil(value * 5);
    run.pickupFlash = 0.18;
    audio.sfx("pickup");
    while (run.xp >= run.xpNeeded) {
      run.xp -= run.xpNeeded;
      run.level += 1;
      run.xpNeeded = xpForLevel(run.level);
      run.pendingLevels += 1;
    }
    if (run.pendingLevels > 0 && run.state === "playing") openUpgrade();
  }

  function updateDrops(dt) {
    const player = run.player;
    for (const drop of run.drops) {
      if (drop.dead) continue;
      drop.phase += dt * 5;
      drop.life -= dt;
      if (
        drop.life <= 0 ||
        drop.x < -ENTITY_MARGIN ||
        drop.x > width + ENTITY_MARGIN ||
        drop.y < -ENTITY_MARGIN ||
        drop.y > height + ENTITY_MARGIN
      ) {
        drop.dead = true;
        continue;
      }
      const dx = player.x - drop.x;
      const dy = player.y - drop.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      if (distance < player.xpRange) {
        const pull = 135 + (1 - distance / player.xpRange) * 390;
        drop.x += (dx / distance) * pull * dt;
        drop.y += (dy / distance) * pull * dt;
      }
      if (distance < player.radius + drop.radius + 4) {
        drop.dead = true;
        addParticle(drop.x, drop.y, "#65f0be", 5, 65);
        collectXp(drop.value);
      }
    }
  }

  function updateEffects(dt) {
    for (const particle of run.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.96;
      particle.vy *= 0.96;
      particle.life -= dt;
    }
    for (const popup of run.popups) {
      popup.y -= 30 * dt;
      popup.life -= dt;
    }
    run.shake = Math.max(0, run.shake - dt * 24);
    run.pickupFlash = Math.max(0, run.pickupFlash - dt);
  }

  function cleanup() {
    compact(run.enemies, (item) => !item.dead);
    compact(run.projectiles, (item) => !item.dead);
    compact(run.drops, (item) => !item.dead);
    compact(run.particles, (item) => item.life > 0);
    compact(run.popups, (item) => item.life > 0);
  }

  function update(dt) {
    if (run.state !== "playing") return;
    run.elapsed = ++run.steps * FIXED_STEP;
    run.uiClock += dt;
    run.score += dt * (11 + run.elapsed * 0.022);
    updatePlayer(dt);
    run.spawnClock -= dt;
    const spawnInterval = Math.max(0.19, 0.82 - run.elapsed * 0.0048);
    if (run.spawnClock <= 0) {
      spawnEnemy();
      if (
        run.elapsed > 75 &&
        Math.random() < Math.min(0.42, (run.elapsed - 75) / 230)
      )
        spawnEnemy();
      run.spawnClock += spawnInterval * random(0.78, 1.18);
    }
    if (!updateEnemies(dt)) {
      endRun();
      return;
    }
    updateAttack(dt);
    updateProjectiles(dt);
    updateDrops(dt);
    updateEffects(dt);
    cleanup();
    updateHud();
  }

  function randomUpgradeChoices() {
    const available = UPGRADES.filter(
      (upgrade) =>
        (!upgrade.maxRank ||
          (run.player.upgrades[upgrade.id] || 0) < upgrade.maxRank) &&
        !(upgrade.id === "attackSpeed" && run.player.attackRate >= 12),
    );
    const choices = [];
    while (choices.length < 3 && available.length) {
      const index = Math.floor(Math.random() * available.length);
      choices.push(available.splice(index, 1)[0]);
    }
    return choices;
  }

  function openUpgrade() {
    if (run.state !== "playing" || run.pendingLevels <= 0) return;
    setState("upgrading");
    audio.stopMusic();
    audio.sfx("level");
    dom.upgradeLevel.textContent = run.level - run.pendingLevels + 1;
    const choices = randomUpgradeChoices();
    dom.choices.replaceChildren(
      ...choices.map((upgrade, index) => {
        const rank = (run.player.upgrades[upgrade.id] || 0) + 1;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "upgrade-card";
        button.style.setProperty("--accent", upgrade.color);
        button.innerHTML = `<span class="upgrade-number">0${index + 1}</span><span class="upgrade-rank">MK ${rank - 1} → ${rank}</span><span class="upgrade-icon">${emblem(upgrade.id)}</span><h3>${upgrade.name}</h3><p>${upgrade.description}</p><b>${preview(upgrade, run.player)}</b>`;
        button.addEventListener("click", () => chooseUpgrade(upgrade), {
          once: true,
        });
        button.dataset.index = String(index);
        return button;
      }),
    );
    focusActiveScreen();
    dom.announcement.textContent = "Level up. Choose one of three upgrades.";
  }

  function chooseUpgrade(upgrade) {
    if (run.state !== "upgrading") return;
    upgrade.apply(run.player);
    run.player.upgrades[upgrade.id] =
      (run.player.upgrades[upgrade.id] || 0) + 1;
    run.pendingLevels -= 1;
    audio.sfx("select");
    updateHud(true);
    if (run.pendingLevels > 0) {
      setState("playing");
      openUpgrade();
    } else {
      setState("playing");
      lastFrame = performance.now();
      audio.startMusic();
    }
  }

  function endRun() {
    if (run.state === "gameover") return;
    const finalScore = Math.floor(run.score);
    const newScore = finalScore > records.bestScore;
    const newTime = run.elapsed > records.bestTime;
    const newLevel = run.level > records.highestLevel;
    records.bestScore = Math.max(records.bestScore, finalScore);
    records.bestTime = Math.max(records.bestTime, run.elapsed);
    records.highestLevel = Math.max(records.highestLevel, run.level);
    safeSet(STORAGE.bestScore, records.bestScore);
    safeSet(STORAGE.bestTime, records.bestTime);
    safeSet(STORAGE.highestLevel, records.highestLevel);
    setState("gameover");
    audio.stopMusic();
    audio.sfx(newScore || newTime || newLevel ? "record" : "over");
    dom.finalScore.textContent = formatScore(finalScore);
    dom.finalTime.textContent = formatTime(run.elapsed);
    dom.finalLevel.textContent = run.level;
    dom.finalKills.textContent = run.kills;
    $("breakdown").textContent = [
      `${+run.collected.toFixed(1)} XP`,
      `${+run.damageTaken.toFixed(1)} damage taken`,
      ...Object.entries(run.defeats).map(([type, n]) => `${type} ×${n}`),
      ...UPGRADES.filter((u) => run.player.upgrades[u.id]).map(
        (u) => `${u.name} ${run.player.upgrades[u.id]}`,
      ),
    ].join(" · ");
    const isRecord = newScore || newTime || newLevel;
    dom.recordFlash.hidden = !isRecord;
    dom.recordFlash.textContent = newScore
      ? "NEW HIGH SCORE"
      : newTime
        ? "NEW BEST TIME"
        : "NEW HIGHEST LEVEL";
    dom.gameoverCard.classList.toggle("is-record", isRecord);
    $("run-status").textContent = isRecord ? "ARCHIVE UPDATED" : "SIGNAL LOST";
    if (isRecord) {
      for (let i = 0; i < 70; i += 1)
        addParticle(
          width / 2,
          height / 2,
          i % 2 ? "#c5ff56" : "#5cf7ff",
          1,
          330,
        );
    }
    dom.announcement.textContent = `Run over. Score ${finalScore}.`;
  }

  function glow(color, blur) {
    if (
      GameUI.graphics.levels.light < 2 ||
      run.drops.length + run.projectiles.length > 100
    )
      return;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function drawDrop(drop) {
    const bob = reducedMotion ? 0 : Math.sin(drop.phase) * 2;
    ctx.save();
    ctx.translate(Math.round(drop.x), Math.round(drop.y + bob));
    ctx.rotate(Math.PI / 4);
    glow("#65f0be", 12);
    ctx.strokeStyle = `rgba(101,240,190,${0.25 + Math.sin(drop.phase) * 0.08})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      -drop.radius - 5,
      -drop.radius - 5,
      (drop.radius + 5) * 2,
      (drop.radius + 5) * 2,
    );
    ctx.fillStyle = "#173d38";
    ctx.fillRect(
      -drop.radius - 1,
      -drop.radius - 1,
      (drop.radius + 1) * 2,
      (drop.radius + 1) * 2,
    );
    ctx.fillStyle = "#65f0be";
    ctx.fillRect(-drop.radius, -drop.radius, drop.radius * 2, drop.radius * 2);
    ctx.fillStyle = "#d9fff1";
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }

  function drawProjectile(projectile) {
    ctx.save();
    ctx.translate(Math.round(projectile.x), Math.round(projectile.y));
    ctx.rotate(Math.atan2(projectile.vy, projectile.vx));
    glow(
      projectile.critical ? "#ffdf5d" : "#5cf7ff",
      projectile.critical ? 15 : 10,
    );
    ctx.fillStyle = projectile.critical
      ? "rgba(255,223,93,.25)"
      : "rgba(92,247,255,.2)";
    ctx.fillRect(-17, -1, 12, 2);
    ctx.fillStyle = projectile.critical ? "#ffdf5d" : "#d5fdff";
    ctx.fillRect(-7, -2, 14, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(3, -1, 6, 2);
    ctx.restore();
  }

  function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(Math.round(enemy.x), Math.round(enemy.y));
    if (enemy.spawn > 0) {
      const progress = enemy.spawn / 0.8;
      ctx.globalAlpha = 1 - progress * 0.55;
      ctx.strokeStyle = enemy.color;
      ctx.lineWidth = 1;
      const scanSize = enemy.radius + 8 + progress * 12;
      ctx.strokeRect(-scanSize, -scanSize, scanSize * 2, scanSize * 2);
      ctx.fillStyle = enemy.color;
      ctx.fillRect(-scanSize - 4, -1, 5, 2);
      ctx.fillRect(scanSize - 1, -1, 5, 2);
      ctx.fillRect(-1, -scanSize - 4, 2, 5);
      ctx.fillRect(-1, scanSize - 1, 2, 5);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    atlas(enemy, run.elapsed * 1000, reducedMotion);
    if (enemy.type === "tank" || enemy.health < enemy.maxHealth * 0.55) {
      const w = enemy.radius * 2;
      ctx.fillStyle = "rgba(3,4,12,.88)";
      ctx.fillRect(enemy.x - w / 2 - 1, enemy.y - enemy.radius - 12, w + 2, 5);
      ctx.fillStyle = enemy.color;
      ctx.fillRect(
        enemy.x - w / 2,
        enemy.y - enemy.radius - 11,
        w * clamp(enemy.health / enemy.maxHealth, 0, 1),
        3,
      );
    }
  }

  function drawPlayer(now) {
    const player = run.player;
    if (!player) return;
    atlas(player, now, reducedMotion);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(97,246,255,.18)";
    ctx.lineWidth = 1;
    const bracket = player.radius + 12;
    ctx.beginPath();
    ctx.moveTo(player.x - bracket, player.y - bracket + 6);
    ctx.lineTo(player.x - bracket, player.y - bracket);
    ctx.lineTo(player.x - bracket + 6, player.y - bracket);
    ctx.moveTo(player.x + bracket - 6, player.y + bracket);
    ctx.lineTo(player.x + bracket, player.y + bracket);
    ctx.lineTo(player.x + bracket, player.y + bracket - 6);
    ctx.stroke();
    if (player.shieldChance > 0) {
      ctx.strokeStyle = `rgba(92,247,255,${0.14 + player.shieldChance * 0.8})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 9, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(92,247,255,.5)";
      ctx.fillRect(player.x - 2, player.y - player.radius - 12, 4, 4);
      ctx.fillRect(player.x - 2, player.y + player.radius + 8, 4, 4);
    }
    if (run.pickupFlash > 0) {
      ctx.globalAlpha = clamp(run.pickupFlash / 0.18, 0, 1);
      ctx.strokeStyle = "#65f0be";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        player.x - player.radius - 10,
        player.y - player.radius - 10,
        (player.radius + 10) * 2,
        (player.radius + 10) * 2,
      );
      ctx.globalAlpha = 1;
    }
  }

  function drawEffects() {
    for (const particle of run.particles) {
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color;
      const size = Math.max(1, Math.round(particle.size));
      ctx.fillRect(Math.round(particle.x), Math.round(particle.y), size, size);
      if (size >= 4) {
        ctx.globalAlpha *= 0.35;
        ctx.fillRect(
          Math.round(particle.x - size),
          Math.round(particle.y + size / 2),
          size,
          1,
        );
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.lineWidth = 4;
    ctx.lineJoin = "miter";
    for (const popup of run.popups) {
      ctx.globalAlpha = clamp(popup.life / 0.35, 0, 1);
      ctx.strokeStyle = "rgba(3,4,12,.9)";
      ctx.strokeText(popup.text, Math.round(popup.x), Math.round(popup.y));
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, Math.round(popup.x), Math.round(popup.y));
    }
    ctx.globalAlpha = 1;
  }

  function render(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    landscape(
      width,
      height,
      reducedMotion ? 0 : now,
      GameUI.graphics.levels.background,
      run.state === "menu",
      run.pickupFlash,
    );
    if (run.state === "menu") {
      return;
    }
    if (!run.player || run.state === "how") return;
    ctx.save();
    if (!reducedMotion && run.shake > 0)
      ctx.translate(
        Math.round((GameUI.randomFX()*2-1)*run.shake),
        Math.round((GameUI.randomFX()*2-1)*run.shake),
      );
    for (const drop of run.drops) drawDrop(drop);
    for (const projectile of run.projectiles) drawProjectile(projectile);
    for (const enemy of run.enemies) drawEnemy(enemy);
    drawPlayer(now);
    drawEffects();
    ctx.restore();
  }

  function loop(now) {
    rafId = null;
    if (!lastFrame) lastFrame = now;
    const delta = Math.max(0, (now - lastFrame) / 1000);
    lastFrame = now;
    if (run.state === "playing") {
      if (delta > 0.5) {
        pauseGame(true);
        render(now);
        return;
      }
      accumulator += delta;
      while (run.state === "playing" && accumulator + 1e-10 >= FIXED_STEP) {
        accumulator -= FIXED_STEP;
        update(FIXED_STEP);
      }
    } else {
      accumulator = 0;
    }
    audio.updateMusic();
    GameUI.graphics.sample(now);
    render(now);
    if (
      (run.state === "playing" || (run.state === "menu" && !reducedMotion)) &&
      !document.hidden
    )
      requestFrame();
  }

  function requestFrame() {
    if (rafId === null && !document.hidden)
      rafId = window.requestAnimationFrame(loop);
  }

  function resetJoystick() {
    input.stickX = 0;
    input.stickY = 0;
    input.pointerId = null;
    dom.stickKnob.style.transform = "translate(0px, 0px)";
    dom.joystick.classList.remove("is-active");
  }

  function updateJoystick(event) {
    if (event.pointerId !== input.pointerId) return;
    const rect = dom.joystick.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const max = rect.width * 0.32;
    const length = Math.hypot(dx, dy);
    const scale = length > max ? max / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    input.stickX = x / max;
    input.stickY = y / max;
    dom.stickKnob.style.transform = `translate(${x}px, ${y}px)`;
  }

  function releaseJoystick(event) {
    if (event.pointerId !== input.pointerId) return;
    try {
      dom.joystick.releasePointerCapture(event.pointerId);
    } catch (_) {
      /* Capture may already be released. */
    }
    resetJoystick();
  }

  function toggleSound() {
    records.music = !records.music;
    safeSet(STORAGE.music, records.music ? "on" : "off");
    dom.soundButton.setAttribute("aria-pressed", String(records.music));
    dom.soundIcon.textContent = records.music ? "♪" : "×";
    dom.soundLabel.textContent = records.music ? "Sound on" : "Sound off";
    if (records.music) {
      audio.ensure();
      audio.sfx("select");
      if (run.state === "playing") audio.startMusic();
    } else {
      audio.stopAll();
      audio.suspend();
    }
  }

  $("play-btn").addEventListener("click", beginRun);
  $("redeploy").onclick = beginRun;
  $("restart-btn").addEventListener("click", beginRun);
  $("how-btn").addEventListener("click", () => setState("how"));
  $("how-close").addEventListener("click", showMenu);
  $("pause-btn").addEventListener("click", () => pauseGame());
  $("resume-btn").addEventListener("click", resumeGame);
  $("pause-menu-btn").addEventListener("click", showMenu);
  $("gameover-menu-btn").addEventListener("click", showMenu);
  dom.soundButton.addEventListener("click", toggleSound);

  window.addEventListener("keydown", (event) => {
    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        event.code,
      ) &&
      run.state === "playing"
    )
      event.preventDefault();
    if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat) {
      if (run.state === "playing" || run.state === "paused") {
        event.preventDefault();
        togglePause();
      }
      return;
    }
    if (
      !event.repeat &&
      run.state === "upgrading" &&
      ["Digit1", "Digit2", "Digit3", "Numpad1", "Numpad2", "Numpad3"].includes(
        event.code,
      )
    ) {
      const index = Number(event.code.slice(-1)) - 1;
      dom.choices.querySelector(`[data-index="${index}"]`)?.click();
      return;
    }
    input.keys.add(event.code);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const screen = screens[run.state];
    if (!screen || screen.hidden || run.state === "menu") return;
    const focusable = [
      ...screen.querySelectorAll(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (
      event.shiftKey &&
      (document.activeElement === first ||
        !screen.contains(document.activeElement))
    ) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      (document.activeElement === last ||
        !screen.contains(document.activeElement))
    ) {
      event.preventDefault();
      first.focus();
    }
  });
  window.addEventListener("keyup", (event) => input.keys.delete(event.code));
  window.addEventListener("blur", () => {
    input.keys.clear();
    resetJoystick();
    if (!document.hidden) pauseGame(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseGame(true);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      audio.stopAll();
      audio.suspend();
    } else {
      requestFrame();
      focusActiveScreen();
    }
    lastFrame = performance.now();
  });
  window.addEventListener("resize", resize, { passive: true });

  window.addEventListener("pagehide", () => {
    input.keys.clear();
    resetJoystick();
    pauseGame(true);
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    rafId = null;
    audio.stopAll();
    audio.suspend();
  });
  window.addEventListener("pageshow", () => {
    lastFrame = performance.now();
    requestFrame();
    focusActiveScreen();
  });

  const detectTouch = (event) => {
    if (event.pointerType === "touch")
      document.documentElement.classList.add("touch-detected");
  };
  if (navigator.maxTouchPoints > 0)
    document.documentElement.classList.add("touch-detected");
  window.addEventListener("pointerdown", detectTouch, { passive: true });

  dom.joystick.addEventListener("pointerdown", (event) => {
    if (run.state !== "playing" || input.pointerId !== null) return;
    input.pointerId = event.pointerId;
    dom.joystick.classList.add("is-active");
    dom.joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });
  dom.joystick.addEventListener("pointermove", updateJoystick);
  dom.joystick.addEventListener("pointerup", releaseJoystick);
  dom.joystick.addEventListener("pointercancel", releaseJoystick);
  dom.joystick.addEventListener("lostpointercapture", (event) => {
    if (event.pointerId === input.pointerId) resetJoystick();
  });

  window.addEventListener("beforeunload", () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    rafId = null;
    audio.stopAll();
    if (audio.context && audio.context.state !== "closed")
      audio.context.close().catch(() => {});
  });

  const handleMotionPreference = (event) => {
    reducedMotion = motionOff();
    if (reducedMotion) {
      run.particles.length = 0;
      run.shake = 0;
      gameEl.classList.remove("is-hit");
    }
    requestFrame();
  };
  document.addEventListener("change", () => {
    handleMotionPreference();
  });
  new ResizeObserver(resize).observe(hud);
  if (motionQuery.addEventListener)
    motionQuery.addEventListener("change", handleMotionPreference);
  else motionQuery.addListener(handleMotionPreference);

  resize();
  renderRecords();
  dom.soundButton.setAttribute("aria-pressed", String(records.music));
  dom.soundIcon.textContent = records.music ? "♪" : "×";
  dom.soundLabel.textContent = records.music ? "Sound on" : "Sound off";
  setState("menu");
  requestFrame();
})();
