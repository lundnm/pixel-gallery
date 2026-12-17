// Pixel Gallery pieces. Each piece is a pure function of its frame index:
// draw(p, f) paints frame f (0 <= f < frames) on an 80x60 pixel canvas via the
// kit painter (kit/pixcanvas.js). Every motion is chosen so frame `frames`
// equals frame 0, so each piece loops seamlessly with no end.
//
// All art is original. Mostly unlit (black = transparent on the glasses) with
// bright pixel lines; the neon pieces use near-white cores inside pink and
// purple tubes so they still read in daylight.

import { hash } from './kit/pixcanvas.js';
import { GLASSES } from './kit/glasses.js';

export const W = 80;
export const H = 60;
const TAU = Math.PI * 2;
const tri = (f, period, amp) => { const t = f % period; const half = period / 2; return Math.round(((t < half ? t : period - t) / half) * amp); };

function stars(p, f, n, seed, maxY = H, colorA = 'gray', colorB = 'dim-blue') {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, seed) * W);
    const y = Math.floor(hash(i, seed + 1) * maxY);
    const on = (f + i * 5) % 12 < 9;
    p.px(x, y, on ? colorA : colorB);
  }
}

// Draws rows of chars with a legend, clipped to [x0, x1].
function rows(p, art, legend, x, y, flip = false, clip = [0, W - 1]) {
  art.forEach((line, r) => {
    const chars = flip ? [...line].reverse() : [...line];
    chars.forEach((ch, c) => {
      const col = legend[ch];
      const px = x + c;
      if (col && px >= clip[0] && px <= clip[1]) p.px(px, y + r, col);
    });
  });
}

// ---------------------------------------------------------------- 1 beer
const beer = {
  id: 'beer', title: 'BEER POUR', frames: 40, fps: 8,
  draw(p, f) {
    p.clear();
    stars(p, f, 6, 11, 20);
    const S = 3, x = 19, y = 4;
    let level;
    if (f < 12) level = f + 1;                         // pour: one pixel row per frame
    else if (f < 32) level = Infinity;                 // full: foam head and bubbles
    else level = Math.max(0, 12 - (f - 31) * 2);       // drink it down, then pour again
    p.sprite(GLASSES.beer, x, y, S, level);
    if (f < 12) {                                      // the tap stream
      const surface = y + (16 - level) * S;
      p.rect(x + 6 * S + 1, 0, 2, surface, 'amber');
      p.rect(x + 6 * S + 1, 0, 1, surface, 'yellow');
    } else if (f < 32) {                               // bubbles rising
      [5, 7, 9].forEach((col, k) => {
        const row = 15 - ((f - 12 + k * 4) % 11);
        p.rect(x + col * S + 1, y + row * S + 1, 1, 1, 'white');
      });
    }
  },
};

// ---------------------------------------------------------------- 2 campfire
const campfire = {
  id: 'campfire', title: 'CAMPFIRE', frames: 20, fps: 10,
  draw(p, f) {
    p.clear();
    stars(p, f, 8, 21, 22);
    const cx = 40, base = 49;
    for (let x = cx - 12; x <= cx + 12; x++) {
      const d = Math.abs(x - cx) / 12;
      const h = Math.round((1 - d * d) * 24 * (0.7 + 0.45 * hash(x, f, 3)));
      for (let k = 0; k < h; k++) {
        const t = k / h;
        if (t > 0.7 && hash(x, k, f) < 0.25) continue;       // ragged tips
        const c = t < 0.35 && d < 0.4 ? 'white' : t < 0.55 ? 'yellow' : t < 0.8 ? 'amber' : 'red';
        p.px(x, base - k, c);
      }
    }
    // sparks
    for (let k = 0; k < 6; k++) {
      const t = (f + k * 7) % 20;
      const x = cx + Math.round((hash(k, 5) - 0.5) * 18 + Math.sin(t * 0.6 + k) * 2);
      const y = base - 16 - t * 2;
      if (y > 2) p.px(x, y, t < 8 ? 'yellow' : 'amber');
    }
    // logs and embers
    p.line(24, 56, 56, 50, 'amber'); p.line(24, 55, 56, 49, 'peach');
    p.line(24, 50, 56, 56, 'amber'); p.line(24, 49, 56, 55, 'peach');
    for (let k = 0; k < 8; k++) if (hash(k, f, 9) > 0.4) p.px(30 + k * 3, 52 + (k % 2), k % 3 ? 'red' : 'amber');
  },
};

// ---------------------------------------------------------------- 3 fish tank
const FISH = ['..###...#', '.#####.##', '#k######.', '.#####.##', '..###...#'];
const fishTank = {
  id: 'fish-tank', title: 'FISH TANK', frames: 64, fps: 8,
  draw(p, f) {
    p.clear();
    const L = 5, R = 74;
    p.frame(4, 6, 72, 50, 'glass');
    for (let x = L; x <= R; x++) p.px(x, 10 + (((x + (f >> 1)) % 8) < 4 ? 0 : 1), 'blue');
    for (let x = L; x <= R; x++) { if (hash(x, 1) < 0.6) p.px(x, 54, 'peach'); if (hash(x, 2) < 0.2) p.px(x, 53, 'peach'); }
    [[14, 18, 0], [58, 14, 2], [66, 22, 4]].forEach(([sx, h, k]) => {     // seaweed
      for (let yy = 53; yy > 53 - h; yy--) {
        const up = (53 - yy) / h;
        const off = Math.round(Math.sin((f * TAU) / 16 + (53 - yy) * 0.3 + k) * up * 2);
        p.px(sx + off, yy, 'green');
      }
    });
    const clip = [L, R];
    rows(p, FISH, { '#': 'amber', k: 'black' }, -9 + ((Math.floor((f * 80) / 64) + 40) % 80), 22, true, clip);
    rows(p, FISH, { '#': 'pink', k: 'black' }, 80 - ((Math.floor((f * 80) / 64) + 30) % 80), 34 + Math.round(Math.sin((f * TAU) / 32) * 2), false, clip);
    rows(p, FISH, { '#': 'neon-cyan', k: 'black' }, -9 + ((Math.floor(f * 2.5) + 40) % 160), 44, true, clip);
    for (let k = 0; k < 4; k++) {                               // bubbles
      const t = (f + k * 16) % 64;
      const y = 52 - Math.floor(t * 0.7);
      const x = 62 + ((t >> 2) % 2);
      if (y > 11) p.px(x, y, 'glass');
    }
  },
};

