"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE_PREFIX = "legendary_aim_lab_";
const MIN_VALID_REACTION_MS = 100;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const STORAGE = {
  profile: `${STORAGE_PREFIX}profile`,
  records: `${STORAGE_PREFIX}records`,
  settings: `${STORAGE_PREFIX}settings`,
};

const MODES = {
  rush: {
    name: "RUSH",
    index: "01",
    duration: 30,
    targetSize: 64,
    hitScore: 100,
    missPenalty: 25,
  },
  precision: {
    name: "PRECISION",
    index: "02",
    duration: 30,
    targetSize: 39,
    hitScore: 150,
    missPenalty: 180,
  },
  tiny: {
    name: "TINY",
    index: "03",
    duration: 30,
    targetSize: 62,
    hitScore: 125,
    missPenalty: 60,
  },
  reaction: {
    name: "REACTION",
    index: "04",
    rounds: 10,
    targetSize: 68,
    hitScore: 200,
    missPenalty: 150,
  },
};

function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return fallback;
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {
    // The game remains fully playable when storage is blocked or full.
  }
}

const savedProfile = readStored(STORAGE.profile, {});
const savedRecords = readStored(STORAGE.records, {});
const savedSettings = readStored(STORAGE.settings, {});
const custom = readStored(STORAGE.records + "_custom", {});
const sessions = readStored(STORAGE.records + "_history", []);
const controls = ["size", "duration", "spacing", "feedback"].map((id) =>
  $("#" + id),
);
for (const input of controls) {
  if ([...input.options].some((o) => o.value === savedSettings[input.id]))
    input.value = savedSettings[input.id];
  input.onchange = () => {
    persistSettings();
    updateMenu();
  };
}
const duration = () => Number($("#duration").value);
function recordKey(mode) {
  return [
    mode,
    mode === "reaction" ? 10 : duration(),
    $("#size").value,
    $("#spacing").value,
    state.keyboard ? "keyboard" : "pointer",
  ].join("/");
}
function standard(mode) {
  return (
    !state.keyboard &&
    (mode === "reaction" || duration() === 30) &&
    $("#size").value === "Standard" &&
    $("#spacing").value === "Standard"
  );
}
function best(mode) {
  return standard(mode) ? state.records[mode] : custom[recordKey(mode)] || 0;
}

const state = {
  screen: "menu",
  selectedMode: "rush",
  phase: "idle",
  running: false,
  paused: false,
  autoPaused: false,
  name:
    typeof savedProfile.name === "string" ? savedProfile.name.slice(0, 18) : "",
  totalRuns: Number.isFinite(savedProfile.totalRuns)
    ? Math.max(0, savedProfile.totalRuns)
    : 0,
  records: Object.fromEntries(
    Object.keys(MODES).map((key) => [
      key,
      Number.isFinite(savedRecords[key]) ? Math.max(0, savedRecords[key]) : 0,
    ]),
  ),
  soundEnabled: savedSettings.sound !== false,
  musicEnabled: savedSettings.music !== false,
  score: 0,
  hits: 0,
  misses: 0,
  streak: 0,
  bestStreak: 0,
  reactions: [],
  targetShownAt: 0,
  targetVisible: false,
  reactionWaiting: false,
  reactionCompleted: 0,
  startedAt: 0,
  pauseStartedAt: 0,
  totalPausedMs: 0,
  remainingMs: 30000,
  reactionRemainingMs: 0,
  reactionDueAt: 0,
  targetTimer: 0,
  frameId: 0,
  messageTimer: 0,
  flashTimer: 0,
  lastFrameSecond: -1,
  audio: null,
  musicTimer: 0,
  musicStep: 0,
  musicNodes: new Set(),
  sfxNodes: new Set(),
};

const elements = {
  menu: $("#menu-screen"),
  game: $("#game-screen"),
  name: $("#player-name"),
  nameStatus: $("#name-status"),
  modeGrid: $("#mode-grid"),
  play: $("#play-button"),
  playLabel: $("#play-mode-label"),
  brand: $("#brand-button"),
  sound: $("#sound-toggle"),
  music: $("#music-toggle"),
  careerBest: $("#career-best"),
  careerRuns: $("#career-rounds"),
  arena: $("#arena"),
  target: $("#target"),
  reactionWait: $("#reaction-wait"),
  effects: $("#effects-layer"),
  centerMessage: $("#center-message"),
  timer: $("#timer-value"),
  timerBar: $("#timer-bar"),
  progressLabel: $("#progress-label"),
  roundProgress: $("#round-progress"),
  statScore: $("#stat-score"),
  statHits: $("#stat-hits"),
  statMisses: $("#stat-misses"),
  statAccuracy: $("#stat-accuracy"),
  statStreak: $("#stat-streak"),
  lastReaction: $("#last-reaction"),
  liveAverage: $("#live-average"),
  gameModeIndex: $("#game-mode-index"),
  gameModeName: $("#game-mode-name"),
  howTo: $("#how-to-modal"),
  pauseModal: $("#pause-modal"),
  gameover: $("#gameover-modal"),
};

