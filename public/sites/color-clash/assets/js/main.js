const COLORS = [
  { name: "RED", hex: "#ff3f61" },
  { name: "CRIMSON", hex: "#dc143c" },
  { name: "SCARLET", hex: "#ff2400" },
  { name: "CORAL", hex: "#ff7f6e" },
  { name: "ORANGE", hex: "#ff8a00" },
  { name: "AMBER", hex: "#ffb000" },
  { name: "GOLD", hex: "#ffd23f" },
  { name: "YELLOW", hex: "#ffe94a" },
  { name: "LIME", hex: "#c8ff3e" },
  { name: "GREEN", hex: "#47ea78" },
  { name: "EMERALD", hex: "#16c784" },
  { name: "MINT", hex: "#6df5c4" },
  { name: "TEAL", hex: "#20d9c2" },
  { name: "TURQUOISE", hex: "#20e0d0" },
  { name: "CYAN", hex: "#28d9ff" },
  { name: "SKY BLUE", hex: "#62b8ff" },
  { name: "BLUE", hex: "#4b7dff" },
  { name: "COBALT", hex: "#4361ee" },
  { name: "INDIGO", hex: "#6257e8" },
  { name: "VIOLET", hex: "#8b5cf6" },
  { name: "PURPLE", hex: "#a855f7" },
  { name: "MAGENTA", hex: "#e84dcc" },
  { name: "PINK", hex: "#ff5ca8" },
  { name: "ROSE", hex: "#ff6f91" },
  { name: "PEACH", hex: "#ffab91" },
  { name: "BROWN", hex: "#c08261" },
  { name: "TAN", hex: "#d2a679" },
  { name: "SILVER", hex: "#d5d9e7" },
  { name: "WHITE", hex: "#ffffff" },
  { name: "LAVENDER", hex: "#c7b6ff" },
  { name: "PERIWINKLE", hex: "#9aa8ff" },
  { name: "AQUA", hex: "#6cffe6" },
  { name: "CHARTREUSE", hex: "#b4ff28" },
  { name: "FUCHSIA", hex: "#ff4fe3" },
  { name: "PLUM", hex: "#c678dd" },
  { name: "BRONZE", hex: "#d69a4c" },
];
const ROUND_COUNT = 10;
for (const color of COLORS) color.lab = pigmentLab(color.hex);
const ROUND_TIME_START = 3.2;
const refs = {
  playerName: document.querySelector("#player-name"),
  round: document.querySelector("#round-display"),
  score: document.querySelector("#score-display"),
  streak: document.querySelector("#streak-display"),
  progress: document.querySelector("#round-progress"),
  timerNum: document.querySelector("#timer-number"),
  timerFill: document.querySelector("#timer-fill"),
  stage: document.querySelector("#game-stage"),
  kicker: document.querySelector("#stage-kicker"),
  word: document.querySelector("#color-word"),
  instruction: document.querySelector("#stage-instruction"),
  answers: document.querySelector("#answers"),
  start: document.querySelector("#start-btn"),
  certBtn: document.querySelector("#certificate-btn"),
  bestScore: document.querySelector("#best-score"),
  bestStreak: document.querySelector("#best-streak"),
  lastRank: document.querySelector("#last-rank"),
  nameModal: document.querySelector("#name-modal"),
  nameInput: document.querySelector("#name-input"),
  nameSubmit: document.querySelector("#name-submit"),
  resultModal: document.querySelector("#result-modal"),
  resultTitle: document.querySelector("#result-title"),
  resultScore: document.querySelector("#result-score"),
  resultAccuracy: document.querySelector("#result-accuracy"),
  resultStreak: document.querySelector("#result-streak"),
  resultRank: document.querySelector("#result-rank"),
  resultStars: document.querySelector("#result-stars"),
  playAgain: document.querySelector("#play-again"),
  openCert: document.querySelector("#open-certificate"),
  certModal: document.querySelector("#certificate-modal"),
  certClose: document.querySelector("#certificate-close"),
  certCurrent: document.querySelector("#cert-current"),
  certBest: document.querySelector("#cert-best"),
  canvas: document.querySelector("#certificate-canvas"),
  sound: document.querySelector("#sound-toggle"),
  historyToggle: document.querySelector("#history-toggle"),
  historyPanel: document.querySelector("#history-panel"),
  historyClose: document.querySelector("#history-close"),
  historyScrim: document.querySelector("#history-scrim"),
  historyList: document.querySelector("#history-list"),
  historyBest: document.querySelector("#history-best"),
  historyStreak: document.querySelector("#history-streak"),
  clearHistory: document.querySelector("#clear-history"),
  toast: document.querySelector("#toast"),
  confetti: document.querySelector("#confetti"),
};
const audio = {
  start: document.querySelector("#sfx-start"),
  correct: document.querySelector("#sfx-correct"),
  wrong: document.querySelector("#sfx-wrong"),
  tick: document.querySelector("#sfx-tick"),
  timeout: document.querySelector("#sfx-timeout"),
  record: document.querySelector("#sfx-record"),
};
const field = (id) => document.getElementById(id);
const challenge = field("challenge");
GameUI.preferences("cc_settings", ["challenge", "motion", "quality"]);
const ink = inkStudio(),
  effects = clashFeedback(ink);
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    toast("Storage unavailable. Scores will only last this session.");
  }
}
let state = {
  player: read("cc_player") || "",
  sound: read("cc_sound") !== "off",
  round: 0,
  score: 0,
  streak: 0,
  bestStreakRun: 0,
  correct: 0,
  current: null,
  active: false,
  timerId: null,
  startedAt: 0,
  lastResult: null,
};
let history = [];
try {
  const saved = JSON.parse(read("cc_history"));
  if (Array.isArray(saved))
    history = saved.filter((h) => h && Number.isFinite(h.score));
} catch {}
const matches = (h) => (h.challenge || "Classic") === challenge.value;
function save() {
  write("cc_history", JSON.stringify(history));
}
function settings() {
  write("cc_player", state.player);
  write("cc_sound", state.sound ? "on" : "off");
}
function sound(name) {
  if (!state.sound) return;
  const a = audio[name];
  if (!a) return;
  try {
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch {}
}
function rand(list) {
  return list[Math.floor(Math.random() * list.length)];
}
function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function rankFor(accuracy) {
  if (accuracy >= 90) return { name: "COLOR MASTER", stars: "★★★★★" };
  if (accuracy >= 75) return { name: "CHROMA ELITE", stars: "★★★★☆" };
  if (accuracy >= 60) return { name: "COLOR SHARP", stars: "★★★☆☆" };
  if (accuracy >= 40) return { name: "FOCUS BUILDER", stars: "★★☆☆☆" };
  if (accuracy >= 20) return { name: "TRAINING MODE", stars: "★☆☆☆☆" };
  return { name: "KEEP PRACTICING", stars: "☆☆☆☆☆" };
}
function best() {
  return history
    .filter(matches)
    .reduce((a, b) => (!a || b.score > a.score ? b : a), null);
}
function bestStreak() {
  return Math.max(0, ...history.filter(matches).map((x) => x.bestStreak || 0));
}
function updateStats() {
  const b = best();
  refs.bestScore.textContent = b ? b.score : 0;
  refs.bestStreak.textContent = bestStreak();
  refs.lastRank.textContent = history.find(matches)?.rank || "—";
  field("pace-info").textContent = [
    "More time · distinct colors",
    "3.2s start · accelerating",
    "Fast · close shades",
  ][challenge.selectedIndex];
  refs.certBtn.disabled = state.running || (!b && !state.lastResult);
  refs.certBest.disabled = !b;
  refs.certCurrent.disabled = !state.lastResult;
  refs.historyBest.textContent = b ? b.score : 0;
  refs.historyStreak.textContent = bestStreak();
}
function toast(t) {
  refs.toast.textContent = t;
  refs.toast.classList.add("show");
  setTimeout(() => refs.toast.classList.remove("show"), 2200);
}
function setStage(kicker, word, inst, cls = "") {
  refs.kicker.textContent = kicker;
  refs.word.textContent = word;
  refs.instruction.textContent = inst;
  refs.stage.className = "game-stage " + cls;
}
function resetUI() {
  refs.round.textContent = `${state.round} / ${ROUND_COUNT}`;
  refs.score.textContent = state.score;
  refs.streak.textContent = state.streak;
  refs.progress.style.width = `${(state.round / ROUND_COUNT) * 100}%`;
}
function begin() {
  cancelAnimationFrame(state.timerId);
  ink.hold(false);
  field("options").open = false;
  document.body.classList.add("playing");
  document.body.classList.remove("held");
  field("hold").textContent = "Pause";
  challenge.disabled = true;
  state = {
    ...state,
    running: true,
    paused: false,
    responses: [],
    print: [],
    timeouts: 0,
    round: 0,
    score: 0,
    streak: 0,
    bestStreakRun: 0,
    correct: 0,
    current: null,
    active: false,
    timerId: null,
    startedAt: 0,
    lastResult: null,
  };
  refs.start.disabled = true;
  refs.certBtn.disabled = true;
  refs.answers.innerHTML = "";
  resetUI();
  sound("start");
  nextRound();
  window.scrollTo({ top: 0, behavior: "instant" });
  field("hold").focus({ preventScroll: true });
}
function nextRound() {
  if (state.round >= ROUND_COUNT) {
    finish();
    return;
  }
  state.round++;
  state.active = false;
  state.entering = true;
  ink.round(state.round, state.streak);
  const palette =
    challenge.value === "Relaxed"
      ? COLORS.filter((c) =>
          [
            "RED",
            "ORANGE",
            "YELLOW",
            "GREEN",
            "CYAN",
            "BLUE",
            "PURPLE",
            "PINK",
            "WHITE",
            "BROWN",
          ].includes(c.name),
        )
      : COLORS;
  const actual = rand(palette.filter((c) => c !== state.current?.actual));
  const distance = (a, b) => Math.hypot(...a.lab.map((v, i) => v - b.lab[i]));
  const threshold = [0.185, 0.162 - state.round * 0.006, 0.046][
    challenge.selectedIndex
  ];
  const pool = shuffle(palette.filter((c) => distance(actual, c) >= threshold));
  if (challenge.value === "Expert" && state.round > 4)
    pool.sort((a, b) => distance(a, actual) - distance(b, actual));
  const choices = [actual];
  for (const c of pool)
    if (choices.length < 4 && choices.every((o) => distance(c, o) >= threshold))
      choices.push(c);
  for (const c of pool)
    if (choices.length < 4 && !choices.includes(c)) choices.push(c);
  const displayed = Math.random() < 0.12 ? actual : rand(choices.slice(1));
  const options = shuffle(choices);
  state.current = { actual, displayed, options };
  refs.word.textContent = displayed.name;
  refs.word.style.color = actual.hex;
  setStage(
    state.round === ROUND_COUNT
      ? "FINAL ROUND"
      : `ROUND ${state.round} OF ${ROUND_COUNT}`,
    displayed.name,
    "Tap the actual text color.",
    "stage-active",
  );
  refs.word.style.color = actual.hex;
  options.forEach((c, i) => {
    const b = refs.answers.children[i] || document.createElement("button");
    b.className = "answer-btn";
    b.type = "button";
    b.textContent = c.name;
    b.dataset.key = i + 1;
    b.style.setProperty("--sample", c.hex);
    b.disabled = true;
    b.onclick = () => answer(c);
    if (!b.isConnected) refs.answers.appendChild(b);
  });
  resetUI();
  effects.enter(refs);
  refs.stage.style.setProperty("--remaining", "360deg");
  state.deadline = performance.now() + (ink.reduced() ? 0 : 180);
  refs.timerNum.textContent = "—";
  refs.timerFill.style.transform = "scaleX(1)";
  clock();
}
function startTimer() {
  state.entering = false;
  state.active = true;
  for (const b of refs.answers.children) b.disabled = false;
  state.total =
    (ROUND_TIME_START - (state.round - 1) * 0.13) *
    [1.6, 1, 0.76][challenge.selectedIndex] *
    1000;
  state.startedAt = performance.now();
  state.deadline = state.startedAt + state.total;
  state.tick = 4;
  clock();
}
function clock() {
  if (!state.running || state.paused) return;
  const left = Math.max(0, state.deadline - performance.now());
  if (state.active) {
    const text = (left / 1000).toFixed(1);
    if (refs.timerNum.textContent !== text) refs.timerNum.textContent = text;
    refs.timerFill.style.transform = `scaleX(${left / state.total})`;
    if (!ink.reduced())
      refs.stage.style.setProperty(
        "--remaining",
        `${(360 * left) / state.total}deg`,
      );
    if (!left) return timeout();
    if (Math.ceil(left / 100) < state.tick) {
      state.tick = Math.ceil(left / 100);
      sound("tick");
    }
  } else if (!left) return state.entering ? startTimer() : nextRound();
  state.timerId = requestAnimationFrame(clock);
}
function feedback(ms) {
  cancelAnimationFrame(state.timerId);
  state.deadline = performance.now() + ms;
  state.timerId = requestAnimationFrame(clock);
}
function pause() {
  if (!state.running) return;
  const now = performance.now();
  if (!state.paused) {
    state.holdAt = now;
    state.paused = true;
    cancelAnimationFrame(state.timerId);
  } else {
    const delay = now - state.holdAt;
    state.deadline += delay;
    state.startedAt += delay;
    state.paused = false;
    clock();
  }
  document.body.classList.toggle("held", state.paused);
  if (state.paused) for (const clip of Object.values(audio)) clip.pause();
  ink.hold(state.paused);
  effects.click(state.sound, state.paused ? 310 : 580);
  if (!state.paused) field("options").open = false;
  field("hold").textContent = state.paused ? "Resume" : "Pause";
}
function disableAnswers() {
  [...refs.answers.children].forEach((b) => (b.disabled = true));
}
function answer(color) {
  if (!state.active || state.paused || !state.running) return;
  const elapsed = performance.now() - state.startedAt;
  if (elapsed >= state.total) return timeout();
  state.responses.push(elapsed);
  state.active = false;
  disableAnswers();
  const correct = color.name === state.current.actual.name;
  state.print.push(correct ? color.hex : null);
  const option = (c) => refs.answers.children[state.current.options.indexOf(c)];
  effects.reply(
    refs,
    option(color),
    option(state.current.actual),
    color.hex,
    correct,
  );
  if (correct) {
    state.correct++;
    state.streak++;
    state.bestStreakRun = Math.max(state.bestStreakRun, state.streak);
    const speedBonus = Math.max(0, Math.round((3000 - elapsed) / 12));
    state.score += 60 + speedBonus;
    refs.stage.classList.add("stage-correct");
    sound("correct");
    setStage(
      "CORRECT",
      state.current.actual.name,
      `+${60 + speedBonus} points • Keep the streak alive!`,
      "stage-correct",
    );
  } else {
    state.streak = 0;
    const penalty = Math.min(state.score, 45);
    state.score -= penalty;
    refs.stage.classList.add("stage-wrong");
    sound("wrong");
    setStage(
      "WRONG",
      state.current.actual.name,
      `−${penalty} points · Correct ink: ${state.current.actual.name}`,
      "stage-wrong",
    );
  }
  resetUI();
  feedback(800);
}
function timeout() {
  if (!state.active) return;
  state.active = false;
  state.streak = 0;
  disableAnswers();
  sound("timeout");
  effects.reply(
    refs,
    null,
    refs.answers.children[state.current.options.indexOf(state.current.actual)],
    "#ff526b",
    false,
  );
  setStage(
    "TIME OUT",
    state.current.displayed.name,
    `The answer was ${state.current.actual.name}.`,
    "stage-wrong",
  );
  resetUI();
  state.timeouts++;
  state.print.push(null);
  feedback(850);
}
function stop() {
  ink.hold(false);
  field("options").open = false;
  cancelAnimationFrame(state.timerId);
  state.running = state.paused = state.active = false;
  challenge.disabled = false;
  refs.start.disabled = false;
  refs.answers.replaceChildren();
  document.body.classList.remove("playing", "held");
  refs.word.style.color = "";
}
function finish() {
  stop();
  state.active = false;
  const accuracy = Math.round((state.correct / ROUND_COUNT) * 100);
  const rank = rankFor(accuracy);
  const item = {
    id: Date.now(),
    challenge: challenge.value,
    player: state.player,
    score: state.score,
    accuracy,
    bestStreak: state.bestStreakRun,
    rank: rank.name,
    stars: rank.stars,
    date: new Date().toLocaleString(),
  };
  const previousBest = best()?.score || 0;
  history.unshift(item);
  let count = 0;
  history = history.filter((h) => !matches(h) || ++count <= 30);
  save();
  state.lastResult = item;
  updateStats();
  refs.resultScore.textContent = item.score;
  field("print").replaceChildren(
    ...state.print.map((color, i) => {
      const mark = document.createElement("i");
      mark.style.setProperty("--pigment", color || "#45415e");
      mark.style.setProperty("--n", i);
      mark.title = `Round ${i + 1}: ${color ? "correct" : "missed"}`;
      return mark;
    }),
  );
  refs.resultAccuracy.textContent = `${item.accuracy}%`;
  refs.resultStreak.textContent = item.bestStreak;
  refs.resultRank.textContent = item.rank;
  refs.resultStars.textContent = item.stars;
  const average = state.responses.length
    ? `${Math.round(state.responses.reduce((a, b) => a + b, 0) / state.responses.length)} ms average`
    : "No responses";
  field("round-summary").textContent =
    `${item.challenge} · ${state.correct}/10 correct · ${state.timeouts} timed out · ${average}`;
  const newRecord = item.score > previousBest && item.score > 0;
  refs.resultTitle.textContent = newRecord
    ? "NEW HIGH SCORE!"
    : "Color Clash Result";
  if (newRecord) {
    sound("record");
    if (!ink.reduced()) confetti();
  }
  refs.resultModal.classList.add("active");
  refs.certBtn.disabled = false;
  refs.start.disabled = false;
  refs.start.textContent = "Play Again ↻";
  setStage(
    "RUN COMPLETE",
    "COLOR CLASH",
    "Review your result or play another run.",
    "",
  );
  renderHistory();
}
function historyOpen() {
  if (state.running && !state.paused) pause();
  refs.historyPanel.inert = false;
  refs.historyPanel.classList.add("open");
  refs.historyScrim.classList.add("show");
  refs.historyPanel.setAttribute("aria-hidden", "false");
  refs.historyClose.focus();
}
function historyClose() {
  refs.historyPanel.inert = true;
  refs.historyPanel.classList.remove("open");
  refs.historyScrim.classList.remove("show");
  refs.historyPanel.setAttribute("aria-hidden", "true");
  queueMicrotask(() => refs.historyToggle.focus());
}
function renderHistory() {
  refs.historyList.replaceChildren(
    ...history.filter(matches).map((h) => {
      const el = document.createElement("p");
      el.className = "history-item";
      el.textContent = `${h.score} pts · ${h.rank}\n${h.accuracy}% accuracy · ${h.bestStreak} streak\n${h.date}`;
      return el;
    }),
  );
  if (!refs.historyList.childElementCount)
    refs.historyList.textContent = "No completed runs yet.";
  refs.historyPanel.querySelector("h2").textContent =
    `${challenge.value} history`;
  updateStats();
}
function confetti() {
  if (GameUI.graphics.still) return;
  const colors = ["#b8ff47", "#26d7ff", "#fb4ddb", "#ffe167", "#8b5cf6"];
  const bits=[];
  for (let i = 0; i < [16,28,55,95,95][GameUI.graphics.levels.particles]; i++) {
    const e = document.createElement("i");
    e.style.left = `${GameUI.randomFX() * 100}%`;
    e.style.background = colors[Math.floor(GameUI.randomFX()*colors.length)];
    e.style.setProperty("--x", `${-18 + GameUI.randomFX() * 36}vw`);
    e.style.animationDelay = `${GameUI.randomFX() * 0.35}s`;
    bits.push(e);
  }
  refs.confetti.append(...bits);
  setTimeout(()=>bits.forEach(e=>e.remove()),2100);
}
function certificate(result) {
  if (!result) {
    toast("Finish a run first.");
    return;
  }
  const c = refs.canvas,
    ctx = c.getContext("2d"),
    w = c.width,
    h = c.height;
  if(!ctx) return toast("Canvas unavailable. Your score is still saved.");
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#130b2d");
  bg.addColorStop(0.44, "#0e2341");
  bg.addColorStop(1, "#34103c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // Soft colorful glow panels.
  const glowA = ctx.createRadialGradient(250, 180, 10, 250, 180, 540);
  glowA.addColorStop(0, "rgba(38,215,255,.26)");
  glowA.addColorStop(1, "rgba(38,215,255,0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, w, h);
  const glowB = ctx.createRadialGradient(1320, 760, 5, 1320, 760, 560);
  glowB.addColorStop(0, "rgba(255,79,227,.22)");
  glowB.addColorStop(1, "rgba(255,79,227,0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, w, h);
  // Premium double border.
  ctx.strokeStyle = "#ffe484";
  ctx.lineWidth = 15;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.strokeStyle = "rgba(255,255,255,.58)";
  ctx.lineWidth = 2;
  ctx.strokeRect(70, 70, w - 140, h - 140);
  ctx.strokeStyle = "rgba(255,228,132,.4)";
  ctx.lineWidth = 2;
  ctx.strokeRect(92, 92, w - 184, h - 184);
  // Decorative stars.
  ctx.fillStyle = "#ffe484";
  ctx.font = "42px Arial";
  ctx.textAlign = "center";
  ctx.fillText("✦     ✦     ✦", w / 2, 165);
  ctx.font = "800 31px Arial";
  ctx.fillStyle = "#c8d7ff";
  ctx.fillText("CERTIFICATE OF COLOR FOCUS", w / 2, 230);
  ctx.font = "900 105px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("COLOR CLASH", w / 2, 337);
  ctx.font = "34px Arial";
  ctx.fillStyle = "#cfd9f3";
  ctx.fillText("This certificate proudly recognizes", w / 2, 415);
  ctx.font = "italic 900 82px Georgia";
  ctx.fillStyle = "#baff5e";
  ctx.fillText(result.player || "Player", w / 2, 520, w - 230);
  ctx.font = "32px Arial";
  ctx.fillStyle = "#cfd9f3";
  ctx.fillText(
    "for completing a high-focus Color Clash challenge with",
    w / 2,
    585,
  );
  ctx.font = "900 105px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${result.score} POINTS`, w / 2, 704);
  // Rank plate.
  const plateX = 460,
    plateY = 748,
    plateW = 680,
    plateH = 108;
  ctx.fillStyle = "rgba(6,11,28,.75)";
  ctx.fillRect(plateX, plateY, plateW, plateH);
  ctx.strokeStyle = "#ffe484";
  ctx.lineWidth = 3;
  ctx.strokeRect(plateX, plateY, plateW, plateH);
  ctx.font = "800 28px Arial";
  ctx.fillStyle = "#ffe484";
  ctx.fillText(
    `${result.challenge || "Classic"} · ${result.rank}`,
    w / 2,
    792,
    630,
  );
  ctx.font = "38px Arial";
  ctx.fillStyle = "#ffe484";
  ctx.fillText(result.stars, w / 2, 838);
  ctx.font = "28px Arial";
  ctx.fillStyle = "#d7e0fb";
  ctx.fillText(
    `Accuracy: ${result.accuracy}%    •    Best Streak: ${result.bestStreak}`,
    w / 2,
    905,
  );
  ctx.font = "22px Arial";
  ctx.fillStyle = "#9fb0d9";
  ctx.fillText(
    `Awarded ${new Date().toLocaleDateString()}  •  Color Clash by Xavier`,
    w / 2,
    945,
  );
  ctx.font = "20px Arial";
  ctx.fillStyle = "#b8ff47";
  ctx.fillText(
    "github.com/mrxavier53  •  mrxavier53.github.io/Color-Clash/",
    w / 2,
    973,
  );
  const a = document.createElement("a");
  a.download = `color-clash-certificate-${(result.player || "player").replace(/[^a-z0-9_-]/gi, "-")}-${result.score}.png`;
  a.href = c.toDataURL("image/png");
  a.click();
  toast("Certificate downloaded.");
}
function init() {
  refs.playerName.textContent = state.player || "Player";
  refs.sound.setAttribute("aria-pressed", String(state.sound));
  refs.sound.innerHTML = state.sound
    ? "🔊 <span>Sound</span>"
    : "🔇 <span>Muted</span>";
  if (state.player) {
    refs.nameModal.classList.remove("active");
  } else {
    setTimeout(() => refs.nameInput.focus(), 250);
  }
  updateStats();
  renderHistory();
  refs.historyPanel.inert = true;
}
field("setup").onclick = () => refs.resultModal.classList.remove("active");
field("hold").onclick = pause;
field("retry").onclick = async () => {
  if (await GameUI.confirm("Restart this challenge?", "Restart")) begin();
};
field("leave").onclick = async () => {
  if (!state.paused) pause();
  if (
    await GameUI.confirm("End this challenge without saving it?", "End run")
  ) {
    stop();
    updateStats();
    setStage("READY", "COLOR", "Choose a challenge to play again.");
    refs.start.focus();
  }
};
challenge.addEventListener("change", renderHistory);
challenge.addEventListener("change", () => effects.click(state.sound, 440));
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !state.paused) pause();
});
document.addEventListener("keydown", (e) => {
  if (e.repeat || e.target.closest("input,dialog,.game-choice")) return;
  if (refs.historyPanel.classList.contains("open")) {
    if (e.key === "Escape") historyClose();
    return;
  }
  if (e.key === "Escape" && refs.certModal.classList.contains("active"))
    return refs.certClose.click();
  if (e.key === "Escape" && refs.resultModal.classList.contains("active"))
    return field("setup").click();
  if (!state.running) return;
  if (["p", "Escape"].includes(e.key)) pause();
  if (/^[1-4]$/.test(e.key) && state.active && !state.paused)
    answer(state.current.options[Number(e.key) - 1]);
});
function isolate() {
  const modal = document.querySelector(".modal.active"),
    panel = refs.historyPanel.classList.contains("open");
  document.querySelector("main").inert = document.querySelector(
    "header",
  ).inert = Boolean(modal || panel);
  if (modal) modal.querySelector("input,button").focus();
}
for (const el of document.querySelectorAll(".modal,.history-panel"))
  new MutationObserver(isolate).observe(el, {
    attributes: true,
    attributeFilter: ["class"],
  });
refs.nameSubmit.addEventListener("click", () => {
  state.player = (refs.nameInput.value.trim() || "Player").slice(0, 18);
  settings();
  refs.playerName.textContent = state.player;
  refs.nameModal.classList.remove("active");
});
refs.nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") refs.nameSubmit.click();
});
refs.start.addEventListener("click", begin);
refs.playAgain.addEventListener("click", () => {
  refs.resultModal.classList.remove("active");
  begin();
});
refs.sound.addEventListener("click", () => {
  state.sound = !state.sound;
  if (!state.sound) Object.values(audio).forEach((a) => a.pause());
  else effects.click(true, 630);
  settings();
  refs.sound.setAttribute("aria-pressed", String(state.sound));
  refs.sound.innerHTML = state.sound
    ? "🔊 <span>Sound</span>"
    : "🔇 <span>Muted</span>";
  toast(state.sound ? "Sound on" : "Sound off");
});
refs.historyToggle.addEventListener("click", historyOpen);
refs.historyClose.addEventListener("click", historyClose);
refs.historyScrim.addEventListener("click", historyClose);
refs.clearHistory.addEventListener("click", async () => {
  if (
    await GameUI.confirm(
      "Clear all saved Color Clash history on this device?",
      "Clear all",
    )
  ) {
    history = [];
    save();
    renderHistory();
    toast("History cleared.");
  }
});
refs.certBtn.addEventListener("click", () =>
  refs.certModal.classList.add("active"),
);
refs.openCert.addEventListener("click", () => {
  refs.resultModal.classList.remove("active");
  refs.certModal.classList.add("active");
});
refs.certClose.addEventListener("click", () =>
  refs.certModal.classList.remove("active"),
);
refs.certCurrent.addEventListener("click", () => {
  refs.certModal.classList.remove("active");
  certificate(state.lastResult);
});
refs.certBest.addEventListener("click", () => {
  refs.certModal.classList.remove("active");
  certificate(best());
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("service-worker.js").catch(() => {}),
  );
}
init();
isolate();
