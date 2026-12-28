function snakeAudio(enabled) {
  let context, volume;
  function arm() {
    if (!enabled() || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      volume = context.createGain();
      volume.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
  }
  for (const event of ["pointerdown", "keydown"])
    document.addEventListener(event, arm, true);
  function play(hz) {
    if (!context || document.hidden || !enabled()) return;
    const t = context.currentTime,
      duration = hz < 200 ? 0.34 : hz > 600 ? 0.16 : 0.065;
    const o = context.createOscillator(),
      g = context.createGain();
    o.type = hz < 200 ? "triangle" : "sine";
    o.frequency.value = hz;
    o.frequency.exponentialRampToValueAtTime(
      hz * (hz < 200 ? 0.21 : 1.8),
      t + duration,
    );
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(hz < 200 ? 0.11 : 0.048, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(volume);
    o.start();
    o.stop(t + duration);
  }
  play.sync = () => {
    arm();
    if (volume) volume.gain.value = enabled() ? 1 : 0;
  };
  return play;
}
