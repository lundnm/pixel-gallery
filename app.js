// Pixel Gallery for Meta Ray-Ban Display (brief r8.1).
//
// - One screen: only the animation (r7.3: no frame, name or numbering on
//   screen; r8: no collection name either).
// - Three collections (r8): 8-bit, Christmas, Going Out.
//   Left/right: previous/next piece in the current collection, wrapping.
//   Down/up: next/previous collection (8-bit -> Christmas -> Going Out, wrapping),
//   landing on the piece last viewed in that collection.
//   Only the four arrows on the stage are handled (preventDefault on just
//   those); Back, select and the system menu are left alone.
// - Transitions: 8-bit <-> 8-bit keeps the stepped wipe (AC-4). A swipe that
//   involves a 3D piece is a short depth crossfade (AC-18). A collection change
//   is a vertical rise/fall, visibly different from both (AC-16).
// - While the page is hidden no frames run; on return the same piece is drawn
//   at once and keeps moving (no intro, no reload).
// - Storage: "pixel-gallery:last" = last piece id (v12-compatible);
//   "pixel-gallery:in" = JSON { collectionId: pieceId } per-collection memory.
//
// mount(root) scopes everything to its root, so the modular HUD can host the
// gallery as its start or idle screen later.

import { PIECES, COLLECTIONS, W, H } from './pieces.js?v=14';
import { createPixelCanvas } from './kit/pixcanvas.js';

const APP = 'pixel-gallery';
const WIPE_STEPS = 8;     // the 8-bit stepped transition: 8 steps of 10 art pixels
const WIPE_MS = 40;
const DEPTH_MS = 420;     // AC-18: 3D swipe, <= 0.5 s
const RISE_MS = 460;      // AC-16: collection change
const SQ = 80;            // the display is SQ x SQ art units; 8-bit art (80x60) sits in its middle

const collOf = (pc) => COLLECTIONS.findIndex((c) => c.pieces.includes(pc));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function readState(prefix) {
  let raw = null, mem = {};
  try { raw = localStorage.getItem(`${prefix}:last`); } catch { raw = null; }
  try { mem = JSON.parse(localStorage.getItem(`${prefix}:in`) || '{}') || {}; } catch { mem = {}; }
  let pc = raw === null ? null : PIECES.find((p) => p.id === raw);
  if (!pc && raw !== null && /^\d+$/.test(raw)) { const n = Number(raw); if (n >= 1 && n <= PIECES.length) pc = PIECES[n - 1]; }
  if (!pc) pc = COLLECTIONS[0].pieces[0];
  const pos = COLLECTIONS.map((c) => {
    const k = c.pieces.findIndex((p) => p.id === (mem && mem[c.id]));
    return k >= 0 ? k : 0;
  });
  const ci = collOf(pc);
  pos[ci] = COLLECTIONS[ci].pieces.indexOf(pc);
  return { ci, pos };
}

