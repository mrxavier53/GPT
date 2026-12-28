function shockAudio(state) {
  function audioContext() {
    if (state.audioContext) return state.audioContext;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    try {
      state.audioContext = new AudioContext();
      return state.audioContext;
    } catch (error) {
      return null;
    }
  }

  function resumeAudio() {
    const context = state.audioContext;
    if (context?.state === "suspended") context.resume().catch(() => {});
  }

  function playTone(frequency, duration = 0.16, volume = 0.055, type = "sine") {
    if (!state.soundEnabled || state.paused || state.screen !== "game") return;
    const context = audioContext();
    if (!context) return;
    resumeAudio();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(
      volume * 0.64,
      now + duration * 0.43,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    state.activeTones.add(oscillator);
    oscillator.addEventListener(
      "ended",
      () => state.activeTones.delete(oscillator),
      { once: true },
    );
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function stopTones() {
    state.activeTones.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch (error) {
        /* Already stopped. */
      }
    });
    state.activeTones.clear();
  }

  function startMusic() {
    if (
      !state.musicEnabled ||
      state.screen !== "game" ||
      state.paused ||
      state.musicNodes
    )
      return;
    const context = audioContext();
    if (!context) return;
    resumeAudio();
    const master = context.createGain();
    const filter = context.createBiquadFilter();
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    const oscillators = [55, 82.41, 110].map((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = index === 1 ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index === 2 ? 7 : -4;
      gain.gain.value = index === 0 ? 0.48 : 0.25;
      oscillator.connect(gain);
      gain.connect(filter);
      oscillator.start();
      return oscillator;
    });
    filter.type = "lowpass";
    filter.frequency.value = 520;
    filter.Q.value = 1.4;
    lfo.frequency.value = 0.075;
    lfoGain.gain.value = 190;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    filter.connect(master);
    master.connect(context.destination);
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.028, context.currentTime + 1.2);
    lfo.start();
    state.musicNodes = { master, filter, lfo, lfoGain, oscillators };
  }

  function stopMusic() {
    if (!state.musicNodes) return;
    const { master, filter, lfo, lfoGain, oscillators } = state.musicNodes;
    state.musicNodes = null;
    oscillators.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch (error) {
        /* Already stopped. */
      }
      oscillator.disconnect();
    });
    try {
      lfo.stop();
    } catch (error) {
      /* Already stopped. */
    }
    lfo.disconnect();
    lfoGain.disconnect();
    filter.disconnect();
    master.disconnect();
  }

  return {
    audioContext,
    resumeAudio,
    playTone,
    stopTones,
    startMusic,
    stopMusic,
  };
}
