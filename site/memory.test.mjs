import { test } from "node:test";
import assert from "node:assert/strict";
import { learn, patterns, count, corrupt } from "./public/memory.mjs";
const net = learn(patterns);
test("the original memories are stable and correct a single flipped bit", () => {
  for (const { bits } of patterns) {
    assert.equal(net.flip(bits.slice()), -1);
    for (let i = 0; i < count; i++) {
      const copy = bits.slice();
      copy[i] *= -1;
      assert.equal(net.flip(copy), i);
      assert.deepEqual(copy, bits);
    }
  }
});
test("noise changes exactly the requested number of bits", () => {
  for (const n of [0, 20, 42, 60]) {
    const x = patterns[0].bits;
    const y = corrupt(x, n);
    assert.equal(y.filter((v, i) => v !== x[i]).length, Math.round((count * n) / 100));
  }
});
test("energy strictly decreases at every flip until stable", () => {
  const x = Array.from({ length: count }, (_, i) => (i % 3 ? 1 : -1));
  let prev = net.energy(x);
  let changes = 0;
  while (net.flip(x) >= 0) {
    assert(net.energy(x) < prev);
    prev = net.energy(x);
    changes++;
  }
  assert(changes > 0);
});