// ---------------------------------------------------------------- 4 ocean waves (r7: calm)
// One wave style only: a soft arc with a pale cap, repeated in five rows that
// get smaller, dimmer and slower toward the horizon. Four kinds of motion: the
// swell, the moon's shimmering reflection, a rocking sailboat and a gull.
const HZ = 24;
const SEA = [                                     // y, half-width, height, period, speed, body, cap
  [HZ + 3, 2, 0, 16, 1, 'dim-blue', 'dim-blue'],
  [HZ + 8, 3, 1, 16, 1, 'dim-blue', 'blue'],
  [HZ + 14, 5, 1, 32, 1, 'blue', 'glass'],
  [HZ + 22, 7, 2, 32, 2, 'blue', 'glass'],
  [HZ + 31, 9, 2, 32, 2, 'neon-cyan', 'white'],
];
const ocean = {
  id: 'ocean', title: 'OCEAN WAVES', frames: 32, fps: 8,
  draw(p, f) {
    p.clear();
    for (let i = 0; i < 12; i++) p.px(Math.floor(hash(i, 51) * 80), Math.floor(hash(i, 52) * (HZ - 4)), i % 3 ? 'gray' : 'dim-blue');
    p.ellipse(60, 9, 5, 5, 'peach'); p.ellipse(60, 9, 4, 4, 'white', true);
    p.px(58, 8, 'peach'); p.px(61, 11, 'peach'); p.px(62, 7, 'peach');
    p.hline(0, W - 1, HZ, 'blue');
    const tilt = [0, 1, 0, -1][Math.floor(f / 4) % 4];                 // sailboat rocking
    p.hline(30, 37, HZ - 1, 'white'); p.hline(31, 36, HZ, 'white');
    p.vline(33, HZ - 9, HZ - 2, 'white');
    p.line(34, HZ - 9, 37 + tilt, HZ - 2, 'white'); p.line(37 + tilt, HZ - 2, 34, HZ - 2, 'white');
    p.line(32, HZ - 7, 29 + tilt, HZ - 2, 'peach');
    const gx = -8 + f * 3, gy = 15 + (f % 8 < 4 ? 0 : 1);                // gull
    if (gx > -4 && gx < W + 2) {
      if (f % 4 < 2) { p.line(gx - 3, gy - 2, gx, gy, 'white'); p.line(gx, gy, gx + 3, gy - 2, 'white'); }
      else { p.line(gx - 3, gy, gx, gy, 'white'); p.line(gx, gy, gx + 3, gy, 'white'); }
    }
    SEA.forEach(([y, w, h, P, s, body, cap], r) => {                    // the swell: one wave style
      const shift = ((-(f * s) % P) + P) % P;
      for (let x0 = shift - P; x0 < W + P; x0 += P) {
        for (let k = -w; k <= w; k++) {
          const yy = y - (h ? Math.round(h * (1 - (k * k) / (w * w))) : 0);
          p.px(x0 + k + r * 5, yy, Math.abs(k) <= Math.max(0, w - 4) || (h && Math.abs(k) <= 1) ? cap : body);
        }
      }
    });
    for (let y = HZ + 2; y < 58; y += 3) {                              // moon reflection, shimmering
      if (hash(y, f >> 1) > 0.4) {
        const half = Math.floor((y - HZ) / 12);
        const jit = ((y + f) % 3) - 1;
        p.hline(60 - half + jit, 60 + half + jit, y, (y + f) % 5 ? 'peach' : 'white');
      }
    }
  },
};

