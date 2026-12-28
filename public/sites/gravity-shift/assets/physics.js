// All distances are in the original 960 x 540 flight coordinates.
const flightPhysics = (() => {
  const dt = 1 / 120,
    gravity = 1980,
    brake = 7600,
    terminal = 1140;
  function advance(p, seconds = dt) {
    p.oldY = p.y;
    const opposing = p.vy * p.g < 0;
    p.vy =
      p.g *
      Math.min(terminal, p.vy * p.g + (opposing ? brake : gravity) * seconds);
    p.y += p.vy * seconds;
    if (p.y <= 20 || p.y >= 490) {
      const impact = Math.abs(p.vy);
      p.y = Math.min(490, Math.max(20, p.y));
      p.vy = 0;
      return impact > 40 ? impact / terminal : 0;
    }
    return 0;
  }
  // Conservative travel bound: brake from terminal speed, then cross the full shaft.
  const probe = { y: 490, g: -1, vy: 0 };
  let ticks = 0;
  while (probe.y > 20) {
    advance(probe);
    ticks++;
  }
  const crossing = terminal / brake + (ticks + 2) * dt;
  function gap(speed, width, level) {
    // Leave time for an orb or shield and at least one full energy recharge per flip.
    return (
      width + 30 + speed * (crossing + Math.max(0.19, 0.39 - level * 0.04))
    );
  }
  // Swept box in the barrier's moving frame. Intersect entry/exit times on both axes.
  function contact(p, o, dx) {
    const dy = p.y - p.oldY;
    const enterX = (o.x + dx - p.x - p.w) / dx,
      exitX = (o.x + dx + o.w - p.x) / dx;
    if (!dy)
      return p.y < o.y + o.h && p.y + p.h > o.y && enterX < 1 && exitX > 0;
    const a = (o.y - p.oldY - p.h) / dy,
      b = (o.y + o.h - p.oldY) / dy;
    return (
      Math.max(0, enterX, Math.min(a, b)) < Math.min(1, exitX, Math.max(a, b))
    );
  }
  return { advance, gap, contact, crossing };
})();
