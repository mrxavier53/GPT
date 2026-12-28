export function engine(state, motionOff) {
  const surfaces = [...document.querySelectorAll(".engine")];
  let id = 0,
    last = 0,
    charge = 0;
  function repaint() {
    if (!id && !document.hidden) id = requestAnimationFrame(draw);
  }
  function draw(now) {
    id = 0;
    if (
      state.paused ||
      document.hidden ||
      !["game", "menu"].includes(state.screen)
    )
      return;
    GameUI.graphics.sample(now);
    const {light,rate}=GameUI.graphics.levels;
    const low = light<2;
    const still = motionOff() || GameUI.graphics.still,
      dt = Math.max(0, Math.min(80, now - last));
    if (!still && dt < [47,40,28,12,12][rate]) {
      repaint();
      return;
    }
    last = now;
    const c = GameUI.optionalCanvas(surfaces[Number(state.screen === "game")]),
      t = still ? 0 : now / 1000;
    if(!c) return;
    const goal = state.screen === "menu" ? 0 : state.completed;
    charge = still
      ? goal
      : charge + (goal - charge) * (1 - Math.exp(-dt * 0.006));
    const failed = state.screen === "game" && !state.running;
    const tint =
      failed || (state.running && !state.transitioning && state.timeLeft <= 6)
        ? "#ff647e"
        : charge > 6
          ? "#35ffd2"
          : "#60eaff";
    c.setTransform(1, 0, 0, 1, 270, 270);
    c.clearRect(-270, -270, 540, 540);
    const glow = c.createRadialGradient(0, 0, 15, 0, 0, 268);
    glow.addColorStop(0, tint + "a0");
    glow.addColorStop(1, tint + "00");
    c.fillStyle = glow;
    c.fillRect(-270, -270, 540, 540);
    function arc(r, a, b, color, w) {
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
    for (let j = 0; j < 3; j++) {
      c.save();
      const r = 235 - 42 * j;
      c.rotate(
        j * 0.47 +
          charge * 0.18 +
          (failed && !still ? Math.sin(t * 35) * 0.1 : 0),
      );
      c.scale(
        1,
        1 -
          (0.18 + 0.14 * j) *
            Math.abs(Math.sin(t * 0.65 + j)) *
            (1 - charge / 8),
      );
      c.rotate((j % 2 ? -1 : 1) * t * (1 - charge / 8) * (0.15 + 0.11 * j));
      arc(r, 0, 7, "#020b12", 34);
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        const on = i < goal;
        arc(r, 0.018, 0.762, i % 2 ? "#304b58" : "#526574", 25);
        arc(r + 11, 0.018, 0.762, "#a6bbc5", 2);
        arc(r - 9, 0.018, 0.762, "#12202c", 6);
        arc(r, 0.12, 0.66, on ? tint : "#091a22", 6);
        arc(r, 0.05, 0.08, "#ffd25e", 7);
        if (!low)
          for (let k = 0; k < 9; k++)
            arc(
              r - 17,
              0.14 + k * 0.06,
              0.15 + k * 0.06,
              "#91c4d2",
              k % 4 ? 4 : 10,
            );
      }
      c.restore();
    }
    c.translate(0, Math.sin(t * 1.9) * 7);
    if (!low) {
      c.shadowColor = tint;
      c.shadowBlur = 18;
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + t * 0.55,
        x = 80 * Math.cos(angle),
        y = 28 * Math.sin(angle),
        next = angle + Math.PI / 4;
      if (Math.sin(angle + 0.39) < 0) continue;
      for (const sign of [-1, 1]) {
        c.save();
        c.translate(x * (8 - charge) * 0.022, sign * (8 - charge) * 1.6);
        if (failed && !still) c.translate(x * 0.58, sign * 31);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(80 * Math.cos(next), 28 * Math.sin(next));
        c.lineTo(0, sign * 106);
        c.closePath();
        c.fillStyle = sign === 1 ? "#12667e" : x < 0 ? "#d4ffff" : tint;
        c.fill();
        c.strokeStyle = "#e0ffff";
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    }
    c.shadowBlur = 0;
    if (!still) repaint();
  }
  document.addEventListener("visibilitychange", repaint);
  GameUI.graphics.onChange(b=>{if(b==="profile") repaint();});
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
    "change",
    repaint,
  );
  repaint();
  return repaint;
}
