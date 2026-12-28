function flightAudio(enabled) {
  let context, bus;
  function arm() {
    if (!enabled() || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
  }
  for (const e of ["pointerdown", "keydown"])
    document.addEventListener(e, arm, true);
  function play(f, strength = 1) {
    if (!enabled() || !context || document.hidden) return;
    const t = context.currentTime,
      heavy = f < 200,
      duration = heavy ? 0.23 : f === 900 ? 0.38 : 0.115;
    for (const ratio of [1, heavy ? 2.67 : 1.5]) {
      const o = context.createOscillator(),
        g = context.createGain();
      o.type = heavy ? "triangle" : "sine";
      o.frequency.value = f * ratio;
      o.frequency.exponentialRampToValueAtTime(
        f * ratio * (heavy ? 0.32 : f === 420 ? 1.8 : 1.16),
        t + duration,
      );
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(
        ((heavy ? 0.092 : 0.038) * strength) / ratio,
        t + 0.006,
      );
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(g).connect(bus);
      o.start();
      o.stop(t + duration);
    }
  }
  play.sync = () => {
    arm();
    if (bus) bus.gain.value = enabled() ? 1 : 0;
  };
  return play;
}
