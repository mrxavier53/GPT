function transit(state, reduced) {
  const canvas = document.getElementById("world"),
    c = GameUI.optionalCanvas(canvas),
    feedback = document.getElementById("feedback");
  let frame,
    last = 0,
    travel = 0,
    speed = 0.14,
    boost = 0,
    shock = 0,
    tint = 0,
    goal = 0;
  function resize() {
    if(!c) return;
    const scale=LabsPerformance.scale(innerWidth,innerHeight,[.5,.6,1,1.5,1.5][GameUI.graphics.levels.resolution]);
    GameUI.canvasSize(canvas,innerWidth,innerHeight,scale);
    c.setTransform(scale,0,0,scale,0,0);
    wake();
  }
  function draw(now) {
    if (!c || document.hidden) return;
    const frozen = GameUI.graphics.still || reduced() || state.pausedAt,
      ms = Math.max(0, now - last),
      dt = frozen ? 0 : Math.min(0.06, ms / 1000);
    last = now;
    if(!frozen) GameUI.graphics.sample(now);
    const detail = GameUI.graphics.levels.background >= 2;
    const w = innerWidth,
      h = innerHeight;
    speed +=
      ((state.running
        ? 0.24 + Math.min(1.6, state.combo * 0.055 + boost)
        : 0.13) -
        speed) *
      (1 - Math.exp(-5 * dt));
    travel += speed * dt;
    boost *= Math.exp(-2.7 * dt);
    shock *= Math.exp(-6 * dt);
    tint += (goal - tint) * (1 - Math.exp(-2 * dt));
    c.save();
    c.translate(w * 0.5, h * 0.48);
    const size = Math.max(w * 0.56, h * 0.61),
      hue = 192 + tint;
    const sky = c.createRadialGradient(0, 0, 0, 0, 0, size);
    sky.addColorStop(0, `hsl(${hue} 76% 28%)`);
    sky.addColorStop(0.37, "#091833");
    sky.addColorStop(1, "#03070e");
    c.fillStyle = sky;
    c.fillRect(-w, -h, w * 2, h * 2);
    const shape = [
      [-0.6, -0.62],
      [0.6, -0.62],
      [1, -0.27],
      [1, 0.27],
      [0.6, 0.62],
      [-0.6, 0.62],
      [-1, 0.27],
      [-1, -0.27],
    ];
    function rail(x, y, width, color) {
      c.beginPath();
      c.moveTo(x * 8, y * 8);
      c.lineTo(x * size * 3, y * size * 3);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    for (let side of [-1, 1]) {
      for (const [x, y] of shape) rail(x, y * side, 1, "#4873af66");
      for (let j = 0; j < 7; j++)
        rail(
          side * (0.24 + j * 0.12),
          1,
          j === 2 ? 3 : 1,
          j === 2 ? "#2acfe8" : "#35609e",
        );
      rail(side, 0.12, 5, "#204fb7");
      rail(side, 0.14, 1.5, "#92e6ff");
    }
    const count = [12,16,23,30,30][GameUI.graphics.levels.background];
    for (let i = count; i >= 1; i--) {
      const z = (i - ((travel * 5) % 1)) / count,
        r = (size * 0.12) / (z + 0.024);
      c.beginPath();
      for (const [x, y] of shape) c.lineTo(r * x, r * y);
      c.closePath();
      c.strokeStyle = "#070f20";
      c.lineWidth = r * 0.047;
      c.stroke();
      c.strokeStyle = `hsla(${hue} 82% 61% / ${0.12 + 0.27 * (1 - z)})`;
      c.lineWidth = 1 + r * 0.002;
      c.stroke();
      for (const side of [-1, 1]) {
        c.fillStyle =
          shock > 0.2
            ? "#ff647d"
            : `hsl(${hue} 92% ${55 + 20 * Math.min(1, boost)}%)`;
        c.fillRect(side * r * 0.98 - r * 0.01, -r * 0.22, r * 0.02, r * 0.18);
        c.fillRect(
          side * r * 0.51 - r * 0.06,
          -r * 0.62,
          r * 0.12,
          Math.max(1, r * 0.012),
        );
        if (detail) {
          c.fillStyle = "#417cf9";
          c.fillRect(side * r * 0.65, r * 0.55, r * 0.015, r * 0.035);
        }
      }
    }
    c.restore();
    if (!frozen) frame = requestAnimationFrame(draw);
  }
  function wake() {
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  addEventListener("resize", resize);
  GameUI.graphics.onChange(b=>{if(b==="resolution" || b==="profile") requestAnimationFrame(resize);});
  document.addEventListener("visibilitychange", wake);
  document.getElementById("motion").addEventListener("change", wake);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
    "change",
    wake,
  );
  new MutationObserver(wake).observe(document.getElementById("rest"), {
    attributes: true,
    attributeFilter: ["open"],
  });
  resize();
  return {
    tier(level) {
      goal = { easy: 0, medium: 25, hard: 57 }[level];
    },
    hit(n) {
      if (feedback.value === "Quiet" || reduced()) return;
      if (n < 0) {
        boost = 0;
        shock = 1;
      } else boost = Math.min(2, boost + n * 0.25);
    },
  };
}
