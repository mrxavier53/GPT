GameUI.preferences("reflex-rush-display", ["motion", "celebration"]);
const motionOff = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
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
import { instrument } from "./trial.js";
import { visuals } from "./renderer.js";
import { feedback } from "./audio.js";
function saved(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function historyData() {
  try {
    const a = JSON.parse(saved(STORAGE.history));
    return a
      .filter((t) => t && Number.isFinite(t.ms) && t.ms >= 0 && !t.falseStart)
      .slice(0, 40)
      .map((t) => ({
        ...t,
        rank: rankFor(t.ms).label,
        stars: rankFor(t.ms).stars,
        date: String(t.date || ""),
      }));
  } catch {
    return [];
  }
}
const $ = (selector) => document.querySelector(selector);

const STORAGE = {
  name: "reflexRushPlayerName",
  sound: "reflexRushSound",
  history: "reflexRushHistory",
};
const LIVE_URL = "https://mrxavier53.github.io/Reflex-Rush/";
const CREATOR_URL = "https://github.com/mrxavier53";

const state = {
  playerName: saved(STORAGE.name) || "",
  soundEnabled: saved(STORAGE.sound) !== "off",
  attempts: historyData(),
  phase: "idle",
  goTime: 0,
  audio: null,
  lastResult: null,
};

const zone = $("#reaction-zone");
const zoneIcon = $("#zone-icon");
const zoneTitle = $("#zone-title");
const zoneSubtitle = $("#zone-subtitle");
const resultArea = $("#result-area");
const nameScreen = $("#name-screen");
const playerNameInput = $("#player-name");
const appShell = $("#app-shell");
const confettiCanvas = $("#confetti-canvas");
const ctx = GameUI.optionalCanvas(confettiCanvas);

function persist() {
  try {
    localStorage.setItem(STORAGE.name, state.playerName);
    localStorage.setItem(STORAGE.sound, state.soundEnabled ? "on" : "off");
    localStorage.setItem(STORAGE.history, JSON.stringify(state.attempts));
  } catch {}
}

// Requested ranking: 300–320 ms is the top displayed Elite range.
// Faster valid scores are also kept in Elite so a lower time is never punished.
function rankFor(ms) {
  if (ms <= 320)
    return { label: "ELITE", stars: "★★★★★", icon: "⚡", tone: "elite" };
  if (ms <= 330)
    return { label: "NORMAL", stars: "★★★★☆", icon: "✓", tone: "normal" };
  if (ms <= 350)
    return { label: "SHARP", stars: "★★★☆☆", icon: "✦", tone: "sharp" };
  if (ms <= 380)
    return { label: "STEADY", stars: "★★☆☆☆", icon: "◈", tone: "steady" };
  if (ms <= 420)
    return { label: "TRAINING", stars: "★☆☆☆☆", icon: "◌", tone: "training" };
  return {
    label: "KEEP PRACTICING",
    stars: "☆☆☆☆☆",
    icon: "↻",
    tone: "practice",
  };
}

function cleanAttempts() {
  return state.attempts.filter((item) => !item.falseStart);
}
function bestAttempt() {
  const clean = cleanAttempts();
  return clean.length
    ? clean.reduce((best, item) => (item.ms < best.ms ? item : best))
    : null;
}
function currentAttempt() {
  return state.lastResult || cleanAttempts()[0] || null;
}

const { sound, initAudio, tone, silence } = feedback(state);
const { makeParticles, launchConfetti, trend, reset } = visuals({
  $,
  confettiCanvas,
  ctx,
  motionOff,
});
const { startRound, interrupt } = instrument({
  state,
  zone,
  resultArea,
  setZone,
  sound,
  finishRound,
  silence,
  reset,
});
function setZone(phase) {
  state.phase = phase;
  zone.className = `reaction-zone state-${phase}`;
  const text = {
    idle: ["⚡", "PRESS TO START", "Get ready for the green flash"],
    waiting: ["Ⅱ", "WAIT...", "Wait for green"],
    go: ["●", "GO!", "React as fast as you can"],
    false: ["✕", "FALSE START", "Press to retry"],
  }[phase];
  zoneIcon.textContent = text[0];
  zoneTitle.textContent = text[1];
  zoneSubtitle.textContent = text[2];
}
function finishRound(ms) {
  const previousBest = bestAttempt();
  const isRecord = !previousBest || ms < previousBest.ms;
  const rank = rankFor(ms);
  const attempt = {
    id: Date.now(),
    ms,
    rank: rank.label,
    stars: rank.stars,
    date: new Date().toLocaleString(),
    falseStart: false,
  };
  state.attempts.unshift(attempt);
  state.attempts = state.attempts.slice(0, 40);
  state.lastResult = attempt;
  persist();
  setZone("idle");
  zoneIcon.textContent = isRecord ? "PERSONAL BEST" : "REACTION TIME";
  zoneTitle.textContent = `${ms} ms`;
  zoneSubtitle.textContent = `${rank.label} · Press to retry`;
  zone.classList.add("measured");
  sound(isRecord ? "record" : "result");
  resultArea.innerHTML = `<div class="result-box ${isRecord ? "record-pop" : ""}">${isRecord ? '<p class="eyebrow">NEW PERSONAL RECORD! 🎉</p>' : '<p class="eyebrow">REACTION TIME</p>'}<div class="result-ms">${ms} ms</div><div class="result-rank">${rank.icon} ${rank.label}</div><div class="result-stars">${rank.stars}</div></div>`;
  $("#certificate-btn").disabled = false;
  if (isRecord) launchConfetti();
  renderAll();
}
function renderAll() {
  trend(cleanAttempts());
  $("#certificate-btn").disabled = !bestAttempt();
  const best = bestAttempt();
  const current = currentAttempt();
  $("#display-name").textContent = (state.playerName || "PLAYER").toUpperCase();
  $("#best-score").textContent = best ? `${best.ms} ms` : "--";
  $("#best-rank").textContent = best
    ? `${best.rank} ${best.stars}`
    : "No score yet";
  $("#last-score").textContent = current ? `${current.ms} ms` : "--";
  $("#last-rank").textContent = current ? current.rank : "Ready when you are";
  $("#rank-stars").textContent = best ? best.stars : "☆☆☆☆☆";
  $("#rank-label").textContent = best ? best.rank : "UNRANKED";
  $("#attempt-count").textContent =
    `${state.attempts.length} attempt${state.attempts.length === 1 ? "" : "s"}`;
  $("#sound-toggle").innerHTML =
    `${state.soundEnabled ? "🔊" : "🔇"} <span>Sound: ${state.soundEnabled ? "ON" : "OFF"}</span>`;
  $("#sound-toggle").setAttribute("aria-pressed", String(state.soundEnabled));
  const latest = cleanAttempts().slice(0, 5);
  $("#recent-list").innerHTML = latest.length
    ? latest
        .map(
          (item) =>
            `<div class="attempt-chip"><strong>${item.ms} ms</strong><span>${item.rank} ${item.stars}</span></div>`,
        )
        .join("")
    : '<div class="empty-attempts">No attempts yet. Click the arena to begin.</div>';
  $("#history-summary").innerHTML = best
    ? `<strong>${escapeHtml(state.playerName || "Player")}’s best:</strong> ${best.ms} ms — ${best.rank} ${best.stars}`
    : "Play your first round to create a personal record.";
  $("#history-list").innerHTML = cleanAttempts().length
    ? cleanAttempts()
        .map(
          (item) =>
            `<div class="history-item"><strong>${item.ms} ms</strong><span>${item.rank} ${item.stars}</span><span>${escapeHtml(item.date)}</span></div>`,
        )
        .join("")
    : '<div class="history-empty">No clean attempts recorded yet.</div>';
}
function escapeHtml(value) {
  const d = document.createElement("div");
  d.textContent = value;
  return d.innerHTML;
}
function openHistory() {
  interrupt();
  appShell.inert = true;
  $("#history-close").focus();
  $("#history-panel").classList.add("open");
  $("#panel-overlay").classList.add("visible");
  $("#history-toggle").setAttribute("aria-expanded", "true");
}
function closeHistory() {
  appShell.inert = false;
  $("#history-toggle").focus();
  $("#history-panel").classList.remove("open");
  $("#panel-overlay").classList.remove("visible");
  $("#history-toggle").setAttribute("aria-expanded", "false");
}
function openCertificateChooser() {
  interrupt();
  appShell.inert = true;
  const best = bestAttempt();
  const current = currentAttempt();
  if (!best && !current) return;
  const options = [];
  if (best)
    options.push({
      key: "best",
      label: "Best Result",
      result: best,
      extra: "Your fastest saved clean attempt",
    });
  if (current && (!best || current.id !== best.id))
    options.push({
      key: "current",
      label: "Current Result",
      result: current,
      extra: "Your most recent completed attempt",
    });
  const box = $("#certificate-options");
  box.innerHTML = options
    .map(
      (opt) =>
        `<button class="certificate-choice" type="button" data-choice="${opt.key}"><b>${opt.label} — ${opt.result.ms} ms</b><span>${opt.result.rank} ${opt.result.stars} · ${opt.extra}</span></button>`,
    )
    .join("");
  box.querySelectorAll("[data-choice]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const option = options.find((o) => o.key === btn.dataset.choice);
      closeCertificateChooser();
      downloadCertificate(option.result);
    }),
  );
  $("#certificate-modal").classList.add("open");
  $("#certificate-modal").setAttribute("aria-hidden", "false");
}
function closeCertificateChooser() {
  appShell.inert = false;
  $("#certificate-btn").focus();
  $("#certificate-modal").classList.remove("open");
  $("#certificate-modal").setAttribute("aria-hidden", "true");
}
function drawStar(c, x, y, r, fill) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.restore();
}
function roundedRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function downloadCertificate(result) {
  if (!result) return;
  const canvas = document.createElement("canvas");
  canvas.width = 1800;
  canvas.height = 1200;
  const c = canvas.getContext("2d");
  if(!c) {
    resultArea.textContent="Canvas unavailable. Your result is still saved.";
    return;
  }
  const rank = rankFor(result.ms);
  const g = c.createLinearGradient(0, 0, 1800, 1200);
  g.addColorStop(0, "#020e06");
  g.addColorStop(0.5, "#0b3317");
  g.addColorStop(1, "#020b05");
  c.fillStyle = g;
  c.fillRect(0, 0, 1800, 1200);
  for (let i = 0; i < 170; i++) {
    c.fillStyle = `rgba(110,255,145,${Math.random() * 0.07})`;
    c.fillRect(Math.random() * 1800, Math.random() * 1200, 2, 2);
  }
  c.strokeStyle = "#d9b95a";
  c.lineWidth = 18;
  c.strokeRect(48, 48, 1704, 1104);
  c.strokeStyle = "rgba(255,230,137,.78)";
  c.lineWidth = 3;
  c.strokeRect(76, 76, 1648, 1048);
  c.strokeStyle = "rgba(56,244,101,.55)";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(160, 190);
  c.lineTo(1640, 190);
  c.moveTo(160, 1010);
  c.lineTo(1640, 1010);
  c.stroke();
  c.textAlign = "center";
  c.fillStyle = "#e8c96d";
  c.font = "900 88px Georgia";
  c.fillText("CERTIFICATE", 900, 255);
  c.font = "700 32px Georgia";
  c.fillText("OF REFLEX ACHIEVEMENT", 900, 305);
  c.fillStyle = "#f1ecd8";
  c.font = "500 30px Georgia";
  c.fillText("THIS CERTIFIES THAT", 900, 410);
  c.fillStyle = "#75ff6c";
  c.font = "italic 900 102px Georgia";
  c.fillText(state.playerName || "Player", 900, 525);
  c.fillStyle = "#f1ecd8";
  c.font = "500 30px Georgia";
  c.fillText("HAS ACHIEVED A REACTION TIME OF", 900, 610);
  c.fillStyle = "#bcff39";
  c.font = "900 124px Arial";
  c.fillText(`${result.ms} ms`, 900, 750);
  roundedRect(c, 640, 792, 520, 130, 20);
  c.fillStyle = "rgba(1,22,8,.82)";
  c.fill();
  c.strokeStyle = "#d9b95a";
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = "#e8c96d";
  c.font = "800 34px Arial";
  c.fillText(`${rank.icon}  ${rank.label}`, 900, 842);
  c.fillStyle = "#f4ff70";
  c.font = "42px Arial";
  c.fillText(rank.stars, 900, 890);
  drawStar(c, 250, 900, 46, "#d9b95a");
  c.fillStyle = "#f1ecd8";
  c.font = "26px Arial";
  c.fillText(`Recorded: ${result.date}`, 900, 996);
  c.font = "700 28px Arial";
  c.fillStyle = "#e8c96d";
  c.fillText("Reflex Rush by Xavier", 900, 1060);
  c.fillStyle = "#98ffc1";
  c.font = "22px Arial";
  c.fillText(LIVE_URL, 900, 1100);
  const a = document.createElement("a");
  a.download = `reflex-rush-certificate-${(state.playerName || "player").replace(/[^a-z0-9_-]/gi, "_")}-${result.ms}ms.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
}

$("#enter-game").addEventListener("click", () => {
  const name = playerNameInput.value.trim();
  if (!name) {
    playerNameInput.focus();
    playerNameInput.placeholder = "Please enter a name first";
    return;
  }
  state.playerName = name;
  persist();
  nameScreen.classList.add("hidden");
  appShell.hidden = false;
  renderAll();
});
$("#change-name").addEventListener("click", () => {
  interrupt();
  appShell.hidden = true;
  playerNameInput.value = state.playerName;
  nameScreen.classList.remove("hidden");
  playerNameInput.focus();
});
$("#history-toggle").addEventListener("click", openHistory);
$("#history-close").addEventListener("click", closeHistory);
$("#panel-overlay").addEventListener("click", closeHistory);
$("#sound-toggle").addEventListener("click", () => {
  interrupt();
  state.soundEnabled = !state.soundEnabled;
  persist();
  if (state.soundEnabled) {
    initAudio();
    tone(660, 0.08, 0.06, "sine", 850);
  }
  renderAll();
});
$("#clear-history").addEventListener("click", () => {
  if (confirm("Clear all saved reaction attempts on this device?")) {
    state.attempts = [];
    state.lastResult = null;
    setZone("idle");
    resultArea.textContent = "Your reaction time will appear here.";
    persist();
    $("#certificate-btn").disabled = true;
    renderAll();
  }
});
$("#play-again").addEventListener("click", startRound);
$("#certificate-btn").addEventListener("click", openCertificateChooser);
$("#certificate-close").addEventListener("click", closeCertificateChooser);
$("#certificate-cancel").addEventListener("click", closeCertificateChooser);
$("#certificate-modal").addEventListener("click", (e) => {
  if (e.target.id === "certificate-modal") closeCertificateChooser();
});
window.addEventListener("resize", () =>
  ctx?.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height),
);
playerNameInput.value = state.playerName;
makeParticles();
renderAll();
if (state.playerName) {
  nameScreen.classList.add("hidden");
  appShell.hidden = false;
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("service-worker.js").catch(() => {});

playerNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#enter-game").click();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if ($("#history-panel").classList.contains("open")) closeHistory();
    else if ($("#certificate-modal").classList.contains("open"))
      closeCertificateChooser();
    else interrupt();
  }
});
for (const [id, focus] of [
  ["history-panel", "history-close"],
  ["certificate-modal", "certificate-close"],
]) {
  const panel = $("#" + id);
  new MutationObserver(() => {
    const opened = panel.classList.contains("open");
    $(".console-actions").inert = opened;
    if (opened) $("#" + focus).focus();
    else if (id === "history-panel") $("#history-toggle").focus();
  }).observe(panel, { attributes: true, attributeFilter: ["class"] });
  panel.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const buttons = panel.querySelectorAll("button:not(:disabled)"),
      first = buttons[0],
      last = buttons[buttons.length - 1];
    if (e.shiftKey && e.target === first) {
      e.preventDefault();
      last.focus();
    }
    if (!e.shiftKey && e.target === last) {
      e.preventDefault();
      first.focus();
    }
  });
}
document.addEventListener("focusin", (e) => {
  if (e.target !== zone && ["waiting", "go"].includes(state.phase)) interrupt();
});