function persistProfile() {
  writeStored(STORAGE.profile, {
    name: state.name,
    totalRuns: state.totalRuns,
  });
}

function persistSettings() {
  writeStored(STORAGE.settings, {
    ...savedSettings,
    ...Object.fromEntries(controls.map((c) => [c.id, c.value])),
    sound: state.soundEnabled,
    music: state.musicEnabled,
  });
}

function persistRecords() {
  writeStored(STORAGE.records, state.records);
}

function cleanName(value) {
  return value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 18);
}

function syncName() {
  state.name = cleanName(elements.name.value);
  elements.name.value = state.name;
  elements.nameStatus.textContent = state.name ? "SAVED" : "READY";
  persistProfile();
}

function accuracy() {
  const attempts = state.hits + state.misses;
  return attempts ? Math.round((state.hits / attempts) * 100) : 0;
}

function averageReaction() {
  if (!state.reactions.length) return 0;
  return Math.round(
    state.reactions.reduce((sum, value) => sum + value, 0) /
      state.reactions.length,
  );
}

function fastestReaction() {
  return state.reactions.length ? Math.min(...state.reactions) : 0;
}

function updateMenu() {
  $("#duration").disabled = state.selectedMode === "reaction";
  $("#rush-time").textContent = `${duration()} SEC`;
  $("#benchmark").textContent =
    `${standard(state.selectedMode) ? "Standard" : "Custom"} drill · Best ${best(state.selectedMode).toLocaleString()} · Higher spacing increases travel.`;
  $("#history").replaceChildren(
    ...(Array.isArray(sessions) ? sessions : []).slice(0, 8).map((text) => {
      const row = document.createElement("li");
      row.textContent = text;
      return row;
    }),
  );
  if (!$("#history").childElementCount)
    $("#history").textContent = "Complete a drill to log your first session.";
  const topScore = Math.max(0, ...Object.values(state.records));
  elements.careerBest.textContent = topScore.toLocaleString();
  elements.careerRuns.textContent = state.totalRuns.toLocaleString();
  elements.playLabel.textContent = MODES[state.selectedMode].name;
  $$("[data-record]").forEach((node) => {
    node.textContent = `BEST ${best(node.dataset.record).toLocaleString()}`;
  });
  $$(".mode-card").forEach((card) => {
    const selected = card.dataset.mode === state.selectedMode;
    card.classList.toggle("selected", selected);
    card.setAttribute("aria-pressed", String(selected));
  });
  document.body.dataset.mode = state.selectedMode;
}

function updateAudioButtons() {
  elements.sound.setAttribute("aria-label", "Sound effects");
  elements.music.setAttribute("aria-label", "Music");
  elements.sound.setAttribute("aria-pressed", String(state.soundEnabled));
  elements.music.setAttribute("aria-pressed", String(state.musicEnabled));
  $("b", elements.sound).textContent = state.soundEnabled ? "ON" : "OFF";
  $("b", elements.music).textContent = state.musicEnabled ? "ON" : "OFF";
}

function setScreen(screen) {
  state.screen = screen;
  document.body.dataset.screen = screen;
  elements.menu.classList.toggle("active", screen === "menu");
  elements.game.classList.toggle("active", screen === "game");
}

function openModal(modal) {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  $("main").inert = $("header").inert = true;
  $("button", modal).focus({ preventScroll: true });
}

function closeModal(modal) {
  $("main").inert = $("header").inert = false;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function initAudio() {
  if (!state.soundEnabled && !state.musicEnabled) return null;
  if (!state.audio) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    state.audio = new AudioContext();
  }
  if (state.audio.state === "suspended") state.audio.resume().catch(() => {});
  return state.audio;
}

function makeTone(frequency, duration, options = {}) {
  const audio = initAudio();
  if (!audio) return null;
  const now = audio.currentTime + (options.delay || 0);
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = options.type || "sine";
  oscillator.frequency.setValueAtTime(frequency, now);
  if (options.slide)
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, options.slide),
      now + duration,
    );
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(options.volume || 0.035, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  state.sfxNodes.add(oscillator);
  oscillator.onended = () => {
    state.sfxNodes.delete(oscillator);
    try {
      oscillator.disconnect();
    } catch (_) {
      /* Disconnection is best effort. */
    }
    try {
      gain.disconnect();
    } catch (_) {
      /* Disconnection is best effort. */
    }
  };
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
  return oscillator;
}