// ---------------------------------------------------------------- 6 fireworks
// Six bursts, one launching every 10 frames, each living 30 frames, so two or
// three overlap at any moment. Each burst is two-colored: 24 streak rays with
// near-white heads (the neon tube trick, so it survives daylight), an inner
// ring, then falling, twinkling embers. Launches leave sparkling trails.
const BURSTS = [
  { x: 18, y: 17, a: 'neon-pink', b: 'yellow' },
  { x: 60, y: 13, a: 'neon-cyan', b: 'neon-pink' },
  { x: 39, y: 23, a: 'yellow', b: 'green' },
  { x: 66, y: 30, a: 'neon-purple', b: 'neon-cyan' },
  { x: 26, y: 11, a: 'green', b: 'neon-pink' },
  { x: 50, y: 19, a: 'neon-orange', b: 'neon-core' },
];
const DIM = { 'neon-pink': 'dim-pink', yellow: 'amber', 'neon-cyan': 'dim-blue', green: 'dim-blue', 'neon-purple': 'dim-purple', 'neon-orange': 'red', 'neon-core': 'gray' };
const fireworks = {
  id: 'fireworks', title: 'FIREWORKS', frames: 60, fps: 10,
  draw(p, f) {
    p.clear();
    stars(p, f, 8, 81, 30, 'gray', 'dim-blue');
    BURSTS.forEach((b, i) => {
      const t = (f - i * 10 + 60) % 60;
      if (t >= 30) return;
      if (t < 7) {                                                   // rising trail with sparkle
        const y = Math.round(58 - ((58 - b.y) * (t + 1)) / 7);
        p.px(b.x, y, 'white');
        p.px(b.x, y + 1, 'yellow');
        for (let k = 2; k < 7; k++) if (hash(i, k, t) > 0.35) p.px(b.x + (k % 2 ? 1 : 0) * (hash(i, t, k) > 0.5 ? 1 : -1), y + k, k < 4 ? 'amber' : 'red');
        return;
      }
      const s = t - 7;                                               // 0..22 after the burst
      const R = 13;
      const r = s < 8 ? R * (1 - (1 - s / 8) ** 2) : R;
      const g = s > 6 ? (s - 6) ** 2 * 0.07 : 0;                     // gravity
      if (s < 3) {                                                    // flash
        p.rect(b.x - 1, b.y - 1, 3, 3, 'neon-core');
        p.px(b.x - 2, b.y, 'white'); p.px(b.x + 2, b.y, 'white'); p.px(b.x, b.y - 2, 'white'); p.px(b.x, b.y + 2, 'white');
      }
      for (let k = 0; k < 24; k++) {
        const ang = (k * TAU) / 24 + i * 0.3;
        const cx = Math.cos(ang), cy = Math.sin(ang);
        const hx = b.x + cx * r, hy = b.y + cy * r + g;
        if (s < 11) {                                                 // streak with a white head
          const tail = Math.max(0, r - 4);
          p.line(b.x + cx * tail, b.y + cy * tail + g * 0.6, hx, hy, s < 8 ? b.a : DIM[b.a]);
          p.px(hx, hy, s < 6 ? 'neon-core' : b.a);
        } else if (hash(i, k, f) > 0.35) {                           // falling, twinkling embers
          p.px(hx, hy + (s - 11) * 0.6, s < 17 ? b.a : DIM[b.a]);
        }
        if (k % 2 === 0 && s >= 2 && s < 13) {                        // inner ring in the second color
          p.px(b.x + cx * r * 0.55, b.y + cy * r * 0.55 + g, s < 9 ? b.b : DIM[b.b]);
        }
      }
      if (s >= 6 && s < 20) for (let k = 0; k < 6; k++) {           // glitter around the burst
        if (hash(i, k, f) > 0.5) p.px(b.x + (hash(i, k, 3) - 0.5) * 2 * R, b.y + (hash(i, k, 4) - 0.5) * 2 * R + g, 'white');
      }
    });
    [[0, 52, 14], [14, 55, 10], [24, 50, 12], [36, 54, 16], [52, 51, 12], [64, 53, 16]].forEach(([x, y, w]) => {   // rooftops
      p.hline(x, x + w - 1, y, 'dim-purple'); p.vline(x, y, 59, 'dim-purple');
    });
  },
};

// ---------------------------------------------------------------- 7 NEON TOKYO
const GLYPHS = [
  ['#####', '...#.', '..#..', '.#.#.', '#...#'],
  ['#####', '..#..', '#####', '..#..', '..#..'],
  ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
  ['####.', '...#.', '#####', '...#.', '####.'],
  ['.#...', '#####', '.#..#', '.#..#', '#..##'],
  ['..#..', '#####', '..#..', '.#.#.', '#...#'],
];
function glyph(p, g, x, y, c) { GLYPHS[g].forEach((line, r) => [...line].forEach((ch, k) => { if (ch === '#') p.px(x + k, y + r, c); })); }

