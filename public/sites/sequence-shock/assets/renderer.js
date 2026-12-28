function consoleLights(state) {
  const $ = (id) => document.getElementById(id),
    canvas = $("world"),
    c = GameUI.optionalCanvas(canvas),
    media = matchMedia("(prefers-reduced-motion: reduce)");
  let time = 0,
    frame,
    last = 0,
    impact = 0,
    error = false;
  function draw(now) {
    if (!c || document.hidden || state.paused) return;
    const still = GameUI.graphics.still || $("motion").value === "Reduced",
      ms = now - last,
      dt = still ? 0 : Math.min(0.05, ms / 1000);
    if(!still) GameUI.graphics.sample(now);
    last = now;
    time += dt;
    impact *= Math.exp(-5 * dt);
    const w = innerWidth, h = innerHeight,
      count = [10,14,28,48,48][GameUI.graphics.levels.background];
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.55);
    for (let side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const x = w * (0.16 + (i / count) * 0.36),
          y =
            (0.14 +
              0.09 * Math.sin(time * 0.74 + i * 0.25) +
              0.09 * Math.cos(i * 0.53 - time) +
              impact * 0.14) *
            h;
        c.beginPath();
        c.moveTo(side * x, -h);
        c.lineTo(side * x, -y);
        c.lineTo(side * (x + 25), 25 - y);
        c.lineTo(side * (x + 25), h);
        c.lineWidth = 1;
        c.strokeStyle = "#a898e120";
        c.stroke();
        c.fillStyle =
          error && impact > 0.25
            ? "#ff5241"
            : `rgba(183,151,255,${0.18 + impact * 0.24})`;
        c.fillRect(side * x - 1, -y, 3, 5);
      }
    }
    c.restore();
    if (!still) frame = requestAnimationFrame(draw);
  }
  function wake() {
    cancelAnimationFrame(frame);
    if(!c || document.hidden) return;
    const scale=LabsPerformance.scale(innerWidth,innerHeight,[.6,.8,1,1,1.5][GameUI.graphics.levels.resolution]);
    GameUI.canvasSize(canvas,innerWidth,innerHeight,scale);
    c.setTransform(scale,0,0,scale,0,0);
    frame = requestAnimationFrame(draw);
  }
  new MutationObserver(wake).observe(document.querySelector(".pause-modal"), {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  for (const [target, event] of [
    [window, "resize"],
    [media, "change"],
    [$("motion"), "change"],
    [document, "visibilitychange"],
  ])
    target.addEventListener(event, wake);
  GameUI.graphics.onChange(b=>{if(b==="resolution" || b==="profile") requestAnimationFrame(wake);});
  wake();
  return {
    hit(i, wrong = false) {
      if (
        $("feedback").value === "Quiet" ||
        media.matches ||
        $("motion").value === "Reduced"
      )
        return;
      if (state.turn === "player") {
        const face = document.querySelector(`[data-tile="${i}"] span`);
        face.getAnimations().forEach((a) => a.cancel());
        face.animate(
          [
            { scale: 1 },
            { scale: 0.93, offset: 0.23 },
            { scale: 1.025, offset: 0.75 },
            { scale: 1 },
          ],
          145,
        );
      }
      impact = 0.8;
      error = wrong;
    },
    record(id = "best-stat") {
      if (!media.matches && $("motion").value !== "Reduced")
        $(id).animate([{ color: "#ffd890", scale: 1.25 }, { scale: 1 }], 450);
    },
  };
}