function stopSfx() {
  state.sfxNodes.forEach((node) => {
    try {
      node.stop();
    } catch (_) {
      /* Node may already be stopped. */
    }
    try {
      node.disconnect();
    } catch (_) {
      /* Disconnection is best effort. */
    }
  });
  state.sfxNodes.clear();
}

function playSfx(type) {
  if (!state.soundEnabled) return;
  if (type === "hit") {
    makeTone(720, 0.055, { volume: 0.045, type: "square", slide: 980 });
    makeTone(1180, 0.04, { delay: 0.025, volume: 0.025, type: "sine" });
  } else if (type === "miss") {
    makeTone(175, 0.12, { volume: 0.055, type: "sawtooth", slide: 90 });
  } else if (type === "start") {
    makeTone(330, 0.08, { volume: 0.04, type: "square", slide: 460 });
    makeTone(620, 0.1, {
      delay: 0.09,
      volume: 0.045,
      type: "square",
      slide: 820,
    });
  } else if (type === "signal") {
    makeTone(880, 0.08, { volume: 0.055, type: "triangle", slide: 1320 });
  } else if (type === "record") {
    [620, 820, 1040, 1320].forEach((note, index) =>
      makeTone(note, 0.16, {
        delay: index * 0.085,
        volume: 0.045,
        type: "triangle",
      }),
    );
  } else if (type === "finish") {
    makeTone(480, 0.12, { volume: 0.035, type: "triangle" });
    makeTone(720, 0.18, { delay: 0.1, volume: 0.04, type: "triangle" });
  }
}

function stopMusic() {
  clearInterval(state.musicTimer);
  state.musicTimer = 0;
  state.musicNodes.forEach((node) => {
    try {
      node.stop();
    } catch (_) {
      /* Node may already be stopped. */
    }
    try {
      node.disconnect();
    } catch (_) {
      /* Disconnection is best effort. */
    }
  });
  state.musicNodes.clear();
}

function scheduleMusicBeat() {
  if (!state.running || state.paused || !state.musicEnabled || document.hidden)
    return;
  const audio = initAudio();
  if (!audio) return;
  const step = state.musicStep++ % 16;
  const bassNotes = [55, 55, 65.41, 49, 55, 73.42, 65.41, 49];
  const now = audio.currentTime;

  const createVoice = (frequency, duration, volume, type, filterFrequency) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFrequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    state.musicNodes.add(oscillator);
    oscillator.onended = () => state.musicNodes.delete(oscillator);
    oscillator.start(now);
    oscillator.stop(now + duration);
  };

  createVoice(
    bassNotes[Math.floor(step / 2)],
    0.2,
    step % 2 ? 0.018 : 0.032,
    "sawtooth",
    240,
  );
  if (step % 4 === 0) createVoice(55, 0.1, 0.045, "sine", 130);
  if (step % 2 === 1) createVoice(2200, 0.035, 0.009, "square", 3600);
  if (step === 6 || step === 14) createVoice(110, 0.08, 0.018, "triangle", 700);
}

function startMusic() {
  stopMusic();
  if (!state.running || state.paused || !state.musicEnabled || document.hidden)
    return;
  state.musicStep = 0;
  scheduleMusicBeat();
  state.musicTimer = window.setInterval(scheduleMusicBeat, 150);
}

function clearGameTimers() {
  cancelAnimationFrame(state.presentation);
  clearTimeout(state.targetTimer);
  state.targetTimer = 0;
  clearTimeout(state.messageTimer);
  state.messageTimer = 0;
  clearTimeout(state.flashTimer);
  state.flashTimer = 0;
  elements.arena.classList.remove("flash-hit", "flash-miss");
  cancelAnimationFrame(state.frameId);
  state.frameId = 0;
}

function clearEffects() {
  elements.effects.replaceChildren();
  elements.centerMessage.textContent = "";
  elements.centerMessage.className = "center-message";
}

function cleanupGame() {
  state.running = false;
  state.paused = false;
  state.autoPaused = false;
  state.targetVisible = false;
  state.reactionWaiting = false;
  clearGameTimers();
  stopMusic();
  stopSfx();
  elements.target.hidden = true;
  elements.reactionWait.hidden = true;
  clearEffects();
}

function targetBounds(size) {
  const rect = elements.arena.getBoundingClientRect();
  const radius = size / 2;
  const safe = Math.max(10, Math.min(22, rect.width * 0.03));
  const minX = radius + safe;
  const maxX = Math.max(minX, rect.width - radius - safe);
  const minY = radius + safe;
  const maxY = Math.max(minY, rect.height - radius - safe);
  return { minX, maxX, minY, maxY };
}

