// Clip the lantern to the first wall along each ray using grid traversal.
function illuminate(c, map, x, y, t, detail) {
  c.save();
  c.beginPath();
  const count = [64,64,88,144,144][detail];
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count + 0.00001,
      u = Math.cos(a),
      v = Math.sin(a),
      sx = Math.sign(u),
      sy = Math.sign(v);
    let col = Math.floor(x),
      row = Math.floor(y),
      r = 0;
    while (r < 3.6) {
      const dx = (col + (u > 0) - x) / u,
        dy = (row + (v > 0) - y) / v;
      r = Math.min(dx, dy);
      if (
        map.edges[row * map.n + col][
          dx < dy ? (u > 0 ? 1 : 3) : v > 0 ? 2 : 0
        ] < 0
      )
        break;
      if (dx < dy) col += sx;
      else row += sy;
    }
    c.lineTo(x + u * (r + 0.06), y + v * (r + 0.06));
  }
  c.clip();
  const light = c.createRadialGradient(
    x,
    y,
    0,
    x,
    y,
    3.3 + 0.08 * Math.sin(t * 4),
  );
  light.addColorStop(0, "#ffe6a4ed");
  light.addColorStop(0.22, "#ffa53575");
  light.addColorStop(1, "#ffa53300");
  c.fillStyle = light;
  c.fillRect(x - 4, y - 4, 8, 8);
  c.restore();
}
