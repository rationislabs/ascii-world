// The shape of the world: plain functions, no Three.js, so check.js can test them in Node.

export const POND = { x: 0, z: -16, r: 11 };
export const WATER = -0.35; // height of the pond surface
export const EDGE = 68; // you can walk this far from the middle

// From Musashi's Dokkodo (1645); see the README
export const STONES = [
  { x: -15, z: -4, text: "I do not turn from the way of the ages." },
  { x: 17, z: -27, text: "On no road do I grieve at parting." },
  { x: -6, z: -33, text: "I never leave the way of strategy." },
];

export const LANTERNS = [0.4, 1.45, 2.5, 3.6, 4.6, 5.6].map((a) => ({
  x: POND.x + (POND.r + 2.6) * Math.cos(a),
  z: POND.z + (POND.r + 2.6) * Math.sin(a),
}));

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function height(x, z) {
  const hills = 1.4 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) + 0.6 * Math.sin(x * 0.11 + z * 0.07)
    + 0.25 * Math.sin(x * 0.31 - z * 0.23);
  const d = Math.hypot(x - POND.x, z - POND.z);
  const land = 0.25 + 0.004 * d * d ** 0.5 + hills * smooth(POND.r, POND.r + 30, d);
  return land + (-1.6 - land) * (1 - smooth(POND.r - 3, POND.r + 1.5, d)); // the pond is a bowl
}

// keeps a walker out of the water and inside the world
export function keepOut(x, z) {
  let dx = x - POND.x, dz = z - POND.z, d = Math.hypot(dx, dz);
  const shore = POND.r + 0.8;
  if (d < shore) {
    if (d < 1e-6) [dx, dz, d] = [1, 0, 1];
    x = POND.x + (dx / d) * shore;
    z = POND.z + (dz / d) * shore;
  }
  const r = Math.hypot(x, z);
  if (r > EDGE) [x, z] = [(x / r) * EDGE, (z / r) * EDGE];
  return [x, z];
}

// a small seeded random generator, so the world is the same every time
export function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
