// Self-check of the world's shape: npm run check
import assert from "node:assert/strict";
import { EDGE, LANTERNS, POND, STONES, WATER, height, keepOut } from "./src/world.js";

for (let x = -120; x <= 120; x += 3) for (let z = -120; z <= 120; z += 3) assert.ok(Number.isFinite(height(x, z)));
assert.ok(height(POND.x, POND.z) < WATER - 0.5, "the pond has no water");
for (let a = 0; a < 6.3; a += 0.1) {
  const x = POND.x + (POND.r + 2) * Math.cos(a), z = POND.z + (POND.r + 2) * Math.sin(a);
  assert.ok(height(x, z) > WATER + 0.2, "the shore is under water");
  const [px, pz] = keepOut(POND.x + 3 * Math.cos(a), POND.z + 3 * Math.sin(a));
  assert.ok(Math.hypot(px - POND.x, pz - POND.z) > POND.r, "a walker can get into the pond");
}
assert.deepEqual(keepOut(POND.x, POND.z).map(Number.isFinite), [true, true]);
assert.ok(Math.hypot(...keepOut(500, 300)) <= EDGE + 1e-9, "a walker can leave the world");
for (const { x, z } of [...STONES, ...LANTERNS]) assert.ok(height(x, z) > WATER && Math.hypot(x, z) < EDGE, "something stands in water");
assert.equal(STONES.length, 3);
console.log("ok");
