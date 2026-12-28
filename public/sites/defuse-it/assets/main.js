GameUI.preferences("defuse-it-display", ["graphics", "motion", "feedback"]);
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
import { createAudio } from "./audio.js";
import { puzzles } from "./modules.js";
import { clock } from "./timing.js";
import { engine } from "./renderer.js";
("use strict");

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const STORAGE = {
  name: "legendary_defuse_name",
  bestScore: "legendary_defuse_best_score",
  bestStage: "legendary_defuse_best_stage",
  music: "legendary_defuse_music",
};

function safeRead(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (_) {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch (_) {
    // Storage can be unavailable in private or embedded browsing contexts.
  }
}

function savedNumber(key) {
  const parsed = Number.parseInt(safeRead(key, "0"), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

const els = {
  screens: $$(".screen"),
  menu: $("#menu-screen"),
  howto: $("#howto-screen"),
  game: $("#game-screen"),
  failure: $("#failure-screen"),
  success: $("#success-screen"),
  name: $("#operator-name"),
  nameHint: $("#name-hint"),
  menuBestScore: $("#menu-best-score"),
  menuBestStage: $("#menu-best-stage"),
  audioToggle: $("#audio-toggle"),
  audioIcon: $("#audio-icon"),
  audioLabel: $("#audio-label"),
  hudName: $("#hud-name"),
  stage: $("#stage-display"),
  modules: $("#module-display"),
  score: $("#score-display"),
  stability: $("#stability-fill"),
  kicker: $("#module-kicker"),
  title: $("#module-title"),
  rule: $("#module-rule"),
  board: $("#module-board"),
  feedback: $("#module-feedback"),
  timer: $("#timer-display"),
  timerRing: $("#timer-ring"),
  stageNote: $("#stage-note"),
  gameFrame: $(".game-frame"),
  pauseOverlay: $("#pause-overlay"),
  failureScore: $("#failure-score"),
  failureStage: $("#failure-stage"),
  failureModules: $("#failure-modules"),
  successScore: $("#success-score"),
  successName: $("#success-name"),
  recordNote: $("#record-note"),
  successCanvas: $("#success-canvas"),
  topbar: $(".topbar"),
};

const state = {
  screen: "menu",
  playerName: safeRead(STORAGE.name, ""),
  bestScore: savedNumber(STORAGE.bestScore),
  bestStage: savedNumber(STORAGE.bestStage),
  audioEnabled: safeRead(STORAGE.music, "on") !== "off",
  running: false,
  paused: false,
  locked: false,
  transitioning: false,
  completed: 0,
  score: 0,
  stage: 1,
  module: null,
  moduleTypes: [],
  timeLimit: 0,
  timeLeft: 0,
  deadline: 0,
  pausedAt: 0,
  timerId: null,
  delays: new Set(),
  animationId: null,
  moduleToken: 0,
  focusBeforePause: null,
};

const TOTAL_MODULES = 8;
const STAGE_NAMES = ["CALIBRATION", "RESONANCE", "PHASE SHIFT", "NOVA LOCK"];
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showScreen(name) {
  state.screen = name;
  repaint();
  els.screens.forEach((screen) => {
    const active = screen.id === `${name}-screen`;
    screen.classList.toggle("active", active);
    screen.setAttribute("aria-hidden", String(!active));
  });
  window.scrollTo({ top: 0, behavior: "auto" });
  const focusTarget = $(`#${name}-screen [tabindex="-1"]`);
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function stopTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function clearRunActivity() {
  state.moduleToken += 1;
  stopTimer();
  clearDelays();
  if (state.animationId !== null) {
    window.cancelAnimationFrame(state.animationId);
    state.animationId = null;
  }
  audio.stopMusic();
  audio.stopTones();
}

const { setDelay, clearDelays, remaining } = clock(state);
const audio = createAudio(state, setDelay);
const builders = puzzles({
  $,
  $$,
  state,
  els,
  audio,
  chooseAnswer,
  completeModule,
  failRun,
  startTimer,
  randomInt,
  shuffle,
  setDelay,
  validateTime,
});
const repaint = engine(state, motionOff);
function validateTime() {
  if (state.timerId === null) return false;
  tickTimer();
  return state.running;
}
function report(reason) {
  const seconds =
    state.log.reduce((a, b) => a + b.time, 0) +
    (reason ? state.timeLimit - state.timeLeft : 0);
  for (const p of $$(".readings"))
    p.textContent = [
      reason,
      `${seconds.toFixed(2)}s solving`,
      ...state.log.map((x) => `${x.type} +${x.bonus}`),
    ]
      .filter(Boolean)
      .join(" · ");
}
function updateAudioButton() {
  els.audioToggle.setAttribute("aria-pressed", String(state.audioEnabled));
  els.audioToggle.setAttribute(
    "aria-label",
    state.audioEnabled
      ? "Turn music and sound effects off"
      : "Turn music and sound effects on",
  );
  els.audioIcon.textContent = state.audioEnabled ? "AUDIO" : "MUTED";
  els.audioLabel.textContent = state.audioEnabled
    ? "Music + SFX: On"
    : "Music + SFX: Off";
}

function toggleAudio() {
  state.audioEnabled = !state.audioEnabled;
  safeWrite(STORAGE.music, state.audioEnabled ? "on" : "off");
  updateAudioButton();
  if (state.audioEnabled) {
    audio.ensure();
    audio.sfx("select");
    audio.startMusic();
  } else {
    audio.stopMusic();
    audio.stopTones();
  }
}

function validateName() {
  const cleaned = els.name.value.trim().replace(/\s+/g, " ").slice(0, 18);
  if (!cleaned) {
    if (state.screen !== "menu") showScreen("menu");
    els.name.classList.add("invalid");
    els.nameHint.classList.add("error");
    els.nameHint.textContent = "Enter a callsign to initialize.";
    els.name.focus();
    setDelay(() => els.name.classList.remove("invalid"), 400);
    return false;
  }
  state.playerName = cleaned;
  els.name.value = cleaned;
  els.nameHint.classList.remove("error");
  els.nameHint.textContent = "Saved locally on this device.";
  safeWrite(STORAGE.name, cleaned);
  return true;
}

function makeRunOrder() {
  const all = ["color", "symbol", "number", "switch", "energy", "memory"];
  return [...shuffle(all), ...shuffle(all).slice(0, 2)];
}

function updateHud() {
  els.hudName.textContent = state.playerName.toUpperCase();
  els.stage.textContent = `${state.stage} / 4`;
  els.modules.textContent = `${state.completed} / ${TOTAL_MODULES}`;
  els.score.textContent = state.score.toLocaleString();
  els.stability.style.width = `${(state.completed / TOTAL_MODULES) * 100}%`;
  els.stability.parentElement.setAttribute(
    "aria-valuenow",
    String(state.completed),
  );
  els.stability.parentElement.setAttribute(
    "aria-valuetext",
    `${state.completed} of ${TOTAL_MODULES} modules stabilized`,
  );
  els.stageNote.textContent = `STAGE ${state.stage} // ${STAGE_NAMES[state.stage - 1]}`;
  els.gameFrame.dataset.stage = state.stage;
}

function startRun() {
  if (!validateName()) return;
  clearRunActivity();
  state.running = true;
  state.paused = false;
  repaint();
  state.locked = false;
  state.transitioning = false;
  state.completed = 0;
  state.log = [];
  state.score = 0;
  state.stage = 1;
  state.moduleTypes = makeRunOrder();
  els.pauseOverlay.classList.remove("open");
  els.pauseOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  els.game.inert = false;
  els.topbar.inert = false;
  showScreen("game");
  updateHud();
  audio.ensure();
  audio.startMusic();
  loadModule();
}

function moduleTime() {
  return [28, 25, 22, 20][state.stage - 1];
}

function loadModule() {
  if (!state.running) return;
  if (state.completed >= TOTAL_MODULES) {
    finishSuccess();
    return;
  }
  stopTimer();
  clearDelays();
  state.moduleToken += 1;
  state.locked = false;
  state.transitioning = false;
  state.stage = Math.min(4, Math.floor(state.completed / 2) + 1);
  state.timeLimit = moduleTime();
  state.timeLeft = state.timeLimit;
  els.feedback.textContent = "";
  els.feedback.className = "feedback";
  els.gameFrame.classList.remove("correct-flash", "error-flash");
  els.board.className = "module-board module-in";
  updateHud();
  const type = state.moduleTypes[state.completed];
  els.board.classList.add(`board--${type}`);
  state.module = builders[type]();
  els.title.focus({ preventScroll: true });
  if (els.board.getBoundingClientRect().bottom > innerHeight)
    els.board.scrollIntoView({ block: "nearest", behavior: "instant" });
  else if (els.timerRing.getBoundingClientRect().top < 0)
    els.timerRing.scrollIntoView({ block: "nearest", behavior: "instant" });
  updateTimerDisplay();
  if (state.module.delayedStart) {
    state.locked = true;
    state.module.delayedStart(state.moduleToken);
  } else {
    startTimer();
  }
}

function startTimer() {
  stopTimer();
  if (!state.running || state.paused) return;
  state.deadline = performance.now() + state.timeLeft * 1000;
  state.timerId = window.setInterval(tickTimer, 100);
  tickTimer();
}

function tickTimer() {
  if (!state.running || state.paused) return;
  state.timeLeft = remaining();
  updateTimerDisplay();
  if (state.timeLeft <= 0) failRun("TIME WINDOW LOST");
}

function updateTimerDisplay() {
  const shown = Math.max(0, Math.ceil(state.timeLeft));
  els.timer.textContent = shown.toString().padStart(2, "0");
  els.timerRing.setAttribute("aria-label", `${shown} seconds remaining`);
  els.timerRing.style.setProperty(
    "--progress",
    `${Math.max(0, state.timeLeft / state.timeLimit)}turn`,
  );
  els.timerRing.classList.toggle("urgent", state.timeLeft <= 6);
  els.gameFrame.classList.toggle(
    "timer-urgent",
    state.timeLeft <= 6 && state.running,
  );
}

function chooseAnswer(value) {
  if (!state.running || state.paused || state.locked || !state.module) return;
  if (!validateTime()) return;
  if (state.module.onChoose) {
    state.module.onChoose(value);
    return;
  }
  if (String(value) === String(state.module.answer)) completeModule();
  else failRun("SIGNAL MISMATCH");
}

function completeModule() {
  if (state.locked || !state.running) return;
  state.locked = true;
  state.transitioning = true;
  stopTimer();
  const speedRatio = Math.max(0, state.timeLeft / state.timeLimit);
  const stageBonus = state.stage * 180;
  state.log.push({
    time: state.timeLimit - state.timeLeft,
    type: els.title.textContent,
    bonus: Math.round(700 * speedRatio),
  });
  state.score += Math.round(650 + stageBonus + speedRatio * 700);
  state.completed += 1;
  repaint();
  els.feedback.textContent = "MODULE STABILIZED // SIGNAL ACCEPTED";
  els.gameFrame.classList.remove("error-flash");
  els.gameFrame.classList.add("correct-flash");
  setDelay(() => els.gameFrame.classList.remove("correct-flash"), 500);
  updateHud();
  audio.sfx(
    state.completed % 2 === 0 && state.completed < TOTAL_MODULES
      ? "stage"
      : "correct",
  );
  setDelay(loadModule, state.completed % 2 === 0 ? 1250 : 850);
}

function failRun(reason) {
  if (!state.running) return;
  state.running = false;
  state.locked = true;
  state.transitioning = false;
  stopTimer();
  clearDelays();
  audio.stopMusic();
  audio.stopTones();
  audio.sfx("error");
  els.feedback.textContent = reason;
  els.feedback.className = "feedback bad";
  els.gameFrame.classList.add("error-flash");
  els.gameFrame.classList.remove("timer-urgent");
  saveRecords();
  setDelay(() => {
    els.gameFrame.classList.remove("error-flash");
    els.failureScore.textContent = state.score.toLocaleString();
    els.failureStage.textContent = state.stage;
    els.failureModules.textContent = state.completed;
    report(reason);
    showScreen("failure");
  }, 650);
}

function saveRecords() {
  let isRecord = false;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    safeWrite(STORAGE.bestScore, state.bestScore);
    isRecord = true;
  }
  if (state.stage > state.bestStage) {
    state.bestStage = state.stage;
    safeWrite(STORAGE.bestStage, state.bestStage);
  }
  renderRecords();
  return isRecord;
}

function finishSuccess() {
  state.running = false;
  state.locked = true;
  state.transitioning = false;
  stopTimer();
  clearDelays();
  audio.stopMusic();
  audio.stopTones();
  els.gameFrame.classList.remove("timer-urgent");
  const record = saveRecords();
  els.successScore.textContent = state.score.toLocaleString();
  els.successName.textContent = state.playerName;
  els.recordNote.textContent = record ? "NEW LOCAL BEST" : "CORE FULLY STABLE";
  report("");
  showScreen("success");
  audio.sfx("success");
  launchSuccessEffect();
}

function goMenu() {
  clearRunActivity();
  state.running = false;
  state.paused = false;
  repaint();
  state.locked = true;
  state.transitioning = false;
  els.pauseOverlay.classList.remove("open");
  els.pauseOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  els.game.inert = false;
  els.topbar.inert = false;
  showScreen("menu");
  renderRecords();
}

function pauseGame({ moveFocus = true } = {}) {
  if (!state.running || state.paused) return;
  if (state.timerId !== null) {
    state.timeLeft = remaining();
    updateTimerDisplay();
    if (state.timeLeft <= 0) {
      failRun("TIME WINDOW LOST");
      return;
    }
  }
  state.paused = true;
  state.pausedAt = performance.now();
  state.focusBeforePause = document.activeElement;
  for (const pad of $$(".memory-pad")) pad.classList.remove("active", "flash");
  $("#pause-description").textContent =
    state.module?.delayedStart && !state.module.ready
      ? "The code will play again from the beginning."
      : "The clock is frozen. Resume when ready.";
  stopTimer();
  clearDelays();
  state.moduleToken += 1;
  audio.stopMusic();
  audio.stopTones();
  els.pauseOverlay.classList.add("open");
  els.pauseOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  els.game.inert = true;
  els.topbar.inert = true;
  if (moveFocus) $("#resume-btn").focus();
}

function resumeGame() {
  if (!state.running || !state.paused) return;
  state.paused = false;
  repaint();
  els.pauseOverlay.classList.remove("open");
  els.pauseOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  els.game.inert = false;
  els.topbar.inert = false;
  audio.startMusic();
  // Rebuild delayed visual sequences so none can continue invisibly while paused.
  if (state.transitioning) {
    loadModule();
  } else if (state.module && state.module.delayedStart && !state.module.ready) {
    state.module.delayedStart(state.moduleToken);
  } else {
    startTimer();
  }
  const focusTarget =
    state.focusBeforePause && state.focusBeforePause.isConnected
      ? state.focusBeforePause
      : $("#pause-btn");
  state.focusBeforePause = null;
  focusTarget.focus({ preventScroll: true });
}

function launchSuccessEffect() {
  if (motionOff() || $("#feedback").value === "Steady") return;
  const canvas = els.successCanvas;
  const context = GameUI.optionalCanvas(canvas);
  if(!context || GameUI.graphics.still) return;
  const ratio = LabsPerformance.scale(innerWidth,innerHeight,2);
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const count=[16,28,48,72,72][GameUI.graphics.levels.particles];
  const particles = Array.from({ length: count }, (_, index) => ({
    angle: (Math.PI * 2 * index) / count + GameUI.randomFX() * 0.08,
    radius: 15 + GameUI.randomFX() * 20,
    speed: 1.7 + GameUI.randomFX() * 3.1,
    size: 1.5 + GameUI.randomFX() * 3,
    color: ["#54e6ff", "#28ffc6", "#9d78ff", "#ffd25e"][index % 4],
  }));
  const start=performance.now();
  const draw = (now=start) => {
    const frame=Math.max(0,(now-start)*.06);
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if(motionOff()) return;
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    particles.forEach((particle) => {
      const radius=particle.radius+particle.speed*frame;
      const alpha = Math.max(0, 1 - frame / 130);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(
        centerX + Math.cos(particle.angle) * radius,
        centerY + Math.sin(particle.angle) * radius,
        particle.size,
        0,
        Math.PI * 2,
      );
      context.fill();
    });
    context.globalAlpha = 1;
    if (frame < 130 && state.screen === "success")
      state.animationId = window.requestAnimationFrame(draw);
    else {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      state.animationId = null;
    }
  };
  draw();
}

function handleKeyboard(event) {
  if (event.repeat || event.defaultPrevented) return;
  if (
    (event.key === "p" || event.key === "P" || event.key === "Escape") &&
    state.screen === "game"
  ) {
    event.preventDefault();
    if (state.paused) resumeGame();
    else pauseGame();
    return;
  }
  if (!state.running || state.paused || state.locked) return;
  if (/^[1-9]$/.test(event.key)) {
    const button = $(`[data-key="${event.key}"]`);
    if (button && !button.disabled) button.click();
  }
  if (event.key === "Enter" && !event.target.closest("button,input")) {
    const submit = $("#switch-submit");
    if (submit) submit.click();
  }
}

function renderRecords() {
  els.menuBestScore.textContent = state.bestScore.toLocaleString();
  els.menuBestStage.textContent = state.bestStage;
}

function makeSparks() {
  const field = $("#spark-field");
  const fragment = document.createDocumentFragment();
  if (motionOff() || $("#feedback").value === "Steady") {
    field.replaceChildren();
    return;
  }
  const sparkCount = Math.min(window.matchMedia("(max-width: 760px)").matches ? 8 : 16,
    [4,6,10,16,16][GameUI.graphics.levels.particles]);
  for (let i = 0; i < sparkCount; i += 1) {
    const spark = document.createElement("i");
    spark.className = "spark";
    spark.style.left = `${GameUI.randomFX() * 100}%`;
    spark.style.setProperty("--speed", `${10 + GameUI.randomFX() * 18}s`);
    spark.style.setProperty("--delay", `${-GameUI.randomFX() * 20}s`);
    fragment.appendChild(spark);
  }
  field.replaceChildren(fragment);
}
GameUI.graphics.onChange(b=>{
  if(b==="profile" || b==="particles" || b==="motion") makeSparks();
});

$("#restart-core").onclick = startRun;
window.addEventListener("gameviewchange", () => {
  if (state.running && !state.paused) pauseGame();
});
document.addEventListener("change", (event) => {
  if(["feedback","motion"].includes(event.target.id)) makeSparks();
  document.body.classList.toggle("steady", $("#feedback").value === "Steady");
  repaint();
});
document.body.classList.toggle("steady", $("#feedback").value === "Steady");
$("#play-btn").addEventListener("click", startRun);
$("#brief-play-btn").addEventListener("click", startRun);
$("#howto-btn").addEventListener("click", () => showScreen("howto"));
$("#brief-back-btn").addEventListener("click", () => showScreen("menu"));
$("#pause-btn").addEventListener("click", pauseGame);
$("#resume-btn").addEventListener("click", resumeGame);
$("#pause-menu-btn").addEventListener("click", goMenu);
$("#failure-replay").addEventListener("click", startRun);
$("#failure-menu").addEventListener("click", goMenu);
$("#success-replay").addEventListener("click", startRun);
$("#success-menu").addEventListener("click", goMenu);
els.audioToggle.addEventListener("click", toggleAudio);
els.name.addEventListener("keydown", (event) => {
  if (event.key === "Enter") startRun();
});
document.addEventListener("keydown", handleKeyboard);
els.pauseOverlay.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || !state.paused) return;
  const controls = $$("#pause-overlay button:not([disabled])");
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.running && !state.paused) pauseGame();
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) {
    if (state.running && !state.paused) pauseGame({ moveFocus: false });
    return;
  }
  clearRunActivity();
  audio.shutdown();
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted || !state.running) return;
  if (!state.paused) pauseGame({ moveFocus: false });
  $("#resume-btn").focus({ preventScroll: true });
});

els.name.value = state.playerName;
renderRecords();
updateAudioButton();
makeSparks();