function randomTargetPosition(size) {
  const { minX, maxX, minY, maxY } = targetBounds(size);
  const minimum = Math.max(
    size,
    Math.hypot(maxX - minX, maxY - minY) *
      [0.14, 0.26, 0.39][$("#spacing").selectedIndex],
  );
  const prev = state.lastPoint;
  // Prefer less visited quadrants among equally valid, well-spaced points.
  let visits = Infinity;
  let candidate,
    furthest = -1;
  for (let i = 0; i < 24; i++) {
    const x = minX + Math.random() * (maxX - minX),
      y = minY + Math.random() * (maxY - minY);
    const distance = prev ? Math.hypot(x - prev.x, y - prev.y) : Infinity;
    const quadrant =
      Number(x > (minX + maxX) / 2) + 2 * Number(y > (minY + maxY) / 2);
    if (
      (furthest < minimum && distance > furthest) ||
      (distance >= minimum && state.visits[quadrant] < visits)
    ) {
      candidate = { x, y, quadrant };
      visits = state.visits[quadrant];
      furthest = distance;
    }
    if (furthest >= minimum && visits === Math.min(...state.visits)) break;
  }
  state.visits[candidate.quadrant]++;
  return (state.lastPoint = candidate);
}

function repositionActiveTarget() {
  if (!state.running || !state.targetVisible) return;
  const size = currentTargetSize();
  const bounds = targetBounds(size);
  const currentX = Number.parseFloat(elements.target.style.left);
  const currentY = Number.parseFloat(elements.target.style.top);
  const fallback = { x: bounds.minX, y: bounds.minY };
  const x = Number.isFinite(currentX)
    ? Math.min(bounds.maxX, Math.max(bounds.minX, currentX))
    : fallback.x;
  const y = Number.isFinite(currentY)
    ? Math.min(bounds.maxY, Math.max(bounds.minY, currentY))
    : fallback.y;
  elements.target.style.left = `${x}px`;
  elements.target.style.top = `${y}px`;
  state.lastPoint = { x, y };
}

function currentTargetSize() {
  const mode = MODES[state.selectedMode];
  const base = mode.targetSize * [0.78, 1, 1.23][$("#size").selectedIndex];
  return Math.max(
    22,
    Math.round(base) -
      (state.selectedMode === "tiny" ? Math.floor(state.streak / 3) * 4 : 0),
  );
}

