/* A 5x7 pixel typeface, stored as column bytes (bit 0 = top row) and compiled to a real TrueType
 * font in memory, so UI text stays selectable and crisp without shipping a font file. */
(function () {
  'use strict';
  const G = {
    ' ': '000000', '!': '5F', '"': '030003', '#': '147F147F14', '%': '6313086463', '&': '3649562050', "'": '03',
    '(': '1C2241', ')': '41221C', '*': '2A1C7F1C2A', '+': '08083E0808', ',': '8060', '-': '080808', '.': '6060',
    '/': '60180601', '0': '3E4141413E', '1': '427F40', '2': '6251494946', '3': '2241494936', '4': '1814127F10',
    '5': '2745454539', '6': '3E49494932', '7': '0101710907', '8': '3649494936', '9': '264949493E', ':': '3636',
    ';': '8066', '<': '081422', '=': '14141414', '>': '221408', '?': '0201590906', '@': '3E415D594E',
    A: '7E0909097E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901',
    G: '3E4149497A', H: '7F0808087F', I: '417F41', J: '204141413F', K: '7F08142241', L: '7F40404040',
    M: '7F02040804027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E',
    R: '7F09192946', S: '2649494932', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F40403840403F',
    X: '6314081463', Y: '0708700807', Z: '6151494543', '[': '7F41', ']': '417F', _: '40404040',
    a: '2054545478', b: '7F44444438', c: '3844444428', d: '384444447F', e: '3854545418', f: '087E0901',
    g: '18A4A4A47C', h: '7F04040478', i: '7D', j: '80807D', k: '7F102844', l: '7F', m: '7C040478040478',
    n: '7C04040478', o: '3844444438', p: 'FC24242418', q: '18242424FC', r: '7C080404', s: '4854545424',
    t: '043F4424', u: '3C4040407C', v: '1C2040201C', w: '3C40403C40403C', x: '4428102844', y: '1CA0A0A07C',
    z: '4464544C44', '\u2019': '03', '\u2026': '6000600060', '\u00d7': '2214081422',
  };
  const columns = (ch) => (G[ch] || G['?']).match(/../g).map((h) => parseInt(h, 16));
  /** Heavier cut: every pixel doubled to the right. */
  function boldColumns(ch) {
    const c = columns(ch), out = [];
    for (let i = 0; i <= c.length; i++) out.push((c[i] || 0) | (c[i - 1] || 0));
    return out;
  }

  /** Trace the outline of the lit pixels into closed loops (holes come out reversed). */
  function trace(cols) {
    const on = (x, y) => x >= 0 && y >= 0 && y < 8 && x < cols.length && (cols[x] >> y) & 1;
    const next = new Map(), key = (p) => p[0] + ',' + p[1];
    const edge = (a, b) => { const k = key(a); if (!next.has(k)) next.set(k, []); next.get(k).push([a, b]); };
    for (let x = 0; x < cols.length; x++) for (let y = 0; y < 8; y++) {
      if (!on(x, y)) continue;
      const t = 7 - y, b = 6 - y;
      if (!on(x, y - 1)) edge([x, t], [x + 1, t]);
      if (!on(x + 1, y)) edge([x + 1, t], [x + 1, b]);
      if (!on(x, y + 1)) edge([x + 1, b], [x, b]);
      if (!on(x - 1, y)) edge([x, b], [x, t]);
    }
    const loops = [];
    for (const list of next.values()) while (list.length) {
      const loop = [];
      let e = list.pop();
      const start = key(e[0]);
      for (;;) {
        loop.push(e[0]);
        if (key(e[1]) === start) break;
        e = next.get(key(e[1])).pop();
      }
      loops.push(loop.filter((p, i) => { // drop collinear points
        const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length];
        return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
      }));
    }
    return loops;
  }

  function buildFont(bold) {
    const U = 100, u8 = (v) => [v & 255], u16 = (v) => [(v >> 8) & 255, v & 255];
    const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
    const many = (f, ...vs) => vs.flatMap((v) => f(v));
    const chars = Object.keys(G).sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
    const glyphs = [[127, 65, 65, 65, 127], ...chars.map(bold ? boldColumns : columns)];
    let glyf = [], maxPts = 0, maxLoops = 0, maxAdv = 0;
    const loca = [0], hmtx = [];
    for (const cols of glyphs) {
      const loops = trace(cols), adv = (cols.length + 1) * U;
      maxAdv = Math.max(maxAdv, adv);
      const pts = loops.flat().map((p) => [p[0] * U, p[1] * U]);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const box = pts.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 0, 0];
      hmtx.push(...u16(adv), ...u16(box[0]));
      if (pts.length) {
        maxPts = Math.max(maxPts, pts.length); maxLoops = Math.max(maxLoops, loops.length);
        let end = -1;
        const d = [...u16(loops.length), ...many(u16, ...box), ...loops.flatMap((l) => u16(end += l.length)), ...u16(0), ...pts.map(() => 1)];
        for (const v of [xs, ys]) v.forEach((n, i) => d.push(...u16(n - (i ? v[i - 1] : 0))));
        while (d.length % 4) d.push(0);
        glyf = glyf.concat(d);
      }
      loca.push(glyf.length);
    }
    const codes = chars.map((c) => c.charCodeAt(0)), segs = codes.length + 1, pow = 2 ** Math.floor(Math.log2(segs));
    const cmapSub = [...many(u16, 4, 16 + segs * 8, 0, segs * 2, pow * 2, Math.log2(pow), (segs - pow) * 2),
      ...many(u16, ...codes, 0xffff), ...u16(0), ...many(u16, ...codes, 0xffff),
      ...codes.flatMap((c, i) => u16(i + 1 - c)), ...u16(1), ...new Array(segs * 2).fill(0)];
    const names = [[1, 'Koaladoku'], [2, bold ? 'Bold' : 'Regular'], [4, 'Koaladoku'], [6, 'Koaladoku']];
    let strs = [];
    const recs = names.flatMap(([id, s]) => {
      const b = [...s].flatMap((c) => u16(c.charCodeAt(0))), r = many(u16, 3, 1, 0x409, id, b.length, strs.length);
      strs = strs.concat(b);
      return r;
    });
    const tables = {
      'OS/2': [...many(u16, 4, 500, bold ? 700 : 400, 5, 0, 400, 400, 0, 0, 400, 400, 0, 300, 100, 300, 0),
        ...new Array(10).fill(0), ...many(u32, 1, 0, 0, 0), 80, 78, 68, 65,
        ...many(u16, bold ? 0x20 : 0x40, 32, codes[codes.length - 1], 800, -200, 0, 800, 200), ...many(u32, 1, 0), ...many(u16, 500, 700, 0, 32, 1)],
      cmap: [...many(u16, 0, 1, 3, 1), ...u32(12), ...cmapSub],
      glyf,
      head: [...many(u32, 0x10000, 0x10000, 0, 0x5f0f3cf5), ...many(u16, 3, 800), ...many(u32, 0, 0, 0, 0),
        ...many(u16, 0, -100, 900, 800, bold ? 1 : 0, 8, 2, 1, 0)],
      hhea: [...u32(0x10000), ...many(u16, 800, -200, 0, maxAdv, 0, 0, 900, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length)],
      hmtx, loca: many(u32, ...loca),
      maxp: [...u32(0x10000), ...many(u16, glyphs.length, maxPts, maxLoops, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)],
      name: [...many(u16, 0, names.length, 6 + recs.length), ...recs, ...strs],
      post: [...many(u32, 0x30000, 0), ...many(u16, -100, 50), ...many(u32, 0, 0, 0, 0, 0)],
    };
    const tags = Object.keys(tables), count = tags.length, p2 = 2 ** Math.floor(Math.log2(count));
    const head = [...u32(0x10000), ...many(u16, count, p2 * 16, Math.log2(p2), (count - p2) * 16)];
    let body = [], offset = 12 + count * 16;
    for (const tag of tags) {
      const t = tables[tag], len = t.length;
      while (t.length % 4) t.push(...u8(0));
      let sum = 0;
      for (let i = 0; i < t.length; i += 4) sum = (sum + ((t[i] << 24) | (t[i + 1] << 16) | (t[i + 2] << 8) | t[i + 3])) >>> 0;
      head.push(...[...tag].map((c) => c.charCodeAt(0)), ...u32(sum), ...u32(offset), ...u32(len));
      body = body.concat(t);
      offset += t.length;
    }
    return new Uint8Array(head.concat(body)).buffer;
  }

  for (const bold of [false, true]) {
    try { document.fonts.add(new FontFace('Koaladoku', buildFont(bold), { weight: bold ? '700' : '400' })); }
    catch (err) { console.warn('Pixel font unavailable, using fallback', err); }
  }
  window.PixelFont = { boldColumns };
})();
