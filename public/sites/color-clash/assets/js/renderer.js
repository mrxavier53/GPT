function inkStudio() {
  const back = document.querySelector("#ink"),
    front = document.querySelector("#splashes");
  const ctx = GameUI.optionalCanvas(back),
    paint = GameUI.optionalCanvas(front),
    media = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = document.querySelector("#motion");
  const reduced = () => media.matches || motion.value === "Reduced";
  const gfx=GameUI.graphics;
  if(!ctx || !paint){
    const sync=()=>document.documentElement.classList.toggle("ink-paused",reduced()||gfx.still);
    sync();
    motion.addEventListener("change",sync);
    gfx.onChange(sync);
    return {reduced,answer(){},round(){sync();},hold(v){if(v)document.documentElement.classList.add("ink-paused");else sync();}};
  }
  const colors = ["#ff507c", "#7046fa", "#20e4bd", "#ffcb3f"];
  const pools = colors.map((c, i) => ({
    color: c,
    channels: rgb(c),
    target: rgb(c),
    phase: i * 1.9,
    velocity: 0,
    offset: 0,
  }));
  let t = 0,
    last = 0,
    frame,
    w,
    h,
    energy = 0,
    tempo = 1,
    paused = false,
    scale = 1;
  const drops = [],
    tau = 2 * Math.PI;
  const surface = liquidSurface(document.querySelector("#liquid"), wake);
  let wave = [0, 0, 10], drawingInk=false;
  function resize() {
    w = innerWidth;
    h = innerHeight;
    scale=LabsPerformance.scale(w,h,[.6,.7,.85,1.75,1.75][gfx.levels.resolution]);
    for (const c of [back, front]) {
      GameUI.canvasSize(c,w,h,scale);
      c.getContext("2d").setTransform(scale,0,0,scale,0,0);
    }
    wake();
  }
  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  // Screen-printed contours share a deforming outline, with independent spring response.
  function reservoir(pool, i, dt, detail) {
    const { phase, color } = pool;
    ctx.save();
    ctx.translate(i % 2 ? w : 0, i > 1 ? h : 0);
    ctx.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
    const radius = Math.min(w * 0.41, h * 0.54) * (1 + pool.offset);
    ctx.translate(-radius * 0.19, radius * 0.14);
    const path = new Path2D();
    for (let k = 0; k <= 96; k++) {
      const a = (tau * k) / 96,
        r =
          radius *
          (1 +
            0.13 * Math.sin(a * 3 + t + phase) +
            0.09 * Math.cos(a * 5 - t * 0.7) +
            0.04 * Math.sin(a * 9 + phase + t));
      path.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r);
    }
    path.closePath();
    const layers = detail ? [1.16, 1.04, 1, 0.78, 0.6, 0.48] : [1, 0.78, 0.5];
    for (const size of layers) {
      ctx.save();
      ctx.scale(size, size);
      ctx.globalAlpha = size > 1 ? 0.25 : size === 1 ? 0.85 : 0.48;
      if (size > 1) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke(path);
      } else {
        const g = ctx.createRadialGradient(
          radius * 0.43,
          radius * 0.22,
          0,
          0,
          0,
          radius,
        );
        g.addColorStop(0, "#fffbeb");
        g.addColorStop(0.15, color);
        g.addColorStop(0.84, "#231343");
        g.addColorStop(1, color);
        ctx.fillStyle =
          size === 1 ? g : size > 0.7 ? "#10072b" : colors[(i + 1) % 4];
        ctx.fill(path);
      }
      ctx.restore();
    }
    if (detail)
      for (let j = 0; j < 32; j++) {
        const a = j * 2.4 + t * 0.09,
          r = radius * (1.18 + 0.16 * Math.sin(t + j));
        dot(ctx, Math.cos(a) * r, Math.sin(a) * r, 2 + (j % 6), color);
      }
    ctx.restore();
  }
  function loop(now) {
    if (document.hidden) return;
    const ms = Math.max(0, now - last);
    last = now;
    const still = paused || reduced() || gfx.still,
      dt = still ? 0 : Math.min(0.045, ms / 1000);
    if(!still) gfx.sample(now);
    const detail = gfx.levels.background>=2;
    t += dt * (tempo + energy);
    energy *= Math.exp(-3 * dt);
    if(drawingInk) ctx.clearRect(0, 0, w, h);
    if(drops.length || still) paint.clearRect(0, 0, w, h);
    pressure(pools, dt);
    wave[2] += dt;
    drawingInk = !surface(
        !reduced() && gfx.levels.shader>=2,
        t,
        pools,
        wave,
        w,
        h,
        [480,540,720,1440,1440][gfx.levels.shader],
      );
    if(drawingInk) {
      pools.forEach((p, i) => reservoir(p, i, dt, detail));
      if (wave[2] < 1 && !reduced()) {
        ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - wave[2])})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w * wave[0], h * wave[1], wave[2] * w * 0.8, 0, tau);
        ctx.stroke();
      }
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      if (d.age > d.life || reduced()) {
        drops.splice(i, 1);
        continue;
      }
      const progress = d.age / d.life;
      if (d.target) {
        const f = 1 - (1 - progress) ** 2;
        dot(
          paint,
          d.x + (d.target.x - d.x) * f + Math.sin(progress * Math.PI) * d.u,
          d.y + (d.target.y - d.y) * f,
          2 + 5 * Math.sin(progress * Math.PI),
          d.color,
        );
      } else {
        d.v += 600 * dt;
        d.u *= Math.exp(-2 * dt);
        d.x += d.u * dt;
        d.y += d.v * dt;
        dot(paint, d.x, d.y, (1 - progress) * d.r, d.color);
      }
    }
    if (!still) frame = requestAnimationFrame(loop);
  }
  function wake() {
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  function center(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function answer(button, word, color, correct) {
    if (reduced() || gfx.still) return;
    const source = center(button || word),
      target = center(word);
    energy = correct ? 1.6 : 0.4;
    const pool = pools[(source.x > w / 2 ? 1 : 0) + (source.y > h / 2 ? 2 : 0)];
    pool.velocity = correct ? 3 : -2;
    pool.target = rgb(correct ? color : "#ff507c");
    wave = [source.x / w, source.y / h, 0];
    const count=(correct ? [9,15,24,36,36] : [4,7,12,16,16])[gfx.levels.particles];
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      drops.push({
        ...source,
        age: 0,
        life: 0.28 + (i % 8) * 0.035,
        color,
        r: 3 + (i % 8),
        u: Math.sin(angle) * 250,
        v: Math.cos(angle) * 170 - 120,
        target: correct && i % 3 === 0 ? target : null,
      });
    }
  }
  for (const event of ["resize", "pageshow"]) addEventListener(event, resize);
  document.addEventListener("visibilitychange", wake);
  gfx.onChange(b=>{if(b==="profile" || b==="resolution") requestAnimationFrame(resize);});
  media.addEventListener("change", wake);
  motion.addEventListener("change", wake);
  resize();
  return {
    answer,
    reduced,
    hold(value) {
      paused = value;
      wake();
    },
    round(n, streak) {
      tempo = 0.28 + 0.036 * n + 0.045 * streak;
      drops.length = 0;
      paint.clearRect(0,0,w,h);
      wake();
    },
  };
}
