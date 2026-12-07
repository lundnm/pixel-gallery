// Pixel Gallery for Meta Ray-Ban Display (brief r3).
//
// - One screen: only the animation (r7.3: no frame, name or numbering on screen).
// - Swipe left/right changes piece with a stepped wipe, wrapping at both ends.
//   Only ArrowLeft/ArrowRight on the stage are handled (preventDefault on just
//   those); Back, select, Up/Down and the system menu are left alone.
// - Every piece loops forever at its own stepped frame rate (6-10 fps).
// - While the page is hidden no frames run; on return the same piece is drawn
//   at once and keeps moving (no intro, no reload).
// - The last piece viewed is stored under "pixel-gallery:last".
//
// mount(root) scopes everything to its root, so the modular HUD can host the
// gallery as its start or idle screen later.

import { PIECES, W, H } from './pieces.js?v=12';
import { createPixelCanvas } from './kit/pixcanvas.js';

const APP = 'pixel-gallery';
const WIPE_STEPS = 8;     // the stepped transition: 8 steps of 10 art pixels
const WIPE_MS = 40;

function readLast(prefix) {
  let raw = null;
  try { raw = localStorage.getItem(`${prefix}:last`); } catch { return 0; }
  if (raw === null) return 0;
  const byId = PIECES.findIndex((pc) => pc.id === raw);
  if (byId >= 0) return byId;
  const n = /^\d+$/.test(raw) ? Number(raw) : NaN;   // also accepts a 1-based number
  return n >= 1 && n <= PIECES.length ? n - 1 : 0;
}

export function mount(root, { storagePrefix = APP } = {}) {
  const stage = root.querySelector('#pg-stage');
  // Pixel pieces paint an 80x60 art canvas that is scaled up by whole pixels
  // onto the display canvas; HOLOGRAM (a hi-res piece) paints the display
  // canvas directly. The display canvas matches its CSS size 1:1.
  const art = createPixelCanvas(W, H);
  const display = document.createElement('canvas');
  const prev = document.createElement('canvas');   // the outgoing piece during a wipe
  display.className = 'pg-canvas';
  display.setAttribute('aria-hidden', 'true');
  stage.replaceChildren(display);
  const dctx = display.getContext('2d', { alpha: false });
  const pctx = prev.getContext('2d', { alpha: false });
  function fit() {
    const w = Math.max(W, Math.round(display.clientWidth || W * 6)), h = Math.round((w * H) / W);
    if (display.width !== w || display.height !== h) { display.width = prev.width = w; display.height = prev.height = h; }
  }
  fit();
  try { new ResizeObserver(() => { fit(); if (running) paint(); }).observe(display); } catch { /* older engines: fixed size */ }
  function renderPiece(pc, f, ctx, live = false) {
    const DW = display.width, DH = display.height;
    if (pc.hires) { pc.drawHi(ctx, DW, DH, f % pc.frames, live); return; }
    pc.draw(art.p, f % pc.frames);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art.canvas, 0, 0, DW, DH);
  }
  function prefetchNear() {                      // load a hi-res piece when it is current or one swipe away
    for (const k of [index, (index + 1) % PIECES.length, (index - 1 + PIECES.length) % PIECES.length]) PIECES[k].prefetch?.();
  }

  let index = readLast(storagePrefix);
  let frame = 0;          // frame within the current piece
  let drawn = 0;          // frames drawn since mount (for tests: it stops while hidden)
  let timer = 0;
  let running = false;
  let wipe = null;        // { from, fromFrame, dir, step }
  let timingVersion = -1;

  const piece = () => PIECES[index];

  function label() {
    // Not shown on screen (r7.3); only for assistive tech.
    const text = piece().title;
    if (stage.getAttribute('aria-label') !== text) stage.setAttribute('aria-label', text);
    root.dataset.piece = piece().id;
    root.dataset.index = String(index + 1);
  }

  function save() {
    try { localStorage.setItem(`${storagePrefix}:last`, piece().id); } catch { /* storage full or off: keep going */ }
  }

  function paint() {
    renderPiece(piece(), frame, dctx, true);
    if (wipe) {
      const old = PIECES[wipe.from];
      renderPiece(old, wipe.fromFrame, pctx);
      const DW = display.width, DH = display.height, u = DW / W;
      const b = Math.round((W * wipe.step) / WIPE_STEPS) * u;     // the wipe steps in whole art pixels
      const keep = DW - b;                                         // columns still showing the old piece
      if (keep > 0) {
        const sx = wipe.dir > 0 ? 0 : b;
        dctx.drawImage(prev, sx, 0, keep, DH, sx, 0, keep, DH);
        // r7.3: no seam bar. The wipe is just the two pieces meeting at a hard
        // edge that steps in whole art pixels, so no line is ever drawn.
      }
    }
    drawn++;
    // AC-14: publish a hi-res piece's frame timing for the twin (data-holo-timing).
    const tmg = piece().timing;
    if (tmg && tmg.version !== timingVersion) { timingVersion = tmg.version; root.dataset.holoTiming = JSON.stringify(tmg); }
    root.dataset.frame = String(drawn);
  }

  function tick() {
    timer = 0;
    if (!running) return;
    paint();
    if (wipe) {
      wipe.step++;
      if (wipe.step > WIPE_STEPS) wipe = null;
      timer = setTimeout(tick, WIPE_MS);
    } else {
      frame = (frame + 1) % piece().frames;
      timer = setTimeout(tick, 1000 / piece().fps);
    }
  }

  function start() {
    if (running) return;
    running = true;
    root.dataset.running = 'true';
    piece().resetTiming?.();                  // AC-14: timing is per showing (not across a hidden gap)
    tick();                                   // draw the current frame at once: no intro
  }

  function stop() {
    running = false;
    root.dataset.running = 'false';
    clearTimeout(timer);
    timer = 0;
  }

  function go(dir) {
    if (wipe) wipe = null;                   // a fast second swipe finishes the first wipe
    const from = index;
    const fromFrame = frame;
    index = (index + dir + PIECES.length) % PIECES.length;
    frame = 0;
    wipe = { from, fromFrame, dir, step: 1 };
    piece().resetTiming?.();                 // AC-14: a fresh timing record for each swipe onto a piece
    label();
    prefetchNear();
    save();
    if (running) { clearTimeout(timer); tick(); }
  }

  // Scoped key handling: only Left/Right, only on the stage.
  function onArrow(e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); return true; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); return true; }
    return false;
  }
  stage.addEventListener('keydown', onArrow);
  // BUG-4: if focus is ever lost (nothing focused, so keys land on <body>),
  // the first swipe must still change the piece: there is no focus cue, so a
  // swipe that only refocused the stage would look dead. Only when NOTHING is
  // focused, so a host page's own controls (the HUD later) are never touched.
  // preventDefault stops spatial navigation's default move, then focus goes
  // back to the stage for the swipes after.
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
  prefetchNear();
  stage.focus({ preventScroll: true });
  if (document.hidden) stop(); else start();

  return { root, go, stop, start };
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
