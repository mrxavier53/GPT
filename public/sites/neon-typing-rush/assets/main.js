(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const STORAGE = {
    muted: "legendary_neon_typing_muted",
    mode: "legendary_neon_typing_mode",
    records: "legendary_neon_typing_records",
  };

  const MODE_CONFIG = {
    30: { name: "30 SECOND SPRINT", duration: 30 },
    60: { name: "60 SECOND CIRCUIT", duration: 60 },
    survival: { name: "SURVIVAL PROTOCOL", duration: 0 },
  };

  const WORDS = {
    easy: [
      "arc",
      "beam",
      "bolt",
      "byte",
      "calm",
      "dash",
      "data",
      "drift",
      "echo",
      "fast",
      "fire",
      "flash",
      "flow",
      "focus",
      "glow",
      "grid",
      "hyper",
      "jump",
      "laser",
      "light",
      "link",
      "lunar",
      "nova",
      "pixel",
      "pulse",
      "quick",
      "rush",
      "shift",
      "spark",
      "speed",
      "storm",
      "surge",
      "sync",
      "trace",
      "turbo",
      "vivid",
      "wave",
      "zero",
    ],
    medium: [
      "atomic",
      "circuit",
      "comet",
      "cosmic",
      "digital",
      "dynamic",
      "energy",
      "engine",
      "flux",
      "glitch",
      "gravity",
      "horizon",
      "ignite",
      "kinetic",
      "matrix",
      "momentum",
      "neon",
      "orbit",
      "photon",
      "plasma",
      "prism",
      "quantum",
      "rapid",
      "reactor",
      "rhythm",
      "signal",
      "sprint",
      "stellar",
      "system",
      "vector",
      "velocity",
      "voltage",
      "warp",
      "zenith",
    ],
    hard: [
      "accelerate",
      "afterimage",
      "algorithm",
      "breakpoint",
      "chromatic",
      "convergence",
      "cybernetic",
      "frequency",
      "hypersonic",
      "interstellar",
      "luminescent",
      "metropolis",
      "overclocked",
      "parallax",
      "phosphorescent",
      "projection",
      "quicksilver",
      "resonance",
      "synchronize",
      "telemetry",
      "trajectory",
      "transmission",
      "ultraviolet",
      "virtuality",
      "waveform",
    ],
  };

  const els = {
    screens: $$(".screen"),
    menu: $("#menu-screen"),
    how: $("#how-screen"),
    game: $("#game-screen"),
    over: $("#over-screen"),
    modeCards: $$(".mode-card"),
    bestScore: $("#menu-best-score"),
    bestWpm: $("#menu-best-wpm"),
    audioToggle: $("#audio-toggle"),
    audioLabel: $("#audio-label"),
    gameTitle: $("#game-mode-title"),
    score: $("#score-value"),
    combo: $("#combo-value"),
    accuracy: $("#accuracy-value"),
    wpm: $("#wpm-value"),
    timerLabel: $("#timer-label"),
    timer: $("#timer-value"),
    progress: $("#time-progress"),
    difficulty: $("#difficulty-label"),
    lives: $("#lives-display"),
    word: $("#word-display"),
    input: $("#typing-input"),
    inputStatus: $("#input-status"),
    gamePanel: $("#game-panel"),
    comboItem: $("#combo-value").closest(".hud-item"),
    resultCard: $(".result-card"),
    resultKicker: $("#result-kicker"),
    resultTitle: $("#result-title"),
    resultMessage: $("#result-message"),
    resultScore: $("#result-score"),
    resultWords: $("#result-words"),
    resultWpm: $("#result-wpm"),
    resultAccuracy: $("#result-accuracy"),
    resultCombo: $("#result-combo"),
    resultBestScore: $("#result-best-score"),
    resultBestWpm: $("#result-best-wpm"),
    recordBadge: $("#record-badge"),
    canvas: $("#fx-canvas"),
  };

  const state = {
    screen: "menu",
    mode: validMode(readStorage(STORAGE.mode)) || "30",
    muted: readStorage(STORAGE.muted) === "1",
    records: readRecords(),
    running: false,
    pausedAt: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    completedWords: 0,
    resolvedWords: 0,
    completedChars: 0,
    attempts: 0,
    correctInputs: 0,
    errorsThisWord: 0,
    currentWord: "",
    recentWords: [],
    previousInput: "",

    lives: 3,
    startAt: 0,
    endAt: 0,
    wordStartedAt: 0,
    wordDeadline: 0,
    rafId: 0,
    lastFrameAt: 0,
    lastHudAt: 0,
    particles: [],
    audio: null,
    audioUnavailable: false,
    musicTimer: 0,
    musicStep: 0,
    audioNodes: new Set(),
  };

  GameUI.preferences("neon-typing-rush-display", [
    "quality",
    "motion",
    "feedback",
    "music",
  ]);
  const reduced = () => motionQuery.matches || $("#motion").value === "Reduced";
  let reducedMotion = reduced();
  const ride = transit(state, reduced);
  const stats = rushMetrics(state, currentWpm);
  const rest = $("#rest");
  const input = committedLetters(els.input, state, countInsertedCharacters);

  const ctx = GameUI.optionalCanvas(els.canvas);

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (_) {
      return false;
    }
  }

  function validMode(mode) {
    return Object.prototype.hasOwnProperty.call(MODE_CONFIG, mode)
      ? mode
      : null;
  }

  function readRecords() {
    const empty = {
      30: { score: 0, wpm: 0 },
      60: { score: 0, wpm: 0 },
      survival: { score: 0, wpm: 0 },
    };

    try {
      const parsed = JSON.parse(readStorage(STORAGE.records) || "{}");
      Object.keys(empty).forEach((mode) => {
        const item = parsed && parsed[mode];
        if (item && Number.isFinite(item.score) && Number.isFinite(item.wpm)) {
          empty[mode] = {
            score: Math.max(0, Math.floor(item.score)),
            wpm: Math.max(0, Math.floor(item.wpm)),
          };
        }
      });
    } catch (_) {
      // Corrupt or unavailable storage should never stop the game.
    }
    return empty;
  }

  function persistRecords() {
    writeStorage(STORAGE.records, JSON.stringify(state.records));
  }

  function showScreen(name) {
    state.screen = name;
    window.scrollTo(0, 0);
    els.screens.forEach((screen) =>
      screen.classList.toggle("active", screen.id === `${name}-screen`),
    );
  }

  function selectMode(mode) {
    if (!validMode(mode)) return;
    state.mode = mode;
    writeStorage(STORAGE.mode, mode);
    els.modeCards.forEach((card) => {
      const selected = card.dataset.mode === mode;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-checked", String(selected));
    });
    renderMenuRecords();
  }

  function renderMenuRecords() {
    const record = state.records[state.mode];
    els.bestScore.textContent = record.score.toLocaleString();
    els.bestWpm.textContent = record.wpm.toLocaleString();
  }

  function renderAudioToggle() {
    const on = !state.muted;
    els.audioToggle.classList.toggle("muted", !on);
    els.audioToggle.setAttribute("aria-pressed", String(on));
    els.audioLabel.textContent = `Audio: ${on ? "On" : "Off"}`;
    els.audioToggle.setAttribute(
      "aria-label",
      `Turn audio ${on ? "off" : "on"}`,
    );
  }

  function openMenu() {
    stopRuntime(true);
    state.running = false;
    state.pausedAt = 0;
    els.input.blur();
    showScreen("menu");
    renderMenuRecords();
  }

  function chooseTier(now) {
    if (state.mode === "survival") {
      if (state.resolvedWords >= 16) return "hard";
      if (state.resolvedWords >= 6) return "medium";
      return "easy";
    }

    const duration = MODE_CONFIG[state.mode].duration * 1000;
    const progress = Math.min(1, Math.max(0, (now - state.startAt) / duration));
    if (progress > 0.68 || state.completedWords >= 25) return "hard";
    if (progress > 0.25 || state.completedWords >= 8) return "medium";
    return "easy";
  }

  function pickWord(tier) {
    const pool = WORDS[tier];
    let options = pool.filter((word) => !state.recentWords.includes(word));
    if (!options.length) options = pool;
    const word = options[Math.floor(Math.random() * options.length)];
    state.recentWords.push(word);
    state.recentWords = state.recentWords.slice(-7);
    return word;
  }

  function survivalWindow() {
    return Math.max(2600, 6100 - state.resolvedWords * 115);
  }

  function setNextWord(now) {
    const tier = chooseTier(now);
    state.currentWord = pickWord(tier);
    input.reset();
    ride.tier(tier);
    state.errorsThisWord = 0;
    state.previousInput = "";

    state.wordStartedAt = now;
    state.wordDeadline = now + survivalWindow();
    els.input.value = "";
    els.difficulty.textContent = `${tier.toUpperCase()} TIER`;
    els.inputStatus.textContent = "READY";
    els.inputStatus.classList.remove("error");
    els.gamePanel.classList.remove("signal-error", "signal-synced");
    renderWord();
  }

  function beginGame() {
    stopRuntime(true);
    const now = performance.now();
    state.running = true;
    stats.reset();
    state.pausedAt = 0;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.completedWords = 0;
    state.resolvedWords = 0;
    state.completedChars = 0;
    state.attempts = 0;
    state.correctInputs = 0;
    state.lives = 3;
    state.recentWords = [];
    state.particles = [];
    state.startAt = now;
    state.endAt = now + MODE_CONFIG[state.mode].duration * 1000;
    state.lastFrameAt = now;
    state.lastHudAt = 0;

    els.gameTitle.textContent = MODE_CONFIG[state.mode].name;
    els.timerLabel.textContent =
      state.mode === "survival" ? "WORD TIMER" : "TIME LEFT";
    els.lives.hidden = state.mode !== "survival";
    els.lives.textContent = "|||";
    showScreen("game");
    resizeCanvas();
    setNextWord(now);
    renderHud(now);
    ensureAudio();
    playSound("start");
    startMusic();
    els.input.focus({ preventScroll: true });
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function elapsedMinutes(now) {
    return Math.max((now - state.startAt) / 60000, Number.EPSILON);
  }

  function currentWpm(now) {
    return Math.max(
      0,
      Math.round(state.completedChars / 5 / elapsedMinutes(now)),
    );
  }

  function accuracy() {
    return state.attempts
      ? Math.round((state.correctInputs / state.attempts) * 100)
      : null;
  }

  function multiplier() {
    return 1 + Math.min(state.combo, 10) * 0.1;
  }

  function renderHud(now) {
    const isSurvival = state.mode === "survival";
    const remaining = Math.max(
      0,
      (isSurvival ? state.wordDeadline - now : state.endAt - now) / 1000,
    );
    const total = isSurvival
      ? survivalWindow() / 1000
      : MODE_CONFIG[state.mode].duration;
    const progress = total ? Math.max(0, Math.min(1, remaining / total)) : 0;

    els.score.textContent = state.score.toLocaleString();
    els.combo.textContent = `x${multiplier().toFixed(1)}`;
    els.accuracy.textContent = state.attempts ? `${accuracy()}%` : "—";
    els.wpm.textContent = currentWpm(now).toString();
    els.timer.textContent = remaining.toFixed(1);
    els.progress.style.transform = `scaleX(${progress})`;
    els.timer
      .closest(".hud-item")
      .classList.toggle("urgent", remaining <= (isSurvival ? 1.8 : 7));
    const comboTier =
      state.combo >= 8
        ? "overdrive"
        : state.combo >= 4
          ? "charged"
          : state.combo >= 1
            ? "building"
            : "idle";
    els.comboItem.dataset.comboTier = comboTier;
    if (isSurvival) els.lives.textContent = "|".repeat(state.lives) || "0";
  }

  function pulseHud(element) {
    if (!reducedMotion)
      element.animate([{ scale: 1 }, { scale: 1.17 }, { scale: 1 }], {
        duration: 230,
      });
  }
  function renderWord() {
    input.render(els.word);
  }
  function countInsertedCharacters(text, startIndex) {
    let hasError = false;
    Array.from(text.toLowerCase()).forEach((character, offset) => {
      if (!/[a-z]/.test(character)) return;
      state.attempts += 1;
      if (character === state.currentWord[startIndex + offset]) {
        state.correctInputs += 1;
      } else {
        state.errorsThisWord += 1;
        state.combo = 0;
        hasError = true;
      }
    });

    ride.hit(hasError ? -1 : 1);
    if (hasError) {
      els.inputStatus.textContent = "MISS";
      els.inputStatus.classList.add("error");
      els.gamePanel.classList.add("signal-error");
      els.gamePanel.classList.remove("signal-synced");

      playSound("wrong");
    } else if (text) {
      els.inputStatus.textContent = "SYNCED";
      els.inputStatus.classList.remove("error");
      els.gamePanel.classList.add("signal-synced");
      els.gamePanel.classList.remove("signal-error");
      playSound("key");
    }
  }

  function onBeforeInput(event) {
    if (!state.running || state.pausedAt) {
      event.preventDefault();
      return;
    }

    if (enforceDeadline(performance.now())) {
      event.preventDefault();
      return;
    }

    if (
      event.inputType === "insertFromPaste" ||
      event.inputType === "insertFromDrop"
    ) {
      event.preventDefault();
      return;
    }

    input.before(event);
  }
  function onTypingInput(event) {
    const now = performance.now();
    if (
      !state.running ||
      state.pausedAt ||
      enforceDeadline(now) ||
      !input.commit(event)
    )
      return;
    if (els.input.value === state.currentWord) completeWord(now);
    else {
      renderWord();
      renderHud(now);
    }
  }
  function completeWord(now) {
    if (enforceDeadline(now)) return;
    const wordTime = Math.max(300, now - state.wordStartedAt);
    const cleanWord = state.errorsThisWord === 0;
    if (cleanWord) state.combo += 1;
    else state.combo = 0;
    state.maxCombo = Math.max(state.maxCombo, state.combo);

    stats.word(now, cleanWord);
    ride.hit(3);
    const paceBonus = Math.max(0, Math.round(850 - wordTime / 5));
    const base = state.currentWord.length * 24 + paceBonus;
    state.score += Math.round(base * multiplier());
    state.completedWords += 1;
    state.resolvedWords += 1;
    state.completedChars += state.currentWord.length;
    pulseHud(els.score);
    if (cleanWord) pulseHud(els.combo);
    spawnBurst(
      els.word.getBoundingClientRect(),
      cleanWord ? "#38f8ff" : "#ff3c9e",
    );
    playSound(cleanWord && state.combo > 2 ? "combo" : "word");
    setNextWord(now);
    renderHud(now);
  }

  function missSurvivalWord(now) {
    ride.hit(-2);
    state.expired++;
    state.resolvedWords += 1;
    state.lives -= 1;
    state.combo = 0;

    playSound("life");
    if (state.lives <= 0) {
      finishGame("SIGNAL LOST");
      return;
    }
    setNextWord(now);
    renderHud(now);
  }

  function enforceDeadline(now) {
    if (!state.running || state.pausedAt) return true;
    if (state.mode === "survival" && now >= state.wordDeadline) {
      missSurvivalWord(now);
      return true;
    }
    if (state.mode !== "survival" && now >= state.endAt) {
      finishGame("TIME EXPIRED");
      return true;
    }
    return false;
  }

  function gameLoop(now) {
    if (!state.running || state.pausedAt) return;
    state.rafId = 0;

    if (enforceDeadline(now) && !state.running) return;

    if (!state.running) return;
    if (now - state.lastHudAt >= 45) {
      renderHud(now);
      state.lastHudAt = now;
    }
    stats.sample(now);
    drawParticles(now - state.lastFrameAt);
    state.lastFrameAt = now;
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function finishGame(reason) {
    if (!state.running) return;
    const now = state.mode === "survival" ? state.wordDeadline : state.endAt;
    stats.report(now);
    const finalWpm = currentWpm(now);
    const finalAccuracy = accuracy();
    const oldRecord = state.records[state.mode];
    const isScoreRecord = state.score > oldRecord.score;
    const isWpmRecord = finalWpm > oldRecord.wpm;

    state.running = false;
    stopRuntime(false);
    state.records[state.mode] = {
      score: Math.max(oldRecord.score, state.score),
      wpm: Math.max(oldRecord.wpm, finalWpm),
    };
    persistRecords();

    const newRecord = state.records[state.mode];
    els.resultKicker.textContent = reason;
    els.resultTitle.textContent = isScoreRecord
      ? "New high signal."
      : "Run complete.";
    els.resultMessage.textContent = state.attempts
      ? resultMessage(finalWpm, finalAccuracy)
      : "No letters entered.";
    els.resultScore.textContent = state.score.toLocaleString();
    els.resultWords.textContent = state.completedWords.toString();
    els.resultWpm.textContent = finalWpm.toString();
    els.resultAccuracy.textContent = state.attempts ? `${finalAccuracy}%` : "—";
    els.resultCombo.textContent = state.maxCombo.toString();
    els.resultBestScore.textContent = newRecord.score.toLocaleString();
    els.resultBestWpm.textContent = newRecord.wpm.toString();
    els.recordBadge.hidden = !isScoreRecord && !isWpmRecord;
    els.recordBadge.textContent = isScoreRecord
      ? "NEW SCORE RECORD"
      : "NEW WPM RECORD";
    els.resultCard.classList.toggle("new-record", isScoreRecord || isWpmRecord);
    showScreen("over");
    els.resultTitle.focus({ preventScroll: true });
    playSound(isScoreRecord || isWpmRecord ? "record" : "end");
  }

  function resultMessage(wpm, runAccuracy) {
    if (wpm >= 80 && runAccuracy >= 95)
      return "Elite speed. Clean signal. The grid could barely keep up.";
    if (wpm >= 55 && runAccuracy >= 90)
      return "Fast and controlled. Your rhythm is locking in.";
    if (runAccuracy < 80)
      return "Raw speed detected. Tighten the misses and your score will surge.";
    return "Solid run. Build cleaner combos to break the next record.";
  }

  const { ensureAudio, startMusic, playSound, stopAudio } = rushAudio(state);
  function stopRuntime(suspendAudio) {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = 0;
    stopAudio(suspendAudio);
    state.particles = [];
    clearCanvas();
  }

  function resizeCanvas() {
    if (!ctx || reducedMotion || GameUI.graphics.still) {
      GameUI.canvasSize(els.canvas,1,1,1);
      return;
    }
    const ratio = LabsPerformance.scale(innerWidth,innerHeight,[.7,.85,1,1.5,2][GameUI.graphics.levels.resolution]);
    GameUI.canvasSize(els.canvas,innerWidth,innerHeight,ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function clearCanvas() {
    ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function spawnBurst(rect, color) {
    if (!ctx || GameUI.graphics.still || reducedMotion || $("#feedback").value === "Quiet") return;
    const room = Math.max(0, 70 - state.particles.length);
    const amount = Math.min([3,5,9,14,14][GameUI.graphics.levels.particles], room);
    for (let index = 0; index < amount; index += 1) {
      state.particles.push({
        x: rect.left + rect.width * (0.2 + GameUI.randomFX() * 0.6),
        y: rect.top + rect.height * (0.3 + GameUI.randomFX() * 0.4),
        vx: (GameUI.randomFX() - 0.5) * 5,
        vy: (GameUI.randomFX() - 0.7) * 4,
        life: 1,
        size: 1.5 + GameUI.randomFX() * 2.5,
        color,
      });
    }
  }

  function drawParticles(delta) {
    if (!ctx || reducedMotion || !state.particles.length) return;
    clearCanvas();
    const step = Math.max(0, Math.min(delta, 34)) / 16.67;
    let count=0;
    for (const particle of state.particles) {
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.vy += 0.07 * step;
      particle.life -= 0.025 * step;
      if (particle.life <= 0) continue;
      ctx.globalAlpha = particle.life;
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      state.particles[count++]=particle;
    }
    state.particles.length=count;
    ctx.globalAlpha = 1;
  }

  function toggleAudio() {
    if (state.running && !state.pausedAt)
      els.input.focus({ preventScroll: true });
    state.muted = !state.muted;
    writeStorage(STORAGE.muted, state.muted ? "1" : "0");
    renderAudioToggle();
    if (state.muted) {
      stopAudio(true);
    } else if (state.running && !state.pausedAt) {
      ensureAudio();
      startMusic();
      playSound("word");
    }
  }

  function pauseRun() {
    if (!state.running || state.pausedAt) return;
    const now = performance.now();
    enforceDeadline(now);
    if (!state.running) return;
    state.pausedAt = now;
    stopRuntime(true);
    rest.showModal();
  }
  function resumeRun() {
    if (!state.running || !state.pausedAt || document.hidden) return;
    const now = performance.now();
    rest.close();
    els.input.focus({ preventScroll: true });
    const pauseLength = now - state.pausedAt;
    state.startAt += pauseLength;
    state.endAt += pauseLength;
    state.wordStartedAt += pauseLength;
    state.wordDeadline += pauseLength;
    state.pausedAt = 0;
    state.lastFrameAt = now;
    ensureAudio();
    startMusic();
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function onVisibilityChange() {
    if (document.hidden) pauseRun();
  }

  function updateVisualViewport() {
    const viewport = window.visualViewport;
    document.documentElement.style.setProperty(
      "--visual-height",
      `${viewport ? viewport.height : window.innerHeight}px`,
    );
    resizeCanvas();
    document.body.classList.toggle(
      "compact",
      (viewport?.height ?? innerHeight) < 540,
    );
  }
  function focusTypingInput(event) {
    if (
      !state.running ||
      state.pausedAt ||
      event.target.closest("button, a, input")
    )
      return;
    els.input.focus({ preventScroll: true });
  }
  function onMotionPreferenceChange() {
    reducedMotion = reduced();
    state.particles = [];
    clearCanvas();
    if (!reducedMotion) {
      resizeCanvas();
    }
  }

  els.modeCards.forEach((card) =>
    card.addEventListener("click", () => selectMode(card.dataset.mode)),
  );
  $("#play-button").addEventListener("click", beginGame);
  $("#how-play").addEventListener("click", beginGame);
  $("#how-button").addEventListener("click", () => showScreen("how"));
  $("#how-close").addEventListener("click", openMenu);
  $("#exit-button").onclick = pauseRun;
  $("#menu-button").addEventListener("click", openMenu);
  $("#resume").onclick = resumeRun;
  rest.oncancel = (e) => {
    e.preventDefault();
    resumeRun();
  };
  $("#leave").onclick = () => {
    rest.close();
    openMenu();
  };
  $("#restart").onclick = () => {
    rest.close();
    beginGame();
  };
  $("#motion").addEventListener("change", onMotionPreferenceChange);
  els.input.addEventListener("compositionend", onTypingInput);
  els.input.addEventListener("select", () => {
    if (state.running) renderWord();
  });
  els.input.addEventListener("selectionchange", () => {
    if (state.running && !state.pausedAt) renderWord();
  });
  window.addEventListener("gameviewchange", () => {
    if (state.running && !state.pausedAt)
      els.input.focus({ preventScroll: true });
  });

  $("#replay-button").addEventListener("click", beginGame);
  els.audioToggle.addEventListener("click", toggleAudio);
  els.input.addEventListener("beforeinput", onBeforeInput);
  els.input.addEventListener("input", onTypingInput);
  els.input.addEventListener("paste", (event) => event.preventDefault());
  els.input.addEventListener("drop", (event) => event.preventDefault());
  els.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
  els.gamePanel.addEventListener("click", focusTypingInput);
  document.addEventListener("visibilitychange", onVisibilityChange);
  let viewportFrame;
  function scheduleViewport(){
    cancelAnimationFrame(viewportFrame);
    viewportFrame=requestAnimationFrame(updateVisualViewport);
  }
  GameUI.graphics.onChange(scheduleViewport);
  window.addEventListener("resize", scheduleViewport);
  window.visualViewport?.addEventListener("resize", scheduleViewport);
  window.visualViewport?.addEventListener("scroll", scheduleViewport);
  motionQuery.addEventListener?.("change", onMotionPreferenceChange);
  window.addEventListener("pagehide", pauseRun);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.repeat && !rest.open) {
      if (state.running) {
        event.preventDefault();
        pauseRun();
      } else if (state.screen === "how") openMenu();
    }
  });

  selectMode(state.mode);
  renderAudioToggle();

  updateVisualViewport();
})();
