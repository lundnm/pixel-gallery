# Pixel Gallery

A pocket gallery of looping animations to watch on **Meta Ray-Ban Display** glasses. Each piece fills the lens alone, with no frame, title or numbers: just the animation.

**Launch URL:** https://lundnm.github.io/pixel-gallery/

## How to use it

| Input | What it does |
|---|---|
| Swipe left / right | Previous / next piece (wraps around) |
| Back | Leave the app |

The gallery reopens on the last piece you watched, so it works like a loading screen: open it, watch, let the display sleep, and it's still there when you wake it.

## The pieces

1. **Beer Pour**
2. **Campfire**
3. **Fish Tank**
4. **Ocean Waves:** calm water with a boat, a gull, the moon and its reflection
5. **Fireworks**
6. **Neon Tokyo:** hyper-pop cyberpunk street
7. **Slot Machines**
8. **Night City**
9. **Cigarette:** a slow burn with a glowing ember
10. **Hologram:** a realistic 3D dancer in a cyan-and-pink hologram glow

Pieces 1–9 are 8-bit art drawn in code (`pieces.js`). **Hologram** is an original 3D character rendered in Blender as 96 frames (4 s at 24 fps), with the hologram tint baked in (`holo/tinted.webp`, about 0.8 MB), so the glasses only play finished frames.

## Battery and offline

- Only the piece on screen animates, at 6–10 fps (Hologram at 24 fps), and nothing draws while the display is off.
- A service worker precaches everything, so the gallery works offline after one online launch.

## Data

Only the last piece you viewed is saved (`localStorage`, key `pixel-gallery:last`). Nothing is sent anywhere.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | The app shell: swiping, resume, frame timing |
| `pieces.js` | The 10 pieces |
| `holo/tinted.webp` | Hologram dancer sprite sheet (12×8 frames of 288×256) |
| `sw.js` | Service worker for offline use |
| `kit/` | Shared 8-bit kit: pixel font, palette, pixel canvas, sprites |
| `icon.svg`, `icon.png`, `favicon.png` | Icons |
| `.well-known/meta-wearables-manifest.json` | Web App manifest for the glasses |
| `.nojekyll` | Keeps GitHub Pages from dropping `.well-known/` |

The dancer's build scripts (Blender + MPFB, using MakeHuman CC0 assets) are dev-only and live in the studio repo, not here.

Plain HTML, CSS and JS with no build step, rendered on a 600×600 additive display, where black is see-through.
