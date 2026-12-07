// Glasses Studio kit: hologram tint for pre-rendered figures (pixel-gallery
// HOLOGRAM, brief r7.1). Input: an RGBA render of the figure on transparent and
// an outfit-mask render (white = clothing) from the same camera. Output: the
// figure as soft projected light on black:
//   - body: a soft, luminous, translucent cyan-teal glow,
//   - outfit: its own solid, brighter layer (pale pink-white), never see-through,
//   - magenta / pink rim light along the silhouette, small warm accents on highlights,
//   - soft bloom and light bleeding around her,
//   - faint scanlines with a slow scan band, an occasional glitch slice (in motion),
//   - edges that dissolve softly.
// Deterministic for a given t (frame number).

function hash(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// Teal-cyan ramp: deep teal → teal → cyan → near-white, by brightness 0..1.
const STOPS = [[0, [0, 30, 40]], [0.35, [0, 150, 165]], [0.7, [70, 225, 245]], [1, [225, 255, 255]]];
function ramp(l) {
  l = Math.max(0, Math.min(1, l));
  for (let i = 1; i < STOPS.length; i++) {
    if (l <= STOPS[i][0]) { const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i]; return mix(ca, cb, (l - a) / (b - a)); }
  }
  return STOPS[STOPS.length - 1][1];
}
const MAGENTA = [255, 70, 200], PINK_WHITE = [255, 205, 240], WARM = [255, 190, 140];

// Separable box blur of a Float32 buffer (radius r), used twice for a soft bloom.
function blur(buf, W, H, r) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H), n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += buf[y * W + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = s / n;
      s += buf[y * W + Math.min(W - 1, x + r + 1)] - buf[y * W + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < W; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) {
      out[y * W + x] = s / n;
      s += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
    }
  }
  return out;
}

/**
 * Tint `ref` (ImageData, figure on transparent) using `mask` (ImageData, outfit
 * white) into a new ImageData on black. t = frame number.
 * opts.glitch: true / false to force a glitch slice; default: an occasional one.
 */