function showTarget() {
  cancelAnimationFrame(state.presentation);
  state.presentation = requestAnimationFrame(presentTarget);
}
function presentTarget() {
  if (!state.running || state.paused) return;
  const size = currentTargetSize();
  const position = randomTargetPosition(size);
  elements.target.style.setProperty("--size", `${size}px`);
  elements.target.style.left = `${position.x}px`;
  elements.target.style.top = `${position.y}px`;
  elements.target.classList.toggle(
    "reaction-target",
    state.selectedMode === "reaction",
  );
  elements.target.hidden = false;
  elements.reactionWait.hidden = true;
  state.targetVisible = true;
  state.reactionWaiting = false;
  state.targetShownAt = performance.now();
  if (!reducedMotion.matches && $("#feedback").value !== "Minimal") {
    $(".acquisition-halo").animate(
      [
        { scale: 1.4, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      { duration: 130 },
    );
  }
  elements.target.focus({ preventScroll: true });
  if (state.selectedMode === "reaction") playSfx("signal");
}

function queueReactionTarget(delayOverride) {
  cancelAnimationFrame(state.presentation);
  if (!state.running || state.paused) return;
  clearTimeout(state.targetTimer);
  elements.target.hidden = true;
  elements.reactionWait.hidden = false;
  state.targetVisible = false;
  state.reactionWaiting = true;
  const delay = Number.isFinite(delayOverride)
    ? delayOverride
    : 850 + Math.random() * 2200;
  state.reactionDueAt = performance.now() + delay;
  state.targetTimer = window.setTimeout(showTarget, delay);
}

function updateStats() {
  elements.statScore.textContent = Math.max(
    0,
    Math.round(state.score),
  ).toLocaleString();
  elements.statHits.textContent = state.hits;
  elements.statMisses.textContent = state.misses;
  elements.statAccuracy.textContent = `${accuracy()}%`;
  elements.statStreak.textContent = state.streak;
  const last = state.reactions.at(-1);
  elements.lastReaction.textContent = last ? `${Math.round(last)}ms` : "--";
  const average = averageReaction();
  elements.liveAverage.textContent = average ? `${average}ms` : "--";
}

function showCenterMessage(text, bad = false) {
  clearTimeout(state.messageTimer);
  elements.centerMessage.textContent = text;
  elements.centerMessage.className = `center-message pop${bad ? " bad" : ""}`;
  state.messageTimer = window.setTimeout(() => {
    elements.centerMessage.textContent = "";
    elements.centerMessage.className = "center-message";
  }, 560);
}

function pulseArena(className) {
  if (reducedMotion.matches || $("#feedback").value === "Minimal") return;
  clearTimeout(state.flashTimer);
  elements.arena.classList.remove("flash-hit", "flash-miss");
  void elements.arena.offsetWidth;
  elements.arena.classList.add(className);
  state.flashTimer = window.setTimeout(() => {
    elements.arena.classList.remove(className);
    state.flashTimer = 0;
  }, 220);
}

function spawnHitEffect(x, y, scoreGain, reaction) {
  const existing = $$(".hit-particle, .combo-float", elements.effects);
  existing
    .slice(0, Math.max(0, existing.length - 34))
    .forEach((node) => node.remove());
  if (reducedMotion.matches || $("#feedback").value === "Minimal") return;
  const particleCount = GameUI.graphics.still ? 0 : Math.min(
    $("#feedback").value === "Full" ? 16 : 5,
    [3,5,10,16,16][GameUI.graphics.levels.particles]);
  for (let index = 0; index < particleCount; index += 1) {
    const angle = (Math.PI * 2 * index) / particleCount + GameUI.randomFX() * 0.22;
    const distance = 22 + GameUI.randomFX() * (GameUI.graphics.levels.effects < 2 ? 20 : 35);
    const particle = document.createElement("i");
    particle.className = "hit-particle";
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    elements.effects.appendChild(particle);
    particle.addEventListener("animationend", () => particle.remove(), {
      once: true,
    });
  }
  const combo = document.createElement("b");
  combo.className = "combo-float";
  combo.style.left = `${Math.min(elements.arena.clientWidth - 116, x + 16)}px`;
  combo.style.top = `${Math.max(24, y - 10)}px`;
  combo.innerHTML = `<strong>+${scoreGain}</strong><span>${reaction}MS${state.streak >= 3 ? ` // ${state.streak}X` : ""}</span>`;
  elements.effects.appendChild(combo);
  combo.addEventListener("animationend", () => combo.remove(), { once: true });
  if (state.streak >= 3) {
    elements.statStreak.closest("div").classList.remove("stat-kick");
    void elements.statStreak.offsetWidth;
    elements.statStreak.closest("div").classList.add("stat-kick");
  }
}

function timedRunExpired(now = performance.now()) {
  if (!state.running || state.selectedMode === "reaction") return false;
  const mode = MODES[state.selectedMode];
  if (now - state.startedAt - state.totalPausedMs < duration() * 1000)
    return false;
  state.remainingMs = 0;
  finishGame();
  return true;
}

function registerMiss(reason = "MISS") {
  if (!state.running || state.paused) return;
  if (timedRunExpired()) return;
  const mode = MODES[state.selectedMode];
  state.misses += 1;
  state.streak = 0;
  if (state.selectedMode === "tiny" && state.targetVisible) {
    elements.target.style.setProperty("--size", `${currentTargetSize()}px`);
    repositionActiveTarget();
  }
  state.score = Math.max(0, state.score - mode.missPenalty);
  playSfx("miss");
  pulseArena("flash-miss");
  showCenterMessage(reason, true);
  updateStats();
}

function registerTargetHit(event) {
  if (!state.running || state.paused || !state.targetVisible) return;
  const now = performance.now();
  if (timedRunExpired(now)) return;
  event.preventDefault();
  event.stopPropagation();
  const press =
    event.timeStamp > 0 && event.timeStamp <= now ? event.timeStamp : now;
  if (press < state.targetShownAt) return;
  const reaction = press - state.targetShownAt;
  if (event.type === "keydown") state.keyboard = true;
  if (state.selectedMode === "reaction" && reaction < MIN_VALID_REACTION_MS) {
    state.targetVisible = false;
    elements.target.hidden = true;
    registerMiss("TOO EARLY");
    queueReactionTarget(1200 + Math.random() * 1800);
    return;
  }
  const mode = MODES[state.selectedMode];
  const rect = elements.arena.getBoundingClientRect();
  const targetRect = elements.target.getBoundingClientRect();
  const x = Number.isFinite(event.clientX)
    ? event.clientX - rect.left
    : targetRect.left + targetRect.width / 2 - rect.left;
  const y = Number.isFinite(event.clientY)
    ? event.clientY - rect.top
    : targetRect.top + targetRect.height / 2 - rect.top;
  state.hits += 1;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.reactions.push(reaction);
  const scoreGain =
    mode.hitScore +
    Math.max(0, Math.round((650 - reaction) / 8)) +
    Math.min(100, state.streak * 4);
  state.score += scoreGain;
  state.targetVisible = false;
  elements.target.hidden = true;
  playSfx("hit");
  pulseArena("flash-hit");
  spawnHitEffect(x, y, scoreGain, Math.round(reaction));

  if (state.selectedMode === "reaction") {
    state.reactionCompleted += 1;
    updateStats();
    if (state.reactionCompleted >= mode.rounds) {
      finishGame();
    } else {
      queueReactionTarget();
    }
  } else {
    showTarget();
    updateStats();
  }
}

function handleTargetPointer(event) {
  if (!event.isTrusted || event.button !== 0 || event.isPrimary === false)
    return;
  const r = elements.target.getBoundingClientRect();
  if (
    Math.hypot(
      event.clientX - r.left - r.width / 2,
      event.clientY - r.top - r.height / 2,
    ) >
    r.width / 2
  ) {
    event.stopPropagation();
    registerMiss();
    return;
  }
  registerTargetHit(event);
}

function handleTargetKeydown(event) {
  if (
    !event.isTrusted ||
    event.repeat ||
    (event.key !== "Enter" && event.key !== " ")
  )
    return;
  registerTargetHit(event);
}

function handleArenaPress(event) {
  if (
    !state.running ||
    state.paused ||
    !event.isTrusted ||
    event.button !== 0 ||
    event.isPrimary === false
  )
    return;
  if (timedRunExpired()) return;
  event.preventDefault();
  if (
    event.target === elements.target ||
    elements.target.contains(event.target)
  )
    return;

  if (state.selectedMode === "reaction" && state.reactionWaiting) {
    registerMiss("FALSE START");
    queueReactionTarget(1200 + Math.random() * 1800);
    return;
  }
  if (state.targetVisible && $("#feedback").value !== "Minimal") {
    const rect = elements.arena.getBoundingClientRect();
    const mark = document.createElement("i");
    mark.className = "miss-cross";
    mark.textContent = "×";
    mark.style.left = `${event.clientX - rect.left}px`;
    mark.style.top = `${event.clientY - rect.top}px`;
    elements.effects.append(mark);
    setTimeout(() => mark.remove(), 270);
  }
  registerMiss();
}

function renderClock(now) {
  if (!state.running || state.paused) return;
  GameUI.graphics.sample(now);
  const mode = MODES[state.selectedMode];
  if (state.selectedMode === "reaction") {
    const complete = state.reactionCompleted;
    GameUI.text(elements.timer, `${complete}/${mode.rounds}`);
    elements.timerBar.style.transform = `scaleX(${Math.max(0, 1 - complete / mode.rounds)})`;
    GameUI.text(elements.progressLabel, `${complete} / ${mode.rounds} SIGNALS`);
  } else {
    const elapsed = Math.max(0, now - state.startedAt - state.totalPausedMs);
    state.remainingMs = Math.max(0, duration() * 1000 - elapsed);
    GameUI.text(elements.timer, (state.remainingMs / 1000).toFixed(1));
    elements.timerBar.style.transform = `scaleX(${state.remainingMs / (duration() * 1000)})`;
    GameUI.text(elements.progressLabel, `${Math.min(duration(), Math.floor(elapsed / 1000))} / ${duration()} SEC`);
    if (state.remainingMs <= 0) {
      finishGame();
      return;
    }
  }
  state.frameId = requestAnimationFrame(renderClock);
}

function startGame() {
  syncName();
  closeModal(elements.howTo);
  closeModal(elements.pauseModal);
  closeModal(elements.gameover);
  cleanupGame();

  const mode = MODES[state.selectedMode];
  state.phase = "playing";
  state.lastPoint = null;
  state.visits = [0, 0, 0, 0];
  state.keyboard = false;
  state.running = true;
  state.score = 0;
  state.hits = 0;
  state.misses = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.reactions = [];
  state.reactionCompleted = 0;
  state.totalPausedMs = 0;
  state.startedAt = performance.now();
  state.remainingMs = duration() * 1000;
  state.lastFrameSecond = -1;
  elements.gameModeIndex.textContent = mode.index;
  elements.gameModeName.textContent = mode.name;
  elements.roundProgress.firstElementChild.textContent =
    state.selectedMode === "reaction" ? "PROGRESS" : "ELAPSED";
  elements.timer.textContent =
    state.selectedMode === "reaction"
      ? `0/${mode.rounds}`
      : duration().toFixed(1);
  elements.timerBar.style.transform = "scaleX(1)";
  elements.progressLabel.textContent =
    state.selectedMode === "reaction"
      ? `0 / ${mode.rounds} SIGNALS`
      : `0 / ${duration()} SEC`;
  clearEffects();
  updateStats();
  setScreen("game");
  elements.game.scrollIntoView({ block: "start", behavior: "instant" });
  initAudio();
  playSfx("start");
  startMusic();
  state.startedAt = performance.now();
  if (state.selectedMode === "reaction")
    queueReactionTarget(1100 + Math.random() * 1300);
  else showTarget();
  state.frameId = requestAnimationFrame(renderClock);
}

function gradeForRun() {
  if (!state.hits && !state.misses) return "D";
  const rate = accuracy();
  const average = averageReaction();
  if (rate >= 94 && average && average < 360) return "S";
  if (rate >= 88 && (!average || average < 500)) return "A";
  if (rate >= 75) return "B";
  if (rate >= 58) return "C";
  return "D";
}

function finishGame() {
  if (!state.running) return;
  const finalScore = Math.max(0, Math.round(state.score));
  const oldRecord = best(state.selectedMode);
  const isRecord = finalScore > oldRecord;
  state.running = false;
  state.phase = "finished";
  clearGameTimers();
  stopMusic();
  stopSfx();
  elements.target.hidden = true;
  elements.reactionWait.hidden = true;
  state.targetVisible = false;
  state.totalRuns += 1;
  if (isRecord && standard(state.selectedMode)) {
    state.records[state.selectedMode] = finalScore;
    persistRecords();
  } else if (isRecord) {
    custom[recordKey(state.selectedMode)] = finalScore;
    writeStored(STORAGE.records + "_custom", custom);
  }
  const sorted = state.reactions.slice().sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const elapsed =
    state.selectedMode === "reaction"
      ? (performance.now() - state.startedAt - state.totalPausedMs) / 1000
      : duration();
  $("#median").textContent = sorted.length ? `${Math.round(median)} ms` : "—";
  $("#pace").textContent = (state.hits / Math.max(0.001, elapsed)).toFixed(2);
  $("#prior").textContent = oldRecord ? oldRecord.toLocaleString() : "—";
  const bins = [0, 0, 0, 0];
  for (const ms of sorted)
    bins[ms < 250 ? 0 : ms < 400 ? 1 : ms < 600 ? 2 : 3]++;
  $("#distribution").replaceChildren(
    ...bins.map((count, i) => {
      const el = document.createElement("span");
      el.textContent = `${["<250", "250–399", "400–599", "600+"][i]} ms · ${count}`;
      el.style.setProperty(
        "--share",
        `${(100 * count) / Math.max(1, sorted.length)}%`,
      );
      return el;
    }),
  );
  if (Array.isArray(sessions)) {
    sessions.unshift(
      `${recordKey(state.selectedMode).replaceAll("/", " · ")} · ${finalScore} pts · ${accuracy()}%`,
    );
    sessions.length = Math.min(8, sessions.length);
    writeStored(STORAGE.records + "_history", sessions);
  }
  persistProfile();
  updateMenu();

  $("#result-kicker").textContent = state.name
    ? `${state.name} // TRAINING COMPLETE`
    : "TRAINING COMPLETE";
  $("#result-grade").textContent = gradeForRun();
  $("#final-score").textContent = finalScore.toLocaleString();
  $("#final-mode").textContent =
    `${MODES[state.selectedMode].name} · ${state.keyboard ? "KEYBOARD" : standard(state.selectedMode) ? "STANDARD" : "CUSTOM"}`;
  $("#final-hits").textContent = state.hits;
  $("#final-misses").textContent = state.misses;
  $("#final-accuracy").textContent = `${accuracy()}%`;
  $("#final-average").textContent = averageReaction()
    ? `${averageReaction()} ms`
    : "--";
  $("#final-fastest").textContent = fastestReaction()
    ? `${Math.round(fastestReaction())} ms`
    : "--";
  $("#final-streak").textContent = state.bestStreak;
  $("#session-detail").textContent =
    `${state.selectedMode === "reaction" ? "10 signals" : duration() + " sec"} · ${$("#size").value} targets · ${$("#spacing").value} spacing`;
  $("#record-banner").hidden = !isRecord;
  $("#record-score").textContent = finalScore.toLocaleString();
  $("#result-card").classList.toggle("is-record", isRecord);
  openModal(elements.gameover);
  playSfx(isRecord ? "record" : "finish");
}

function pauseGame(auto = false) {
  if (!state.running || state.paused) return;
  if (timedRunExpired()) return;
  state.paused = true;
  cancelAnimationFrame(state.presentation);
  state.autoPaused = auto;
  state.pauseStartedAt = performance.now();
  cancelAnimationFrame(state.frameId);
  state.frameId = 0;
  stopMusic();
  stopSfx();
  if (state.selectedMode === "reaction" && state.reactionWaiting) {
    state.reactionRemainingMs = Math.max(
      200,
      state.reactionDueAt - performance.now(),
    );
    clearTimeout(state.targetTimer);
    state.targetTimer = 0;
  }
  openModal(elements.pauseModal);
}

function resumeGame() {
  if (!state.running || !state.paused) return;
  const pausedFor = performance.now() - state.pauseStartedAt;
  state.totalPausedMs += pausedFor;
  if (state.targetVisible) state.targetShownAt += pausedFor;
  state.paused = false;
  state.autoPaused = false;
  closeModal(elements.pauseModal);
  if (state.selectedMode === "reaction" && state.reactionWaiting)
    queueReactionTarget(state.reactionRemainingMs || 500);
  else if (state.targetVisible) elements.target.focus({ preventScroll: true });
  else showTarget();
  startMusic();
  state.frameId = requestAnimationFrame(renderClock);
}

function returnToMenu() {
  state.keyboard = false;
  cleanupGame();
  closeModal(elements.pauseModal);
  closeModal(elements.gameover);
  closeModal(elements.howTo);
  setScreen("menu");
  elements.play.focus();
  updateMenu();
}

elements.modeGrid.addEventListener("click", (event) => {
  const card = event.target.closest("[data-mode]");
  if (!card || !MODES[card.dataset.mode]) return;
  state.selectedMode = card.dataset.mode;
  updateMenu();
});

elements.name.addEventListener("change", syncName);
elements.name.addEventListener("blur", syncName);
elements.name.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    syncName();
    elements.name.blur();
  }
});

