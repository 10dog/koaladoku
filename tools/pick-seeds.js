/* Offline helper: picks LEVEL_SEEDS so difficulty ramps cleanly. Prints an array to paste into js/engine.js. */
'use strict';
const E = require('../js/engine.js');
const POOL = 1500;
const seeds = [];
for (const n of [4, 5, 6, 7, 8, 9]) {
  const count = E.LEVEL_SIZES.filter((s) => s === n).length;
  const seen = new Set(), pool = [];
  for (let seed = n * 10000; seed < n * 10000 + POOL; seed++) {
    const p = E.generate(n, seed);
    const sizes = Array(n).fill(0);
    p.regions.forEach((g) => sizes[g]++);
    const min = Math.min(...sizes), key = p.regions.join();
    if (seen.has(key)) continue;
    seen.add(key);
    if (n === 4 && (min > 2 || p.hardest > 2)) continue;    // onboarding: tiny starter region, easy steps only
    if (n >= 7 && min < 2) continue;                        // no freebies later on
    if (n >= 6 && Math.max(...sizes) > n * 2.6) continue;   // no single blob swallowing the board
    pool.push({ seed, score: p.score, hardest: p.hardest, min });
  }
  pool.sort((a, b) => a.score - b.score || a.seed - b.seed);
  for (let i = 0; i < count; i++) {
    // from the easy end of the pool up to its 90th percentile
    const at = Math.round((0.08 + (0.82 * i) / (count - 1)) * (pool.length - 1));
    seeds.push(pool[at].seed);
    console.error(`${n}x${n}`, pool[at], `pool ${pool.length}`);
  }
}
console.log(seeds.join(', '));
