const COLORS = [
  { name: "CYAN", hex: "#54e6ff" },
  { name: "VIOLET", hex: "#9d78ff" },
  { name: "AMBER", hex: "#ffd25e" },
  { name: "MINT", hex: "#28ffc6" },
  { name: "ROSE", hex: "#ff668a" },
];
const GLYPHS = [
  "<>",
  "//",
  "[]",
  "{}",
  "::",
  "=+",
  "#",
  "*",
  "@",
  "?",
  "~",
  "^",
  "%",
  "&",
];

export function puzzles({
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
}) {
  function answerButtons(options, className = "answer-btn") {
    return `<div class="answer-row">${options.map((option, index) => `<button type="button" class="${className}" data-answer="${option.value}" data-key="${index + 1}"${option.color ? ` style="--answer-color:${option.color}"` : ""}>${option.label}</button>`).join("")}</div>`;
  }

  function bindAnswerButtons() {
    $$("[data-answer]").forEach((button) =>
      button.addEventListener("click", () =>
        chooseAnswer(button.dataset.answer),
      ),
    );
  }

  function buildColorModule() {
    const difficulty = state.stage;
    const patternType = difficulty >= 3 && Math.random() > 0.45 ? "aab" : "ab";
    const selected = shuffle(COLORS).slice(0, patternType === "ab" ? 2 : 3);
    const base =
      patternType === "ab"
        ? [selected[0], selected[1]]
        : [selected[0], selected[0], selected[1], selected[2]];
    const length = patternType === "ab" ? 5 + difficulty : 6 + difficulty;
    const sequence = Array.from(
      { length },
      (_, index) => base[index % base.length],
    );
    const answer = base[length % base.length];
    const options = shuffle(COLORS).slice(
      0,
      Math.min(3 + Math.floor(difficulty / 2), COLORS.length),
    );
    if (!options.includes(answer)) options[0] = answer;
    els.kicker.textContent = "CHROMA LOGIC";
    els.title.textContent = "Color Sequence";
    els.rule.textContent =
      patternType === "ab"
        ? "The colors alternate A-B. Select the color that comes next."
        : "The pattern repeats A-A-B-C. Select the color that comes next.";
    els.board.innerHTML = `<div><div class="sequence-display">${sequence.map((color) => `<span class="sequence-chip" style="--chip-color:${color.hex}">${color.name.slice(0, 1)}</span>`).join("")}<span class="sequence-chip missing">?</span></div>${answerButtons(
      shuffle(options).map((color) => ({
        value: color.name,
        label: color.name,
        color: color.hex,
      })),
      "answer-btn color-answer",
    )}</div>`;
    bindAnswerButtons();
    return { answer: answer.name };
  }

  function buildSymbolModule() {
    const target = GLYPHS[randomInt(0, GLYPHS.length - 1)];
    const count = state.stage >= 3 ? 9 : 6;
    const options = shuffle(GLYPHS.filter((glyph) => glyph !== target)).slice(
      0,
      count - 1,
    );
    options.splice(randomInt(0, options.length), 0, target);
    els.kicker.textContent = "GLYPH RESONANCE";
    els.title.textContent = "Symbol Match";
    els.rule.textContent =
      "Select the glyph that exactly matches the large resonance glyph.";
    els.board.innerHTML = `<div class="glyph-wrap"><div class="glyph-target" aria-label="Target glyph ${target}">${target}</div><div class="glyph-grid">${options.map((glyph, index) => `<button type="button" class="glyph-btn" data-answer="${glyph}" data-key="${index + 1}" aria-label="Glyph ${glyph}">${glyph}</button>`).join("")}</div></div>`;
    bindAnswerButtons();
    return { answer: target };
  }

  function buildNumberModule() {
    const useGrowing = state.stage >= 3 && Math.random() > 0.5;
    let sequence;
    let answer;
    let rule;
    if (useGrowing) {
      const start = randomInt(1, 5);
      sequence = [start];
      for (let i = 1; i < 5; i += 1) sequence.push(sequence[i - 1] + i);
      answer = sequence[4] + 5;
      rule =
        "Add 1, then 2, then 3, then 4. Select the next number after adding 5.";
    } else {
      const step = randomInt(2, 4 + state.stage);
      const start = randomInt(1, 8);
      sequence = Array.from({ length: 5 }, (_, index) => start + index * step);
      answer = start + 5 * step;
      rule = `Each number increases by ${step}. Select the next number.`;
    }
    const distractors = new Set([answer]);
    while (distractors.size < 4)
      distractors.add(Math.max(0, answer + randomInt(-5, 6)));
    els.kicker.textContent = "NUMERIC WAVE";
    els.title.textContent = "Number Pattern";
    els.rule.textContent = rule;
    els.board.innerHTML = `<div><div class="number-display">${sequence.map((number) => `<span class="number-chip">${number}</span>`).join("")}<span class="number-chip missing">?</span></div>${answerButtons(shuffle([...distractors]).map((number) => ({ value: number, label: number })))}</div>`;
    bindAnswerButtons();
    return { answer };
  }

  function buildSwitchModule() {
    const size = state.stage >= 3 ? 4 : 3;
    const cells = size * size;
    const target = Array.from({ length: cells }, () => Math.random() > 0.52);
    if (!target.some(Boolean)) target[randomInt(0, cells - 1)] = true;
    const current = Array.from({ length: cells }, () => false);
    els.kicker.textContent = "QUANTUM SWITCHBOARD";
    els.title.textContent = "Pattern Alignment";
    els.rule.textContent =
      "Toggle the left grid until it exactly matches the glowing target pattern, then submit. Keyboard: Tab moves between switches; Space toggles the focused switch.";
    els.board.innerHTML = `<div class="switch-layout"><div class="switch-group"><h3>YOUR GRID</h3><div class="switch-grid" style="--grid-size:${size}">${current.map((_, index) => `<button type="button" class="switch-cell" data-switch="${index}" aria-label="Toggle row ${Math.floor(index / size) + 1}, column ${(index % size) + 1}" aria-pressed="false"></button>`).join("")}</div><p class="switch-key-hint"><kbd>Tab</kbd> focus <kbd>Space</kbd> toggle</p></div><div class="switch-group"><h3>TARGET SIGNAL</h3><div class="target-grid" style="--grid-size:${size}" role="img" aria-label="Target, lit positions: ${target
      .map((on, i) =>
        on ? `row ${Math.floor(i / size) + 1} column ${(i % size) + 1}` : null,
      )
      .filter(Boolean)
      .join(
        ", ",
      )}">${target.map((active) => `<span class="target-cell${active ? " active" : ""}" aria-hidden="true"></span>`).join("")}</div></div><button type="button" class="primary-btn submit-btn" id="switch-submit">Submit Pattern</button></div>`;
    $$("[data-switch]").forEach((button) =>
      button.addEventListener("click", () => {
        if (state.locked || state.paused || !validateTime()) return;
        const index = Number(button.dataset.switch);
        current[index] = !current[index];
        button.classList.toggle("active", current[index]);
        button.setAttribute("aria-pressed", String(current[index]));
        audio.sfx("select");
      }),
    );
    $("#switch-submit").addEventListener("click", () => chooseAnswer("submit"));
    return {
      answer: "submit",
      onChoose() {
        if (current.every((active, index) => active === target[index]))
          completeModule();
        else failRun("PATTERN NOT ALIGNED");
      },
    };
  }

  function buildEnergyModule() {
    const length = 4 + state.stage;
    const path = shuffle(Array.from({ length: 9 }, (_, index) => index)).slice(
      0,
      length,
    );
    let progress = 0;
    els.kicker.textContent = "LUMEN CONDUIT";
    els.title.textContent = "Energy Path";
    els.rule.textContent = `Route fictional glow through the numbered nodes in order, 1 through ${length}.`;
    els.board.innerHTML = `<div class="energy-wrap"><div class="energy-grid">${Array.from(
      { length: 9 },
      (_, index) => {
        const order = path.indexOf(index);
        return `<button type="button" class="energy-node${order < 0 ? " locked" : ""}" data-energy="${index}"${order < 0 ? " disabled" : ` data-key="${order + 1}"`} aria-label="${order < 0 ? "Inactive node" : `Path node ${order + 1}, key ${order + 1}`}">${order < 0 ? "--" : order + 1}</button>`;
      },
    ).join("")}</div></div>`;
    $$("[data-energy]").forEach((button) =>
      button.addEventListener("click", () =>
        chooseAnswer(button.dataset.energy),
      ),
    );
    const markNext = () => {
      $$("[data-energy]").forEach((button) =>
        button.classList.toggle(
          "next",
          Number(button.dataset.energy) === path[progress],
        ),
      );
    };
    markNext();
    return {
      answer: path.join(","),
      onChoose(value) {
        if (Number(value) !== path[progress]) {
          failRun("ENERGY PATH BROKEN");
          return;
        }
        const button = $(`[data-energy="${value}"]`);
        button.classList.add("active");
        button.classList.remove("next");
        progress += 1;
        audio.sfx("select");
        if (progress === path.length) completeModule();
        else markNext();
      },
    };
  }

  function buildMemoryModule() {
    const padColors = ["#54e6ff", "#9d78ff", "#ffd25e", "#28ffc6"];
    const length = 3 + state.stage;
    const sequence = Array.from({ length }, () => randomInt(0, 3));
    let input = [];
    els.kicker.textContent = "ECHO BUFFER";
    els.title.textContent = "Memory Code";
    els.rule.textContent = `Watch the ${length}-pulse code, then repeat it in the same order.`;
    els.board.innerHTML = `<div class="memory-wrap"><div class="memory-status" id="memory-status">OBSERVE SIGNAL</div><div class="memory-grid">${padColors.map((color, index) => `<button type="button" class="memory-pad" data-memory="${index}" data-key="${index + 1}" style="--pad-color:${color}" disabled><span>${index + 1}</span></button>`).join("")}</div></div>`;
    $$("[data-memory]").forEach((button) =>
      button.addEventListener("click", () =>
        chooseAnswer(button.dataset.memory),
      ),
    );
    let playbackIndex = 0;

    const module = {
      answer: sequence.join(","),
      ready: false,
      delayedStart(token) {
        playbackIndex = 0;

        module.ready = false;
        state.locked = true;
        $("#memory-status").textContent = "OBSERVE SIGNAL";
        $$("[data-memory]").forEach((button) => {
          button.disabled = true;
          button.classList.remove("flash", "active");
        });
        const playNext = () => {
          if (token !== state.moduleToken || state.paused) return;
          if (playbackIndex >= sequence.length) {
            module.ready = true;
            state.locked = false;
            $("#memory-status").textContent = "REPEAT SIGNAL";
            $$("[data-memory]").forEach((button) => {
              button.disabled = false;
            });
            startTimer();
            return;
          }
          const button = $(`[data-memory="${sequence[playbackIndex]}"]`);
          playbackIndex += 1;

          button.classList.add("flash");
          $("#memory-status").textContent =
            `OBSERVE · ${playbackIndex} / ${length}`;
          audio.sfx("select");
          setDelay(() => {
            if (token !== state.moduleToken || state.paused) return;
            button.classList.remove("flash");

            setDelay(playNext, 350);
          }, 310);
        };
        setDelay(playNext, 650);
      },
      onChoose(value) {
        const pad = Number(value);
        if (pad !== sequence[input.length]) {
          failRun("ECHO CODE MISMATCH");
          return;
        }
        input.push(pad);
        const button = $(`[data-memory="${pad}"]`);
        button.classList.add("active");
        const count = input.length;
        button.dataset.pulse = count;
        setDelay(() => {
          if (+button.dataset.pulse === count)
            button.classList.remove("active");
        }, 160);
        audio.sfx("select");
        $("#memory-status").textContent =
          `ECHO ${input.length} / ${sequence.length}`;
        if (input.length === sequence.length) completeModule();
      },
    };
    return module;
  }

  return {
    color: buildColorModule,
    symbol: buildSymbolModule,
    number: buildNumberModule,
    switch: buildSwitchModule,
    energy: buildEnergyModule,
    memory: buildMemoryModule,
  };
}
