const cell = 0.25;
const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function walkPath(start, goal, canWalk) {
  const [gx, gz] = goal;
  if (!canWalk(gx, gz)) return [];
  const clear = (from, to) => {
    const size = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / (cell * 0.5));
    for (let i = 1; i <= size; i++) {
      if (!canWalk(from[0] + (to[0] - from[0]) * i / size, from[1] + (to[1] - from[1]) * i / size)) return false;
    }
    return true;
  };
  if (clear(start, goal)) return [goal];
  const [sx, sz] = start;
  const origin = [0, 0, null];
  const queue = [origin];
  const visited = new Set(['0,0']);
  const toWorld = node => [sx + node[0] * cell, sz + node[1] * cell];

  for (let i = 0; i < queue.length && i < 2500; i++) {
    const node = queue[i];
    const world = toWorld(node);
    if (Math.hypot(world[0] - gx, world[1] - gz) < cell * 1.6 && clear(world, goal)) {
      const path = [goal];
      for (let cursor = node; cursor[2]; cursor = cursor[2]) path.unshift(toWorld(cursor));
      const compact = [];
      let from = start;
      for (let index = 0; index < path.length;) {
        let far = index;
        while (far + 1 < path.length && clear(from, path[far + 1])) far++;
        from = path[far];
        compact.push(from);
        index = far + 1;
      }
      return compact;
    }
    for (const [dx, dz] of neighbors) {
      const next = [node[0] + dx, node[1] + dz, node];
      const key = `${next[0]},${next[1]}`;
      if (visited.has(key) || !clear(world, toWorld(next))) continue;
      visited.add(key);
      queue.push(next);
    }
  }
  return [];
}
