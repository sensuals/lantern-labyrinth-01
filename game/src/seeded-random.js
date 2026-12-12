// Seeded randomness: one mulberry32 stream per maze so every run, test and
// screenshot with the same seed produces the identical labyrinth.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function levelSeed(runSeed, levelIndex) {
  return (runSeed ^ Math.imul(levelIndex + 1, 0x9e3779b9)) >>> 0;
}

export function shuffled(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
