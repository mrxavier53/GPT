function rushAudio(state) {
  function ensureAudio() {
    if (state.muted || state.audioUnavailable) return null;
    let AudioContext;
    try {
      AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        state.audioUnavailable = true;
        return null;
      }
      if (!state.audio) state.audio = new AudioContext();
    } catch (_) {
      state.audioUnavailable = true;
      return null;
    }
    if (state.audio.state === "suspended") state.audio.resume().catch(() => {});
    return state.audio;
  }

  function tone(
    frequency,
    duration,
    volume,
    type = "sine",
    delay = 0,
    endFrequency = null,
  ) {
    const audio = ensureAudio();
    if (!audio || state.muted) return;
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency)
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(1, endFrequency),
        start + duration,
      );
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume),
      start + 0.012,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    state.audioNodes.add(oscillator);
    oscillator.addEventListener(
      "ended",
      () => state.audioNodes.delete(oscillator),
      { once: true },
    );
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function playSound(kind) {
    if (state.muted || !state.audio) return;
    if (kind === "start") {
      tone(180, 0.14, 0.055, "sawtooth", 0, 360);
      tone(520, 0.17, 0.04, "square", 0.12, 740);
    } else if (kind === "key") {
      const pitch = 520 + Math.min(12, state.correctInputs % 13) * 21;
      tone(pitch, 0.048, 0.022, "triangle", 0, pitch * 1.13);
    } else if (kind === "wrong") {
      tone(150, 0.1, 0.045, "sawtooth", 0, 85);
    } else if (kind === "word") {
      tone(520, 0.07, 0.035, "triangle", 0, 710);
    } else if (kind === "combo") {
      tone(620, 0.08, 0.04, "triangle");
      tone(930, 0.11, 0.035, "sine", 0.06);
    } else if (kind === "life") {
      tone(210, 0.24, 0.06, "sawtooth", 0, 65);
    } else if (kind === "end") {
      tone(430, 0.12, 0.045, "triangle");
      tone(320, 0.22, 0.04, "triangle", 0.1);
    } else if (kind === "record") {
      tone(520, 0.12, 0.05, "triangle");
      tone(780, 0.14, 0.05, "triangle", 0.1);
      tone(1040, 0.24, 0.045, "sine", 0.2);
    }
  }

  function musicPulse() {
    if (!state.running || state.muted || document.hidden) return;
    const bass = [82.41, 82.41, 98, 73.42];
    const lead = [329.63, 392, 440, 392, 523.25, 440, 392, 329.63];
    const step = state.musicStep;
    tone(bass[Math.floor(step / 4) % bass.length], 0.18, 0.018, "sawtooth");
    if (step % 2 === 0)
      tone(lead[step % lead.length], 0.11, 0.012, "square", 0.03);
    if (step % 4 === 2) tone(1100, 0.025, 0.007, "square", 0.01, 700);
    state.musicStep = (step + 1) % 16;
  }

  function startMusic() {
    stopMusic();
    if (
      !document.querySelector("#music").checked ||
      state.muted ||
      !state.running ||
      document.hidden
    )
      return;
    ensureAudio();
    musicPulse();
    state.musicTimer = window.setInterval(musicPulse, 220);
  }

  function stopMusic() {
    if (state.musicTimer) {
      window.clearInterval(state.musicTimer);
      state.musicTimer = 0;
    }
  }

  function stopAudio(suspend) {
    stopMusic();
    state.audioNodes.forEach((node) => {
      try {
        node.stop();
      } catch (_) {
        // Nodes that already ended can safely be ignored.
      }
    });
    state.audioNodes.clear();
    if (suspend && state.audio && state.audio.state === "running")
      state.audio.suspend().catch(() => {});
  }

  return { ensureAudio, startMusic, playSound, stopAudio };
}
