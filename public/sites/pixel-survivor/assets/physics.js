// Earliest intersection on the swept segment, including an initial overlap.
export function impact(p, dx, dy, enemies) {
  let time = Infinity,
    enemy;
  const a = dx * dx + dy * dy;
  for (const target of enemies) {
    if (target.dead) continue;
    const r = p.radius + target.radius,
      x = p.x - target.x,
      y = p.y - target.y;
    if (Math.abs(x) > r + Math.abs(dx) || Math.abs(y) > r + Math.abs(dy))
      continue;
    const c = x * x + y * y - r * r,
      b = x * dx + y * dy,
      d = b * b - a * c;
    if (c > 0 && (d < 0 || !a || b >= 0)) continue;
    const t = c <= 0 ? 0 : (-b - Math.sqrt(d)) / a;
    if (t <= 1 && t < time) {
      time = t;
      enemy = target;
    }
  }
  return enemy ? { enemy, time } : null;
}
