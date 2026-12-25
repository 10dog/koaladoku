/* All artwork. Everything is plotted on small pixel grids at runtime; there are no image files. */
(function () {
  'use strict';
  const INK = '#5E4752', FUR = '#2E2735', RIM = '#51485C', WHITE = '#FFFFFF', CREAM = '#EADFDB', BLUSH = '#F7A3B2';

  const REGIONS = [
    { name: 'pink', color: '#F8A9BC' }, { name: 'orange', color: '#FCC084' }, { name: 'yellow', color: '#FBEA88' },
    { name: 'green', color: '#B3DC8C' }, { name: 'teal', color: '#86D6CB' }, { name: 'blue', color: '#98C5F7' },
    { name: 'purple', color: '#C3ABF2' }, { name: 'brown', color: '#CDAA8D' }, { name: 'gray', color: '#DADCE4' },
  ];

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function mix(a, b, t) {
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  /** Paint an array of strings using a char -> colour palette. */
  function fromMap(rows, palette) {
    const c = canvas(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (palette[ch]) { g.fillStyle = palette[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return c;
  }

  // ---------- panda face (left half; mirrored) ----------
  const FACE = [
    '..KKK.....', '.KKDKK.KKK', 'KKDKKKKWWW', 'KKKKKWWWWW', 'KKKKWWWWWW', '.KKWWWWWWW', '.KWWWWWWWW',
    'KWWWKKKWWW', 'KWWKKEEKWW', 'KWKKKEKKWW', 'KWKKKKKKWW', 'KWKKKKKWKK', 'KWWKKKWWWK', 'KWPPWWKWWK',
    'KCPPWWWKKW', '.KCCWWWWWW', '..KKCCCCCC', '....KKKKKK',
  ];
  const MOODS = {
    calm: {},
    blink: { 8: 'KWWKKKKKWW', 9: 'KWKKKKKKWW', 10: 'KWKLLLLKWW' },
    happy: { 8: 'KWWKEEKKWW', 9: 'KWKEKKEKWW' },
    sad: { 8: 'KWWKEKKKWW', 9: 'KWKKKEKKWW', 10: 'KWKKEKKKWW', 13: 'KWPPWWWKKK', 14: 'KCPPWWKWWW' },
  };
  const faceRows = (mood) => FACE.map((r, y) => {
    const half = MOODS[mood][y] || r;
    return half + [...half].reverse().join('');
  });
  const FACE_PAL = { K: FUR, D: RIM, W: WHITE, C: CREAM, P: BLUSH, E: WHITE, L: '#A99FB5' };
  const faces = {};
  for (const mood of Object.keys(MOODS)) faces[mood] = fromMap(faceRows(mood), FACE_PAL);

  // ---------- colourblind patterns, one per region ----------
  const PATTERNS = [
    (x, y) => x % 6 === 2 && y % 6 === 2 || x % 6 === 3 && y % 6 === 2 || x % 6 === 2 && y % 6 === 3 || x % 6 === 3 && y % 6 === 3,
    (x, y) => (x + y) % 6 === 0,
    (x, y) => y % 6 === 3,
    (x, y) => x % 6 === 3,
    (x, y) => (x - y + 240) % 6 === 0,
    (x, y) => (x % 8 === 4 && y % 8 > 2 && y % 8 < 6) || (y % 8 === 4 && x % 8 > 2 && x % 8 < 6),
    (x, y) => (y + Math.abs((x % 8) - 4)) % 8 === 4,
    (x, y) => (x >> 2) + (y >> 2) & 1 && (x + y) % 2 === 0,
    (x, y) => (x % 8 === 1 || x % 8 === 6) !== (y % 8 === 1 || y % 8 === 6) && x % 8 > 0 && x % 8 < 7 && y % 8 > 0 && y % 8 < 7,
  ];

  /** One-colour panda shape for the progress bar. */
  function silhouette(ci, pattern) {
    const rows = faceRows('calm'), color = REGIONS[ci].color, dark = mix(color, INK, 0.72), mid = mix(color, INK, 0.28);
    const c = canvas(20, 18), g = c.getContext('2d');
    const solid = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== '.';
    for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) {
      if (!solid(x, y)) continue;
      const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
      const shade = 'KDE'.includes(rows[y][x]) || (pattern && PATTERNS[ci](x, y));
      g.fillStyle = edge ? dark : shade ? mid : color;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // ---------- small props ----------
  const STALK = '...oHGGDo...', NODE = '..oHHGGDDo..', SEAM = '...oDDDDo...';
  const BAMBOO = ['....oooo....', STALK, '...oHGGDo.oo', '...oHGGDooLo', '...oHGGDLLo.', '...oHGGDoo..', NODE, SEAM, STALK,
    'oo.oHGGDo...', 'oLooHGGDo...', '.oLLHGGDo...', '..ooHGGDo...', NODE, SEAM, STALK, STALK, '...oooooo...'];
  const SNAPPED = ['............', '.......oo...', '......oHGo..', '.....oHGDo..', '....oHGDoo..', '.....oDo....', '......o.....', '............',
    '...o..o.....', '...oo.oo.o..', '...oHoGDoo..', '...oHGGDo...', '...oHGGDo...', NODE, SEAM, STALK, STALK, '...oooooo...'];
  const LEAFY = { o: '#3F6B3A', H: '#C6EC8F', G: '#8CCB5E', D: '#62A548', L: '#7CC257' };
  const FADED = { o: '#B9AAA0', H: '#EFE7DC', G: '#DDD2C4', D: '#CDBFB0' };

  function makeX(color, light) {
    const c = canvas(12, 13), g = c.getContext('2d');
    for (const [dy, fill] of [[1, light], [0, color]]) {
      g.fillStyle = fill;
      for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) {
        if (Math.abs(x - y) <= 1 || Math.abs(x + y - 11) <= 1) g.fillRect(x, y + dy, 1, 1);
      }
    }
    return c;
  }

  const ICONS = {
    back: ['....##......', '...###......', '..#########.', '.##########.', '.##########.', '..#########.', '...###......', '....##......'],
    gear: ['....####....', '.##.####.##.', '.##########.', '..########..', '####....####', '###......###', '###......###', '####....####', '..########..', '.##########.', '.##.####.##.', '....####....'],
    undo: ['...#........', '..##........', '.########...', '##########..', '.##########.', '..##....###.', '...#.....##.', '.........##.', '........###.', '...#######..', '...######...'],
    play: ['##......', '####....', '######..', '########', '########', '######..', '####....', '##......'],
    bulb: ['...oooooo...', '..oYYYYYYo..', '.oYWWYYYYYo.', '.oYWYYYYYYo.', '.oYYYYYYYYo.', '..oYYYYYYo..', '...oYYYYo...', '...oooooo...', '...oGGGGo...', '...oooooo...', '....oooo....'],
    calendar: ['..oo....oo..', '.oooooooooo.', 'oRRRRRRRRRRo', 'oRRRRRRRRRRo', 'oooooooooooo', 'oWWWWWWWWWWo', 'oWGGWGGWGGWo', 'oWGGWGGWGGWo', 'oWWWWWWWWWWo', 'oWGGWRRWGGWo', 'oWGGWRRWGGWo', '.oooooooooo.'],
    grid: ['ooooooooooooo', 'oPPPoYYYoBBBo', 'oPPPoYYYoBBBo', 'oPPPoYYYoBBBo', 'ooooooooooooo', 'oTTToVVVoPPPo', 'oTTToVVVoPPPo', 'oTTToVVVoPPPo', 'ooooooooooooo', 'oYYYoBBBoTTTo', 'oYYYoBBBoTTTo', 'oYYYoBBBoTTTo', 'ooooooooooooo'],
    lock: ['..oooo..', '.oo..oo.', '.oo..oo.', 'oooooooo', 'oYYYYYYo', 'oYYooYYo', 'oYYooYYo', 'oYYYYYYo', 'oooooooo'],
    check: ['.......##', '......###', '##...###.', '###.###..', '.#####...', '..###....', '...#.....'],
    close: ['##....##', '###..###', '.######.', '..####..', '..####..', '.######.', '###..###', '##....##'],
  };
  const ICON_PAL = {
    '#': INK, o: INK, Y: '#FFDF6B', W: '#FFFFFF', G: '#D8CCC8', R: '#F48A9A', P: '#F8A9BC', B: '#98C5F7', T: '#86D6CB', V: '#C3ABF2',
  };
  const icon = (name, tint) => fromMap(ICONS[name], tint ? { ...ICON_PAL, '#': tint } : ICON_PAL);

  // ---------- rule cards: 3x3 diagrams ----------
  function ruleCard(kind) {
    const S = 9, c = canvas(3 * S + 4, 3 * S + 4), g = c.getContext('2d');
    const P = REGIONS[0].color, B = REGIONS[5].color, Y = REGIONS[2].color, plain = '#FFF7EC';
    const colors = kind === 'color' ? [P, P, B, P, B, B, Y, Y, B] : new Array(9).fill(plain);
    if (kind === 'line') [1, 3, 4, 5, 7].forEach((i) => { colors[i] = '#CBE8AE'; });
    if (kind === 'touch') { colors.fill('#FBC3C6'); colors[4] = plain; }
    g.fillStyle = INK; g.fillRect(0, 0, c.width, c.height);
    const mini = fromMap(['KK...KK', 'KWWWWWK', 'WKKWKKW', 'WKWWWKW', 'WWWKWWW', '.WWWWW.'], FACE_PAL);
    const x = fromMap(['#.#', '.#.', '#.#'], { '#': kind === 'touch' ? '#C9505F' : INK });
    const pandas = kind === 'color' ? [0, 5, 7] : [4];
    const marks = kind === 'color' ? [] : kind === 'line' ? [1, 3, 5, 7] : [0, 1, 2, 3, 5, 6, 7, 8];
    colors.forEach((col, i) => {
      const px = 1 + (i % 3) * (S + 1), py = 1 + Math.floor(i / 3) * (S + 1);
      g.fillStyle = col; g.fillRect(px, py, S, S);
      if (pandas.includes(i)) g.drawImage(mini, px + 1, py + 2);
      if (marks.includes(i)) g.drawImage(x, px + 3, py + 3);
    });
    return c;
  }

  // ---------- logo: the O is a panda ----------
  function logo() {
    const T = 22, words = ['PANDA', 'DOKU'], c = canvas(5 * (T + 1) + 1, 2 * T + 6), g = c.getContext('2d');
    const tones = [0, 1, 2, 3, 4, 5, 0, 6, 2];
    let i = 0;
    words.forEach((word, row) => {
      const x0 = row ? Math.round((T + 1) / 2) : 0;
      [...word].forEach((ch, k) => {
        const x = x0 + k * (T + 1), y = row * (T + 2) + (k % 2), color = REGIONS[tones[i]].color;
        const box = (fill, a, b, w, h) => { g.fillStyle = fill; g.fillRect(x + a, y + b, w, h); };
        box(INK, 1, 0, T, T + 2); box(INK, 0, 1, T + 2, T);
        box(mix(color, INK, 0.25), 1, 1, T, T);
        box(color, 1, 1, T, T - 2);
        box(mix(color, WHITE, 0.6), 1, 1, T, 1); box(mix(color, WHITE, 0.6), 1, 1, 1, T - 2);
        if (ch === 'O') g.drawImage(faces.calm, x + 2, y + 2);
        else {
          const cols = window.PixelFont.boldColumns(ch), ox = Math.round((T + 2 - cols.length * 2) / 2);
          for (const [d, fill] of [[1, mix(color, WHITE, 0.6)], [0, FUR]]) {
            cols.forEach((bits, cx) => { for (let r = 0; r < 7; r++) if (bits >> r & 1) box(fill, ox + cx * 2, 4 + r * 2 + d, 2, 2); });
          }
        }
        i++;
      });
    });
    return c;
  }

  // ---------- mascot ----------
  class Grid {
    constructor(w, h) { this.w = w; this.h = h; this.px = new Array(w * h).fill(null); }
    set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
    ellipse(cx, cy, rx, ry, c, rot = 0) {
      const cs = Math.cos(rot), sn = Math.sin(rot);
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const dx = x - cx, dy = y - cy, u = (dx * cs + dy * sn) / rx, v = (dy * cs - dx * sn) / ry;
        if (u * u + v * v <= 1) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
      }
    }
    outline(c) {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push([x, y]);
      }
      add.forEach(([x, y]) => this.set(x, y, c));
    }
    draw(g, ox, oy) {
      this.px.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect(ox + (i % this.w), oy + Math.floor(i / this.w), 1, 1); } });
    }
  }

  const mascotCache = {};
  /** pose: { breath: 0|1, blink, ear: 0|1, happy } */
  function mascot(pose) {
    const key = [pose.breath, +pose.blink, pose.ear, +pose.happy].join();
    if (mascotCache[key]) return mascotCache[key];
    const m = new Grid(54, 58), M = 25.5, both = (f) => { f(-1); f(1); };
    const fur = (cx, cy, rx, ry, rot = 0) => { // dark limb with a soft rim light
      m.ellipse(cx, cy, rx, ry, RIM, rot);
      m.ellipse(cx + 0.4, cy + 1, rx - 0.6, ry - 0.8, FUR, rot);
    };
    const b = pose.breath;
    // body
    m.ellipse(M, 42, 13.5, 11, (x, y) => (y < 38 + b ? FUR : y > 50 || x > 35 ? CREAM : WHITE));
    // held bamboo
    m.rect(43, 17, 4, 35, '#8CCB5E'); m.rect(43, 17, 1, 35, '#C6EC8F'); m.rect(46, 17, 1, 35, '#62A548');
    [24, 33, 44].forEach((y) => { m.rect(42, y, 6, 1, '#A9DB74'); m.rect(43, y + 1, 4, 1, '#4E8F3C'); });
    m.ellipse(50, 18, 3.6, 1.7, '#7CC257', -0.6); m.ellipse(41.5, 14.5, 3.6, 1.8, '#7CC257', 0.7); m.ellipse(47, 13, 1.8, 3.8, '#93D168', 0.3);
    // feet and arms
    both((s) => {
      const x = M + s * 11.5;
      fur(x, 50, 7, 5.5);
      m.ellipse(x + s, 51.5, 3, 2.2, '#8E7F92');
      [-3, 0, 3].forEach((d) => m.rect(Math.round(x + s + d - 0.5), 47 + (d ? 1 : 0), 2, 1, '#8E7F92'));
    });
    fur(13, 40 + b, 4.6, 6.6, 0.35);
    fur(41, 38 + b, 6, 4.4, -0.35);
    // head
    const h = 20 + b;
    both((s) => {
      const lift = s < 0 ? pose.ear : 0;
      m.ellipse(M + s * (12.5 + lift), h - 11 - lift, 5.2, 5.2, FUR);
      m.ellipse(M + s * (12.3 + lift), h - 11.5 - lift, 2.4, 2.4, RIM);
    });
    m.ellipse(M, h, 17, 13.4, CREAM);
    m.ellipse(M - 0.5, h - 1.2, 16, 12.2, WHITE);
    both((s) => {
      m.ellipse(M + s * 12, h + 5.5, 2.8, 1.8, BLUSH);
      m.ellipse(M + s * 7, h + 0.5, 4.1, 5.3, FUR, s * 0.5);
      const e = s < 0 ? 17 : 31; // left edge of each 3px-wide eye
      if (pose.happy) { m.rect(e, h, 1, 1, WHITE); m.rect(e + 1, h - 1, 1, 1, WHITE); m.rect(e + 2, h, 1, 1, WHITE); }
      else if (pose.blink) m.rect(e, h + 1, 3, 1, '#A99FB5');
      else { m.rect(e + (s < 0 ? 1 : 0), h - 2, 2, 2, WHITE); m.rect(e + (s < 0 ? 0 : 2), h + 1, 1, 1, '#A99FB5'); }
    });
    m.rect(24, h + 4, 4, 2, FUR); m.rect(25, h + 6, 2, 1, FUR);
    [[23, 7], [24, 8], [25, 7], [26, 7], [27, 8], [28, 7]].forEach(([x, y]) => m.set(x, h + y, FUR));
    if (pose.happy) m.rect(25, h + 8, 2, 2, '#E8788C');
    m.outline('#1F1A26');
    const c = canvas(m.w, m.h);
    m.draw(c.getContext('2d'), 0, 0);
    return (mascotCache[key] = c);
  }

  /** Bamboo grove the mascot sits in. */
  function scene() {
    const s = new Grid(120, 76);
    const stalk = (x, top, w, tones) => {
      s.rect(x, top, w, 68 - top, tones[0]); s.rect(x, top, 1, 68 - top, tones[1]);
      for (let y = top + 7; y < 66; y += 12) { s.rect(x - 1, y, w + 2, 1, tones[1]); s.rect(x, y + 1, w, 1, tones[2]); }
    };
    const leaf = (x, y, dir, tone) => s.ellipse(x + dir * 4, y, 4.6, 1.7, tone, dir * 0.5);
    const far = ['#D5E8BE', '#E3F1D0', '#C0DBA6'], near = ['#B4D992', '#CFEBB0', '#97C276'];
    stalk(27, 14, 3, far); stalk(94, 10, 3, far); stalk(8, 24, 3, far); stalk(111, 28, 3, far);
    leaf(30, 22, 1, far[2]); leaf(93, 18, -1, far[2]); leaf(97, 30, 1, far[2]); leaf(7, 34, -1, far[2]);
    stalk(16, 6, 5, near); stalk(101, 18, 5, near);
    leaf(21, 14, 1, near[2]); leaf(21, 27, 1, near[0]); leaf(15, 19, -1, near[2]); leaf(15, 44, -1, near[0]);
    leaf(100, 26, -1, near[2]); leaf(106, 36, 1, near[2]); leaf(100, 50, -1, near[0]);
    s.ellipse(59.5, 69, 57, 6.5, '#A8D583'); s.ellipse(59.5, 68, 55, 5, '#C2E59E'); s.ellipse(59.5, 70, 30, 3, '#9CCB77');
    for (const x of [6, 13, 24, 30, 89, 98, 109]) { s.rect(x, 65, 1, 3, '#8ABF66'); s.rect(x + 2, 64, 1, 4, '#8ABF66'); s.rect(x + 4, 66, 1, 2, '#8ABF66'); }
    for (const [x, c] of [[19, '#F8A9BC'], [94, '#FFFFFF'], [105, '#F8A9BC']]) {
      s.set(x, 66, '#FFDF6B'); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => s.set(x + a, 66 + b, c));
    }
    const c = canvas(s.w, s.h);
    s.draw(c.getContext('2d'), 0, 0);
    return c;
  }

  /** Show a sprite at `scale` CSS px per art pixel, snapped to whole device pixels. */
  function show(sprite, scale, className) {
    const c = canvas(sprite.width, sprite.height);
    c.getContext('2d').drawImage(sprite, 0, 0);
    const dpr = window.devicePixelRatio || 1, s = Math.max(1, Math.round(scale * dpr)) / dpr;
    c.style.width = sprite.width * s + 'px';
    c.style.height = sprite.height * s + 'px';
    c.className = 'px ' + (className || '');
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  window.Art = {
    INK, REGIONS, PATTERNS, mix, canvas, faces, silhouette, makeX, icon, ruleCard, logo, mascot, show,
    scene: scene(), bamboo: fromMap(BAMBOO, LEAFY), snapped: fromMap(SNAPPED, FADED),
  };
})();
