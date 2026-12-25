/* node verify.js : checks all 30 campaign levels plus a year of dailies. Exits 1 on any failure. */
'use strict';
const E = require('./js/engine.js');

// Deliberately independent of the engine's solver: tries every column permutation.
function bruteCount(n, regions) {
  let count = 0;
  (function go(row, cols) {
    if (row === n) {
      if (new Set(cols.map((c, r) => regions[r * n + c])).size === n) count++;
      return;
    }
    for (let c = 0; c < n; c++) {
      if (!cols.includes(c) && (!row || Math.abs(cols[row - 1] - c) > 1)) go(row + 1, [...cols, c]);
    }
  })(0, []);
  return count;
}

let failures = 0;
function check(name, make, wantN) {
  const t = performance.now(), p = make(), ms = performance.now() - t, bad = [];
  const { n, regions, solution } = p;
  if (n !== wantN) bad.push('size');
  if (new Set(regions).size !== n) bad.push('region count');
  for (let g = 0; g < n; g++) if (!E.isContiguous(n, regions, g)) bad.push('region ' + g + ' split');
  if (bruteCount(n, regions) !== 1) bad.push('not unique');
  if (E.solve(n, regions, 2).join('|') !== solution.join()) bad.push('solver disagrees');
  const logic = E.logicSolve(E.analyse(n, regions));
  if (!logic.ok || logic.koalas.some((c) => solution[Math.floor(c / n)] !== c % n)) bad.push('needs guessing');
  if (make().regions.join() !== regions.join()) bad.push('not deterministic');
  if (bad.length) { failures++; console.log('FAIL', name, bad.join(', ')); }
  return { p, ms, ok: !bad.length };
}

const want = [...Array(3).fill(4), ...Array(5).fill(5), ...Array(6).fill(6), ...Array(6).fill(7), ...Array(5).fill(8), ...Array(5).fill(9)];
console.log('level  size  ms     difficulty  hardest-step');
let total = 0, slowest = 0;
want.forEach((n, i) => {
  const { p, ms, ok } = check('level ' + (i + 1), () => E.level(i + 1), n);
  total += ms; slowest = Math.max(slowest, ms);
  console.log(String(i + 1).padStart(5), ' ' + n + 'x' + n, ms.toFixed(1).padStart(6), String(p.score).padStart(9), String(p.hardest).padStart(12), ok ? '  ok' : '  FAIL');
});
if (new Set(want.map((_, i) => E.level(i + 1).regions.join())).size !== 30) { failures++; console.log('FAIL duplicate levels'); }

let worstEndless = 0, endlessTotal = 0;
for (let num = 31; num <= 60; num++) {
  const meta = E.levelMeta(num);
  const { p, ms, ok } = check('endless ' + num, () => E.level(num), meta.n);
  endlessTotal += ms; worstEndless = Math.max(worstEndless, ms);
  if (num <= 40 || !ok) {
    console.log(String(num).padStart(5), ' ' + meta.n + 'x' + meta.n, ms.toFixed(1).padStart(6), String(p.score).padStart(9), String(p.hardest).padStart(12), meta.milestone ? '  HARD' : '  ok');
  }
}

let worstDaily = 0;
for (let d = 0; d < 365; d++) {
  const key = new Date(Date.UTC(2026, 11, 25 + d)).toISOString().slice(0, 10);
  worstDaily = Math.max(worstDaily, check('daily ' + key, () => E.daily(key), 7).ms);
}
console.log(`\n30 campaign in ${total.toFixed(0)} ms (slowest ${slowest.toFixed(1)} ms); 30 endless in ${endlessTotal.toFixed(0)} ms (slowest ${worstEndless.toFixed(1)} ms); 365 dailies, slowest ${worstDaily.toFixed(0)} ms`);
console.log(failures ? failures + ' FAILURES' : 'ALL PASSED: contiguous, unique, solvable without guessing, deterministic');
process.exit(failures ? 1 : 0);
