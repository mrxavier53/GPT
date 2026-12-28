// Cells store open edges in clockwise order, starting at north.
function labyrinth(n) {
  const edges = Array.from({ length: n * n }, () => Array(4).fill(-1)),
    stack = [0],
    parent = [-1];
  while (stack.length) {
    const i = stack.at(-1),
      x = i % n,
      adj = [i - n, x < n - 1 ? i + 1 : -1, i + n, x ? i - 1 : -1];
    const free = adj
      .map((j, d) =>
        j >= 0 && j < edges.length && parent[j] === undefined ? d : -1,
      )
      .filter((d) => d >= 0);
    if (!free.length) {
      stack.pop();
      continue;
    }
    const d = free[Math.floor(Math.random() * free.length)],
      j = adj[d];
    edges[i][d] = j;
    edges[j][(d + 2) % 4] = i;
    parent[j] = i;
    stack.push(j);
  }
  if (parent.includes(undefined) || parent.length !== n * n)
    throw Error("Disconnected maze");
  const path = [];
  for (let i = n * n - 1; i !== -1; i = parent[i]) path.push(i);
  return {
    n,
    edges,
    path: path.reverse(),
    point: (i) => [(i % n) + 0.5, Math.floor(i / n) + 0.5],
  };
}