const neonTokyo = {
  id: 'neon-tokyo', title: 'NEON TOKYO', frames: 40, fps: 10,
  draw(p, f) {
    p.clear();
    // facades
    p.vline(22, 0, 56, 'dim-purple'); p.vline(57, 0, 56, 'dim-purple');
    for (let y = 2; y < 56; y += 6) { p.hline(0, 3, y, 'dim-purple'); p.hline(76, 79, y, 'dim-purple'); }
    // pink rain catching the light (drawn first, so it never cuts the signs)
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(hash(i, 61) * 80);
      const y = (Math.floor(hash(i, 62) * 60) + f * 3) % 60;
      p.px(x, y, i % 2 ? 'neon-pink' : 'neon-purple');
      if (y > 0) p.px(x, y - 1, 'dim-pink');
    }
    // left vertical sign (flickers)
    const leftOn = ![13, 14, 27].includes(f);
    p.neonFrame(4, 6, 11, 23, leftOn ? 'neon-pink' : 'dim-pink', leftOn ? 'neon-core' : 'dim-pink');
    [0, 1, 2].forEach((k) => glyph(p, (k + 0) % 6, 7, 9 + k * 6, leftOn ? 'neon-pink' : 'dim-pink'));
    // right vertical sign with a chase light
    const rightOn = ![5, 31, 32].includes(f);
    p.neonFrame(65, 4, 11, 27, rightOn ? 'neon-cyan' : 'dim-blue', rightOn ? 'neon-core' : 'dim-blue');
    [0, 1, 2, 3].forEach((k) => glyph(p, (k + 3) % 6, 68, 7 + k * 6, rightOn ? 'neon-cyan' : 'dim-blue'));
    const per = 2 * (11 + 27) - 4;
    const ci = (f * 3) % per;
    const chase = ci < 11 ? [65 + ci, 4] : ci < 37 ? [75, 4 + ci - 10] : ci < 47 ? [75 - (ci - 36), 30] : [65, 30 - (ci - 46)];
    p.px(chase[0], chase[1], 'yellow');
    // TOKYO sign, color cycling; 24H blinking
    p.neonText('TOKYO', 29, 3, Math.floor(f / 10) % 2 ? 'neon-purple' : 'neon-pink');
    if (f % 10 < 6) p.neonText('24H', 34, 20, 'neon-cyan');
    // elevated track and a train streaking past
    p.hline(0, W - 1, 31, 'neon-purple'); p.hline(0, W - 1, 32, 'dim-purple');
    p.vline(30, 33, 56, 'dim-purple'); p.vline(50, 33, 56, 'dim-purple');
    const tx = -44 + ((f * 5 + 70) % 200);   // crosses once per loop, mid-screen at frame 0
    for (let car = 0; car < 3; car++) {
      const cx = tx + car * 15;
      for (let x = cx; x < cx + 14; x++) {
        if (x < 0 || x >= W) continue;
        p.px(x, 25, 'neon-cyan'); p.px(x, 30, 'neon-cyan');
        if ((x - cx) % 3 === 1) { p.px(x, 27, 'neon-core'); p.px(x, 28, 'neon-core'); }
      }
      if (cx >= 0 && cx < W) p.vline(cx, 25, 30, 'neon-cyan');
    }
    if (tx + 44 >= 0 && tx + 44 < W) p.rect(tx + 44, 27, 2, 2, 'white');   // headlight
    for (let x = tx - 14; x < tx; x += 2) if (x >= 0 && x < W) p.px(x, 28, 'dim-blue');
    // a street stall under the track: striped neon awning and swinging lanterns
    for (let x = 30; x < 50; x++) { p.px(x, 46, ((x >> 1) % 2) ? 'neon-pink' : 'neon-core'); p.px(x, 47, 'neon-pink'); }
    p.vline(30, 47, 56, 'dim-pink'); p.vline(49, 47, 56, 'dim-pink');
    [34, 45].forEach((lx, k) => {
      const sw = [0, 1, 0, -1][(Math.floor(f / 3) + k) % 4];
      p.vline(lx, 33, 36, 'dim-pink');
      p.rect(lx - 1 + sw, 37, 3, 4, (f + k * 5) % 10 < 7 ? 'red' : 'amber');
      p.px(lx + sw, 38, 'yellow');
    });
    // street and puddle reflections
    p.hline(0, W - 1, 57, 'neon-purple');
    for (let x = 4; x < 15; x++) if ((x + f) % 3 && leftOn) p.px(x, 59, 'dim-pink');
    for (let x = 65; x < 76; x++) if ((x + (f >> 1)) % 4 < 2 && rightOn) p.px(x, 59, 'neon-cyan');
    for (let x = 31; x < 50; x++) if ((x + f) % 5 === 0) p.px(x, 58, 'neon-pink');
  },
};

