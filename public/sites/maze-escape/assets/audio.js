function relicSound(kind) {
  if (
    !document.querySelector("#sound").checked ||
    !window.AudioContext ||
    document.hidden
  )
    return;
  const ctx = (relicSound.ctx ??= new AudioContext());
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime;
  const [f, end, len, amp] = {
    hit: [145, 44, 0.13, 0.06],
    step: [480, 212, 0.065, 0.018],
    ping: [680, 1080, 0.44, 0.055],
    win: [230, 920, 0.86, 0.085],
  }[kind];
  o.type = kind === "hit" ? "triangle" : "sine";
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(end, t + len);
  g.gain.setValueAtTime(amp, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(t + len);
}
