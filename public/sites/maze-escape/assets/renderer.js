function observatory(canvas, map) {
  const c = canvas.getContext("2d"),
    { edges, n, point, path } = map,
    size = canvas.width;
  function layer() {
    const el = document.createElement("canvas");
    el.width = el.height = size;
    const ctx = GameUI.requireCanvas(el);
    if(!ctx) return null;
    ctx.scale(size / n, size / n);
    return ctx;
  }
  const floor = layer(),
    walls = layer();
  if(!floor || !walls) return ()=>{};
  const line = (ctx, x, y, u, v, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  };
  function wall(x, y, u, v) {
    walls.lineCap = "square";
    for (const [offset, width, color] of [
      [0.12, 0.31, "#03090bb0"],
      [0.09, 0.2, "#152127"],
      [0, 0.21, "#53676a"],
      [-0.04, 0.135, "#849393"],
      [-0.09, 0.023, "#b0b59e"],
    ])
      line(walls, x, y + offset, u, v + offset, width, color);
    const dx = u - x,
      dy = v - y;
    for (let k = 0; k < 24; k++) {
      const f = GameUI.randomFX(),
        a = x + dx * f + dy * (GameUI.randomFX() - 0.5) * 0.14,
        b = y + dy * f + dx * (GameUI.randomFX() - 0.5) * 0.14 - 0.04;
      walls.fillStyle = k % 2 ? "#28201735" : "#fff9da30";
      walls.fillRect(a, b, 0.02, 0.022);
    }
    const split = 0.28 + GameUI.randomFX() * 0.46;
    line(
      walls,
      x + dx * split - 0.07 * dy,
      y + dy * split - 0.1 * dx,
      x + dx * split + 0.07 * dy,
      y + dy * split + 0.04 * dx,
      0.014,
      "#20313585",
    );
  }
  edges.forEach((e, i) => {
    const x = i % n,
      y = Math.floor(i / n);
    floor.fillStyle = `hsl(193 30% ${11 + GameUI.randomFX() * 6}%)`;
    floor.fillRect(x, y, 1, 1);
    floor.strokeStyle = "#080f1544";
    floor.lineWidth = 0.03;
    floor.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92);
    for (let k = 0; k < 54; k++) {
      floor.fillStyle = k % 2 ? "#fff3bc10" : "#02050833";
      floor.fillRect(x + GameUI.randomFX(), y + GameUI.randomFX(), 0.04, 0.018);
    }
    if (e[0] < 0) wall(x, y, x + 1, y);
    if (e[3] < 0) wall(x, y, x, y + 1);
    if (x === n - 1) wall(n, y, n, y + 1);
    if (y === n - 1) wall(x, n, x + 1, n);
    if (e[0] < 0 && e[3] < 0) {
      walls.fillStyle = "#815e35";
      walls.fillRect(x - 0.12, y - 0.14, 0.24, 0.24);
      walls.fillStyle = "#d0aa6a";
      walls.fillRect(x - 0.09, y - 0.13, 0.18, 0.18);
      walls.fillStyle = "#553c24";
      walls.fillRect(x - 0.03, y - 0.07, 0.06, 0.06);
    }
  });
  function ring(x, y, r, color, width = 0.04, end = 6.284) {
    c.beginPath();
    c.arc(x, y, r, 0, end);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  let scale = 1,
    previous = 0;
  return (player, ms, memory, zoom, ping, won, still, detail, trail) => {
    const target = zoom && !won && ping <= 0 ? 1.8 : 1;
    const mix =
      still || ms <= previous ? 1 : 1 - Math.exp(-(ms - previous) / 105);
    scale += (target - scale) * mix;
    previous = ms;
    const [x, y, lean] = player.pose(ms, still),
      t = still || GameUI.graphics.still ? 0 : ms / 1000,
      s = scale;
    c.setTransform((size * s) / n, 0, 0, (size * s) / n, 0, 0);
    const pan = (a) => Math.min(0, Math.max(n / s - n, n / s / 2 - a));
    c.translate(pan(x), pan(y));
    c.drawImage(floor.canvas, 0, 0, n, n);
    if (trail && !memory)
      for (const cell of player.visited) {
        const [a, b] = point(cell);
        c.fillStyle = "#57cebd80";
        c.fillRect(a - 0.048, b - 0.048, 0.096, 0.096);
      }
    c.globalAlpha = memory && !won ? 0.105 : 1;
    c.drawImage(walls.canvas, 0, 0, n, n);
    c.globalAlpha = 1;
    illuminate(c, map, x, y, t, detail);
    if (won) {
      c.beginPath();
      for (const i of path.slice(0, Math.ceil(path.length * won)))
        c.lineTo(...point(i));
      c.lineWidth = 0.085;
      c.strokeStyle = "#94ffe1";
      c.stroke();
    }
    const end = n - 0.5;
    const gate = c.createRadialGradient(end, end, 0.08, end, end, 1.35);
    gate.addColorStop(0, "#40ffd9a3");
    gate.addColorStop(1, "#40ffd900");
    c.fillStyle = gate;
    c.fillRect(end - 1.4, end - 1.4, 2.8, 2.8);
    ring(end, end, 0.41, "#dbb070", 0.035);
    c.save();
    c.translate(end, end);
    c.rotate(t * 0.7 + won * 5);
    for (let i = 0; i < 4; i++) {
      ring(0, 0, 0.34, "#60ffe0", 0.065, 1.18);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = "#c5fff4";
    c.fillRect(-0.13, -0.13, 0.26, 0.26);
    c.restore();
    if (ping > 0)
      ring(end, end, still ? 0.45 : 0.38 + (ping % 700) / 460, "#53ffdb", 0.09);
    if (!GameUI.graphics.still)
      for (let i = 0; i < [8,14,32,65,65][GameUI.graphics.levels.effects]; i++) {
        c.fillStyle = `rgba(255,232,174,${0.43 + 0.3 * Math.sin(t + i)})`;
        c.fillRect(
          (i * 3.76 + 0.13 * Math.sin(i + t)) % n,
          n - ((i * 7.13 + t * 0.18) % n),
          0.035,
          0.035,
        );
      }
    c.save();
    c.translate(x, y + 0.024 * Math.sin(4 * t));
    c.rotate(lean);
    c.fillStyle = "#352419";
    c.fillRect(-0.19, -0.23, 0.38, 0.48);
    ring(0, -0.23, 0.11, "#ffdb8e");
    ring(0, 0, 0.32, "#ffe6a4", 0.025);
    c.fillStyle = "#ffbe45";
    c.fillRect(-0.15, -0.16, 0.3, 0.33);
    c.fillStyle = "#ffffda";
    c.fillRect(-0.09, -0.14, 0.18, 0.28);
    line(c, -0.22, -0.215, 0.22, -0.215, 0.07, "#ad7236");
    line(c, -0.2, 0.21, 0.2, 0.21, 0.055, "#ffdc77");
    c.restore();
  };
}
