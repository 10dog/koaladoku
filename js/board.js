/* Board view: native-resolution rounded matte tiles with crisp white gutters,
 * crisp pixel-art koala sprites, and clean pointer/keyboard input. Holds no game rules. */
(function () {
  'use strict';
  const { OUTLINE, REGIONS, PATTERNS, mix, faces } = window.Art;
  const DOUBLE_TAP_MS = 320;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = {
    back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  };

  function roundRectPath(g, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }

  class Board {
    /** on: { begin(cell), paint(cell), end(), double(cell), undo(), swipeLine(cell, dr, dc) } */
    constructor(el, on) {
      this.el = el; this.g = el.getContext('2d'); this.on = on;
      this.anims = new Map(); this.bits = [];
      this.hint = null; this.error = null; this.cursor = -1; this.locked = true; this.frame = 0; this.swipeLine = false;
      this.cssSize = 0; this.dpr = 1; this.pad = 10; this.gap = 4; this.tile = 40; this.radius = 8;
      this.bindPointer(); this.bindKeys();
      setInterval(() => this.idleBlink(), 2600);
    }

    load(puzzle, colorOf, marks, koalas) {
      Object.assign(this, { n: puzzle.n, regions: puzzle.regions, colorOf, marks, koalas });
      this.anims.clear(); this.bits = []; this.hint = this.error = null; this.happy = false;
      this.cursor = Math.min(Math.max(this.cursor, -1), puzzle.n * puzzle.n - 1);
      this.stroke = this.lastTap = null;
      if (this.cssSize) this.computeMetrics();
      this.paintBase();
    }

    computeMetrics() {
      const s = this.cssSize, n = this.n || 5;
      this.pad = Math.max(8, Math.round(s * 0.026));
      this.gap = n >= 9 ? 3 : n >= 7 ? 3.5 : n >= 5 ? 4.5 : 5.5;
      this.tile = (s - this.pad * 2 - this.gap * (n - 1)) / n;
      this.radius = Math.max(4, Math.min(11, this.tile * 0.19));
    }

    fit(avail) {
      const css = Math.max(200, Math.floor(avail));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const changed = css !== this.cssSize || dpr !== this.dpr;
      this.cssSize = css;
      this.dpr = dpr;
      this.computeMetrics();
      if (changed || !this.base) {
        this.el.width = Math.round(css * dpr);
        this.el.height = Math.round(css * dpr);
        this.el.style.width = this.el.style.height = css + 'px';
        this.paintBase();
      } else {
        this.redraw();
      }
      return css;
    }

    tileRect(c) {
      const r = Math.floor(c / this.n), k = c % this.n;
      return [this.pad + k * (this.tile + this.gap), this.pad + r * (this.tile + this.gap)];
    }

    // ---------- static clean rounded tiles ----------
    paintBase() {
      if (!this.cssSize || !this.n) return;
      const { n, regions, colorOf, cssSize, dpr, tile, radius } = this;
      const c = document.createElement('canvas');
      c.width = Math.round(cssSize * dpr);
      c.height = Math.round(cssSize * dpr);
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clean white board surface
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, cssSize, cssSize);

      for (let i = 0; i < n * n; i++) {
        const ci = colorOf[regions[i]], base = REGIONS[ci].color;
        const [x, y] = this.tileRect(i);

        // Clean matte tile fill with subtle top-to-bottom warmth
        const grad = g.createLinearGradient(x, y, x, y + tile);
        grad.addColorStop(0, mix(base, '#FFFFFF', 0.09));
        grad.addColorStop(1, mix(base, OUTLINE, 0.07));

        roundRectPath(g, x, y, tile, tile, radius);
        g.fillStyle = grad;
        g.fill();

        // Optional colorblind pattern softly clipped inside tile
        if (this.patterns) {
          g.save();
          roundRectPath(g, x, y, tile, tile, radius);
          g.clip();
          g.fillStyle = 'rgba(76, 58, 69, 0.16)';
          const step = Math.max(2, Math.round(tile / 14));
          for (let py = 0; py < tile; py += step) {
            for (let px = 0; px < tile; px += step) {
              if (PATTERNS[ci](Math.floor(px / step), Math.floor(py / step))) {
                g.fillRect(x + px, y + py, step, step);
              }
            }
          }
          g.restore();
        }

        // Subtle crisp tinted stroke so each tile has tactile definition
        roundRectPath(g, x + 0.65, y + 0.65, tile - 1.3, tile - 1.3, Math.max(2.5, radius - 0.5));
        g.lineWidth = 1.25;
        g.strokeStyle = mix(base, OUTLINE, 0.24);
        g.stroke();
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
      this.koalas.slice().sort((a, b) => a - b).forEach((c, i) => this.animate(c, 'hop', i * 75));
      if (calm.matches) return;
      const t = performance.now();
      for (let i = 0; i < 64; i++) {
        this.bits.push({
          x: Math.random() * this.cssSize, y: -12 - Math.random() * 90,
          v: 75 + Math.random() * 110, w: Math.random() * 6,
          s: 4 + (i % 3) * 2, start: t, color: i % 3 ? REGIONS[i % 9].color : '#7CC257',
        });
      }
      this.redraw();
    }
    idleBlink() {
      if (!this.koalas || !this.koalas.length || this.happy || document.hidden || !this.el.offsetParent) return;
      const c = this.koalas[Math.floor(Math.random() * this.koalas.length)];
      if (!this.anims.has(c)) this.animate(c, 'blink');
    }

    redraw() {
      if (!this.frame) {
        this.frame = requestAnimationFrame((t) => {
          this.frame = 0;
          if (this.draw(Math.max(t, performance.now()))) this.redraw();
        });
      }
    }

    drawX(g, cx, cy, size, alpha = 1) {
      const half = size * 0.25;
      const lw = Math.max(3, size * 0.13);
      g.save();
      g.globalAlpha = alpha;
      g.lineCap = 'round';
      g.lineWidth = lw;
      // Soft grounding shadow so white X reads crisply on every pastel
      g.strokeStyle = 'rgba(94, 71, 82, 0.14)';
      g.beginPath();
      g.moveTo(cx - half, cy - half + 1.2); g.lineTo(cx + half, cy + half + 1.2);
      g.moveTo(cx + half, cy - half + 1.2); g.lineTo(cx - half, cy + half + 1.2);
      g.stroke();
      // Crisp white X
      g.strokeStyle = '#FFFFFF';
      g.beginPath();
      g.moveTo(cx - half, cy - half); g.lineTo(cx + half, cy + half);
      g.moveTo(cx + half, cy - half); g.lineTo(cx - half, cy + half);
      g.stroke();
      g.restore();
    }

    drawSprite(g, img, c, sx = 1, sy = sx, dx = 0, dy = 0) {
      const [x, y] = this.tileRect(c), tile = this.tile;
      // Fit fine 36x30 pixel art cleanly inside tile
      const baseScale = Math.min((tile * 0.88) / img.width, (tile * 0.84) / img.height);
      const w = img.width * baseScale * sx, h = img.height * baseScale * sy;
      const px = Math.round(x + (tile - w) / 2 + dx);
      const py = Math.round(y + (tile - h) / 2 + dy + tile * 0.01);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, px, py, Math.round(w), Math.round(h));
    }

    draw(now) {
      if (!this.base || !this.cssSize) return false;
      const { g, dpr, n, tile, radius } = this;
      let busy = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.el.width, this.el.height);
      g.drawImage(this.base, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      const hint = this.hint;
      if (hint) {
        const keep = new Set([...hint.cells, ...hint.because]);
        g.fillStyle = 'rgba(255, 255, 255, 0.62)';
        for (let c = 0; c < n * n; c++) {
          if (keep.has(c)) continue;
          const [x, y] = this.tileRect(c);
          roundRectPath(g, x, y, tile, tile, radius);
          g.fill();
        }
      }

      for (let c = 0; c < n * n; c++) {
        const a = this.anims.get(c), t = a ? (now - a.start) / 1000 : 0;
        if (this.koalas.includes(c)) {
          let sx = 1, sy = 1, dy = 0, face = this.happy ? faces.happy : faces.calm, done = true;
          if (a && a.type === 'koala' && t < 0.4) {
            done = false;
            if (t < 0.15) { sx = sy = 0.45 + 0.55 * (t / 0.15); dy = -tile * 0.28 * (1 - (t / 0.15) ** 2); }
            else { const w = Math.sin(((t - 0.15) / 0.25) * Math.PI * 2) * 0.16 * (1 - (t - 0.15) / 0.25); sx = 1 + w; sy = 1 - w; }
          } else if (a && a.type === 'hop' && t < 0.4) {
            done = false;
            if (t > 0) { const w = Math.sin((t / 0.4) * Math.PI); dy = -tile * 0.24 * w; sy = 1 + 0.08 * w; }
          } else if (a && a.type === 'blink' && t < 0.15) {
            done = false; face = faces.blink;
          }
          if (a && done) this.anims.delete(c);
          if (!done) busy = true;

          const [x, y] = this.tileRect(c);
          // Soft shadow under koala
          g.fillStyle = 'rgba(94, 71, 82, 0.15)';
          g.beginPath();
          g.ellipse(x + tile / 2, y + tile * 0.84, tile * 0.26, tile * 0.06, 0, 0, Math.PI * 2);
          g.fill();
          this.drawSprite(g, face, c, sx, sy, 0, dy);
        } else if (this.marks[c]) {
          let s = 1;
          if (a && a.type === 'mark') {
            if (t < 0.14) { s = t <= 0 ? 0 : ease.back(t / 0.14); busy = true; } else this.anims.delete(c);
          }
          if (s > 0) {
            const [x, y] = this.tileRect(c);
            this.drawX(g, x + tile / 2, y + tile / 2, tile * s);
          }
        } else if (a) {
          this.anims.delete(c);
        }
      }

      if (hint) {
        const pulse = calm.matches ? 1 : 0.5 + 0.5 * Math.sin(now / 170);
        for (const c of hint.cells) {
          const [x, y] = this.tileRect(c);
          roundRectPath(g, x + 1.5, y + 1.5, tile - 3, tile - 3, Math.max(3, radius - 1));
          g.lineWidth = 3;
          g.strokeStyle = mix('#F5A623', '#FFFFFF', pulse * 0.45);
          g.stroke();
          if (hint.action === 'place') {
            g.save();
            g.globalAlpha = 0.45 + 0.3 * pulse;
            this.drawSprite(g, faces.calm, c);
            g.restore();
          } else {
            this.drawX(g, x + tile / 2, y + tile / 2, tile, 0.45 + 0.35 * pulse);
          }
        }
        if (!calm.matches) busy = true;
      }

      if (this.error) {
        const t = (now - this.error.start) / 1000;
        if (t > 1.6) this.error = null;
        else {
          busy = true;
          const flash = calm.matches || Math.floor(t * 7) % 2 === 0;
          for (const c of this.error.related) {
            const [x, y] = this.tileRect(c);
            roundRectPath(g, x + 1.5, y + 1.5, tile - 3, tile - 3, Math.max(3, radius - 1));
            g.lineWidth = 3;
            g.strokeStyle = flash ? '#E5484D' : '#FFFFFF';
            g.stroke();
          }
          if (t < 0.9) {
            const [x, y] = this.tileRect(this.error.cell);
            g.save();
            g.globalAlpha = t > 0.65 ? (0.9 - t) / 0.25 : 1;
            roundRectPath(g, x, y, tile, tile, radius);
            g.fillStyle = '#F26B72';
            g.fill();
            const shake = calm.matches ? 0 : Math.sin(t * 48) * 4 * Math.max(0, 1 - t / 0.55);
            this.drawSprite(g, faces.sad, this.error.cell, 1, 1, shake, 0);
            g.restore();
          }
        }
      }

      if (this.cursor >= 0 && this.el.matches(':focus-visible')) {
        const [x, y] = this.tileRect(this.cursor);
        roundRectPath(g, x + 1.5, y + 1.5, tile - 3, tile - 3, Math.max(3, radius - 1));
        g.lineWidth = 2.5;
        g.strokeStyle = '#5E4752';
        g.stroke();
      }

      if (this.bits.length) {
        busy = true;
        this.bits = this.bits.filter((b) => {
          const t = (now - b.start) / 1000, y = b.y + b.v * t * 1.9;
          const x = b.x + Math.sin(t * 3 + b.w) * 10;
          g.fillStyle = b.color;
          roundRectPath(g, x, y, b.s, b.s, 1.5);
          g.fill();
          return y < this.cssSize + 12;
        });
      }
      return busy;
    }

    // ---------- pointer ----------
    cellAt(x, y) {
      const r = this.el.getBoundingClientRect();
      const lx = ((x - r.left) * this.cssSize) / r.width - this.pad;
      const ly = ((y - r.top) * this.cssSize) / r.height - this.pad;
      const stride = this.tile + this.gap;
      const k = Math.floor(lx / stride), row = Math.floor(ly / stride);
      if (k < 0 || row < 0 || k >= this.n || row >= this.n) return -1;
      return row * this.n + k;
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

    // ---------- keyboard ----------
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
  window.Board = Board;
})();