elements.play.addEventListener("click", startGame);
$("#how-to-button").addEventListener("click", () => openModal(elements.howTo));
$("#how-to-close").addEventListener("click", () => closeModal(elements.howTo));
$("#how-to-play").addEventListener("click", startGame);
$("#pause-button").addEventListener("click", () => pauseGame(false));
$("#resume-button").addEventListener("click", resumeGame);
$("#restart-button").addEventListener("click", startGame);
$("#pause-menu-button").addEventListener("click", returnToMenu);
$("#replay-button").addEventListener("click", startGame);
$("#result-menu-button").addEventListener("click", returnToMenu);
elements.brand.addEventListener("click", returnToMenu);
elements.target.addEventListener("pointerdown", handleTargetPointer);
elements.target.addEventListener("keydown", handleTargetKeydown);
elements.arena.addEventListener("pointerdown", handleArenaPress);
elements.arena.addEventListener("contextmenu", (event) =>
  event.preventDefault(),
);

elements.howTo.addEventListener("pointerdown", (event) => {
  if (event.target === elements.howTo) closeModal(elements.howTo);
});

elements.sound.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  if (!state.soundEnabled) stopSfx();
  persistSettings();
  updateAudioButtons();
  if (state.soundEnabled) playSfx("signal");
});

elements.music.addEventListener("click", () => {
  state.musicEnabled = !state.musicEnabled;
  persistSettings();
  updateAudioButtons();
  if (state.musicEnabled) startMusic();
  else stopMusic();
});