// ---------------------------------------------------------------- 8 SLOT MACHINES
// Three cabinets, each with a chasing-bulb marquee, three reels on a payline,
// a pull lever, a credit counter and a coin tray. Every pull spins the reels,
// which stop one by one. Once per loop the middle machine hits 7-7-7: the
// marquee flashes, coins spill into the tray, credits count up, JACKPOT shows.
const SYM = {
  seven: { rows: ['#####', '...#.', '..#..', '.#...', '.#...'], c: { '#': 'red' } },
  cherry: { rows: ['...g.', '..g.g', '.g..g', 'rr.rr', 'rr.rr'], c: { g: 'green', r: 'neon-pink' } },
  bar: { rows: ['#####', '#####', '.....', '#####', '#####'], c: { '#': 'yellow' } },
  bell: { rows: ['..#..', '.###.', '.###.', '#####', '..o..'], c: { '#': 'yellow', o: 'amber' } },
};
const STRIP = ['seven', 'cherry', 'bar', 'bell', 'cherry', 'bell'];
// Pulls: machine, frame, final symbols. The middle machine pulls twice, and the
// second pull is the jackpot.
const PULLS = [
  { m: 1, at: 2, out: ['cherry', 'bar', 'bell'] },
  { m: 0, at: 12, out: ['bell', 'bell', 'cherry'] },
  { m: 1, at: 28, out: ['seven', 'seven', 'seven'], jackpot: true },
  { m: 2, at: 40, out: ['bar', 'seven', 'cherry'] },
];
const SPIN_FIRST_STOP = 8, SPIN_GAP = 4;
function symbol(p, name, x, y, clipTop, clipBot) {
  const s = SYM[name];
  s.rows.forEach((line, r) => {
    const yy = y + r;
    if (yy < clipTop || yy > clipBot) return;
    [...line].forEach((ch, k) => { if (s.c[ch]) p.px(x + k, yy, s.c[ch]); });
  });
}
function machineState(m, f) {
  // The last pull of machine m at or before frame f (wrapping into the previous loop).
  const mine = PULLS.filter((q) => q.m === m).sort((a, b) => a.at - b.at);
  let cur = mine[mine.length - 1];
  let since = (f - cur.at + 60) % 60;
  for (const q of mine) if (q.at <= f) { cur = q; since = f - q.at; }
  return { pull: cur, since };
}
const slotMachines = {
  id: 'slot-machines', title: 'SLOT MACHINES', frames: 60, fps: 10,
  draw(p, f) {
    p.clear();
    let jackpotNow = false;
    [1, 27, 53].forEach((x0, m) => {
      const { pull, since } = machineState(m, f);
      const jackpot = pull.jackpot && since >= SPIN_FIRST_STOP + 2 * SPIN_GAP && since < SPIN_FIRST_STOP + 2 * SPIN_GAP + 16;
      if (jackpot) jackpotNow = true;
      // marquee with chasing bulbs
      p.frame(x0, 3, 23, 8, 'neon-purple');
      p.text('777', x0 + 6, 5, jackpot && f % 2 ? 'neon-core' : 'neon-pink');
      const per = [];
      for (let x = x0; x < x0 + 23; x += 2) per.push([x, 2]);
      for (let y = 4; y < 11; y += 2) per.push([x0 + 23, y]);
      for (let x = x0 + 22; x >= x0; x -= 2) per.push([x, 11]);
      for (let y = 10; y > 2; y -= 2) per.push([x0 - 1, y]);
      per.forEach(([x, y], i) => {
        const on = jackpot ? f % 2 === 0 : (i + f + m) % 3 === 0;
        if (x >= 0 && x < W) p.px(x, y, on ? (jackpot ? 'neon-core' : 'yellow') : 'dim-pink');
      });
      // cabinet
      p.frame(x0, 12, 23, 37, 'neon-purple');
      p.hline(x0 + 1, x0 + 21, 13, 'dim-purple');
      // reel window with payline
      p.frame(x0 + 2, 15, 19, 15, 'neon-cyan');
      p.vline(x0 + 8, 16, 28, 'dim-purple'); p.vline(x0 + 14, 16, 28, 'dim-purple');
      for (let r = 0; r < 3; r++) {
        const rx = x0 + 3 + r * 6;
        const stopAt = SPIN_FIRST_STOP + r * SPIN_GAP;
        const finalIdx = STRIP.indexOf(pull.out[r]);
        let offset = 0, idx = finalIdx;
        if (since >= 1 && since < stopAt) {                          // spinning: the strip scrolls down
          const travel = (stopAt - since) * 4;
          idx = (finalIdx - Math.floor(travel / 6) + STRIP.length * 10) % STRIP.length;
          offset = travel % 6;
        }
        for (let k = -2; k <= 2; k++) {
          const name = STRIP[(idx + k + STRIP.length) % STRIP.length];
          symbol(p, name, rx, 20 + k * 6 + offset, 16, 28);
        }
      }
      const pay = jackpot && f % 2 ? 'neon-core' : 'neon-pink';
      p.px(x0 + 1, 22, pay); p.px(x0 + 21, 22, pay);
      // credits counter
      const credits = 120 + (pull.jackpot && since >= 16 ? Math.min(77, (since - 16) * 6) : 0);
      p.text(String(credits).padStart(3, '0').slice(-3), x0 + 6, 32, 'red');
      // spin buttons
      p.rect(x0 + 4, 38, 3, 1, (f + m * 2) % 6 < 3 ? 'neon-core' : 'neon-pink');
      p.rect(x0 + 10, 38, 3, 1, 'neon-cyan');
      p.rect(x0 + 16, 38, 3, 1, (f + m) % 8 < 4 ? 'yellow' : 'amber');
      // coin tray, and coins spilling in during a jackpot
      p.hline(x0 + 9, x0 + 13, 41, 'gray');
      p.frame(x0 + 4, 43, 15, 4, 'neon-purple'); p.hline(x0 + 5, x0 + 17, 46, 'neon-core');
      if (pull.jackpot && since >= 16 && since < 40) {
        const n = Math.min(14, since - 15);
        for (let c = 0; c < n; c++) p.rect(x0 + 5 + ((c * 5) % 12), 45 - Math.floor(c / 6), 2, 1, 'yellow');
        if (since < 32) for (let k = 0; k < 3; k++) p.rect(x0 + 10 + (k % 2), 42 + ((since + k) % 3), 2, 1, k ? 'amber' : 'yellow');
      }
      // lever on the right: pulls down and springs back
      const knobY = since === 0 ? 22 : since === 1 ? 19 : 15;
      p.vline(x0 + 23, knobY + 2, 27, 'gray'); p.px(x0 + 22, 27, 'gray');
      p.rect(x0 + 23, knobY, 2, 2, 'neon-pink');
    });
    p.neonH(0, W - 1, 50, 'neon-purple');
    if (jackpotNow) { if (f % 4 < 3) p.neonText('JACKPOT', Math.floor((W - p.neonTextWidth('JACKPOT')) / 2), 54, 'neon-pink'); }
    else p.neonText('SLOTS', Math.floor((W - p.neonTextWidth('SLOTS')) / 2), 54, 'neon-purple');
  },
};