export function mount(root, { storagePrefix = APP } = {}) {
  const stage = root.querySelector('#pg-stage');
  const art = createPixelCanvas(W, H);
  const display = document.createElement('canvas');
  const bufA = document.createElement('canvas');   // outgoing piece during a transition
  const bufB = document.createElement('canvas');   // incoming piece
  display.className = 'pg-canvas';
  display.setAttribute('aria-hidden', 'true');
  stage.replaceChildren(display);
  const dctx = display.getContext('2d', { alpha: false });
  const actx = bufA.getContext('2d', { alpha: false });
  const bctx = bufB.getContext('2d', { alpha: false });
  function fit() {
    const w = Math.max(SQ, Math.round(display.clientWidth || SQ * 6));
    if (display.width !== w) for (const c of [display, bufA, bufB]) { c.width = w; c.height = w; }
  }
  fit();
  try { new ResizeObserver(() => { fit(); if (running) paintSteady(); }).observe(display); } catch { /* fixed size */ }

  // Paint one piece's frame onto a full-size context, over black.
  function renderPiece(pc, f, ctx) {
    const DW = display.width, DH = display.height;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, DW, DH);
    if (pc.is3d) { pc.paint(ctx, DW, DH, f); return; }
    pc.draw(art.p, ((f % pc.frames) + pc.frames) % pc.frames);
    const u = DW / SQ;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art.canvas, 0, Math.round(((SQ - H) / 2) * u), DW, Math.round(H * u));
  }

  let { ci, pos } = readState(storagePrefix);
  let frame = 0;          // frame within the current piece
  let drawn = 0;          // frames drawn since mount (for tests: it stops while hidden)
  let timer = 0, raf = 0;
  let running = false;
  let tr = null;          // transition { kind, from, fromFrame, dir, t0, step }
  let timingVersion = -1;

  const piece = () => COLLECTIONS[ci].pieces[pos[ci]];

  function label() {
    // Not shown on screen (r7.3); only for assistive tech and tests.
    const pc = piece();
    if (stage.getAttribute('aria-label') !== pc.title) stage.setAttribute('aria-label', pc.title);
    root.dataset.piece = pc.id;
    root.dataset.collection = COLLECTIONS[ci].id;
    root.dataset.index = String(pos[ci] + 1);
    root.dataset.collectionIndex = String(ci + 1);
  }

  function save() {
    try {
      localStorage.setItem(`${storagePrefix}:last`, piece().id);
      const mem = {}; COLLECTIONS.forEach((c, k) => { mem[c.id] = c.pieces[pos[k]].id; });
      localStorage.setItem(`${storagePrefix}:in`, JSON.stringify(mem));
    } catch { /* storage full or off: keep going */ }
  }

  // Keep the current 3D atlas decoded, plus the next one in the collection.
  function prefetch() {
    const list = COLLECTIONS[ci].pieces, cur = piece();
    if (cur.is3d) cur.load();
    const nxt = list[(pos[ci] + 1) % list.length];
    if (nxt !== cur && nxt.is3d) nxt.load(cur.is3d ? [cur] : []);
  }

  function publish() {
    drawn++;
    root.dataset.frame = String(drawn);
    const pc = piece();
    if (pc.is3d) {
      const tmg = pc.timing;
      const v = `${pc.id}:${tmg.version}`;
      if (v !== timingVersion) {
        timingVersion = v;
        const json = JSON.stringify(tmg);
        root.dataset.timing = json;
        if (pc.id === 'hologram') root.dataset.holoTiming = json;   // r7.4 probe compatibility
      }
    }
  }

  function paintSteady() {
    renderPiece(piece(), frame, dctx);
  }

  // ---------------------------------------------------------- steady loop
  function tick() {
    timer = 0;
    if (!running || tr) return;
    const pc = piece();
    paintSteady();
    if (pc.is3d) pc.record();
    publish();
    frame = (frame + 1) % pc.frames;
    timer = setTimeout(tick, 1000 / pc.fps);
  }

  // ---------------------------------------------------------- transitions
  function wipeStep() {                       // 8-bit stepped wipe (AC-4)
    timer = 0;
    if (!running || !tr) return;
    const DW = display.width, DH = display.height, u = DW / SQ;
    renderPiece(piece(), frame, dctx);
    renderPiece(tr.from, tr.fromFrame, actx);
    const b = Math.round((W * tr.step) / WIPE_STEPS) * u;    // whole art pixels
    const keep = DW - b;
    if (keep > 0) {
      const sx = tr.dir > 0 ? 0 : b;
      dctx.drawImage(bufA, sx, 0, keep, DH, sx, 0, keep, DH);
    }
    publish();
    tr.step++;
    if (tr.step > WIPE_STEPS) { endTransition(); return; }
    timer = setTimeout(wipeStep, WIPE_MS);
  }

  function smoothStep(ts) {                   // depth crossfade (AC-18) or collection rise (AC-16)
    raf = 0;
    if (!running || !tr) return;
    const DW = display.width, DH = display.height, u = DW / SQ;
    const dur = tr.kind === 'depth' ? DEPTH_MS : RISE_MS;
    const el = Math.max(0, (ts || performance.now()) - tr.t0);
    const x = Math.min(1, el / dur), e = ease(x);
    const inFrame = Math.floor((el / 1000) * piece().fps);
    const outFrame = tr.fromFrame + Math.floor((el / 1000) * tr.from.fps);
    renderPiece(tr.from, outFrame, actx);
    renderPiece(piece(), inFrame, bctx);
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.globalAlpha = 1; dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = '#000'; dctx.fillRect(0, 0, DW, DH);
    dctx.globalCompositeOperation = 'lighter';   // light adds, as on the glass
    dctx.imageSmoothingEnabled = true;
    const draw = (buf, alpha, s, dx, dy, crisp) => {
      if (alpha <= 0.003) return;
      dctx.globalAlpha = Math.min(1, alpha);
      dctx.imageSmoothingEnabled = !crisp;
      const w = DW * s, h = DH * s;
      dctx.drawImage(buf, (DW - w) / 2 + dx, (DH - h) / 2 + dy, w, h);
    };
    if (tr.kind === 'depth') {
      // The old piece recedes and fades; the new one arrives from slightly
      // nearer, drifting in from the swipe side. Both overlap mid-way, so
      // there is never a black gap.
      draw(bufA, 1 - e, 1 - 0.2 * e, -tr.dir * DW * 0.10 * e, 0, !tr.from.is3d);
      draw(bufB, e, 1.16 - 0.16 * e, tr.dir * DW * 0.10 * (1 - e), 0, !piece().is3d);
    } else {
      // Collection change: the old collection lifts away and the next rises
      // into place (down = next, so the new one comes up from below).
      const q = (v, crisp) => (crisp ? Math.round(v / u) * u : v);
      const off = DH * 0.45;
      draw(bufA, 1 - e, 1 - 0.06 * e, 0, q(-tr.dir * off * e, !tr.from.is3d), !tr.from.is3d);
      draw(bufB, e, 0.94 + 0.06 * e, 0, q(tr.dir * off * (1 - e), !piece().is3d), !piece().is3d);
    }
    dctx.globalAlpha = 1; dctx.globalCompositeOperation = 'source-over';
    publish();
    if (x >= 1) { frame = inFrame % piece().frames; endTransition(); return; }
    raf = requestAnimationFrame(smoothStep);
  }

  function endTransition() {
    tr = null;
    piece().resetTiming?.();                 // AC-14: a fresh timing record for each arrival
    prefetch();
    if (running) tick();
  }

  function cancelTimers() {
    clearTimeout(timer); timer = 0;
    if (raf) cancelAnimationFrame(raf); raf = 0;
  }

  function begin(kind, from, fromFrame, dir) {
    cancelTimers();
    tr = { kind, from, fromFrame, dir, t0: performance.now(), step: 1 };
    if (piece().is3d) piece().load(from.is3d ? [from] : []);
    label(); save();
    if (!running) { tr = null; frame = 0; piece().resetTiming?.(); prefetch(); return; }
    if (kind === 'wipe') wipeStep(); else raf = requestAnimationFrame(smoothStep);
  }

  // A fast second swipe settles the first transition at once, then starts
  // the next from the piece now current, so rapid swipes land correctly.
  function settle() {
    if (!tr) return;
    cancelTimers();
    tr = null;
  }

  function go(dir) {                          // left/right within the collection
    settle();
    const from = piece(), fromFrame = frame;
    const list = COLLECTIONS[ci].pieces;
    pos[ci] = (pos[ci] + dir + list.length) % list.length;
    frame = 0;
    const to = piece();
    begin(!from.is3d && !to.is3d ? 'wipe' : 'depth', from, fromFrame, dir);
  }

  function switchCollection(dir) {           // down = next collection, up = previous
    settle();
    const from = piece(), fromFrame = frame;
    ci = (ci + dir + COLLECTIONS.length) % COLLECTIONS.length;
    frame = 0;
    begin('rise', from, fromFrame, dir);
  }

  function start() {
    if (running) return;
    running = true;
    root.dataset.running = 'true';
    piece().resetTiming?.();                  // AC-14: timing is per showing (not across a hidden gap)
    prefetch();
    tick();                                   // draw the current frame at once: no intro
  }

  function stop() {
    running = false;
    root.dataset.running = 'false';
    if (tr) { tr = null; }
    cancelTimers();
  }

  // Scoped key handling: only the four arrows.
  function onArrow(e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); return true; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); return true; }
    if (e.key === 'ArrowDown') { e.preventDefault(); switchCollection(1); return true; }
    if (e.key === 'ArrowUp') { e.preventDefault(); switchCollection(-1); return true; }
    return false;
  }
  stage.addEventListener('keydown', onArrow);
  // BUG-4: if focus is ever lost (nothing focused, so keys land on <body>),
  // the first swipe must still act. Only when NOTHING is focused, so a host
  // page's own controls (the HUD later) are never touched.
  document.addEventListener('keydown', (e) => {
    const a = document.activeElement;
    if (e.defaultPrevented || (a && a !== document.body && a !== document.documentElement)) return;
    if (onArrow(e)) stage.focus({ preventScroll: true });
  });

  function onVisibility() {
    if (document.hidden) { stop(); return; }
    if (!root.contains(document.activeElement)) stage.focus({ preventScroll: true });
    start();
  }
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', onVisibility);

  label();
  stage.focus({ preventScroll: true });
  if (document.hidden) stop(); else start();

  return { root, go, switchCollection, stop, start };
}

// ------------------------------------------------------------------ standalone
const appRoot = document.querySelector(`[data-app="${APP}"]`);
if (appRoot && !appRoot.dataset.mounted) {
  appRoot.dataset.mounted = 'true';
  mount(appRoot);
  try {
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch { /* unavailable */ }
}
