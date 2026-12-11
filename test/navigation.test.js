import assert from 'node:assert/strict';
import test from 'node:test';
import { walkPath } from '../slice/navigation.js';

test('tap movement routes around furniture and rejects blocked targets', () => {
  const canWalk = (x, z) => Math.abs(x) < 3 && Math.abs(z) < 3 && (Math.abs(x) > 0.7 || Math.abs(z) > 0.8);
  const path = walkPath([-2, 0], [2, 0], canWalk);
  assert(path.length > 1);
  let last = [-2, 0];
  for (const next of path) {
    for (let i = 1; i <= 100; i++) {
      const position = next.map((point, axis) => last[axis] + (point - last[axis]) * i / 100);
      assert(canWalk(...position));
    }
    last = next;
  }
  assert.deepEqual(last, [2, 0]);
  assert.deepEqual(walkPath([-2, 0], [0, 0], canWalk), []);
});