// ---------------------------------------------------------------- 9 NIGHT CITY
// Low in the middle so the sun shows, tall at the sides.
const SKY = [[0, 8, 12], [8, 6, 18], [15, 8, 9], [24, 5, 5], [30, 7, 3], [43, 6, 4], [50, 6, 7], [57, 6, 14], [63, 6, 23], [70, 10, 15]];
const CAR = ['..cccc....', '.pppppppp.', 'wpppppppppr', '.k......k.'];
const nightCity = {
  id: 'night-city', title: 'NIGHT CITY', frames: 48, fps: 8,
  draw(p, f) {
    p.clear();
    stars(p, f, 12, 71, 18, 'neon-core', 'dim-purple');
    const hz = 40, r = 15, cy = 30;
    for (let y = cy - r; y < hz; y++) {                            // striped sun, stripes sliding down
      const w = Math.round(Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy))));
      const t = (y - (cy - r)) / (hz - (cy - r));
      const gap = y > 28 ? (y > 35 ? 2 : 1) : 0;
      if (gap && ((((y - (f >> 1)) % 6) + 6) % 6) < gap) continue;
      const c = t < 0.3 ? 'yellow' : t < 0.55 ? 'neon-orange' : t < 0.8 ? 'neon-pink' : 'neon-purple';
      p.hline(40 - w, 40 + w, y, c);
    }
    SKY.forEach(([x, w, h], i) => {                                 // skyline in front of the sun
      p.rect(x, hz - h, w, h, 'black');
      p.hline(x, x + w - 1, hz - h, 'neon-purple');
      p.vline(x, hz - h, hz - 1, 'neon-purple');
      for (let k = 0; k < 3; k++) {
        const wx = x + 2 + Math.floor(hash(i, k, 1) * Math.max(1, w - 3));
        const wy = hz - h + 2 + Math.floor(hash(i, k, 2) * Math.max(1, h - 4));
        if (hash(i, k, f >> 3) > 0.3) p.px(wx, wy, k % 2 ? 'neon-cyan' : 'neon-pink');
      }
    });
    p.vline(66, hz - 27, hz - 24, 'neon-purple');
    p.px(66, hz - 28, f % 8 < 4 ? 'red' : 'dim-pink');
    p.hline(0, W - 1, hz, 'neon-pink');                             // horizon
    p.hline(0, W - 1, hz + 1, 'neon-core');
    // Grid floor rolling toward you. Lines are kept at least 3 px apart, so
    // nothing near the horizon merges into a band; the far lines are dim.
    const top = hz + 7;                                             // a dark gap under the horizon tubes
    for (let k = -5; k <= 5; k++) p.line(40 + (k * 14 * (top - hz)) / (H - 1 - hz), top, 40 + k * 14, H - 1, 'neon-purple');
    const phase = (f % 8) / 8;
    let lastY = top - 3;
    for (let k = 0; k < 7; k++) {
      const t = (k + phase) / 7;
      const y = hz + 2 + Math.round(17 * t * t);
      if (y < top || y - lastY < 3) continue;
      p.hline(0, W - 1, y, y < hz + 10 ? 'dim-purple' : 'neon-purple');
      lastY = y;
    }
    const cx = 96 - ((f * 3) % 144);                                  // flying car, right to left
    const carY = 11 + (f % 8 < 4 ? 0 : 1);
    rows(p, CAR, { c: 'neon-cyan', p: 'neon-pink', w: 'white', r: 'red', k: 'neon-purple' }, cx, carY);
    for (let x = cx + 11; x < cx + 24; x += 2) if (x >= 0 && x < W) p.px(x, carY + 2, x < cx + 17 ? 'neon-pink' : 'dim-pink');
  },
};

