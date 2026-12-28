function rushMetrics(state, wpm) {
  let samples, total, clean;
  function sample(now, force = false) {
    const sec = (now - state.startAt) / 1000;
    if (!force && sec - (samples.at(-1)?.[0] ?? 0) < 1) return;
    samples.push([sec, wpm(now)]);
    if (samples.length > 900) samples = samples.filter((_, i) => i % 2 === 0);
  }
  return {
    reset() {
      samples = [];
      total = clean = state.expired = 0;
    },
    word(now, perfect) {
      total += now - state.wordStartedAt;
      if (perfect) clean++;
    },
    sample,
    report(now) {
      sample(now, true);
      const sec = (now - state.startAt) / 1000;
      document.getElementById("analysis").textContent =
        `${sec.toFixed(1)}s active · ${clean} clean words · ${state.correctInputs}/${state.attempts} letters correct · ${state.attempts - state.correctInputs} mistakes · ${state.expired} expired` +
        (state.completedWords
          ? ` · ${(total / state.completedWords / 1000).toFixed(2)}s per word`
          : "");
      const canvas = document.getElementById("history"),
        c = GameUI.optionalCanvas(canvas);
      const peak = Math.max(...samples.map((p) => p[1]));
      document.getElementById("peak").textContent = `Sample peak ${peak} WPM`;
      if (!c) {
        canvas.hidden = true;
        return;
      }
      c.clearRect(0, 0, 600, 76);
      c.strokeStyle = "#54eaff";
      c.lineWidth = 3;
      c.beginPath();
      const max = Math.max(1, peak);
      for (const [time, speed] of samples)
        c.lineTo((time / sec) * 600, 72 - (speed / max) * 68);
      c.stroke();
    },
  };
}
