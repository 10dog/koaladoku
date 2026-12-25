/* Puzzle engine: seeded generator, uniqueness solver and human-style logic solver.
 * Pure logic with no DOM, so it runs in both the browser and Node.
 * A puzzle is { n, regions: number[n*n], solution: number[n] (column of the koala in each row) }. */
(function (root) {
  'use strict';

  // ---------- seeded random ----------
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function makeRng(seed) {
    let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  function neighbours4(n, c) {
    const r = Math.floor(c / n), k = c % n, out = [];
    if (r > 0) out.push(c - n);
    if (r < n - 1) out.push(c + n);
    if (k > 0) out.push(c - 1);
    if (k < n - 1) out.push(c + 1);
    return out;
  }

  // ---------- backtracking solver ----------
  /** Up to `limit` solutions, each an array of columns by row. */
  function solve(n, regions, limit) {
    const found = [], cols = new Array(n);
    (function place(row, colMask, regMask) {
      if (row === n) { found.push(cols.slice()); return; }
      for (let c = 0; c < n && found.length < limit; c++) {
        const reg = regions[row * n + c];
        if (colMask & (1 << c) || regMask & (1 << reg)) continue;
        if (row && Math.abs(cols[row - 1] - c) < 2) continue;
        cols[row] = c;
        place(row + 1, colMask | (1 << c), regMask | (1 << reg));
      }
    })(0, 0, 0);
    return found;
  }

  /** Is region `id` one orthogonal blob (optionally ignoring a cell)? */
  function isContiguous(n, regions, id, without = -1) {
    const cells = [];
    for (let i = 0; i < regions.length; i++) if (regions[i] === id && i !== without) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), stack = [cells[0]];
    while (stack.length) {
      for (const m of neighbours4(n, stack.pop())) {
        if (m !== without && regions[m] === id && !seen.has(m)) { seen.add(m); stack.push(m); }
      }
    }
    return seen.size === cells.length;
  }

  // ---------- logic solver ----------
  /** Precomputed geometry for a puzzle: units (rows, columns, regions) and which cells attack which. */
  function analyse(n, regions) {
    const units = [];
    for (let i = 0; i < n; i++) units.push({ kind: 'region', id: i, cells: [] });
    for (let i = 0; i < n; i++) units.push({ kind: 'row', id: i, cells: range(n).map((c) => i * n + c) });
    for (let i = 0; i < n; i++) units.push({ kind: 'col', id: i, cells: range(n).map((r) => r * n + i) });
    regions.forEach((g, i) => units[g].cells.push(i));
    const attacks = regions.map((g, a) => {
      const ra = Math.floor(a / n), ca = a % n, row = new Uint8Array(n * n);
      for (let b = 0; b < n * n; b++) {
        const rb = Math.floor(b / n), cb = b % n;
        row[b] = a !== b && (ra === rb || ca === cb || regions[b] === g ||
          (Math.abs(ra - rb) < 2 && Math.abs(ca - cb) < 2)) ? 1 : 0;
      }
      return row;
    });
    return { n, regions, units, attacks };
  }

  /** Solver state. `cand[c]` = 1 while a koala could still go in c. */
  function makeState(info, koalas = [], excluded = []) {
    const st = { cand: new Uint8Array(info.n * info.n).fill(1), koalas: [] };
    for (const c of excluded) st.cand[c] = 0;
    for (const c of koalas) placeIn(info, st, c);
    return st;
  }
  function placeIn(info, st, c) {
    st.koalas.push(c);
    st.cand[c] = 0;
    for (let b = 0; b < st.cand.length; b++) if (info.attacks[c][b]) st.cand[b] = 0;
  }
  function openUnits(info, st) {
    const out = [];
    for (const u of info.units) {
      if (u.cells.some((c) => st.koalas.includes(c))) continue;
      out.push({ kind: u.kind, id: u.id, cells: u.cells, open: u.cells.filter((c) => st.cand[c]) });
    }
    return out;
  }

  function* combos(items, k, from = 0, picked = []) {
    if (picked.length === k) { yield picked; return; }
    for (let i = from; i <= items.length - (k - picked.length); i++) {
      yield* combos(items, k, i + 1, picked.concat(items[i]));
    }
  }

  /** Next human-style deduction:
   *  { rule, action: 'place'|'x', cells, because, units, weight }, { dead: unit }, or null when stuck. */
  function nextStep(info, st) {
    const { n, regions, attacks } = info;
    const units = openUnits(info, st);
    const dead = units.find((u) => !u.open.length);
    if (dead) return { dead };

    for (const u of units) {
      if (u.open.length === 1) {
        return { rule: 'single', action: 'place', cells: u.open.slice(), because: u.cells, units: [u], weight: 1 };
      }
    }
    const xs = (rule, cells, because, us, weight) => ({ rule, action: 'x', cells, because, units: us, weight });
    const regs = units.filter((u) => u.kind === 'region');
    const rows = units.filter((u) => u.kind === 'row');
    const cols = units.filter((u) => u.kind === 'col');
    const lineOf = { row: (c) => Math.floor(c / n), col: (c) => c % n };

    // k colours squeezed into k lines, or k lines holding only k colours
    function sets(k, weight) {
      for (const lines of [rows, cols]) {
        if (!lines.length || k >= lines.length) continue;
        const idx = lineOf[lines[0].kind];
        for (const pick of combos(regs, k)) {
          const hit = new Set();
          for (const u of pick) for (const c of u.open) hit.add(idx(c));
          if (hit.size > k) continue;
          const ids = new Set(pick.map((u) => u.id));
          const ls = lines.filter((l) => hit.has(l.id));
          const out = ls.flatMap((l) => l.open).filter((c) => !ids.has(regions[c]));
          if (out.length) return xs('regionsInLines', out, pick.flatMap((u) => u.open), [...pick, ...ls], weight);
        }
        for (const pick of combos(lines, k)) {
          const hit = new Set();
          for (const u of pick) for (const c of u.open) hit.add(regions[c]);
          if (hit.size > k) continue;
          const ids = new Set(pick.map((u) => u.id));
          const rs = regs.filter((g) => hit.has(g.id));
          const out = rs.flatMap((g) => g.open).filter((c) => !ids.has(idx(c)));
          if (out.length) return xs('linesInRegions', out, pick.flatMap((u) => u.open), [...rs, ...pick], weight + 1);
        }
      }
      return null;
    }

    let step = sets(1, 2);
    if (step) return step;

    for (const u of units) { // cells that would wipe out every spot of a unit
      const out = [];
      for (let c = 0; c < n * n; c++) {
        if (st.cand[c] && !u.cells.includes(c) && u.open.every((o) => attacks[c][o])) out.push(c);
      }
      if (out.length) return xs('starves', out, u.open, [u], u.kind === 'region' ? 3 : 4);
    }
    for (let k = 2; k <= Math.min(4, n >> 1); k++) {
      step = sets(k, k * 3);
      if (step) return step;
    }
    return null;
  }

  function applyStep(info, st, step) {
    if (step.action === 'place') placeIn(info, st, step.cells[0]);
    else for (const c of step.cells) st.cand[c] = 0;
  }

  /** Solve by deduction only. ok=false means guessing would be needed. */
  function logicSolve(info) {
    const st = makeState(info);
    let score = 0, hardest = 0;
    while (st.koalas.length < info.n) {
      const step = nextStep(info, st);
      if (!step || step.dead) return { ok: false, score, hardest };
      score += step.weight;
      hardest = Math.max(hardest, step.weight);
      applyStep(info, st, step);
    }
    return { ok: true, score, hardest, koalas: st.koalas };
  }

  /** Why is a koala at `cell` impossible given the koalas on the board?
   *  { kind:'conflict', type, koala } or { kind:'dead', unit, far }. */
  function explainWrong(info, koalas, cell) {
    const { n, regions } = info;
    for (const p of koalas) {
      if (!info.attacks[cell][p]) continue;
      const dr = Math.abs(Math.floor(p / n) - Math.floor(cell / n)), dc = Math.abs((p % n) - (cell % n));
      const type = regions[p] === regions[cell] ? 'region' : dr === 0 ? 'row' : dc === 0 ? 'col' : 'touch';
      return { kind: 'conflict', type, koala: p };
    }
    const st = makeState(info, koalas);
    placeIn(info, st, cell);
    for (let i = 0; i < 300; i++) {
      const step = nextStep(info, st);
      if (!step) break;
      if (step.dead) return { kind: 'dead', unit: step.dead, far: i > 0 };
      applyStep(info, st, step);
    }
    return { kind: 'dead', unit: null, far: true };
  }

  // ---------- generator ----------
  function randomSolution(n, rng) {
    const cols = [];
    (function go(row) {
      if (row === n) return true;
      for (const c of shuffle(range(n), rng)) {
        if (cols.includes(c) || (row && Math.abs(cols[row - 1] - c) < 2)) continue;
        cols.push(c);
        if (go(row + 1)) return true;
        cols.pop();
      }
      return false;
    })(0);
    return cols;
  }

  /** Grow one region out of each koala; uneven weights give a mix of tiny and sprawling shapes. */
  function growRegions(n, solution, rng, style = 'mixed') {
    const regions = new Array(n * n).fill(-1);
    const weight = range(n).map(() => 0.08 + rng() * rng());
    solution.forEach((c, r) => { regions[r * n + c] = r; });
    for (let left = n * n - n; left > 0; left--) {
      const edge = [];
      let total = 0;
      for (let c = 0; c < n * n; c++) {
        if (regions[c] !== -1) continue;
        const nbs = neighbours4(n, c);
        if (style === 'mixed') {
          for (const m of nbs) {
            if (regions[m] !== -1) { total += weight[regions[m]]; edge.push([c, regions[m], total]); }
          }
        } else {
          const counts = new Map();
          for (const m of nbs) if (regions[m] !== -1) counts.set(regions[m], (counts.get(regions[m]) || 0) + 1);
          for (const [reg, cnt] of counts) {
            const bias = style === 'chunky' ? cnt * cnt : 1 / cnt;
            total += weight[reg] * bias;
            edge.push([c, reg, total]);
          }
        }
      }
      const pick = rng() * total, hit = edge.find((e) => e[2] >= pick) || edge[edge.length - 1];
      regions[hit[0]] = hit[1];
    }
    return regions;
  }

  /** Reshape regions until `solution` is the only one: hand one tile of each rival solution to
   *  a neighbouring region, which puts two of the rival's koalas in one colour. */
  function makeUnique(n, regions, solution, rng) {
    const main = solution.join();
    for (let tries = 0; tries < 150; tries++) {
      const rival = solve(n, regions, 2).find((s) => s.join() !== main);
      if (!rival) return true;
      const moves = [];
      rival.forEach((c, r) => {
        if (solution[r] === c) return;
        const cell = r * n + c;
        if (!isContiguous(n, regions, regions[cell], cell)) return;
        for (const m of neighbours4(n, cell)) if (regions[m] !== regions[cell]) moves.push([cell, regions[m]]);
      });
      if (!moves.length) return false;
      const [cell, to] = moves[Math.floor(rng() * moves.length)];
      regions[cell] = to;
    }
    return false;
  }

  /** Deterministic: the same (n, seed) always gives the same puzzle. */
  function generate(n, seed, style = 'mixed') {
    const rng = makeRng(seed);
    for (let attempt = 1; attempt <= 5000; attempt++) {
      const solution = randomSolution(n, rng);
      const regions = growRegions(n, solution, rng, style);
      if (!makeUnique(n, regions, solution, rng)) continue;
      const logic = logicSolve(analyse(n, regions));
      if (!logic.ok) continue;
      return { n, seed, regions, solution, score: logic.score, hardest: logic.hardest, attempts: attempt };
    }
    throw new Error('No puzzle for ' + n + '/' + seed);
  }

  // ---------- campaign & endless wave ----------
  const LEVEL_SIZES = [
    ...Array(3).fill(4), ...Array(5).fill(5), ...Array(6).fill(6),
    ...Array(6).fill(7), ...Array(5).fill(8), ...Array(5).fill(9),
  ];
  // Chosen by tools/pick-seeds.js so that difficulty climbs steadily inside each size.
  const LEVEL_SEEDS = [40135, 40877, 40173, 50346, 51126, 50274, 51330, 51474, 60546, 60082, 60716, 61008, 60428, 60913, 70736, 70255, 71375, 70189, 70949, 70273, 81048, 80134, 81020, 81487, 80106, 91228, 90267, 90181, 90688, 90078];

  // Repeating 5-level wave after level 30, capped at 9x9 so grids stay readable.
  const ENDLESS_WAVE = [
    { n: 7, minScore: 18, minHardest: 2, minRegion: 2, style: 'mixed', milestone: false },
    { n: 8, minScore: 22, minHardest: 2, minRegion: 1, style: 'chunky', milestone: false },
    { n: 8, minScore: 26, minHardest: 3, minRegion: 2, style: 'winding', milestone: false },
    { n: 9, minScore: 28, minHardest: 3, minRegion: 1, style: 'mixed', milestone: false },
    { n: 9, minScore: 34, minHardest: 4, minRegion: 2, style: 'winding', milestone: true },
  ];

  const levelCache = new Map();
  function levelMeta(num) {
    if (num <= LEVEL_SIZES.length) return { n: LEVEL_SIZES[num - 1], milestone: false, endless: false };
    const slot = ENDLESS_WAVE[(num - LEVEL_SIZES.length - 1) % ENDLESS_WAVE.length];
    return { n: slot.n, milestone: slot.milestone, endless: true };
  }

  function endlessLevel(num) {
    const slot = ENDLESS_WAVE[(num - LEVEL_SIZES.length - 1) % ENDLESS_WAVE.length];
    const maxRegion = Math.ceil(slot.n * slot.n * 0.36);
    let best = null, bestRank = -1;
    for (let i = 0; i < 40; i++) {
      const p = generate(slot.n, hash(`koaladoku-endless-${num}-${i}`), slot.style);
      const sizes = new Array(slot.n).fill(0);
      p.regions.forEach((g) => sizes[g]++);
      const minR = Math.min(...sizes), maxR = Math.max(...sizes);
      const good = minR >= slot.minRegion && maxR <= maxRegion && p.score >= slot.minScore && p.hardest >= slot.minHardest;
      p.milestone = slot.milestone;
      if (good) return p;
      const rank = p.score + p.hardest * 4 + (minR >= slot.minRegion ? 10 : 0);
      if (rank > bestRank) { bestRank = rank; best = p; }
    }
    return best;
  }

  function level(num) {
    if (levelCache.has(num)) return levelCache.get(num);
    const p = num <= LEVEL_SIZES.length
      ? generate(LEVEL_SIZES[num - 1], LEVEL_SEEDS[num - 1])
      : endlessLevel(num);
    levelCache.set(num, p);
    return p;
  }
  /** Daily (the seed text predates the rename; changing it would change every board): 7x7, skipping boards with giveaway one-tile regions or a trivial solve. */
  function daily(dateKey) {
    for (let i = 0; ; i++) {
      const p = generate(7, hash('pandadoku-daily-' + dateKey + '-' + i));
      const sizes = new Array(7).fill(0);
      p.regions.forEach((g) => sizes[g]++);
      if ((Math.min(...sizes) >= 2 && Math.max(...sizes) <= 17 && p.score >= 20) || i > 3000) return p;
    }
  }

  const api = {
    hash, makeRng, shuffle, solve, isContiguous, analyse, makeState, nextStep, applyStep,
    logicSolve, explainWrong, generate, level, levelMeta, daily, LEVEL_SIZES, LEVEL_SEEDS,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
