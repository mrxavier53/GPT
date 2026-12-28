export function feedback(state) {
  let pending = [];
  const later = (fn, t) => pending.push(setTimeout(fn, t));
  function silence() {
    pending.forEach(clearTimeout);
    pending = [];
  }
  function initAudio() {
    if (
      !(window.AudioContext || window.webkitAudioContext) ||
      !state.soundEnabled
    )
      return null;
    if (!state.audio)
      state.audio = new (window.AudioContext || window.webkitAudioContext)();
    if (state.audio.state === "suspended") state.audio.resume().catch(() => {});
    return state.audio;
  }
  function tone(freq, duration, volume = 0.07, type = "sine", slide = null) {
    const audio = initAudio();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide)
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(slide, 1),
        now + duration,
      );
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.00001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
  function sound(kind) {
    silence();
    if (!state.soundEnabled) return;
    if (kind === "start") tone(280, 0.09, 0.055, "square", 360);
    if (kind === "go") {
      tone(620, 0.12, 0.08, "sine", 850);
      later(() => tone(880, 0.13, 0.065, "sine", 1080), 70);
    }
    if (kind === "false") tone(120, 0.22, 0.1, "sawtooth", 68);
    if (kind === "result") {
      tone(560, 0.09, 0.06, "triangle", 720);
      later(() => tone(760, 0.15, 0.06, "triangle", 1000), 70);
    }
    if (kind === "record") {
      tone(620, 0.11, 0.08, "sine", 860);
      later(() => tone(880, 0.13, 0.08, "sine", 1150), 95);
      later(() => tone(1110, 0.2, 0.08, "sine", 1380), 195);
    }
  }

  return { sound, initAudio, tone, silence };
}
