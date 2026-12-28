function lantern(map, react) {
  let cell = 0,
    move = null,
    queue = [],
    bump = null;
  const route = [0],
    visited = new Set(route);
  function go(dir, t) {
    if (move) {
      if (queue.length < 2) queue.push(dir);
      return;
    }
    const next = map.edges[cell][dir];
    if (next === -1) {
      bump = { dir, t };
      queue.length = 0;
      react("hit");
      return;
    }
    bump = null;
    move = { next, t };
    react("step");
  }
  function advance(t, held) {
    while (move && t >= move.t + 112) {
      const arrival = move.t + 112;
      cell = move.next;
      move = null;
      route.push(cell);
      visited.add(cell);
      if (cell === map.edges.length - 1) return arrival;
      const d = queue.shift() ?? held;
      if (d != null) go(d, Math.max(arrival, t - 112));
    }
  }
  function pose(t, still) {
    const [x, y] = map.point(cell);
    if (move) {
      const [u, v] = map.point(move.next),
        a = Math.max(0, Math.min(1, (t - move.t) / 112)),
        k = still ? 0 : a * a * (3 - 2 * a);
      return [
        x + (u - x) * k,
        y + (v - y) * k,
        still ? 0 : (u - x) * Math.sin(a * Math.PI) * 0.25,
      ];
    }
    const f =
      bump && !still ? Math.sin(Math.min(1, (t - bump.t) / 170) * Math.PI) : 0;
    return f
      ? [
          x + 0.09 * f * Math.sin((bump.dir * Math.PI) / 2),
          y - 0.09 * f * Math.cos((bump.dir * Math.PI) / 2),
          f * 0.22,
        ]
      : [x, y, 0];
  }
  return {
    go,
    advance,
    pose,
    route,
    visited,
    clear() {
      queue = [];
    },
  };
}
