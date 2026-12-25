/* All artwork: cohesive fine-grain pixel art plotted on crisp pixel grids at runtime. */
(function () {
  'use strict';
  const INK = '#6A4E4C', OUTLINE = '#4C3A45', FUR = '#382D3C', WHITE = '#FFFFFF';
  const BLUSH = '#F4A2B2', EAR = '#F4BCC6';
  const GRAY = '#B0B4C6', GRAY_HI = '#D4D8E4', GRAY_LO = '#8D91A6', FLUFF = '#F6F2F4';

  const REGIONS = [
    { name: 'pink', color: '#F39AB8' }, { name: 'orange', color: '#F7A663' }, { name: 'yellow', color: '#E6C253' },
    { name: 'green', color: '#A2D485' }, { name: 'teal', color: '#50B8A8' }, { name: 'blue', color: '#7BBCE8' },
    { name: 'purple', color: '#9F83DE' }, { name: 'brown', color: '#AE754D' }, { name: 'red', color: '#E87C78' },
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
  function fromMap(rows, palette) {
    const c = canvas(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (palette[ch]) { g.fillStyle = palette[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return c;
  }

  /** Crisp pixel plotter for rounded, fine-grain pixel art. */
  class Grid {
    constructor(w, h) { this.w = w; this.h = h; this.px = new Array(w * h).fill(null); }
    set(x, y, c) {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix >= 0 && iy >= 0 && ix < this.w && iy < this.h) this.px[iy * this.w + ix] = c;
    }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
    roundRect(x, y, w, h, r, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const dx = i < r ? r - 0.5 - i : i >= w - r ? i - (w - r - 0.5) : 0;
        const dy = j < r ? r - 0.5 - j : j >= h - r ? j - (h - r - 0.5) : 0;
        if (dx * dx + dy * dy <= r * r) this.set(x + i, y + j, c);
      }
    }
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
    toCanvas() {
      const c = canvas(this.w, this.h), g = c.getContext('2d');
      this.px.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect(i % this.w, Math.floor(i / this.w), 1, 1); } });
      return c;
    }
    draw(g, ox, oy) {
      this.px.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect(ox + (i % this.w), oy + Math.floor(i / this.w), 1, 1); } });
    }
  }

  // ---------- fine-grain koala face (36 x 30) ----------
  function buildFace(mood) {
    const m = new Grid(36, 30), M = 17.5, H = 16.0;
    const both = (fn) => { fn(-1); fn(1); };

    // Big fluffy round ears
    both((s) => {
      const ex = M + s * 9.8, ey = 10.6;
      m.ellipse(ex, ey, 6.2, 6.0, GRAY_LO);
      m.ellipse(ex - s * 0.2, ey - 0.5, 5.6, 5.4, GRAY);
      m.ellipse(ex - s * 0.2, ey - 4.1, 3.0, 1.0, GRAY_HI);
      m.ellipse(ex + s * 0.3, ey + 0.9, 4.1, 4.0, FLUFF);
      m.ellipse(ex + s * 0.2, ey + 0.5, 2.5, 2.5, EAR);
      // Tiny fluffy ear tuft pixels
      m.set(ex + s * 4.5, ey + 2.5, FLUFF);
      m.set(ex + s * 4.8, ey + 1.0, FLUFF);
    });

    // Round head
    m.ellipse(M, H, 11.2, 9.9, GRAY_LO);
    m.ellipse(M, H - 0.7, 10.7, 9.2, GRAY);
    m.ellipse(M, H - 7.4, 5.4, 1.3, GRAY_HI);
    m.ellipse(M, H + 6.2, 6.4, 3.1, FLUFF);

    // Rosy cheeks
    both((s) => m.ellipse(M + s * 7.2, H + 3.8, 2.0, 1.2, BLUSH));

    // Eyes
    both((s) => {
      const ex = s < 0 ? 11 : 22; // 3px wide eyes
      if (mood === 'happy') {
        m.set(ex, H, FUR); m.set(ex + 1, H - 1, FUR); m.set(ex + 2, H, FUR);
      } else if (mood === 'blink') {
        m.rect(ex, H + 1, 3, 1, FUR);
        m.set(ex + (s < 0 ? -1 : 3), H, FUR);
      } else if (mood === 'sad') {
        m.rect(ex, H, 3, 2, FUR);
        m.set(ex + (s < 0 ? 0 : 2), H - 1, FUR);
        m.set(ex + 1, H, WHITE);
      } else {
        m.rect(ex, H - 1, 3, 3, FUR);
        m.set(ex + 1, H - 2, FUR); m.set(ex + 1, H + 2, FUR);
        m.set(ex + 1, H - 1, WHITE);
        m.set(ex + (s < 0 ? 2 : 0), H + 1, '#857C96');
      }
    });

    // Classic plump koala nose
    m.ellipse(M, H + 1.8, 2.5, 3.6, FUR);
    m.rect(16, H - 1, 1, 2, '#857C96');

    // Mouth
    if (mood === 'sad') {
      m.rect(16, H + 7, 4, 1, FUR);
      m.set(15, H + 8, FUR); m.set(20, H + 8, FUR);
    } else {
      m.set(15, H + 6, FUR); m.set(16, H + 7, FUR); m.set(17, H + 6, FUR);
      m.set(18, H + 6, FUR); m.set(19, H + 7, FUR); m.set(20, H + 6, FUR);
      if (mood === 'happy') m.rect(17, H + 7, 2, 1, '#E8788C');
    }

    m.outline(OUTLINE);
    return m.toCanvas();
  }

  const faces = {
    calm: buildFace('calm'),
    blink: buildFace('blink'),
    happy: buildFace('happy'),
    sad: buildFace('sad'),
  };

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

  /** Fine-grain pastel koala silhouette for the progress bar. */
  function silhouette(ci, pattern) {
    const color = REGIONS[ci].color;
    const hi = mix(color, WHITE, 0.32);
    const edge = mix(color, OUTLINE, 0.26);
    const patCol = mix(color, OUTLINE, 0.22);
    const m = new Grid(36, 30), M = 17.5, H = 16.0;
    const fillFn = (x, y) => (pattern && PATTERNS[ci](x >> 1, y >> 1) ? patCol : color);
    [-1, 1].forEach((s) => m.ellipse(M + s * 9.8, 10.6, 6.2, 6.0, fillFn));
    m.ellipse(M, H, 11.2, 9.9, fillFn);
    [-1, 1].forEach((s) => m.ellipse(M + s * 10.0, 11.1, 2.7, 2.7, hi));
    m.outline(edge);
    return m.toCanvas();
  }

  // ---------- fine-grain gum leaf life token (20 x 26) ----------
  const LEAF_TONES = { ink: '#3F6A56', stem: '#96725B', hi: '#B5E4BE', mid: '#7CC397', lo: '#5AA27E' };
  const DRY_TONES = { ink: '#BDA99B', stem: '#D0BEB0', hi: '#F1E8DD', mid: '#E3D6C7', lo: '#D4C3B2' };
  function sprig(lost) {
    const m = new Grid(20, 26), t = lost ? DRY_TONES : LEAF_TONES;
    const leaf = (x, y, rot, len = 7.4) => {
      m.ellipse(x, y, 2.6, len, t.lo, rot);
      m.ellipse(x - 0.5, y - 0.4, 1.9, len - 0.9, t.mid, rot);
      m.ellipse(x - 0.7, y - 1.4, 0.8, len - 3.0, t.hi, rot);
    };
    if (lost) {
      leaf(5.2, 17.2, 0.55, 5.2);
      m.rect(13, 8, 2, 4, t.stem);
      m.rect(9, 8, 2, 3, t.stem);
    } else {
      leaf(4.8, 14.2, 0.36, 7.2);
      leaf(14.2, 14.2, -0.36, 7.2);
      leaf(9.5, 16.0, 0, 7.6);
    }
    m.rect(2, 5, 16, 2, t.stem);
    m.rect(4, 6, 12, 1, t.stem);
    m.rect(7, 3, 2, 2, t.stem);
    if (!lost) {
      m.ellipse(9.5, 5.0, 2.9, 2.3, '#F38AA0');
      m.ellipse(9.2, 4.4, 1.6, 1.1, '#FFD3DC');
      m.rect(9, 5, 2, 2, '#FFE06B');
    }
    m.outline(t.ink);
    return m.toCanvas();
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

  // ---------- crisp 16x16 fine-pixel icons ----------
  const ICONS = {
    back: [
      '......##........',
      '.....###........',
      '....####........',
      '...###########..',
      '..#############.',
      '..#############.',
      '...###########..',
      '....####........',
      '.....###........',
      '......##........',
    ],
    gear: [
      '.....######.....',
      '.....######.....',
      '..##.######.##..',
      '.##############.',
      '.##############.',
      '#####......#####',
      '####........####',
      '####........####',
      '####........####',
      '#####......#####',
      '.##############.',
      '.##############.',
      '..##.######.##..',
      '.....######.....',
      '.....######.....',
    ],
    undo: [
      '....##..........',
      '...###..........',
      '..###########...',
      '.#############..',
      '..#############.',
      '...###.....####.',
      '....##......###.',
      '............###.',
      '...........####.',
      '....##########..',
      '....#########...',
    ],
    play: [
      '##........',
      '####......',
      '######....',
      '########..',
      '##########',
      '##########',
      '########..',
      '######....',
      '####......',
      '##........',
    ],
    bulb: [
      '....oooooooo....',
      '..ooYYYYYYYYoo..',
      '.oYYWWYYYYYYYYo.',
      '.oYWWYYYYYYYYYo.',
      '.oYWYYYYYYYYYYo.',
      '.oYYYYYYYYYYYYo.',
      '..oYYYYYYYYYYo..',
      '...ooYYYYYYoo...',
      '....oYYYYYYo....',
      '....oooooooo....',
      '....oGGGGGGoo...',
      '....oGGGGGGoo...',
      '.....oooooo.....',
      '......oooo......',
    ],
    calendar: [
      '...oo......oo...',
      '.oooooooooooooo.',
      'oRRRRRRRRRRRRRRo',
      'oRRRRRRRRRRRRRRo',
      'oRRRRRRRRRRRRRRo',
      'oooooooooooooooo',
      'oWWWWWWWWWWWWWWo',
      'oWWGGWWGGWWGGWWo',
      'oWWGGWWGGWWGGWWo',
      'oWWWWWWWWWWWWWWo',
      'oWWGGWWRRWWGGWWo',
      'oWWGGWWRRWWGGWWo',
      'oWWWWWWWWWWWWWWo',
      '.oooooooooooooo.',
    ],
    grid: [
      '.oooooooooooooo.',
      'oPPPooYYYYooBBBo',
      'oPPPooYYYYooBBBo',
      'oPPPooYYYYooBBBo',
      'oooooooooooooooo',
      'oTTTooVVVVooPPPo',
      'oTTTooVVVVooPPPo',
      'oTTTooVVVVooPPPo',
      'oooooooooooooooo',
      'oYYYooBBBBooTTTo',
      'oYYYooBBBBooTTTo',
      'oYYYooBBBBooTTTo',
      '.oooooooooooooo.',
    ],
    lock: [
      '...oooooo...',
      '..oo....oo..',
      '..oo....oo..',
      '..oo....oo..',
      '.oooooooooo.',
      'oYYYYYYYYYYo',
      'oYYYYooYYYYo',
      'oYYYYooYYYYo',
      'oYYYYooYYYYo',
      'oYYYYYYYYYYo',
      '.oooooooooo.',
    ],
    check: [
      '.........###',
      '........####',
      '.......####.',
      '##....####..',
      '###..####...',
      '.#######....',
      '..#####.....',
      '...###......',
    ],
    close: [
      '##......##',
      '###....###',
      '.###..###.',
      '..######..',
      '...####...',
      '...####...',
      '..######..',
      '.###..###.',
      '###....###',
      '##......##',
    ],
    crown: [
      'o.....oo.....o',
      'oo...oYYo...oo',
      'oYo..oYYo..oYo',
      'oYYooYYYYooYYo',
      'oYYYYYYYYYYYYo',
      'oYYWWYYYYWWYYo',
      'oYYYYYYYYYYYYo',
      '.oooooooooooo.',
    ],
    install: [
      '.....##.....',
      '.....##.....',
      '.....##.....',
      '..########..',
      '...######...',
      '....####....',
      '.....##.....',
      '##........##',
      '############',
      '.##########.',
    ],
  };
  const ICON_PAL = {
    '#': INK, o: OUTLINE, Y: '#F7D05A', W: '#FFFFFF', G: '#D8CCC8', R: '#F08596', P: '#F39AB8', B: '#7BBCE8', T: '#50B8A8', V: '#9F83DE',
  };
  const icon = (name, tint) => fromMap(ICONS[name], tint ? { ...ICON_PAL, '#': tint } : ICON_PAL);

  // ---------- rule cards: crisp rounded-pixel 3x3 mini-boards ----------
  function ruleCard(kind) {
    const S = 11, G = 2, W = 3 * S + 2 * G;
    const m = new Grid(W, W);
    const warm = '#DFC8B8', soft = '#ECE0D6', active = '#A87D66';
    const colors = kind === 'color'
      ? [active, active, soft, active, soft, soft, active, soft, soft]
      : kind === 'line'
        ? [active, soft, active, soft, active, soft, soft, active, soft]
        : [active, active, active, active, soft, active, active, active, active];
    const mini = fromMap([
      '.oo...oo.',
      'oGIoooIGo',
      'oGGGGGGGo',
      '.oEGNGEo.',
      '.oGGNGGo.',
      '..ooooo..',
    ], { o: OUTLINE, G: GRAY, I: EAR, E: FUR, N: FUR });
    const koalas = kind === 'color' ? [4] : kind === 'line' ? [1] : [4];
    const marks = kind === 'color' ? [0, 1, 3, 6] : kind === 'line' ? [0, 2, 4, 7] : [0, 1, 2, 3, 5, 6, 7, 8];

    colors.forEach((col, i) => {
      const px = (i % 3) * (S + G), py = Math.floor(i / 3) * (S + G);
      const fill = kind === 'color' && i === 4 ? warm : col;
      m.roundRect(px, py, S, S, 2, fill);
      if (marks.includes(i)) {
        for (let d = 0; d < 5; d++) {
          m.set(px + 3 + d, py + 3 + d, WHITE);
          m.set(px + 7 - d, py + 3 + d, WHITE);
        }
      }
    });
    const c = m.toCanvas(), g = c.getContext('2d');
    koalas.forEach((i) => {
      const px = (i % 3) * (S + G), py = Math.floor(i / 3) * (S + G);
      g.drawImage(mini, px + 1, py + 2);
    });
    return c;
  }

  // ---------- clean rounded-pixel logo matching the board tiles ----------
  function logo() {
    const T = 30, GAP = 3, words = ['KOALA', 'DOKU'];
    const c = canvas(5 * T + 4 * GAP + 2, 2 * T + GAP + 6), g = c.getContext('2d');
    const tones = [0, 1, 2, 3, 4, 5, 0, 6, 2];
    let idx = 0;

    // Small 22x18 koala face for the O tiles
    const miniFace = (() => {
      const mf = new Grid(22, 18), M = 10.5, H = 9.5;
      [-1, 1].forEach((s) => {
        mf.ellipse(M + s * 6.0, 6.2, 3.8, 3.6, GRAY);
        mf.ellipse(M + s * 6.2, 6.5, 2.0, 2.0, EAR);
      });
      mf.ellipse(M, H, 6.8, 6.0, GRAY);
      mf.ellipse(M, H + 3.5, 4.0, 2.0, FLUFF);
      [-1, 1].forEach((s) => {
        mf.set(M + s * 4.4, H + 2.2, BLUSH);
        mf.rect(s < 0 ? 7 : 13, H - 1, 2, 2, FUR);
        mf.set(s < 0 ? 7 : 13, H - 1, WHITE);
      });
      mf.ellipse(M, H + 1.0, 1.6, 2.3, FUR);
      mf.outline(OUTLINE);
      return mf.toCanvas();
    })();

    words.forEach((word, row) => {
      const x0 = row ? Math.round((T + GAP) / 2) + 1 : 1;
      [...word].forEach((ch, k) => {
        const x = x0 + k * (T + GAP), y = row * (T + GAP + 1) + (k % 2 ? 1 : 0);
        const color = REGIONS[tones[idx]].color;
        const border = mix(color, OUTLINE, 0.34);
        const shade = mix(color, OUTLINE, 0.14);
        const sheen = mix(color, WHITE, 0.22);

        const tile = new Grid(T, T + 2);
        tile.roundRect(0, 1, T, T + 1, 6, border);
        tile.roundRect(0, 0, T, T, 6, border);
        tile.roundRect(1, 1, T - 2, T - 2, 5, shade);
        tile.roundRect(1, 1, T - 2, T - 4, 5, color);
        tile.rect(5, 2, T - 10, 1, sheen);
        tile.draw(g, x, y);

        if (ch === 'O') {
          g.drawImage(miniFace, x + Math.floor((T - miniFace.width) / 2), y + Math.floor((T - miniFace.height) / 2));
        } else {
          const cols = window.PixelFont.boldColumns(ch);
          const ox = x + Math.round((T - cols.length * 2) / 2);
          const oy = y + 7;
          for (const [dy, fill] of [[2, mix(color, OUTLINE, 0.30)], [0, WHITE]]) {
            g.fillStyle = fill;
            cols.forEach((bits, cx) => {
              for (let r = 0; r < 7; r++) if (bits >> r & 1) g.fillRect(ox + cx * 2, oy + r * 2 + dy, 2, 2);
            });
          }
        }
        idx++;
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
    const m = new Grid(54, 60), M = 25.5, EDGE = '#69667A', both = (f) => { f(-1); f(1); };
    const limb = (cx, cy, rx, ry, rot = 0) => {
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
      m.ellipse(x, y + b, 4.2, 2, '#5AA27E', r); m.ellipse(x, y + b - 0.6, 3.6, 1.2, '#8FD0A3', r);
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
      [[-2, 3], [0, 2], [2, 3], [-3, 1], [3, 1]].forEach(([dx, dy]) => m.rect(Math.round(x + dx), Math.round(y + dy), 1, 3, FLUFF));
      [[7, 5], [8, 2], [5, 7]].forEach(([dx, dy]) => m.rect(Math.round(x + s * dx), Math.round(y + dy), 1, 2, FLUFF));
    });
    // head
    m.ellipse(M, h, 15.6, 13.6, EDGE);
    m.ellipse(M, h, 15, 13, GRAY_LO);
    m.ellipse(M - 0.4, h - 1, 14.4, 12, GRAY);
    m.ellipse(M - 0.5, h - 9.6, 7.5, 1.7, GRAY_HI);
    m.ellipse(M, h + 8.4, 8.5, 4.2, FLUFF);
    both((s) => {
      m.ellipse(M + s * 10.5, h + 5.6, 2.8, 1.8, BLUSH);
      const e = s < 0 ? 15 : 33;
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
    m.outline(OUTLINE);
    const c = m.toCanvas();
    return (mascotCache[key] = c);
  }

  /** Gum tree grove; the koala hugs the big trunk on the right. */
  function scene() {
    const s = new Grid(120, 76);
    const puff = (x, y, rx, ry, [lo, mid, hi]) => { s.ellipse(x, y, rx, ry, lo); s.ellipse(x - 0.5, y - 1.2, rx - 1, ry - 1.2, mid); s.ellipse(x - rx * 0.25, y - ry * 0.45, rx * 0.5, ry * 0.3, hi); };
    const far = ['#CCE2CE', '#DAEBD8', '#E8F3E4'], near = ['#73B38D', '#95CCA5', '#BFE4C3'];
    for (const [x, top] of [[10, 26], [28, 20], [110, 24]]) { s.rect(x, top, 3, 68 - top, '#EADFD0'); s.rect(x + 2, top, 1, 68 - top, '#DDCFBD'); }
    puff(11, 25, 11, 7, far); puff(30, 17, 12, 8, far); puff(111, 23, 10, 7, far);
    const L = 77, W = 11;
    s.rect(L, 0, W, 69, '#EBD9C3'); s.rect(L, 0, 2, 69, '#F8ECDC'); s.rect(L + W - 3, 0, 3, 69, '#D0B79D');
    s.rect(L - 1, 0, 1, 69, '#93715C'); s.rect(L + W, 0, 1, 69, '#93715C');
    [[3, 18, 3, 5], [5, 31, 4, 3], [2, 50, 3, 6], [6, 58, 3, 5], [4, 42, 2, 3]].forEach(([x, y, w, t]) => { s.rect(L + x, y, w, t, '#C9AE95'); s.rect(L + x, y, w, 1, '#B3967D'); });
    s.rect(L - 3, 66, W + 6, 4, '#93715C'); s.rect(L - 2, 65, W + 4, 4, '#EBD9C3'); s.rect(L + W - 1, 65, 3, 4, '#D0B79D');
    for (let i = 0; i < 16; i++) { s.rect(L + W + i, 26 - Math.round(i * 0.7), 1, 4, i % 5 ? '#DEC8B0' : '#C9AE95'); s.set(L + W + i, 30 - Math.round(i * 0.7), '#93715C'); }
    puff(66, 4, 13, 7, near); puff(98, 6, 16, 9, near); puff(82, 2, 14, 7, near); puff(106, 14, 10, 6, near);
    for (const [x, y] of [[56, 9], [62, 11], [70, 10], [94, 16], [101, 20], [110, 20], [114, 17]]) {
      s.rect(x, y, 2, 3, near[0]); s.rect(x, y + 3, 1, 3, near[0]); s.set(x, y, near[1]);
    }
    s.ellipse(59.5, 70, 57, 6, '#A8D583'); s.ellipse(59.5, 69.4, 55, 4.6, '#C2E59E'); s.ellipse(59.5, 72, 30, 2.6, '#9CCB77');
    for (const x of [6, 13, 24, 30, 92, 98, 109]) { s.rect(x, 66, 1, 3, '#8ABF66'); s.rect(x + 2, 65, 1, 4, '#8ABF66'); s.rect(x + 4, 67, 1, 2, '#8ABF66'); }
    for (const [x, c] of [[19, '#F8A9BC'], [95, '#FFFFFF'], [105, '#F8A9BC']]) {
      s.set(x, 67, '#FFDF6B'); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => s.set(x + a, 67 + b, c));
    }
    return s.toCanvas();
  }

  /** Show a sprite at `scale` CSS px per art pixel, snapped to whole device pixels. */
  function show(sprite, scale, className) {
    const c = canvas(sprite.width, sprite.height);
    c.getContext('2d').drawImage(sprite, 0, 0);
    const dpr = window.devicePixelRatio || 1;
    const s = scale < 1 && dpr === 1 ? scale : Math.max(1, Math.round(scale * dpr)) / dpr;
    c.style.width = Math.round(sprite.width * s * 10) / 10 + 'px';
    c.style.height = Math.round(sprite.height * s * 10) / 10 + 'px';
    c.className = 'px ' + (className || '');
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  window.Art = {
    INK, OUTLINE, REGIONS, PATTERNS, mix, canvas, faces, silhouette, makeX, icon, ruleCard, logo, mascot, show,
    scene: scene(), leaf: sprig(false), dry: sprig(true),
  };
})();
