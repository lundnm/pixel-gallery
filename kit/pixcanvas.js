// Glasses Studio 8-bit kit: a tiny pixel painter for low-resolution canvas art.
//
// Art is drawn on a small canvas (e.g. 80x60) in whole pixels, then scaled up
// by CSS with `image-rendering: pixelated`. Everything here is deterministic:
// a frame index in, a picture out, so animations step frame by frame and can
// be paused and resumed exactly.
//
// No globals, no timers, no event listeners.

import { color } from './palette.js';

export function createPixelCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, p: painter(ctx, w, h) };
}

/** Deterministic hash of a few integers to [0, 1). */
export function hash(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// 3x5 pixel font for text inside art (signs, "INSERT COIN").
const F3 = {
  A: '.#.#.#####.##.#',
  B: '##.#.###.#.###.',
  C: '.###..#..#...##',
  D: '##.#.##.##.###.',
  E: '####..##.#..###',
  F: '####..##.#..#..',
  G: '.###..#.##.#.##',
  H: '#.##.#####.##.#',
  I: '###.#..#..#.###',
  J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#',
  L: '#..#..#..#..###',
  M: '#.########.##.#',
  N: '#.###########.#',
  O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..',
  Q: '.#.#.##.###..##',
  R: '##.#.###.#.##.#',
  S: '.###...#...###.',
  T: '###.#..#..#..#.',
  U: '#.##.##.##.####',
  V: '#.##.##.##.#.#.',
  W: '#.##.########.#',
  X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.',
  Z: '###..#.#.#..###',
  '0': '####.##.##.####',
  '1': '.#.##..#..#.###',
  '2': '##...#.#.#..###',
  '3': '##...#.#...###.',
  '4': '#.##.####..#..#',
  '5': '####..##...###.',
  '6': '.###..####.####',
  '7': '###..#.#..#..#.',
  '8': '####.#####.####',
  '9': '####.####..###.',
  '-': '......###......',
  '!': '.#..#..#.....#.',
  ' ': '...............',
};

export function painter(ctx, W, H) {
  const p = {
    W, H,
    clear(c = 'black') { ctx.fillStyle = color(c); ctx.fillRect(0, 0, W, H); },
    px(x, y, c) { ctx.fillStyle = color(c); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); },
    rect(x, y, w, h, c) { if (w <= 0 || h <= 0) return; ctx.fillStyle = color(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    hline(x0, x1, y, c) { p.rect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1, c); },
    vline(x, y0, y1, c) { p.rect(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1, c); },
    frame(x, y, w, h, c) { p.hline(x, x + w - 1, y, c); p.hline(x, x + w - 1, y + h - 1, c); p.vline(x, y, y + h - 1, c); p.vline(x + w - 1, y, y + h - 1, c); },
    /** Bresenham line. */
    line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      ctx.fillStyle = color(c);
      for (;;) {
        ctx.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    /** Pixel ellipse outline (or filled). */
    ellipse(cx, cy, rx, ry, c, fill = false) {
      const set = new Set();
      for (let x = -rx; x <= rx; x++) { const y = Math.round(ry * Math.sqrt(Math.max(0, 1 - (x * x) / (rx * rx)))); set.add(`${x},${y}`); set.add(`${x},${-y}`); if (fill) for (let k = -y; k <= y; k++) set.add(`${x},${k}`); }
      for (let y = -ry; y <= ry; y++) { const x = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); set.add(`${x},${y}`); set.add(`${-x},${y}`); }
      ctx.fillStyle = color(c);
      for (const k of set) { const [x, y] = k.split(',').map(Number); ctx.fillRect(cx + x, cy + y, 1, 1); }
    },
    /** 3x5 text, 4 px per character (or `step`). */
    text(str, x, y, c, step = 4) {
      ctx.fillStyle = color(c);
      [...String(str).toUpperCase()].forEach((ch, i) => {
        const g = F3[ch];
        if (!g) return;
        for (let k = 0; k < 15; k++) if (g[k] === '#') ctx.fillRect(x + i * step + (k % 3), y + Math.floor(k / 3), 1, 1);
      });
    },
    textWidth: (str, step = 4) => String(str).length * step - (step - 3),
    /** Neon text: colored halo one pixel around a near-white core. Letters
        sit 5 px apart so halos never merge neighbouring letters. */
    neonText(str, x, y, c, core = 'neon-core') {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.text(str, x + dx, y + dy, c, 5);
      p.text(str, x, y, core, 5);
    },
    neonTextWidth: (str) => String(str).length * 5 - 2,
    /** Neon tube rectangle: colored outer ring, near-white inner ring. */
    neonFrame(x, y, w, h, c, core = 'neon-core') { p.frame(x, y, w, h, c); p.frame(x + 1, y + 1, w - 2, h - 2, core); },
    /** Neon line: colored line with a near-white line beside it. */
    neonH(x0, x1, y, c, core = 'neon-core') { p.hline(x0, x1, y, c); p.hline(x0, x1, y + 1, core); p.hline(x0, x1, y + 2, c); },
    /** Shift rows y..y+h-1 sideways by dx (a one-frame glitch slice); vacated pixels go black. */
    shiftRows(y, h, dx) {
      y = Math.max(0, Math.round(y)); h = Math.min(H - y, Math.round(h));
      if (h <= 0 || !dx) return;
      const img = ctx.getImageData(0, y, W, h);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, y, W, h);
      ctx.putImageData(img, Math.round(dx), y);
    },
    /**
     * Draw a kit sprite definition (see sprite.js) at an integer scale with a
     * fill level (rows of `fill` pixels from the bottom; `top` pixels only
     * when full). level = Infinity means full.
     */
    sprite(def, x, y, scale = 1, level = Infinity) {
      const fillRows = [];
      def.rows.forEach((line, r) => { if ([...line].some((ch) => def.legend[ch]?.kind === 'fill')) fillRows.push(r); });
      fillRows.reverse();
      const lv = Math.min(level, fillRows.length);
      def.rows.forEach((line, r) => {
        [...line].forEach((ch, cIdx) => {
          const spec = def.legend[ch];
          if (!spec) return;
          if (spec.kind === 'fill' && fillRows.indexOf(r) >= lv) return;
          if (spec.kind === 'top' && lv < fillRows.length) return;
          p.rect(x + cIdx * scale, y + r * scale, scale, scale, spec.color);
        });
      });
      return fillRows.length;
    },
  };
  return p;
}