// ---------------------------------------------------------------- 10 CIGARETTE
// A cigarette resting across an ashtray: filter with cork flecks, a gold band,
// paper, and an ash tip that grows and drops once per loop. The ember pulses
// (the brightest point) and smoke curls up in sparse pale wisps. A stubbed-out
// butt lies in the tray. Moody: almost all dark.
const cigarette = {
  id: 'cigarette', title: 'CIGARETTE', frames: 64, fps: 8,
  draw(p, f) {
    p.clear();
    // ashtray: rim, inner rim, base and notches
    p.ellipse(42, 49, 24, 6, 'dim-blue');
    p.ellipse(42, 49, 19, 4, 'dim-purple');
    p.hline(24, 60, 56, 'dim-blue'); p.line(18, 51, 24, 56, 'dim-blue'); p.line(66, 51, 60, 56, 'dim-blue');
    // a stubbed-out butt in the tray, with a few flecks of ash
    p.hline(36, 41, 50, 'dim-pink'); p.hline(36, 41, 51, 'red'); p.px(42, 50, 'dim-blue');
    for (let k = 0; k < 6; k++) p.px(44 + Math.floor(hash(k, 3) * 10), 49 + (k % 3), 'dim-blue');
    // the cigarette, resting on the rim, rising gently to the right
    const x0 = 8, y0 = 46, len = 44;
    const yAt = (x) => y0 - Math.floor((x - x0) / 9);
    const ash = 2 + Math.floor(f / 8);                            // ash grows 2 → 9 px
    const ember = x0 + len - 1;                                    // the burning front stays put
    for (let x = x0; x <= ember + ash; x++) {
      const y = yAt(x);
      if (x < x0 + 10) {                                           // filter with cork flecks
        p.px(x, y - 1, 'amber'); p.px(x, y + 1, 'amber');
        p.px(x, y, hash(x, 1) > 0.55 ? 'peach' : 'amber');
      } else if (x < x0 + 12) {                                    // gold band
        p.vline(x, y - 1, y + 1, 'amber');                        // (amber, so the ember is always the brightest point)
      } else if (x < ember) {                                      // paper
        p.px(x, y - 1, 'cream'); p.px(x, y + 1, 'paper');
        if (x % 7 === 0) p.px(x, y, 'paper');
      } else if (x > ember) {                                      // ash: grey, flecked, slightly ragged
        if (f >= 60 && x > ember + 2) continue;                    // the tip has dropped
        p.px(x, y - 1, hash(x, 2) > 0.5 ? 'gray' : 'dim-blue');
        p.px(x, y, hash(x, 4) > 0.3 ? 'gray' : 'dim-blue');
        p.px(x, y + 1, 'dim-blue');
      }
    }
    // the ember pulses: brightest point in the piece
    const ey = yAt(ember);
    const pulse = [0, 1, 2, 3, 2, 1, 1, 0][f % 8];
    if (pulse >= 1) for (const [ax, ay] of [[-1, -2], [1, -2], [-2, 0], [2, 0], [-1, 2], [1, 2]]) p.px(ember + ax, ey + ay, pulse >= 2 ? 'red' : 'dim-pink');
    p.vline(ember, ey - 1, ey + 1, pulse >= 2 ? 'yellow' : 'amber');
    p.px(ember, ey, pulse >= 1 ? 'neon-core' : 'yellow');
    p.px(ember + 1, ey, pulse >= 2 ? 'amber' : 'red'); p.px(ember - 1, ey, 'red');
    if (pulse === 3) { p.px(ember, ey - 2, 'amber'); p.px(ember, ey + 2, 'amber'); p.px(ember + 2, ey - 1, 'red'); }
    // the dropped bit of ash falls into the tray
    if (f >= 60) { const k = f - 60; p.rect(ember + 3 + k, ey + 2 + k * 2, 3, 1, 'gray'); }
    // smoke: a thin rising thread that breaks into 3 curling wisps; each wisp is
    // a short curved stroke whose curl changes as it rises, then fades out
    for (let a = 0; a < 10; a++) {                                  // the thread just above the ember
      if ((a + f) % 3 === 0) continue;
      p.px(ember + Math.round(Math.sin((a + f) * 0.6) * 0.7), ey - 3 - a, a < 5 ? 'smoke' : 'gray');
    }
    for (let k = 0; k < 3; k++) {
      const age = (f + k * 21) % 64;                                // each wisp rises for 8 s, staggered
      const cy = ey - 12 - age * 0.55;
      if (cy < 2) continue;
      const cx = ember + 2 + Math.sin(age * 0.09 + k * 2) * 4 + age * 0.08;
      const r = 2 + age / 18;                                       // the curl opens as it rises
      const col = age < 20 ? 'smoke' : age < 42 ? 'dim-blue' : 'dim-purple';
      for (let j = 0; j < 7; j++) {                                 // a hook-shaped stroke
        const t = j / 6 * Math.PI * 1.2 + age * 0.1 + k;
        if (hash(k, j, age >> 2) < 0.2) continue;
        p.px(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.6 - j * 0.6, col);
      }
    }
    // faint glow of the ember on the rim
    if (pulse >= 2) p.px(ember - 2, 47, 'dim-pink');
  },
};

// ---------------------------------------------------------------- 3D pieces (r8)
// Every 3D piece is a baked loop: modelled, lit, animated and rendered in
// Blender (tools/<piece>/scene.py), packed by tools/common/pack.py into one
// WebP atlas of 96 frames (4 s at 24 fps). At play time there is no per-pixel
// work: each frame is one drawImage from the decoded atlas, so the first loop
// is as smooth as every later one (AC-14, the HOLOGRAM r7.4 lesson).
//
// HOLOGRAM (r7.1) is one of them: an original 3D woman (MPFB/MakeHuman CC0
// assets, our outfit and keyframed dance) with the hologram tint baked in
// (tools/hologram/bake.mjs -> holo/tinted.webp, 288x256 frames).
//
// Memory: a decoded atlas is 28-39 MB, so at most MAX_DECODED atlases are held
// at once (the current piece plus one neighbour). Older ones are closed. The
// atlas is fetched and decoded off the main thread (createImageBitmap); a soft
// glow in the collection's colour stands in until it is decoded and warmed.
const N3D = 96, FPS3D = 24, MS3D = 1000 / FPS3D, COLS3D = 12;
const MAX_DECODED = 2;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const decodedLRU = [];                         // pieces holding a decoded atlas, oldest first

function touchDecoded(pc, keep) {
  const i = decodedLRU.indexOf(pc); if (i >= 0) decodedLRU.splice(i, 1);
  decodedLRU.push(pc);
  while (decodedLRU.length > MAX_DECODED) {
    const k = decodedLRU.findIndex((q) => !keep.includes(q));
    if (k < 0) break;
    decodedLRU.splice(k, 1)[0].release();
  }
}

