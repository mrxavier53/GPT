export function visuals({ $, confettiCanvas, ctx, motionOff }) {
  let frameId;
  function reset() {
    cancelAnimationFrame(frameId);
    ctx?.clearRect(0, 0, innerWidth, innerHeight);
  }
  function trend(attempts) {
    const a = attempts.map((x) => x.ms),
      sorted = [...a].sort((x, y) => x - y),
      n = a.length;
    const avg = (b) => Math.round(b.reduce((s, x) => s + x, 0) / b.length);
    $("#averages").textContent = n
      ? `Mean ${avg(a)} · Median ${(sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2} · Latest ${Math.min(5, n)} avg ${avg(a.slice(0, 5))}`
      : "Complete a trial to start your timeline.";
    const p = a
      .reverse()
      .map(
        (x, i) =>
          `${5 + (490 * i) / Math.max(1, n - 1)},${66 - (60 * (x - sorted[0])) / Math.max(1, sorted[n - 1] - sorted[0])}`,
      );
    $("#trend").innerHTML =
      `<polyline fill="none" stroke="#6bff95" stroke-width="2" points="${p.join(" ")}"/>` +
      p
        .map(
          (q) =>
            `<circle cx="${q.split(",")[0]}" cy="${q.split(",")[1]}" r="4" fill="#bdff42"/>`,
        )
        .join("");
  }
  function makeParticles() {
    const box = $("#particles");
    box.replaceChildren();
    if(GameUI.graphics.still) return;
    for (let i = 0; i < [10,16,30,42,42][GameUI.graphics.levels.particles]; i++) {
      const el = document.createElement("i");
      el.className = "particle";
      el.style.left = `${GameUI.randomFX() * 100}%`;
      el.style.animationDuration = `${8 + GameUI.randomFX() * 13}s`;
      el.style.animationDelay = `${-GameUI.randomFX() * 18}s`;
      el.style.opacity = `${0.22 + GameUI.randomFX() * 0.7}`;
      box.appendChild(el);
    }
  }
  GameUI.graphics.onChange(b=>{
    if(["profile","particles","motion"].includes(b)) makeParticles();
    if(GameUI.graphics.still) reset();
  });
  function launchConfetti() {
    reset();
    if (!ctx || GameUI.graphics.still || motionOff() || $("#celebration").value === "Minimal") return;
    const ratio = LabsPerformance.scale(innerWidth,innerHeight,[.65,.85,1,1.5,2][GameUI.graphics.levels.resolution]);
    GameUI.canvasSize(confettiCanvas,innerWidth,innerHeight,ratio);
    confettiCanvas.style.width = `${innerWidth}px`;
    confettiCanvas.style.height = `${innerHeight}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const colors = ["#38f465", "#bcff39", "#f4ff70", "#8affc0", "#ffffff"];
    const bits = Array.from({ length: [28,55,90,150,150][GameUI.graphics.levels.particles] }, () => ({
      x: innerWidth / 2,
      y: innerHeight / 2,
      vx: (GameUI.randomFX() - 0.5) * 16,
      vy: -4 - GameUI.randomFX() * 12,
      size: 4 + GameUI.randomFX() * 6,
      color: colors[Math.floor(GameUI.randomFX() * colors.length)],
      rot: GameUI.randomFX() * Math.PI,
    }));
    const start=performance.now();
    function animate(now=start) {
      const frame=Math.max(0,(now-start)*.06);
      GameUI.graphics.burst(now,now===start);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits.forEach((b) => {
        ctx.save();
        ctx.translate(b.x+b.vx*(1-.992**frame)/.008, b.y+b.vy*frame+.14*frame*(frame-1));
        ctx.rotate(b.rot+.15*frame);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.65);
        ctx.restore();
      });
      if (frame < 100) frameId = requestAnimationFrame(animate);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
    animate();
  }

  return { makeParticles, launchConfetti, trend, reset };
}
