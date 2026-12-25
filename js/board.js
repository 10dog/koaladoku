/* Board view: draws the puzzle on a low-res pixel grid scaled up crisply, and turns
 * pointer/keyboard input into tap, paint and place events. Holds no game rules. */
(function () {
  'use strict';
  const { INK, REGIONS, PATTERNS, mix, canvas, faces } = window.Art;
  const CELL = 24, FRAME = 3, DOUBLE_TAP_MS = 320;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = { // overshooting pop used by koalas and X's
    back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  };

  class Board {
    /** on: { begin(cell), paint(cell), end(), double(cell), undo(), swipeLine(cell, dr, dc) } */
    constructor(el, on) {
      this.el = el; this.g = el.getContext('2d'); this.on = on;
      this.anims = new Map(); this.bits = [];
      this.hint = null; this.error = null; this.cursor = -1; this.locked = true; this.frame = 0; this.swipeLine = false;
      this.bindPointer(); this.bindKeys();
      setInterval(() => this.idleBlink(), 2600);
    }

    load(puzzle, colorOf, marks, koalas) {
      Object.assign(this, { n: puzzle.n, regions: puzzle.regions, colorOf, marks, koalas });
      this.anims.clear(); this.bits = []; this.hint = this.error = null; this.happy = false;
      this.cursor = Math.min(Math.max(this.cursor, -1), puzzle.n * puzzle.n - 1);
      this.stroke = this.lastTap = null;
      this.art = koalas && colorOf.map((ci) => window.Art.makeX(mix(REGIONS[ci].color, INK, 0.82), mix(REGIONS[ci].color, '#FFFFFF', 0.55)));
      this.paintBase();
    }
    get size() { return this.n * CELL + FRAME * 2; }

    /** Fit into `avail` CSS px. Prefer whole-pixel scales; on dense screens, or when that would waste
     *  too much room, draw one size up and let the browser shrink it to fill the space. */
    fit(avail) {
      const dpr = window.devicePixelRatio || 1, want = (avail * dpr) / this.size;
      const fill = dpr >= 2 || Math.floor(want) / want < 0.75;
      const k = Math.max(1, fill ? Math.ceil(want) : Math.floor(want));
      const css = fill ? avail : (this.size * k) / dpr;
      this.k = k;
      this.el.width = this.el.height = this.size * k;
      this.el.style.width = this.el.style.height = css + 'px';
      this.el.style.imageRendering = fill ? 'auto' : 'pixelated';
      this.redraw();
      return css;
    }

    // ---------- static tiles ----------
    paintBase() {
      const { n, regions, colorOf } = this, S = this.size, c = canvas(S, S), g = c.getContext('2d');
      const at = (r, k) => (r < 0 || k < 0 || r >= n || k >= n ? -1 : regions[r * n + k]);
      g.fillStyle = INK;
      g.fillRect(1, 0, S - 2, S); g.fillRect(0, 1, S, S - 2);
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
        const id = at(r, k), ci = colorOf[id], base = REGIONS[ci].color;
        const X = FRAME + k * CELL, Y = FRAME + r * CELL, E = CELL - 1;
        const px = (fill, x, y, w = 1, h = 1) => { g.fillStyle = fill; g.fillRect(X + x, Y + y, w, h); };
        const light = mix(base, '#FFFFFF', 0.42), gleam = mix(base, '#FFFFFF', 0.72), shade = mix(base, INK, 0.15), deep = mix(base, INK, 0.24), seam = mix(base, INK, 0.22);
        px(base, 0, 0, CELL, CELL);
        if (this.patterns) {
          const tone = mix(base, INK, 0.24);
          for (let y = 2; y < E - 1; y++) for (let x = 2; x < E - 1; x++) if (PATTERNS[ci](k * CELL + x, r * CELL + y)) px(tone, x, y);
        }
        // matte-gloss tile bevel: soft 2px top sheen, tiny corner gleam, warm bottom lip, subtle inner seam
        px(light, 1, 1, CELL - 2, 2); px(light, 1, 1, 1, CELL - 3);
        px(gleam, 2, 2, 3, 1); px(gleam, 2, 3, 1, 1);
        px(shade, 1, E - 2, CELL - 2, 2); px(shade, E - 1, 2, 1, CELL - 3);
        px(deep, 1, E - 1, CELL - 2, 1);
        px(seam, E, 0, 1, CELL); px(seam, 0, E, CELL, 1);
        // strong ink line wherever the colour changes
        const up = at(r - 1, k) !== id, down = at(r + 1, k) !== id, left = at(r, k - 1) !== id, right = at(r, k + 1) !== id;
        if (up) px(INK, 0, 0, CELL, 1);
        if (down) px(INK, 0, E, CELL, 1);
        if (left) px(INK, 0, 0, 1, CELL);
        if (right) px(INK, E, 0, 1, CELL);
        for (const [v, h, dr, dk, x, y, ix, iy] of [
          [up, left, -1, -1, 0, 0, 1, 1], [up, right, -1, 1, E, 0, E - 1, 1],
          [down, left, 1, -1, 0, E, 1, E - 1], [down, right, 1, 1, E, E, E - 1, E - 1]]) {
          if (v && h) px(INK, ix, iy); // rounded outer corner
          else if (!v && !h && at(r + dr, k + dk) !== id) px(INK, x, y); // inner corner joint
        }
      }
      this.base = c;
      this.redraw();
    }

    // ---------- effects ----------
    animate(cell, type, delay = 0) { this.anims.set(cell, { type, start: performance.now() + delay }); this.redraw(); }
    setHint(hint) { this.hint = hint; this.redraw(); }
    showError(cell, related) { this.error = { cell, related, start: performance.now() }; this.redraw(); }
    celebrate() {
      this.happy = true;
      this.koalas.slice().sort((a, b) => a - b).forEach((c, i) => this.animate(c, 'hop', i * 80));
      if (calm.matches) return;
      const t = performance.now();
      for (let i = 0; i < 70; i++) {
        this.bits.push({ x: Math.random() * this.size, y: -10 - Math.random() * 70, v: 40 + Math.random() * 60, w: Math.random() * 6, s: 2 + (i % 2), start: t, color: i % 3 ? REGIONS[i % 9].color : '#7CC257' });
      }
      this.redraw();
    }
    idleBlink() {
      if (!this.koalas || !this.koalas.length || this.happy || document.hidden || !this.el.offsetParent) return;
      const c = this.koalas[Math.floor(Math.random() * this.koalas.length)];
      if (!this.anims.has(c)) this.animate(c, 'blink');
    }

    redraw() { if (!this.frame) this.frame = requestAnimationFrame((t) => { this.frame = 0; if (this.draw(Math.max(t, performance.now()))) this.redraw(); }); }

    draw(now) {
      if (!this.base || !this.k) return false;
      const { g, k, n } = this;
      let busy = false;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, this.size, this.size);
      g.drawImage(this.base, 0, 0);
      const pos = (c) => [FRAME + (c % n) * CELL, FRAME + Math.floor(c / n) * CELL];
      const box = (c, color, w, inset = 0) => {
        const [x, y] = pos(c), s = CELL - inset * 2;
        g.fillStyle = color;
        g.fillRect(x + inset, y + inset, s, w); g.fillRect(x + inset, y + CELL - inset - w, s, w);
        g.fillRect(x + inset, y + inset, w, s); g.fillRect(x + CELL - inset - w, y + inset, w, s);
      };
      const sprite = (img, c, sx = 1, sy = sx, dx = 0, dy = 0) => { // anchored bottom-centre
        const [x, y] = pos(c), w = img.width * sx, h = img.height * sy, foot = y + (CELL + img.height) / 2;
        g.drawImage(img, x + (CELL - w) / 2 + dx, foot - h + dy, w, h);
      };

      const hint = this.hint;
      if (hint) { // fade everything that is not part of the reasoning
        g.fillStyle = 'rgba(250,245,239,0.62)';
        const keep = new Set([...hint.cells, ...hint.because]);
        for (let c = 0; c < n * n; c++) if (!keep.has(c)) { const [x, y] = pos(c); g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2); }
      }

      for (let c = 0; c < n * n; c++) {
        const a = this.anims.get(c), t = a ? (now - a.start) / 1000 : 0;
        if (this.koalas.includes(c)) {
          let sx = 1, sy = 1, dy = 0, face = this.happy ? faces.happy : faces.calm, done = true;
          if (a && a.type === 'koala' && t < 0.42) { // drop in, squash, settle
            done = false;
            if (t < 0.16) { sx = sy = 0.4 + 0.6 * (t / 0.16); dy = -9 * (1 - (t / 0.16) ** 2); }
            else { const w = Math.sin(((t - 0.16) / 0.26) * Math.PI * 2) * 0.2 * (1 - (t - 0.16) / 0.26); sx = 1 + w; sy = 1 - w; }
          } else if (a && a.type === 'hop' && t < 0.4) {
            done = false;
            if (t > 0) { const w = Math.sin((t / 0.4) * Math.PI); dy = -8 * w; sy = 1 + 0.08 * w; }
          } else if (a && a.type === 'blink' && t < 0.15) { done = false; face = faces.blink; }
          if (a && done) this.anims.delete(c);
          if (!done) busy = true;
          const [x, y] = pos(c);
          g.fillStyle = 'rgba(94,71,82,0.22)';
          g.fillRect(x + 5, y + 20, 14, 2); g.fillRect(x + 7, y + 22, 10, 1);
          sprite(face, c, sx, sy, 0, dy);
        } else if (this.marks[c]) {
          let s = 1;
          if (a && a.type === 'mark') {
            if (t < 0.13) { s = t <= 0 ? 0 : ease.back(t / 0.13); busy = true; } else this.anims.delete(c);
          }
          if (s > 0) {
            const img = this.art[this.regions[c]], [x, y] = pos(c), w = 12 * s, h = 13 * s;
            g.drawImage(img, x + 12 - w / 2, y + 12.5 - h / 2, w, h);
          }
        } else if (a) this.anims.delete(c);
      }

      if (hint) {
        const pulse = calm.matches ? 1 : 0.5 + 0.5 * Math.sin(now / 170);
        for (const c of hint.cells) {
          box(c, INK, 3); box(c, mix('#FFC93C', '#FFFFFF', pulse * 0.7), 2);
          g.globalAlpha = 0.35 + 0.35 * pulse;
          if (hint.action === 'place') sprite(faces.calm, c);
          else { const [x, y] = pos(c); g.drawImage(this.art[this.regions[c]], x + 6, y + 5.5); }
          g.globalAlpha = 1;
        }
        if (!calm.matches) busy = true;
      }

      if (this.error) {
        const t = (now - this.error.start) / 1000;
        if (t > 1.7) this.error = null;
        else {
          busy = true;
          const flash = calm.matches || Math.floor(t * 7) % 2 === 0;
          for (const c of this.error.related) box(c, flash ? '#E0525F' : '#FFFFFF', 2, 1);
          if (t < 0.9) {
            const [x, y] = pos(this.error.cell);
            g.globalAlpha = t > 0.65 ? (0.9 - t) / 0.25 : 1;
            g.fillStyle = '#F0717C'; g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
            sprite(faces.sad, this.error.cell, 1, 1, calm.matches ? 0 : Math.round(Math.sin(t * 48) * 3 * Math.max(0, 1 - t / 0.55)));
            g.globalAlpha = 1;
          }
        }
      }
      if (this.cursor >= 0 && this.el.matches(':focus-visible')) { box(this.cursor, '#FFFFFF', 3); box(this.cursor, FUR_LINE, 1, 1); }

      if (this.bits.length) {
        busy = true;
        this.bits = this.bits.filter((b) => {
          const t = (now - b.start) / 1000, y = b.y + b.v * t * 2;
          g.fillStyle = INK; g.fillRect(Math.round(b.x + Math.sin(t * 3 + b.w) * 5) - 0.5, y - 0.5, b.s + 1, b.s + 1);
          g.fillStyle = b.color; g.fillRect(Math.round(b.x + Math.sin(t * 3 + b.w) * 5), y, b.s, b.s);
          return y < this.size;
        });
      }
      return busy;
    }

    // ---------- pointer ----------
    cellAt(x, y) {
      const r = this.el.getBoundingClientRect(), u = this.size / r.width;
      const k = Math.floor(((x - r.left) * u - FRAME) / CELL), row = Math.floor(((y - r.top) * u - FRAME) / CELL);
      return k < 0 || row < 0 || k >= this.n || row >= this.n ? -1 : row * this.n + k;
    }
    bindPointer() {
      const el = this.el;
      el.addEventListener('pointerdown', (e) => {
        if (this.locked || this.stroke || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const cell = this.cellAt(e.clientX, e.clientY);
        if (cell < 0) return;
        e.preventDefault();
        el.focus({ preventScroll: true });
        this.cursor = cell;
        const last = this.lastTap;
        this.lastTap = null;
        if (last && last.cell === cell && e.timeStamp - last.time < DOUBLE_TAP_MS) { this.on.double(cell); return; }
        el.setPointerCapture(e.pointerId);
        if (this.swipeLine && this.koalas && this.koalas.includes(cell)) {
          this.stroke = { id: e.pointerId, cell, time: e.timeStamp, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, mode: 'swipe', fired: false, moved: false };
          return;
        }
        this.stroke = { id: e.pointerId, cell, time: e.timeStamp, x: e.clientX, y: e.clientY, mode: 'paint', moved: false };
        this.on.begin(cell);
      });
      el.addEventListener('pointermove', (e) => {
        const s = this.stroke;
        if (!s || e.pointerId !== s.id) return;
        if (s.mode === 'swipe') {
          if (s.fired) return;
          const dx = e.clientX - s.startX, dy = e.clientY - s.startY;
          const thresh = (el.getBoundingClientRect().width / this.n) * 0.42;
          if (Math.hypot(dx, dy) >= thresh) {
            s.fired = true; s.moved = true;
            const dr = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : -1) : 0;
            const dc = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0;
            if (this.on.swipeLine) this.on.swipeLine(s.cell, dr, dc);
          }
          return;
        }
        // walk the path so fast swipes never skip tiles
        const pts = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        for (const p of pts.length ? pts : [e]) {
          const step = el.getBoundingClientRect().width / this.n / 4;
          const steps = Math.max(1, Math.ceil(Math.hypot(p.clientX - s.x, p.clientY - s.y) / step));
          for (let i = 1; i <= steps; i++) {
            const c = this.cellAt(s.x + ((p.clientX - s.x) * i) / steps, s.y + ((p.clientY - s.y) * i) / steps);
            if (c >= 0 && c !== s.last && (s.moved || c !== s.cell)) { s.moved = true; s.last = c; this.on.paint(c); }
          }
          s.x = p.clientX; s.y = p.clientY;
        }
      });
      const finish = (e) => {
        const s = this.stroke;
        if (!s || e.pointerId !== s.id) return;
        this.stroke = null;
        if (s.mode === 'swipe') return;
        if (!s.moved && e.type === 'pointerup') this.lastTap = { cell: s.cell, time: s.time };
        this.on.end();
      };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, finish));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // ---------- keyboard: arrows move, Space/X marks, Enter places, Z undoes ----------
    bindKeys() {
      const el = this.el;
      el.addEventListener('keydown', (e) => {
        if (this.locked || e.altKey) return;
        const key = e.key.toLowerCase(), move = { arrowup: -this.n, arrowdown: this.n, arrowleft: -1, arrowright: 1 }[key];
        if (this.cursor < 0) this.cursor = 0;
        if (move) {
          const c = this.cursor + move;
          if (c >= 0 && c < this.n * this.n && !(Math.abs(move) === 1 && Math.floor(c / this.n) !== Math.floor(this.cursor / this.n))) this.cursor = c;
        } else if (key === 'z') this.on.undo();
        else if (e.ctrlKey || e.metaKey) return;
        else if (key === ' ' || key === 'x') { this.on.begin(this.cursor); this.on.end(); }
        else if (key === 'enter') this.on.double(this.cursor, true);
        else return;
        e.preventDefault();
        this.redraw();
      });
      ['focus', 'blur'].forEach((t) => el.addEventListener(t, () => this.redraw()));
    }
  }
  const FUR_LINE = '#2E2735';
  window.Board = Board;
})();