document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (
    state.running &&
    !state.paused &&
    state.reactionWaiting &&
    event.code === "Space" &&
    event.target.tagName !== "BUTTON"
  ) {
    event.preventDefault();
    state.keyboard = true;
    registerMiss("FALSE START");
    queueReactionTarget();
    return;
  }
  if (event.key === "Escape") {
    if (elements.howTo.classList.contains("open")) closeModal(elements.howTo);
    else if (state.running && state.paused) resumeGame();
    else if (state.running) pauseGame(false);
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (state.running && !state.paused) pauseGame(true);
    else stopMusic();
  } else if (state.running && state.paused && state.autoPaused) {
    // Keep the visible pause panel; resuming remains an intentional player action.
    initAudio();
  }
});

window.addEventListener("pagehide", () => {
  if (state.running && !state.paused) pauseGame(true);
  clearGameTimers();
  stopMusic();
  stopSfx();
});

window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  clearGameTimers();
  stopMusic();
  stopSfx();
  if (!state.running) return;
  if (!state.paused) {
    state.paused = true;
    state.autoPaused = true;
    state.pauseStartedAt = performance.now();
    if (state.selectedMode === "reaction" && state.reactionWaiting) {
      state.reactionRemainingMs = Math.max(
        200,
        state.reactionDueAt - performance.now(),
      );
    }
  }
  openModal(elements.pauseModal);
});

window.addEventListener("gameviewchange", () => {
  if (state.running && !state.paused) pauseGame(true);
});
window.addEventListener("resize", () =>
  requestAnimationFrame(() => {
    if (!state.running) return;
    repositionActiveTarget();
    elements.game.scrollIntoView({ block: "nearest", behavior: "instant" });
  }),
);
window.addEventListener("orientationchange", () =>
  requestAnimationFrame(repositionActiveTarget),
);

elements.name.value = state.name;
updateAudioButtons();
updateMenu();
