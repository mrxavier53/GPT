// Absolute targets prevent drift. A stalled frame extends the active phase
// instead of replacing a signal before the player has had a chance to see it.
function signalClock() {
  let frame,
    pausedAt,
    due,
    position,
    lit,
    steps,
    period,
    duration,
    show,
    finish;
  function tick() {
    const now = performance.now();
    if (now >= due) {
      if (!lit && position === steps.length) {
        frame = null;
        finish();
        return;
      }
      lit = !lit;
      show(steps[position], lit);
      if (!lit) position++;
      const span = lit ? duration : period - duration;
      due = Math.max(due + span, now + span * 0.81);
    }
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    pausedAt = null;
    if (lit) show(steps[position], false);
    lit = false;
  }
  return {
    stop,
    start(seq, interval, onTime, signal, done) {
      stop();
      steps = seq;
      period = interval;
      duration = onTime;
      show = signal;
      finish = done;
      position = 0;
      due = performance.now() + 520;
      frame = requestAnimationFrame(tick);
    },
    pause() {
      if (frame != null) {
        pausedAt = performance.now();
        cancelAnimationFrame(frame);
      }
    },
    resume() {
      if (pausedAt != null) {
        due += performance.now() - pausedAt;
        pausedAt = null;
        frame = requestAnimationFrame(tick);
      }
    },
  };
}
