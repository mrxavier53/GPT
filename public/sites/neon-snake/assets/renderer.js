function signalRenderer(ctx) {
  const arena = neonArena(ctx),
    tau = 2 * Math.PI;
  let time = 0,
    last = 0,
    heading = 0,
    burst = null,
    ended = null;
  const cell = (v) => v * 30 + 15;
  const delta = (v) => (v > 12 ? v - 24 : v < -12 ? v + 24 : v);
  function circle(x, y, r, color, width = 0) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function pickup(food, gain) {
    burst = { x: cell(food.x), y: cell(food.y), gain, at: time };
  }
  function finish(point, won) {
    ended = { x: cell(point.x), y: cell(point.y), at: time, won };
  }
  function reset() {
    burst = ended = null;
    heading = 0;
    last = performance.now();
  }
  function draw({
    snake,
    previous,
    food,
    mode,
    timer,
    progress,
    direction,
    grid,
    effects,
    motion,
    preview = false,
  }) {
    const now = performance.now(),
      ms = now - last;
    last = now;
    const dt = motion ? Math.min(0.05, ms / 1000) : 0;
    time += dt;
    GameUI.graphics.sample(now);
    const fx = effects !== "Minimal" && motion && !GameUI.graphics.still;
    const detail = fx && GameUI.graphics.levels.light>=2;
    const head = snake[0],
      tail = snake.at(-1),
      old = previous.at(-1);
    const hx =
      cell(head.x) - delta(head.x - previous[0].x) * 30 * (1 - progress);
    const hy =
      cell(head.y) - delta(head.y - previous[0].y) * 30 * (1 - progress);
    const tx = cell(tail.x) + delta(old.x - tail.x) * 30 * (1 - progress);
    const ty = cell(tail.y) + delta(old.y - tail.y) * 30 * (1 - progress);
    arena(
      grid,
      mode,
      fx ? time : 0,
      (hx + 720) % 720,
      (hy + 720) % 720,
      timer,
      snake.length,
      fx ? [6,12,24,46,46][GameUI.graphics.levels.background] : 0,
    );
    const age = burst ? time - burst.at : Infinity;
    if (food && !ended?.won) {
      const size = fx ? Math.min(1, age * 8 + 0.32) : 1;
      ctx.save();
      ctx.translate(cell(food.x), cell(food.y));
      ctx.scale(size, size);
      if (detail) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ff2095";
      }
      circle(0, 0, 8, "#ff399d");
      circle(-1, -1, 4, "#fff0f9");
      ctx.shadowBlur = 0;
      ctx.rotate(fx ? time * 2 : 0);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(tau / 3);
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, 1.34);
        ctx.strokeStyle = "#ff9ad6";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (detail) circle(13, 0, 1.4, "#fff");
      }
      ctx.restore();
    }
    // Only the ends slide. Each bend is anchored to the traversed cell center.
    // Split at every portal so even a long, repeatedly wrapped body stays local.
    const path = new Path2D();
    let x = hx,
      y = hy;
    path.moveTo(x, y);
    for (let i = 1; i < snake.length; i++) {
      const a = snake[i],
        b = snake[i + 1];
      const ax = cell(a.x),
        ay = cell(a.y);
      if (Math.abs(ax - x) > 360 || Math.abs(ay - y) > 360) {
        const sx = Math.abs(ax - x) > 360 ? Math.sign(ax - x) * 720 : 0,
          sy = Math.abs(ay - y) > 360 ? Math.sign(ay - y) * 720 : 0;
        path.lineTo(ax - sx, ay - sy);
        x += sx;
        y += sy;
        path.moveTo(x, y);
      }
      const bx = b ? ax + 30 * delta(b.x - a.x) : tx,
        by = b ? ay + 30 * delta(b.y - a.y) : ty;
      const r = Math.min(
        10,
        Math.hypot(ax - x, ay - y) / 2,
        Math.hypot(bx - ax, by - ay) / 2,
      );
      path.arcTo(ax, ay, bx, by, r);
      x = ax;
      y = ay;
    }
    path.lineTo(tx, ty);
    if (Math.abs(old.x - tail.x) > 1 || Math.abs(old.y - tail.y) > 1) {
      const sx =
        cell(old.x) - cell(tail.x) > 360
          ? 720
          : cell(old.x) - cell(tail.x) < -360
            ? -720
            : 0;
      const sy =
        cell(old.y) - cell(tail.y) > 360
          ? 720
          : cell(old.y) - cell(tail.y) < -360
            ? -720
            : 0;
      path.moveTo(x + sx, y + sy);
      path.lineTo(tx + sx, ty + sy);
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function stroke(color, w) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
    const death = ended ? time - ended.at : 0;
    if (ended && fx) ctx.globalAlpha = Math.max(0.32, 1 - death * 1.3);
    if (detail) stroke("#16ffff1c", 28);
    stroke("#086581", 23);
    stroke("#2ce6ea", 19);
    stroke("#80ffff", 12);
    stroke("#13b7d0", 6);
    ctx.setLineDash([6, 24]);
    ctx.lineDashOffset = fx ? -time * 55 : 0;
    stroke("#eeffff", 3);
    ctx.setLineDash([]);
    if (age < 1 && fx) {
      ctx.setLineDash([40, 25000]);
      ctx.lineDashOffset = -age * snake.length * 30;
      stroke("#fff3fc", 12);
      ctx.setLineDash([]);
    }
    ctx.restore();
    // A tapered tip follows the final straight section; it never extends into a free cell.
    const before = snake.at(-2);
    const tailAngle = Math.atan2(
      delta(tail.y - before.y),
      delta(tail.x - before.x),
    );
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tailAngle);
    ctx.fillStyle = "#15c6db";
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.quadraticCurveTo(5, -9, 14, 0);
    ctx.quadraticCurveTo(5, 9, -4, 9);
    ctx.fill();
    ctx.restore();
    const target = Math.atan2(direction.y, direction.x);
    heading +=
      Math.atan2(Math.sin(target - heading), Math.cos(target - heading)) *
      (motion ? 1 - Math.exp(-45 * dt) : 1);
    function drawHead(a, b) {
      ctx.save();
      ctx.translate(a, b);
      ctx.rotate(heading);
      if (fx && age < 0.22) {
        const s = Math.sin((age / 0.22) * Math.PI) * 0.09;
        ctx.scale(1 + s, 1 - s);
      }
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.quadraticCurveTo(13, -16, 14, 0);
      ctx.quadraticCurveTo(13, 16, -12, 10);
      ctx.closePath();
      ctx.fillStyle = "#eaffff";
      ctx.fill();
      for (const sign of [-1, 1]) {
        circle(4, sign * 5, 3.6, "#071632");
        circle(5, sign * 5, 1.4, "#1eefff");
      }
      ctx.restore();
    }
    drawHead(hx, hy);
    if (
      Math.abs(head.x - previous[0].x) > 1 ||
      Math.abs(head.y - previous[0].y) > 1
    )
      drawHead(
        hx +
          (head.x - previous[0].x > 1
            ? -720
            : head.x - previous[0].x < -1
              ? 720
              : 0),
        hy +
          (head.y - previous[0].y > 1
            ? -720
            : head.y - previous[0].y < -1
              ? 720
              : 0),
      );
    if (fx && age < 0.45) {
      const { x, y, gain } = burst;
      ctx.save();
      ctx.globalAlpha = 1 - age / 0.45;
      if (age < 0.12) circle(x, y, 9 * (1 - age / 0.12), "#ffccf2");
      circle(x, y, 12 + age * 105, "#ff93dc", 2);
      if (detail)
        for (let i = 0; i < 14; i++) {
          const r = age * (86 + i * 6);
          circle(
            x + Math.cos(i * 2.4) * r,
            y + Math.sin(i * 2.4) * r,
            2,
            "#ffade4",
          );
        }
      if (effects === "Full") {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 21px monospace";
        ctx.fillText(
          "+" + gain,
          Math.min(x, 645),
          Math.max(24, y - 17 - age * 75),
        );
      }
      ctx.restore();
    }
    if (ended) {
      const color = ended.won ? "#fffeb0" : "#ff427c";
      circle(ended.x, ended.y, 14, color, 4);
      if (fx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - death / 0.65);
        circle(ended.x, ended.y, 15 + death * 330, color, 4);
        ctx.restore();
      }
    }
  }
  // A closed, orthogonal demo route uses exactly the gameplay renderer.
  const route = [];
  let a = 4,
    b = 5;
  for (const [x, y] of [
    [19, 5],
    [19, 11],
    [11, 11],
    [11, 17],
    [19, 17],
    [19, 20],
    [4, 20],
    [4, 5],
  ]) {
    while (a !== x || b !== y) {
      route.push({ x: a, y: b });
      a += Math.sign(x - a);
      b += Math.sign(y - b);
    }
  }
  let demoIndex = -1;
  function demo(options) {
    const step = (options.motion ? time * 5 : 0) + 30,
      index = Math.floor(step);
    const at = (i) => route[(i + route.length) % route.length];
    if (index !== demoIndex && index % 10 === 0 && demoIndex >= 0)
      pickup(at(index), 20);
    demoIndex = index;
    const snake = Array.from({ length: 25 }, (_, i) => at(index - i)),
      previous = snake.map((_, i) => at(index - i - 1));
    draw({
      ...options,
      snake,
      previous,
      food: at(index + 10 - (index % 10)),
      progress: step % 1,
      direction: { x: snake[0].x - snake[1].x, y: snake[0].y - snake[1].y },
      preview: true,
    });
  }
  return { draw, demo, reset, finish, pickup };
}
