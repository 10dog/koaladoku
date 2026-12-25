/* All artwork. Everything is plotted on small pixel grids at runtime; there are no image files. */
(function () {
  'use strict';
  const INK = '#5E4752', FUR = '#2E2735', WHITE = '#FFFFFF', BLUSH = '#F2A0AE', EAR = '#F3B9C3';
  const GRAY = '#A9ADBE', GRAY_HI = '#CDD1DC', GRAY_LO = '#878BA0', FLUFF = '#F3EFF2';

  const REGIONS = [
    { name: 'pink', color: '#F8A9BC' }, { name: 'orange', color: '#FCC084' }, { name: 'yellow', color: '#FBEA88' },
    { name: 'green', color: '#B3DC8C' }, { name: 'teal', color: '#86D6CB' }, { name: 'blue', color: '#98C5F7' },
    { name: 'purple', color: '#C3ABF2' }, { name: 'brown', color: '#CDAA8D' }, { name: 'red', color: '#F28B82' },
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

  /** Small pixel plotter for shapes that are easier to build than to type out. */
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

  // ---------- koala face (left half; mirrored) ----------
  const FACE = [
    '..KKKK.....', '.KLLLLK....', 'KLGGGGGKKKK', 'KGGFFFGGLLL', 'KGFIIFGGLGG', 'KGFIIIGGGGG', 'KGFFIIGGGGG',
    'KDFFFGGGGGG', '.KDFSEEGGNN', '..KDEEEGGNH', '...KEEEGNNN', '...KPPGGNNN', '...KPPMMMNN', '...KDGMKMMK',
    '....KDMMKKM', '....KDDMMMM', '.....KKDDDD', '.......KKKK',
  ];
  const MOODS = {
    calm: {},
    blink: { 8: '.KDFGGGGGNN', 9: '..KDGGGGGNH', 10: '...KEEEGNNN' },
    happy: { 8: '.KDFGEEGGNN', 9: '..KDEGGEGNH', 10: '...KGGGGNNN' },
    sad: { 8: '.KDFEEGGGNN', 9: '..KDGGEGGNH', 10: '...KEEGGNNN', 13: '...KDGMMMKK', 14: '....KDMMKMM' },
  };
  const faceRows = (mood) => FACE.map((r, y) => {
    const half = MOODS[mood][y] || r;
    return half + [...half].reverse().join('');
  });
  const FACE_PAL = {
    K: FUR, G: GRAY, L: GRAY_HI, D: GRAY_LO, F: FLUFF, I: EAR, M: FLUFF, P: BLUSH, N: FUR, H: '#7C7389', E: FUR, S: WHITE,
  };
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

  /** One-colour koala shape for the progress bar. */
  function silhouette(ci, pattern) {
    const rows = faceRows('calm'), color = REGIONS[ci].color, dark = mix(color, INK, 0.72), mid = mix(color, INK, 0.28);
    const c = canvas(22, 18), g = c.getContext('2d');
    const solid = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== '.';
    for (let y = 0; y < 18; y++) for (let x = 0; x < 22; x++) {
      if (!solid(x, y)) continue;
      const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
      const shade = 'KENSHI'.includes(rows[y][x]) || (pattern && PATTERNS[ci](x, y));
      g.fillStyle = edge ? dark : shade ? mid : color;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // ---------- small props ----------
  const LEAF_TONES = { ink: '#35604F', stem: '#8C6A55', hi: '#A9DDB4', mid: '#74BC90', lo: '#549C78' };
  const DRY_TONES = { ink: '#BBA999', stem: '#CDBBAA', hi: '#EFE5D8', mid: '#E0D2C2', lo: '#D2C1AF' };
  /** Life token: a sprig of gum leaves, or the dry twig left when it is lost. */
  function sprig(lost) {
    const m = new Grid(13, 18), t = lost ? DRY_TONES : LEAF_TONES;
    const leaf = (x, y, rot, len = 5.2) => { // long gum leaf hanging from the twig
      m.ellipse(x, y, 1.9, len, t.lo, rot);
      m.ellipse(x - 0.4, y - 0.3, 1.3, len - 0.7, t.mid, rot);
      m.ellipse(x - 0.5, y - 1, 0.5, len - 2.2, t.hi, rot);
    };
    if (lost) { leaf(3.2, 12, 0.6, 3.6); m.rect(9, 5, 1, 3, t.stem); m.rect(6, 5, 1, 2, t.stem); }
    else { leaf(2.9, 9.6, 0.38); leaf(9.3, 9.6, -0.38); leaf(6, 11, 0, 5.4); }
    m.rect(1, 3, 11, 1, t.stem); m.rect(2, 4, 9, 1, t.stem); m.rect(4, 2, 1, 1, t.stem);
    if (!lost) { m.ellipse(6, 3, 2, 1.6, '#F2849A'); m.rect(5, 2, 2, 1, '#FFD0D9'); m.set(6, 4, '#FFDF6B'); } // gum blossom
    m.outline(t.ink);
    const c = canvas(m.w, m.h);
    m.draw(c.getContext('2d'), 0, 0);
    return c;
  }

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
    crown: ['o....oo....o', 'oo..oYYo..oo', 'oYo.oYYo.oYo', 'oYYooYYooYYo', 'oYYYYYYYYYYo', 'oYWWYYYYWYYo', 'oYYYYYYYYYYo', '.oooooooooo.'],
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
    const mini = fromMap(['GG...GG', 'GIGGGIG', 'GGGGGGG', '.EGNGE.', '.GGNGG.', '..GGG..'], { ...FACE_PAL, G: '#8B8FA3' });
    const x = fromMap(['#.#', '.#.', '#.#'], { '#': kind === 'touch' ? '#C9505F' : INK });
    const koalas = kind === 'color' ? [0, 5, 7] : [4];
    const marks = kind === 'color' ? [] : kind === 'line' ? [1, 3, 5, 7] : [0, 1, 2, 3, 5, 6, 7, 8];
    colors.forEach((col, i) => {
      const px = 1 + (i % 3) * (S + 1), py = 1 + Math.floor(i / 3) * (S + 1);
      g.fillStyle = col; g.fillRect(px, py, S, S);
      if (koalas.includes(i)) g.drawImage(mini, px + 1, py + 2);
      if (marks.includes(i)) g.drawImage(x, px + 3, py + 3);
    });
    return c;
  }

  // ---------- logo: both O's are koalas ----------
  function logo() {
    const T = 22, words = ['KOALA', 'DOKU'], c = canvas(5 * (T + 1) + 1, 2 * T + 6), g = c.getContext('2d');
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
        if (ch === 'O') g.drawImage(faces.calm, x + 1, y + 3);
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
  const mascotCache = {};
  /** pose: { breath: 0|1, blink, ear: 0|1, happy } */
  function mascot(pose) {
    const key = [pose.breath, +pose.blink, pose.ear, +pose.happy].join();
    if (mascotCache[key]) return mascotCache[key];
    const m = new Grid(54, 60), M = 25.5, EDGE = '#5F6277', both = (f) => { f(-1); f(1); };
    const limb = (cx, cy, rx, ry, rot = 0) => { // soft inner line so gray limbs read against the gray body
      m.ellipse(cx, cy, rx, ry, EDGE, rot);
      m.ellipse(cx, cy, rx - 1, ry - 1, GRAY_LO, rot);
      m.ellipse(cx - 0.3, cy - 0.8, rx - 1.5, ry - 1.6, GRAY, rot);
    };
    const b = pose.breath, h = 23 + b;
    // body with a fluffy bib
    m.ellipse(M, 44, 13, 11.5, GRAY_LO);
    m.ellipse(M - 0.6, 43, 12, 10.5, GRAY);
    m.ellipse(M, 45, 8, 9, FLUFF);
    [[21, 49], [24, 51], [28, 50], [30, 47], [22, 45]].forEach(([x, y]) => m.rect(x, y, 2, 1, '#DAD3DB'));
    // feet with dark pads
    both((s) => {
      const x = M + s * 11.5;
      limb(x, 52, 7, 5.6);
      m.ellipse(x + s * 0.5, 53.5, 3, 2.1, '#6B6478');
      [-3, 0, 3].forEach((d) => m.rect(Math.round(x + s * 0.5 + d - 0.5), d ? 50 : 49, 2, 1, '#6B6478'));
    });
    // near paw holds a gum sprig, far arm hugs the tree
    m.rect(17, 34 + b, 1, 12, '#8C6A55');
    [[13.5, 38, -0.7], [21, 40, 0.7], [14, 45, -0.7]].forEach(([x, y, r]) => {
      m.ellipse(x, y + b, 4.2, 2, '#549C78', r); m.ellipse(x, y + b - 0.6, 3.6, 1.2, '#8ACD9F', r);
    });
    limb(13, 43 + b, 5, 6, 0.4);
    [16, 18].forEach((x) => m.rect(x, 43 + b, 1, 2, FUR));
    limb(41.5, 41 + b, 8, 4.4, -0.25);
    [[47, 37], [48, 39], [48, 41]].forEach(([x, y]) => m.rect(x, y + b, 2, 1, FUR));
    // big fluffy ears
    both((s) => {
      const lift = s < 0 ? pose.ear : 0, x = M + s * (15.5 + lift), y = h - 9 - lift;
      m.ellipse(x, y, 8.4, 8.2, GRAY_LO);
      m.ellipse(x - 0.4, y - 0.7, 7.6, 7.2, GRAY);
      m.ellipse(x - 0.4, y - 5.6, 4, 1.3, GRAY_HI);
      m.ellipse(x + s * 0.4, y + 1.2, 5.6, 5.4, FLUFF);
      m.ellipse(x + s * 0.2, y + 0.4, 3.2, 3.2, EAR);
      [[-2, 3], [0, 2], [2, 3], [-3, 1], [3, 1]].forEach(([dx, dy]) => m.rect(Math.round(x + dx), Math.round(y + dy), 1, 3, FLUFF)); // tufts
      [[7, 5], [8, 2], [5, 7]].forEach(([dx, dy]) => m.rect(Math.round(x + s * dx), Math.round(y + dy), 1, 2, FLUFF)); // shaggy rim
    });
    // head
    m.ellipse(M, h, 15.6, 13.6, EDGE);
    m.ellipse(M, h, 15, 13, GRAY_LO);
    m.ellipse(M - 0.4, h - 1, 14.4, 12, GRAY);
    m.ellipse(M - 0.5, h - 9.6, 7.5, 1.7, GRAY_HI);
    m.ellipse(M, h + 8.4, 8.5, 4.2, FLUFF);
    both((s) => {
      m.ellipse(M + s * 10.5, h + 5.6, 2.8, 1.8, BLUSH);
      const e = s < 0 ? 15 : 33; // left edge of each 4px-wide eye
      if (pose.happy) { m.rect(e, h, 1, 2, FUR); m.rect(e + 1, h - 1, 2, 1, FUR); m.rect(e + 3, h, 1, 2, FUR); }
      else if (pose.blink) { m.rect(e, h + 1, 4, 1, FUR); m.rect(e + (s < 0 ? -1 : 4), h, 1, 1, FUR); }
      else {
        m.rect(e, h - 1, 4, 4, FUR); m.rect(e + 1, h - 2, 2, 6, FUR);
        m.rect(e + 1, h - 1, 2, 2, WHITE); m.rect(e + 2, h + 2, 1, 1, '#8E86A0');
      }
    });
    m.ellipse(M, h + 2.6, 3.7, 5.4, FUR);
    m.rect(24, h - 1, 2, 2, '#8E86A0'); m.rect(24, h + 1, 1, 1, '#8E86A0');
    [[22, 9], [23, 10], [24, 10], [25, 9], [26, 9], [27, 10], [28, 10], [29, 9]].forEach(([x, y]) => m.set(x, h + y, FUR));
    if (pose.happy) m.rect(25, h + 10, 2, 2, '#E8788C');
    m.outline('#2A2533');
    const c = canvas(m.w, m.h);
    m.draw(c.getContext('2d'), 0, 0);
    return (mascotCache[key] = c);
  }

  /** Gum tree grove; the koala hugs the big trunk on the right. */
  function scene() {
    const s = new Grid(120, 76);
    const puff = (x, y, rx, ry, [lo, mid, hi]) => { s.ellipse(x, y, rx, ry, lo); s.ellipse(x - 0.5, y - 1.2, rx - 1, ry - 1.2, mid); s.ellipse(x - rx * 0.25, y - ry * 0.45, rx * 0.5, ry * 0.3, hi); };
    const far = ['#C9E0CB', '#D8EAD6', '#E6F2E2'], near = ['#6FB08A', '#93CBA3', '#BCE3C0'];
    for (const [x, top] of [[10, 26], [28, 20], [110, 24]]) { s.rect(x, top, 3, 68 - top, '#EADFD0'); s.rect(x + 2, top, 1, 68 - top, '#DDCFBD'); }
    puff(11, 25, 11, 7, far); puff(30, 17, 12, 8, far); puff(111, 23, 10, 7, far);
    // main trunk: pale bark with peeling patches
    const L = 77, W = 11;
    s.rect(L, 0, W, 69, '#EBD9C3'); s.rect(L, 0, 2, 69, '#F8ECDC'); s.rect(L + W - 3, 0, 3, 69, '#D0B79D');
    s.rect(L - 1, 0, 1, 69, '#8C6A55'); s.rect(L + W, 0, 1, 69, '#8C6A55');
    [[3, 18, 3, 5], [5, 31, 4, 3], [2, 50, 3, 6], [6, 58, 3, 5], [4, 42, 2, 3]].forEach(([x, y, w, t]) => { s.rect(L + x, y, w, t, '#C9AE95'); s.rect(L + x, y, w, 1, '#B3967D'); });
    s.rect(L - 3, 66, W + 6, 4, '#8C6A55'); s.rect(L - 2, 65, W + 4, 4, '#EBD9C3'); s.rect(L + W - 1, 65, 3, 4, '#D0B79D');
    for (let i = 0; i < 16; i++) { s.rect(L + W + i, 26 - Math.round(i * 0.7), 1, 4, i % 5 ? '#DEC8B0' : '#C9AE95'); s.set(L + W + i, 30 - Math.round(i * 0.7), '#8C6A55'); }
    puff(66, 4, 13, 7, near); puff(98, 6, 16, 9, near); puff(82, 2, 14, 7, near); puff(106, 14, 10, 6, near);
    for (const [x, y] of [[56, 9], [62, 11], [70, 10], [94, 16], [101, 20], [110, 20], [114, 17]]) { // hanging leaves
      s.rect(x, y, 2, 3, near[0]); s.rect(x, y + 3, 1, 3, near[0]); s.set(x, y, near[1]);
    }
    s.ellipse(59.5, 70, 57, 6, '#A8D583'); s.ellipse(59.5, 69.4, 55, 4.6, '#C2E59E'); s.ellipse(59.5, 72, 30, 2.6, '#9CCB77');
    for (const x of [6, 13, 24, 30, 92, 98, 109]) { s.rect(x, 66, 1, 3, '#8ABF66'); s.rect(x + 2, 65, 1, 4, '#8ABF66'); s.rect(x + 4, 67, 1, 2, '#8ABF66'); }
    for (const [x, c] of [[19, '#F8A9BC'], [95, '#FFFFFF'], [105, '#F8A9BC']]) {
      s.set(x, 67, '#FFDF6B'); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => s.set(x + a, 67 + b, c));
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
    scene: scene(), leaf: sprig(false), dry: sprig(true),
  };
})();