// dy: vertical nudge as a fraction of the display height (+ = down), so every
// subject's visual centre sits on the display centre (AC-17, BUG-2).
function createAtlasPiece({ id, title, url, fw, fh, scale = 1, dy = 0, glow = [255, 190, 110] }) {
  let state = 'idle';            // idle -> loading -> decoded -> ready (warmed)
  let atlas = null, gen = 0;
  let loadStart = 0, loadMs = null, warmMs = null;
  // AC-14 frame timing, per showing of the piece (reset on every arrival and
  // every return to visible). A frame is "late" when it is shown more than one
  // frame interval after it was due; the placeholder's last draw counts as the
  // previous frame, so a hitch on the first real frame is caught.
  let tm = null;
  const resetTiming = () => { tm = { last: 0, count: 0, loops: [], version: (tm ? tm.version : 0) + 1 }; };
  resetTiming();
  const href = new URL(url, import.meta.url).href;
  async function decode() {
    if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
      try {
        const r = await fetch(href);
        if (r.ok) return await createImageBitmap(await r.blob());
      } catch { /* fall back to an <img> */ }
    }
    const i = new Image(); i.decoding = 'async'; i.src = href;
    await (i.decode ? i.decode() : new Promise((ok, fail) => { i.onload = ok; i.onerror = fail; }));
    return i;
  }
  const self = {
    id, title, frames: N3D, fps: FPS3D, hires: true, is3d: true, glow,
    load(keep = []) {
      touchDecoded(self, [self, ...keep]);
      if (state !== 'idle') return;
      state = 'loading'; loadStart = now(); const g = ++gen;
      decode().then((a) => {
        if (g !== gen) { a.close?.(); return; }          // released while loading
        atlas = a; state = 'decoded';
      }).catch(() => { if (g === gen) state = 'idle'; });
    },
    release() {
      gen++; if (atlas && atlas.close) atlas.close();
      atlas = null; state = 'idle';
    },
    get ready() { return state === 'ready'; },
    get decoded() { return state === 'decoded' || state === 'ready'; },
    resetTiming,
    get timing() { return { piece: id, version: tm.version, loadMs, warmMs, frames: tm.count, loops: tm.loops.map((l) => ({ ...l })), lateLimitMs: Math.round(MS3D * 10) / 10, maxLateAllowedMs: Math.round(2 * MS3D * 10) / 10 }; },
    record() {
      const t = now();
      if (state === 'ready') {
        const i = Math.floor(tm.count / N3D);
        const L = tm.loops[i] || (tm.loops[i] = { frames: 0, late: 0, maxLateMs: 0, hitches: 0 });
        if (tm.last) {
          const lateMs = Math.max(0, t - tm.last - MS3D);
          if (lateMs > MS3D) L.late++;
          if (lateMs > MS3D / 2) L.hitches++;
          if (lateMs > L.maxLateMs) L.maxLateMs = Math.round(lateMs * 10) / 10;
        }
        L.frames++; tm.count++;
        if (tm.count % N3D === 0 || tm.count === 1) tm.version++;
      }
      tm.last = t;
    },
    // Paint frame f into ctx over a DW x DH area (caller clears and sets
    // alpha/transform). The piece is centred and scaled so every 3D piece
    // fills a similar share of the display (AC-17).
    paint(ctx, DW, DH, f) {
      if (state === 'decoded') {
        // Warm-up: one tiny draw so any texture upload happens on a
        // placeholder frame, not on the first real frame.
        const w0 = now();
        ctx.drawImage(atlas, 0, 0, 1, 1, 0, 0, 1, 1);
        warmMs = Math.round((now() - w0) * 10) / 10;
        state = 'ready'; loadMs = Math.round(now() - loadStart); tm.version++;
      } else if (state !== 'ready') {
        if (state === 'idle') self.load();
        const pulse = 0.55 + 0.25 * Math.sin((now() / 1000) * Math.PI * 2);
        const [r, g, b] = glow;
        const gr = ctx.createRadialGradient(DW / 2, DH / 2, 4, DW / 2, DH / 2, DH * 0.36);
        gr.addColorStop(0, `rgba(${r},${g},${b},${0.42 * pulse})`); gr.addColorStop(0.55, `rgba(${r},${g},${b},${0.14 * pulse})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, DW, DH);
        return;
      }
      const k = ((f % N3D) + N3D) % N3D;
      const h = DH * scale, w = (h * fw) / fh;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(atlas, (k % COLS3D) * fw, Math.floor(k / COLS3D) * fh, fw, fh, (DW - w) / 2, (DH - h) / 2 + Math.round(dy * DH), w, h);
    },
  };
  return self;
}

const WARM = [255, 170, 80], CLUB = [235, 90, 220];
const tree = createAtlasPiece({ id: 'tree', title: 'TREE', url: './art3d/tree.webp', fw: 320, fh: 320, dy: -0.008, glow: WARM });
const snowGlobe = createAtlasPiece({ id: 'snow-globe', title: 'SNOW GLOBE', url: './art3d/snow-globe.webp', fw: 320, fh: 320, dy: -0.05, glow: WARM });
const fireplace = createAtlasPiece({ id: 'fireplace', title: 'FIREPLACE', url: './art3d/fireplace.webp', fw: 320, fh: 320, dy: 0.044, glow: WARM });
const hologram = createAtlasPiece({ id: 'hologram', title: 'HOLOGRAM', url: './holo/tinted.webp', fw: 288, fh: 256, scale: 0.9, dy: -0.042, glow: [70, 225, 245] });
const discoBall = createAtlasPiece({ id: 'disco-ball', title: 'DISCO BALL', url: './art3d/disco-ball.webp', fw: 320, fh: 320, glow: CLUB });
const cocktail = createAtlasPiece({ id: 'cocktail', title: 'COCKTAIL', url: './art3d/cocktail.webp', fw: 320, fh: 320, dy: -0.05, glow: [255, 150, 60] });

// Brief r8: three collections in the owner's order. Removed: sleepy-cat,
// rocket, neon-arcade (r5) and rain-city (r7); saved ids for them reopen on
// the 8-bit collection's first piece. HOLOGRAM moved to Going Out (Q17).
export const COLLECTIONS = [
  { id: '8-bit', title: '8-BIT', pieces: [beer, campfire, fishTank, ocean, fireworks, neonTokyo, slotMachines, nightCity, cigarette] },
  { id: 'christmas', title: 'CHRISTMAS', pieces: [tree, snowGlobe, fireplace] },
  { id: 'going-out', title: 'GOING OUT', pieces: [hologram, discoBall, cocktail] },
];
export const PIECES = COLLECTIONS.flatMap((c) => c.pieces);