export function hologramTint(ref, mask, t = 0, opts = {}) {
  const W = ref.width, H = ref.height, N = W * H;
  const src = ref.data, m = mask.data;
  const alpha = new Float32Array(N);
  for (let i = 0; i < N; i++) alpha[i] = src[i * 4 + 3] / 255;
  const s = W / 600;                                  // scale effects to the canvas size
  const near = blur(alpha, W, H, Math.max(1, Math.round(6 * s)));
  const rimOf = (i) => (alpha[i] > 0 ? Math.max(0, Math.min(1, (1 - near[i]) * 1.9)) : 0);

  const col = new Float32Array(N * 3), lit = new Float32Array(N), rimBuf = new Float32Array(N);
  const pitch = Math.max(2, Math.round(3 * s));
  const band = ((t * 4 * s) % (H + 80)) - 40;
  for (let y = 0; y < H; y++) {
    const scan = y % (pitch * 2) < pitch ? 1 : 0.93;               // faint scanlines
    const bandK = Math.abs(y - band) < 10 * s ? 1.12 : 1;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, j = i * 4;
      let a = alpha[i];
      if (a <= 0) continue;
      const lum = (0.2126 * src[j] + 0.7152 * src[j + 1] + 0.0722 * src[j + 2]) / 255;
      const cloth = m[j] > 127;
      const rim = rimOf(i);
      rimBuf[i] = rim * a;
      // soft dissolving edge: near the silhouette, pixels thin out in a slow shimmer
      if (rim > 0.6 && hash(x >> 1, y >> 1, t >> 1) < 0.35) a *= 0.35;
      let c;
      if (cloth) {
        // the outfit: a solid, brighter layer that keeps its own shading
        const l = Math.min(1, 0.74 + lum * 0.32);
        c = mix(ramp(l), PINK_WHITE, 0.28);
      } else {
        const l = 0.07 + Math.pow(lum, 1.7) * 0.62;                // translucent body: deep teal with luminous highlights
        c = ramp(l);
      }
      if (lum > 0.82) c = mix(c, WARM, Math.min(0.45, (lum - 0.82) * 2.5));   // small warm accents on highlights
      c = mix(c, MAGENTA, Math.min(1, rim * (cloth ? 0.5 : 0.95)));                // magenta / pink rim light
      const k = (cloth ? Math.max(scan, 0.96) : scan) * bandK * a * (cloth ? 1 : 0.8);
      col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k;
      lit[i] = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255 * k;
    }
  }
  // bloom: light bleeds softly around her (teal), the rim bleeds pink
  const bloom = blur(blur(lit, W, H, Math.round(7 * s)), W, H, Math.round(7 * s));
  const rimBloom = blur(rimBuf, W, H, Math.round(6 * s));
  const out = new ImageData(W, H), o = out.data;
  for (let i = 0; i < N; i++) {
    const b = bloom[i] * 1.0, rb = rimBloom[i] * 0.85;
    o[i * 4] = Math.min(255, col[i * 3] + 20 * b + 255 * rb);
    o[i * 4 + 1] = Math.min(255, col[i * 3 + 1] + 210 * b + 70 * rb);
    o[i * 4 + 2] = Math.min(255, col[i * 3 + 2] + 225 * b + 200 * rb);
    o[i * 4 + 3] = 255;
  }
  // a few soft sparks drifting off the edges
  for (let k = 0; k < 60; k++) {
    const x = Math.floor(hash(k, 1, 7) * W), y0 = Math.floor(hash(k, 2, 7) * H);
    if (alpha[y0 * W + x] === 0) continue;
    let ex = x; const dir = hash(k, 3, 7) < 0.5 ? -1 : 1;
    while (ex + dir >= 0 && ex + dir < W && alpha[y0 * W + ex + dir] > 0) ex += dir;
    const age = (t + k * 5) % 30;
    if (age > 18) continue;
    const sx = Math.round(ex + dir * (2 + age * s)), sy = Math.round(y0 - age * 1.4 * s);
    if (sx < 1 || sy < 1 || sx >= W - 1 || sy >= H - 1) continue;
    const pink = k % 3 === 0, v = age < 9 ? 0.9 : 0.45;
    for (const [dx, dy, w] of [[0, 0, 1], [1, 0, 0.4], [-1, 0, 0.4], [0, 1, 0.4], [0, -1, 0.4]]) {
      const j = ((sy + dy) * W + sx + dx) * 4;
      o[j] = Math.min(255, o[j] + (pink ? 255 : 90) * v * w);
      o[j + 1] = Math.min(255, o[j + 1] + (pink ? 90 : 240) * v * w);
      o[j + 2] = Math.min(255, o[j + 2] + 240 * v * w);
    }
  }
  // occasional glitch: a horizontal slice tears sideways with a colour split
  const glitch = opts.glitch ?? (t % 53 === 17 || t % 53 === 18);
  if (glitch) {
    const y0 = Math.floor(hash(t, 9, 9) * (H * 0.7)) + Math.floor(H * 0.1), h = Math.round((6 + hash(t, 8, 8) * 14) * s), dx = Math.round((hash(t, 7, 7) < 0.5 ? -1 : 1) * (8 + hash(t, 6, 6) * 12) * s);
    const copy = new Uint8ClampedArray(o);
    for (let y = y0; y < Math.min(H, y0 + h); y++) for (let x = 0; x < W; x++) {
      const sx = Math.min(W - 1, Math.max(0, x - dx)), j = (y * W + x) * 4, k = (y * W + sx) * 4;
      const kr = (y * W + Math.min(W - 1, Math.max(0, sx - 2))) * 4;
      o[j] = copy[kr]; o[j + 1] = copy[k + 1]; o[j + 2] = copy[k + 2];
    }
  }
  return out;
}
