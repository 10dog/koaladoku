/* Game rules, progress and screens. */
(function () {
  'use strict';
  const E = window.Engine, A = window.Art, Sound = window.Sound;
  const $ = (s) => document.querySelector(s), LEVELS = E.LEVEL_SIZES.length;
  const LIVES = 3, AUTOS = 3;

  // ---------- saved data ----------
  const STORE = 'koaladoku:v1', VERSION = 'v1.6';
  const fresh = () => ({ settings: { autoX: false, swipeLine: false, sound: true, patterns: false }, levels: {}, daily: {}, resume: {} });
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  let save = fresh();
  try {
    let raw = JSON.parse(localStorage.getItem(STORE));
    if (!raw) { // carry progress over from when this game was Pandadoku
      raw = JSON.parse(localStorage.getItem('pandadoku:v1'));
      if (isObj(raw) && isObj(raw.resume)) for (const r of Object.values(raw.resume)) if (isObj(r)) r.koalas = r.pandas;
    }
    if (isObj(raw)) {
      for (const k of Object.keys(save)) if (isObj(raw[k])) Object.assign(save[k], raw[k]);
    }
  } catch (err) { /* private mode or damaged save: start fresh */ }
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(save)); } catch (err) { /* storage unavailable */ } };
  const unlocked = () => { let i = 1; while (save.levels[i]) i++; return i; };
  function today() {
    const d = new Date(), p = (v) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  // ---------- helpers ----------
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'on') el.addEventListener('click', v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...kids.filter((x) => x != null));
    return el;
  }
  const press = (fn) => () => { Sound.play('button'); fn(); };
  const button = (label, cls, fn, icon) => {
    const tint = /\b(green|blue|pink)\b/.test(cls) && (icon === 'play' || icon === 'undo') ? '#FFFFFF' : null;
    return h('button', { class: 'btn ' + cls, type: 'button', on: press(fn) }, icon ? A.show(A.icon(icon, tint), 1.35) : null, h('span', {}, label));
  };
  const wide = () => window.innerWidth >= 600;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  let game = null;
  const colorName = (id) => A.REGIONS[game.colorOf[id]].name;
  const unitName = (u) => (u.kind === 'region' ? colorName(u.id) : u.kind === 'row' ? 'row ' + (u.id + 1) : 'column ' + (u.id + 1));

  /** Give neighbouring regions the most distinguishable colours. */
  function pickColors(puzzle) {
    const { n, regions } = puzzle, rng = E.makeRng('color' + puzzle.seed), pairs = new Set();
    regions.forEach((g, c) => {
      for (const m of [c % n < n - 1 ? c + 1 : -1, c + n]) if (regions[m] !== undefined && regions[m] !== g) pairs.add(g * 9 + regions[m]);
    });
    const rgb = A.REGIONS.map((r) => [1, 3, 5].map((i) => parseInt(r.color.slice(i, i + 2), 16)));
    const dist = (a, b) => Math.hypot(...rgb[a].map((v, i) => v - rgb[b][i])) * (a + b === 8 && a * b === 0 ? 0.4 : 1); // pink and red look alike: keep them apart
    let best = null, bestScore = -1;
    for (let i = 0; i < 1500; i++) {
      const order = E.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, n);
      let low = 999;
      for (const p of pairs) low = Math.min(low, dist(order[Math.floor(p / 9)], order[p % 9]));
      if (low > bestScore) { bestScore = low; best = order; }
    }
    return best;
  }

  // ---------- starting and saving a game ----------
  const puzzleFor = (key) => (key.startsWith('daily:') ? E.daily(key.slice(6)) : E.level(+key));

  function start(key, restart) {
    const puzzle = puzzleFor(key), n = puzzle.n;
    if (restart) delete save.resume[key];
    const r = save.resume[key];
    const right = (c) => Number.isInteger(c) && puzzle.solution[Math.floor(c / n)] === c % n;
    const ok = isObj(r) && Array.isArray(r.marks) && r.marks.length === n * n && Array.isArray(r.koalas) && r.koalas.every(right) && r.koalas.length < n && r.lives > 0;
    clearTimeout(game && game.timer);
    game = {
      key, puzzle, n, info: E.analyse(n, puzzle.regions), colorOf: pickColors(puzzle), daily: key.startsWith('daily:'),
      marks: ok ? r.marks.map((v) => (v ? 1 : 0)) : new Array(n * n).fill(0), koalas: ok ? r.koalas.slice() : [],
      lives: ok ? r.lives : LIVES, autos: ok ? r.autos : AUTOS, score: ok ? r.score : 0, streak: 0,
      history: [], stroke: null, over: false, timer: 0,
    };
    board.patterns = save.settings.patterns;
    board.swipeLine = save.settings.swipeLine;
    board.load(puzzle, game.colorOf, game.marks, game.koalas);
    board.locked = false;
    dialog.close();
    show('game');
    renderGame();
    say(game.koalas.length || game.marks.some(Boolean) ? 'Welcome back!' : puzzle.milestone ? 'Hard milestone! Take your time.' : 'Tap for X. Double tap for a koala.');
    if (!game.daily) {
      const nextNum = +key + 1;
      setTimeout(() => { try { E.level(nextNum); } catch (err) { /* ignore prewarm error */ } }, 260);
    }
  }
  function saveGame() {
    const { key, marks, koalas, lives, autos, score } = game;
    for (const k of Object.keys(save.resume)) if (k.startsWith('daily:') && k !== key && k !== 'daily:' + today()) delete save.resume[k];
    save.resume[key] = { marks, koalas, lives, autos, score };
    persist();
  }

  // ---------- moves ----------
  function clearHint() { if (board.hint) { board.setHint(null); say(''); } }

  function setMark(cell, on, delay) {
    game.marks[cell] = on ? 1 : 0;
    if (on) board.animate(cell, 'mark', delay); else board.redraw();
  }
  /** One tile of the current stroke. */
  function paint(cell) {
    const s = game.stroke;
    if (!s || game.koalas.includes(cell)) return;
    if (s.add === null) s.add = !game.marks[cell]; // the first tile decides: add or remove
    if (!!game.marks[cell] === s.add) return;
    s.changes.push({ cell, was: game.marks[cell] });
    setMark(cell, s.add);
    if (s.changes.length > 1) Sound.play('drag', s.changes.length); else Sound.play(s.add ? 'mark' : 'clear');
  }
  function endStroke() {
    const s = game.stroke;
    game.stroke = null;
    if (s && s.changes.length) { game.history.push(s.changes); saveGame(); renderActions(); }
  }
  function revert(changes) {
    for (const { cell, was } of changes) {
      const autoKept = !was && save.settings.autoX && game.koalas.some((p) => game.info.attacks[p][cell]);
      if (!game.koalas.includes(cell) && !autoKept) setMark(cell, was);
    }
  }
  function undo() {
    if (game.over) return;
    clearHint();
    while (game.history.length) {
      const changes = game.history.pop(), before = game.marks.join();
      revert(changes);
      if (game.marks.join() !== before) { Sound.play('undo'); break; } // skip strokes that a koala already replaced
    }
    saveGame(); renderActions();
  }

  function swipeLine(cell, dr, dc) {
    if (game.over || !save.settings.swipeLine) return;
    clearHint();
    const { n } = game;
    let r = Math.floor(cell / n) + dr, c = (cell % n) + dc, step = 0;
    const changes = [];
    while (r >= 0 && r < n && c >= 0 && c < n) {
      const idx = r * n + c;
      if (!game.koalas.includes(idx) && !game.marks[idx]) {
        changes.push({ cell: idx, was: 0 });
        setMark(idx, 1, step * 26);
        step++;
      }
      r += dr; c += dc;
    }
    if (changes.length) {
      game.history.push(changes);
      Sound.play('drag', Math.min(changes.length, 8));
      saveGame();
      renderActions();
    }
  }

  function autoMark(koala) {
    const { n, info } = game;
    for (let c = 0; c < n * n; c++) {
      if (!info.attacks[koala][c] || game.marks[c] || game.koalas.includes(c)) continue;
      const far = Math.max(Math.abs((c % n) - (koala % n)), Math.abs(Math.floor(c / n) - Math.floor(koala / n)));
      setMark(c, 1, 120 + far * 45);
    }
  }

  function tryPlace(cell, fromKeyboard) {
    if (game.over || game.koalas.includes(cell)) return;
    if (!fromKeyboard && game.history.length) { // take back the X the first tap toggled
      const last = game.history[game.history.length - 1];
      if (last.length === 1 && last[0].cell === cell) revert(game.history.pop());
    }
    clearHint();
    if (game.puzzle.solution[Math.floor(cell / game.n)] === cell % game.n) {
      game.streak++;
      placeKoala(cell, 100 + 25 * (game.streak - 1));
    } else mistake(cell);
  }

  function placeKoala(cell, points) {
    game.marks[cell] = 0;
    game.koalas.push(cell);
    game.score += points;
    board.animate(cell, 'koala');
    Sound.play('koala');
    if (save.settings.autoX) autoMark(cell);
    const done = game.koalas.length === game.n;
    say(done ? 'Every koala is home!' : points ? '+' + points + (game.streak > 1 ? '  Streak x' + game.streak + '!' : '') : 'A koala moved in!');
    if (done) win(); else saveGame();
    renderGame(game.puzzle.regions[cell]);
  }

  function mistake(cell) {
    const why = E.explainWrong(game.info, game.koalas, cell), reg = game.puzzle.regions[cell];
    let text, related;
    if (why.kind === 'conflict') {
      related = [why.koala];
      text = { region: `${cap(colorName(reg))} already has a koala.`, row: 'This row already has a koala.', col: 'This column already has a koala.', touch: 'Koalas cannot touch.' }[why.type];
    } else {
      related = why.unit ? why.unit.cells : [];
      text = !why.unit ? 'That leads to a dead end.' : why.far ? `Later on, ${unitName(why.unit)} would run out of room.` : `That leaves no room for ${unitName(why.unit)}.`;
    }
    game.lives--; game.streak = 0;
    board.showError(cell, related.filter((c) => c !== cell));
    Sound.play('mistake');
    if (navigator.vibrate) navigator.vibrate(60);
    say(text, 'bad');
    if (game.lives <= 0) {
      game.over = board.locked = true;
      delete save.resume[game.key];
      persist();
      game.timer = setTimeout(() => { Sound.play('lose'); loseDialog(); }, 1300);
    } else saveGame();
    renderGame();
  }

  function win() {
    game.over = board.locked = true;
    game.score += game.lives * 150;
    const slot = game.daily ? save.daily : save.levels, id = game.daily ? game.key.slice(6) : game.key, old = slot[id];
    slot[id] = { score: Math.max(game.score, old ? old.score : 0), lives: Math.max(game.lives, old ? old.lives : 0) };
    delete save.resume[game.key];
    persist();
    const mine = game;
    game.timer = setTimeout(() => {
      Sound.play('win'); board.celebrate();
      mine.timer = setTimeout(winDialog, 1500);
    }, 450);
  }

  // ---------- helpers for the player ----------
  /** Next deduction from what the player can see: koalas plus their own (correct) X's. */
  function deduce() {
    const { info, marks, koalas, puzzle, n } = game;
    const isHome = (c) => puzzle.solution[Math.floor(c / n)] === c % n;
    const wrongX = marks.findIndex((m, c) => m && isHome(c));
    const st = E.makeState(info, koalas, marks.flatMap((m, c) => (m && !isHome(c) ? [c] : [])));
    return { wrongX, st, step: E.nextStep(info, st) };
  }

  function hintText(step) {
    const [u, v] = step.units, names = step.units.map(unitName);
    if (step.rule === 'single') return `Only one spot left in ${names[0]}.`;
    if (step.rule === 'starves') return `A koala here would leave no room for ${names[0]}.`;
    const regs = step.units.filter((x) => x.kind === 'region'), lines = step.units.filter((x) => x.kind !== 'region');
    if (step.rule === 'regionsInLines') {
      if (step.units.length === 2) return `${cap(unitName(u))} only fits in ${unitName(v)}, so X the rest.`;
      return `${regs.length} colors fill these ${lines.length} ${lines[0].kind === 'row' ? 'rows' : 'columns'}, so X the rest.`;
    }
    if (step.units.length === 2) return `${cap(unitName(v))} has only ${unitName(u)} left, so X other ${unitName(u)}.`;
    return `These ${lines.length} ${lines[0].kind === 'row' ? 'rows' : 'columns'} need all ${regs.length} colors, so X here.`;
  }

  function hint() {
    if (game.over) return;
    const { wrongX, step } = deduce();
    Sound.play('hint');
    if (wrongX >= 0) {
      const cells = game.info.units[game.puzzle.regions[wrongX]].cells;
      board.setHint({ action: 'place', cells: [wrongX], because: cells });
      say('This X is a mix-up. A koala lives here!', 'hint');
      return;
    }
    if (!step || step.dead) { say('You have marked everything you can. Place a koala!', 'hint'); return; }
    board.setHint(step);
    say(hintText(step), 'hint');
  }

  function autoPlace() {
    if (game.over || game.autos <= 0) return;
    clearHint();
    const { st } = deduce();
    let cell = -1;
    for (let i = 0; i < 400 && cell < 0; i++) { // whichever koala logic would reach next
      const step = E.nextStep(game.info, st);
      if (!step || step.dead) break;
      if (step.action === 'place') cell = step.cells[0]; else E.applyStep(game.info, st, step);
    }
    if (cell < 0) cell = game.puzzle.solution.map((c, r) => r * game.n + c).find((c) => !game.koalas.includes(c));
    game.autos--;
    placeKoala(cell, 0);
  }

  // ---------- rendering ----------
  function show(name) {
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== name; });
    if (name === 'home') renderHome();
  }
  function say(text, kind = '') { const m = $('#message'); m.textContent = text; m.className = kind; }

  function renderHome() {
    $('#logo').replaceChildren(A.show(A.logo(), wide() && window.innerHeight > 760 ? 1.85 : 1.5));
    const day = save.daily[today()], sub = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const daily = button('Daily Challenge', 'blue', () => start('daily:' + today()), 'calendar');
    daily.append(h('small', {}, day ? 'Done!' : sub));
    $('#menu').replaceChildren(
      button('Play Level ' + unlocked(), 'green big', () => start(String(unlocked())), 'play'), daily,
      button('Level Select', 'pink', levelsDialog, 'grid'), button('Settings', 'cream', settingsDialog, 'gear'),
      h('span', { class: 'ver' }, VERSION));
  }

  function renderGame(popped = -1) {
    const s = wide() ? 0.8 : 0.7;
    $('#title-label').textContent = game.daily ? 'Challenge' : 'Level';
    if (game.daily) $('#title').textContent = 'Daily';
    else if (game.puzzle.milestone) {
      $('#title').replaceChildren(document.createTextNode(String(game.key)), h('span', { class: 'hard-badge' }, A.show(A.icon('crown'), 0.9), 'HARD'));
    } else $('#title').textContent = String(game.key);
    $('#score').textContent = game.score;
    $('#lives').replaceChildren(...[0, 1, 2].map((i) => {
      const gone = i >= game.lives, el = A.show(gone ? A.dry : A.leaf, wide() ? 1.05 : 0.95, gone && i === game.lives && board.error ? 'snap' : '');
      return el;
    }));
    $('#lives').setAttribute('aria-label', game.lives + ' of 3 lives left');
    $('#progress').replaceChildren(...game.colorOf.map((ci, id) => {
      const solved = game.koalas.some((c) => game.puzzle.regions[c] === id);
      return A.show(solved ? A.faces[game.over && game.lives ? 'happy' : 'calm'] : A.silhouette(ci, save.settings.patterns), s, id === popped ? 'pop' : '');
    }));
    $('#progress').setAttribute('aria-label', `${game.koalas.length} of ${game.n} koalas placed`);
    renderActions();
    layout();
  }
  function renderActions() {
    $('#auto').disabled = game.over || !game.autos;
    $('#auto .count').textContent = game.autos;
    $('#hint').disabled = game.over;
    $('#undo').disabled = game.over || !game.history.length;
  }
  function layout() {
    if (!game || $('#game').hidden) return;
    const area = $('#area'), rest = $('#progress').offsetHeight + $('#message').offsetHeight + 12;
    const size = Math.max(200, Math.min(area.clientWidth, area.clientHeight - rest, 452));
    const width = board.fit(size);
    const maxTab = width - 28;
    const slot = Math.min(28, (maxTab - 28 - (game.n - 1) * 4) / game.n);
    $('#progress').style.setProperty('--slot', Math.max(16, slot) + 'px');
  }

  // ---------- dialogs ----------
  const dialog = $('#dialog');
  let onEscape = null;
  function open(title, body, { closable = true, escape = null } = {}) {
    onEscape = closable ? () => dialog.close() : escape;
    const x = closable ? h('button', { class: 'icon-btn close', type: 'button', 'aria-label': 'Close', on: press(() => dialog.close()) }, A.show(A.icon('close'), 1.5)) : null;
    dialog.replaceChildren(h('div', { class: 'card' }, h('header', {}, h('h2', {}, title), x), ...body));
    if (!dialog.open) dialog.showModal();
  }
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); if (onEscape) onEscape(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog && dialog.querySelector('.close')) dialog.close(); });
  const goHome = () => { dialog.close(); show('home'); };

  function levelsDialog() {
    const max = unlocked(), sections = [];
    const makeCell = (num) => {
      const rec = save.levels[num], locked = num > max, meta = E.levelMeta(num);
      const lives = h('span', { class: 'mini' }, ...(rec ? [0, 1, 2].map((i) => A.show(i < rec.lives ? A.leaf : A.dry, 0.6)) : []));
      return h('button', {
        class: 'level' + (rec ? ' done' : '') + (num === max && !rec ? ' next' : '') + (meta.milestone ? ' hard' : ''), type: 'button', disabled: locked,
        'aria-label': `Level ${num}${meta.milestone ? ' (Hard)' : ''}${locked ? ', locked' : rec ? ', done, best ' + rec.score : ''}`, on: press(() => start(String(num))),
      }, locked ? A.show(A.icon('lock'), 1.4) : h('b', {}, String(num)), !locked && meta.milestone && !rec ? A.show(A.icon('crown'), 0.9) : null, locked || !rec ? null : lives);
    };
    for (const n of [...new Set(E.LEVEL_SIZES)]) {
      const cells = E.LEVEL_SIZES.flatMap((s, i) => (s === n ? [i + 1] : [])).map(makeCell);
      sections.push(h('h3', {}, `${n} × ${n}`), h('div', { class: 'levels' }, ...cells));
    }
    if (max > LEVELS) {
      const end = Math.ceil(max / 5) * 5;
      const cells = [];
      for (let num = LEVELS + 1; num <= end; num++) cells.push(makeCell(num));
      sections.push(h('h3', {}, 'Endless (31+)'), h('div', { class: 'levels' }, ...cells));
    }
    open('Level Select', [h('div', { class: 'scroll' }, ...sections)]);
    const next = dialog.querySelector('.next');
    if (next) { next.scrollIntoView({ block: 'center' }); next.focus({ preventScroll: true }); }
  }

  function settingsDialog() {
    const row = (key, name, note) => {
      const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(save.settings[key]), 'aria-label': name });
      sw.addEventListener('click', () => {
        save.settings[key] = !save.settings[key];
        sw.setAttribute('aria-checked', String(save.settings[key]));
        persist(); applySettings(key);
        Sound.play('button');
      });
      return h('div', { class: 'setting' }, h('div', {}, h('b', {}, name), h('p', {}, note)), sw);
    };
    let armed = false;
    const reset = h('button', { class: 'link', type: 'button' }, 'Reset progress');
    reset.addEventListener('click', () => {
      if (!armed) { armed = true; reset.textContent = 'Tap again to erase all progress'; return; }
      const { settings } = save;
      save = fresh(); save.settings = settings;
      persist(); goHome();
    });
    open('Settings', [
      row('autoX', "Auto-draw X's", 'Placing a koala fills in its X marks.'),
      row('swipeLine', 'Swipe from koala', 'Swipe up, down, left or right from a koala to X that line.'),
      row('sound', 'Sound FX', 'Woodblocks and chiptune.'),
      row('patterns', 'Colorblind Patterns', 'Adds a pixel pattern to each color.'),
      $('#game').hidden ? reset : null,
    ].filter(Boolean));
  }
  function applySettings(changed) {
    Sound.enabled = save.settings.sound;
    board.swipeLine = save.settings.swipeLine;
    if (!game || $('#game').hidden) return;
    if (changed === 'patterns') { board.patterns = save.settings.patterns; board.paintBase(); renderGame(); }
    if (changed === 'autoX' && save.settings.autoX && !game.over) { game.koalas.forEach(autoMark); saveGame(); }
  }

  function winDialog() {
    const num = +game.key, stat = (k, v) => h('div', {}, h('span', {}, k), h('b', {}, String(v)));
    const title = game.daily ? 'Daily complete!' : num === LEVELS ? '30 clear! Endless unlocked' : game.puzzle.milestone ? 'Hard level clear!' : 'Level clear!';
    open(title, [
      h('div', { class: 'hero' }, A.show(A.mascot({ breath: 0, blink: false, ear: 0, happy: true }), 3, 'pop')),
      h('div', { class: 'lives' }, ...[0, 1, 2].map((i) => A.show(i < game.lives ? A.leaf : A.dry, 1.8))),
      h('div', { class: 'stats' }, stat('Score', game.score), stat('Best', (game.daily ? save.daily[game.key.slice(6)] : save.levels[num]).score)),
      game.daily ? null : button('Next Level', 'green big', () => start(String(num + 1)), 'play'),
      h('div', { class: 'pair' }, button('Replay', 'cream', () => start(game.key, true), 'undo'), button('Home', 'pink', goHome)),
    ].filter(Boolean), { closable: false, escape: goHome });
  }
  function loseDialog() {
    open('Out of gum leaves!', [
      h('div', { class: 'hero' }, A.show(A.faces.sad, 2.6, 'pop')),
      h('div', { class: 'lives' }, ...[0, 1, 2].map(() => A.show(A.dry, 1.8))),
      h('p', { class: 'center' }, 'Take a breath and give it another go.'),
      button('Retry', 'green big', () => start(game.key, true), 'undo'),
      button('Home', 'cream', goHome),
    ], { closable: false, escape: goHome });
  }

  // ---------- mascot ----------
  const stage = $('#mascot'), pen = stage.getContext('2d');
  let tick = 0, hop = 0, drawn = '';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  function drawMascot() {
    if ($('#home').hidden || document.hidden) return;
    tick++;
    const t = tick % 96, move = !still.matches; // a 9.6 s idle loop at 10 fps
    const pose = {
      breath: move && Math.floor(tick / 9) % 2, happy: hop > 0,
      blink: move && [22, 23, 58, 59, 62, 63].includes(t), ear: +(move && [36, 38, 40, 78, 80].includes(t)),
    };
    const lift = hop > 0 && move ? [0, 3, 6, 7, 6, 3][hop % 6] : 0;
    if (hop > 0) hop--;
    const key = JSON.stringify(pose) + lift;
    if (key === drawn) return;
    drawn = key;
    pen.clearRect(0, 0, stage.width, stage.height);
    pen.drawImage(A.scene, 0, 0);
    pen.drawImage(A.mascot(pose), 34, 12 - lift);
  }
  setInterval(drawMascot, 100);
  $('#pet').addEventListener('click', () => { hop = 12; Sound.play('koala'); });

  // ---------- wiring ----------
  const board = new window.Board($('#board'), {
    begin: (c) => { clearHint(); game.stroke = { add: null, changes: [] }; paint(c); },
    paint, end: endStroke, double: tryPlace, undo, swipeLine,
  });
  $('#back').append(A.show(A.icon('back'), 1.25));
  $('#gear').append(A.show(A.icon('gear'), 1.25));
  $('#back').addEventListener('click', press(() => { clearTimeout(game.timer); show('home'); }));
  $('#gear').addEventListener('click', press(settingsDialog));
  $('#auto .circle').append(A.show(A.faces.calm, 1.05));
  $('#hint .circle').append(A.show(A.icon('bulb'), 1.6));
  $('#undo .circle').append(A.show(A.icon('undo'), 1.5));
  $('#auto').addEventListener('click', autoPlace);
  $('#hint').addEventListener('click', hint);
  $('#undo').addEventListener('click', undo);
  document.querySelectorAll('.rule').forEach((el) => el.prepend(A.show(A.ruleCard(el.dataset.rule), wide() ? 1.0 : 0.85)));
  window.addEventListener('resize', () => { drawn = ''; if (!$('#home').hidden) renderHome(); else if (game) renderGame(); });
  window.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#home').hidden) renderHome(); });
  document.fonts.ready.then(layout);
  applySettings();
  show('home');
  drawMascot();

  // ---------- standalone PWA install ----------
  const installBtn = $('#install-btn');
  if (installBtn) {
    installBtn.prepend(A.show(A.icon('install'), 1.1));
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const isStandalone = () => standaloneQuery.matches || window.navigator.standalone === true;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let deferredInstall = null;
    const updateInstallBtn = () => { installBtn.hidden = isStandalone(); };

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstall = e;
      updateInstallBtn();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstall = null;
      installBtn.hidden = true;
    });
    if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', updateInstallBtn);
    installBtn.addEventListener('click', press(async () => {
      if (deferredInstall) {
        const promptEvent = deferredInstall;
        deferredInstall = null;
        promptEvent.prompt();
        try { await promptEvent.userChoice; } catch (err) { /* user dismissed */ }
        updateInstallBtn();
      } else if (isIOS) {
        open('Install Koaladoku', [
          h('div', { class: 'install-steps' },
            h('p', {}, '1. Tap the Share button in Safari.'),
            h('p', {}, '2. Tap Add to Home Screen.')),
          button('Got it', 'green', () => dialog.close()),
        ]);
      } else {
        open('Install Koaladoku', [
          h('div', { class: 'install-steps' },
            h('p', {}, '1. Tap your browser menu (⋮).'),
            h('p', {}, '2. Tap Add to Home screen or Install app.')),
          button('Got it', 'green', () => dialog.close()),
        ]);
      }
    }));
    updateInstallBtn();
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* ignore SW error */ });
    });
  }
})();
