/**
 * Procedural textures for Warwick Explorer, painted on canvases at start-up.
 *
 * Every surface texture is drawn into four maps at once through one painter:
 *   color     - what the eye sees (sRGB)
 *   rough     - roughness, read from the green channel (glass is smooth, brick rough)
 *   bump      - grey-scale height, so mortar and window reveals catch the light
 *   emissive  - lit windows at night (black elsewhere)
 *
 * Each facade texture covers a known patch of wall in metres (TW wide, TH tall),
 * so the geometry can set UVs as metres / TW and metres / TH.
 */
import * as THREE from 'three';

const S = 512;   // canvas size for every texture

/** Small seeded random generator (mulberry32), so textures look the same each visit. */
function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * Make a painter with four canvases. rect(x, y, w, h, o) fills the same rectangle
 * in every map that o names: o.c colour, o.r roughness 0-1, o.b bump 0-1, o.e emissive colour.
 */
function painter(maps = ['c', 'r', 'b', 'e']) {
  const cv = {}, cx = {};
  for (const m of maps) {
    cv[m] = document.createElement('canvas'); cv[m].width = cv[m].height = S;
    cx[m] = cv[m].getContext('2d');
  }
  const grey = v => { const g = Math.round(clamp01(v) * 255); return `rgb(${g},${g},${g})`; };
  const P = {
    cv, cx,
    rect(x, y, w, h, o) {
      if (o.c && cx.c) { cx.c.fillStyle = o.c; cx.c.fillRect(x, y, w, h); }
      if (o.r != null && cx.r) { cx.r.fillStyle = grey(o.r); cx.r.fillRect(x, y, w, h); }
      if (o.b != null && cx.b) { cx.b.fillStyle = grey(o.b); cx.b.fillRect(x, y, w, h); }
      if (cx.e) { cx.e.fillStyle = o.e || '#000'; if (o.e || o.c) cx.e.fillRect(x, y, w, h); }
    },
    /** Sprinkle fine noise over the colour map so flat areas don't look plastic. */
    noise(amount, seed = 1, size = 2) {
      const r = rng(seed), c = cx.c;
      for (let i = 0; i < S * S / (size * size) * 0.5; i++) {
        const v = r();
        c.fillStyle = v < 0.5 ? `rgba(0,0,0,${amount * (0.5 - v) * 2})` : `rgba(255,255,255,${amount * (v - 0.5) * 2})`;
        c.fillRect(Math.floor(r() * S), Math.floor(r() * S), size, size);
      }
    },
    /** Darken the colour map with soft streaks running down from window sills (weathering). */
    streaks(amount, seed = 2) {
      const r = rng(seed), c = cx.c;
      for (let i = 0; i < 60; i++) {
        const x = r() * S, y = r() * S, h = 20 + r() * 90, w = 2 + r() * 6;
        const g = c.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, `rgba(40,35,30,${amount})`); g.addColorStop(1, 'rgba(40,35,30,0)');
        c.fillStyle = g; c.fillRect(x, y, w, h);
      }
    }
  };
  return P;
}
const clamp01 = v => Math.max(0, Math.min(1, v));

/** Turn a painter's canvases into repeating three.js textures. */
function finish(P) {
  const out = {};
  for (const [m, cv] of Object.entries(P.cv)) {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (m === 'c' || m === 'e') t.colorSpace = THREE.SRGBColorSpace;
    out[m] = t;
  }
  return out;
}

/**
 * Draw a window with frame, glass and sill. lit: chance the window glows at night.
 * glass colours vary so the facade doesn't look stamped out.
 */
function windowAt(P, r, x, y, w, h, { frame = '#f2f0ea', glass = '#1a222a', sill = '#cfc9bf', bars = 1, lit = 0.45, deep = 0.25 } = {}) {
  const f = Math.max(3, w * 0.07);
  P.rect(x - 2, y - 2, w + 4, h + 4, { b: deep * 0.6 });                  // reveal shadow
  P.rect(x, y, w, h, { c: frame, r: 0.5, b: deep });
  const gx = x + f, gy = y + f, gw = w - 2 * f, gh = h - 2 * f;
  const tone = 0.85 + r() * 0.3;
  const g = new THREE.Color(glass).multiplyScalar(tone).getStyle();
  const on = r() < lit;
  const warm = r() < 0.75 ? '#ffd49a' : '#d8e6ff';
  P.rect(gx, gy, gw, gh, { c: g, r: 0.2, b: deep * 0.3, e: on ? warm : '#000' });
  // a hint of sky reflection in the top of the glass
  P.cx.c.fillStyle = 'rgba(190,210,230,0.10)'; P.cx.c.fillRect(gx, gy, gw, gh * 0.35);
  // glazing bars
  for (let i = 1; i <= bars; i++) P.rect(gx + gw * i / (bars + 1) - f / 3, gy, f * 0.66, gh, { c: frame, r: 0.5, b: deep + 0.1, e: '#000' });
  if (h > w * 1.2) P.rect(gx, gy + gh * 0.38, gw, f * 0.6, { c: frame, r: 0.5, b: deep + 0.1, e: '#000' });
  if (on && r() < 0.5) { P.cx.e.fillStyle = 'rgba(0,0,0,0.45)'; P.cx.e.fillRect(gx, gy, gw * (0.3 + r() * 0.4), gh); } // half-drawn curtain
  if (sill) P.rect(x - 4, y + h, w + 8, Math.max(4, h * 0.05), { c: sill, r: 0.7, b: 0.9, e: '#000' });
}

// ------------------------------------------------------------------ facades

/** Red-brown English brick, two windows across, two floors up: 6 m x 5.6 m. */
function brick(seed = 3) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#b6aa9b', r: 0.95, b: 0.35 });                 // mortar
  const bw = 22, bh = 8;                                                    // brick size in px (~25 x 8.5 cm)
  for (let row = 0; row * bh < S; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -off; x < S; x += bw) {
      const l = 0.75 + r() * 0.35, hue = r();
      const base = new THREE.Color(hue < 0.15 ? '#6e3b2c' : hue < 0.3 ? '#9a5a3f' : '#8a4a33').multiplyScalar(l);
      P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: base.getStyle(), r: 0.9, b: 0.6 + r() * 0.1 });
    }
  }
  P.noise(0.12, seed);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = i * 256 + 64, y = j * 256 + 44;
    // soldier-course lintel above each window
    P.rect(x - 6, y - 16, 140, 14, { c: '#7a4231', r: 0.9, b: 0.65 });
    windowAt(P, r, x, y, 128, 150, { frame: '#f3f1ec', glass: '#2a3540', bars: 1, lit: 0.4 });
  }
  return { ...finish(P), TW: 6, TH: 5.6, bump: 1.2 };
}

/** Smooth off-white render with a coloured panel beside each window (newer halls): 6 m x 6 m. */
function render(seed = 5) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#e7e2d7', r: 0.85, b: 0.5 });
  P.noise(0.05, seed, 3);
  P.streaks(0.06, seed);
  const accents = ['#b9b5ad', '#a9a59d', '#c2bdb3', '#b0aca4'];   // muted: no photo shows coloured panels
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = i * 256 + 40, y = j * 256 + 50;
    P.rect(x + 132, y - 6, 60, 170, { c: accents[(i + j + seed) % 4], r: 0.6, b: 0.55 });
    windowAt(P, r, x, y, 120, 158, { frame: '#3a3d42', glass: '#26313a', sill: '#9a9ea3', bars: 0, lit: 0.5, deep: 0.2 });
  }
  P.rect(0, 0, S, 10, { c: '#cfc9be', r: 0.8, b: 0.65 });                 // floor line
  P.rect(0, 256, S, 10, { c: '#cfc9be', r: 0.8, b: 0.65 });
  return { ...finish(P), TW: 6, TH: 6, bump: 0.8 };
}

/**
 * Warwick's white tile cladding (1960s-70s): a grid of small white tiles
 * with long ribbon windows divided by slim mullions. 8 m x 7.6 m (two floors).
 */
function tile(seed = 7) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#c9c6bd', r: 0.6, b: 0.4 });                   // grout
  const t = 16;
  for (let y = 0; y < S; y += t) for (let x = 0; x < S; x += t) {
    const l = 0.93 + r() * 0.08;
    P.rect(x + 1, y + 1, t - 2, t - 2, { c: new THREE.Color('#f1efe8').multiplyScalar(l).getStyle(), r: 0.3, b: 0.6 });
  }
  P.streaks(0.08, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 70;
    P.rect(0, y - 4, S, 128, { c: '#2b2f33', r: 0.4, b: 0.25 });           // ribbon frame
    for (let k = 0; k < 8; k++) windowAt(P, r, k * 64 + 3, y, 58, 120, { frame: '#2e3236', glass: '#2c3a44', sill: null, bars: 0, lit: 0.5, deep: 0.3 });
  }
  return { ...finish(P), TW: 8, TH: 7.6, bump: 0.6 };
}

/**
 * Fluted terracotta cladding, as on the Faculty of Arts building (Feilden Clegg
 * Bradley Studios): vertical red-brown ribs in Warwickshire-clay tones, with tall
 * windows set between them. 6 m x 8.4 m (two floors).
 */
function terracotta(seed = 61) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#a8664c', r: 0.85, b: 0.3 });
  for (let x = 0; x < S; x += 12) {
    // pale salmon-to-rust fired clay, lighter than the campus brick
    const tone = new THREE.Color(r() < 0.3 ? '#d49a7a' : r() < 0.6 ? '#c98a6a' : '#bd7a5c').multiplyScalar(0.92 + r() * 0.12);
    P.rect(x + 1, 0, 8, S, { c: tone.getStyle(), r: 0.8, b: 0.85 });           // rib face
    P.rect(x + 9, 0, 3, S, { c: 'rgba(60,25,15,0.55)', b: 0.15 });               // groove shadow
  }
  for (let j = 0; j < 4; j++) for (let k = 0; k < S; k += 128) P.rect(0, j * 128 + 126, S, 2, { c: 'rgba(50,20,10,0.35)', b: 0.4 }); // tile joints
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const x = i * 170 + 40, y = j * 256 + 40;
    windowAt(P, r, x, y, 70, 190, { frame: '#3a302b', glass: '#1d252c', sill: null, bars: 0, lit: 0.5, deep: 0.3 });
  }
  P.noise(0.08, seed);
  return { ...finish(P), TW: 6, TH: 8.4, bump: 1.3 };
}

/** Board-marked concrete with deep-set windows between vertical fins. 6 m x 7.6 m. */
function concrete(seed = 11) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#a9a69e', r: 0.9, b: 0.55 });
  for (let y = 0; y < S; y += 12) P.rect(0, y, S, 1, { c: 'rgba(0,0,0,0.07)', b: 0.5 }); // board marks
  P.noise(0.12, seed, 3);
  P.streaks(0.12, seed);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = i * 128 + 22, y = j * 256 + 60;
    windowAt(P, r, x, y, 84, 150, { frame: '#3b3d3f', glass: '#222b31', sill: null, bars: 0, lit: 0.45, deep: 0.15 });
    P.rect(i * 128, 0, 10, S, { c: '#b9b6ae', r: 0.9, b: 0.95 });         // fin
  }
  for (let j = 0; j < 2; j++) P.rect(0, j * 256 + 225, S, 22, { c: '#b4b0a8', r: 0.9, b: 0.9 }); // floor slab
  return { ...finish(P), TW: 6, TH: 7.6, bump: 1.4 };
}

/** Curtain-wall glazing: 1.5 m panels, slim mullions, dark floor slabs. 6 m x 8.4 m. */
function glass(seed = 13) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#3d4a55', r: 0.14, b: 0.4 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 128, y = j * 128;
    const tint = new THREE.Color('#41525f').multiplyScalar(0.85 + r() * 0.3);
    const on = j % 2 === 1 && r() < 0.55;
    P.rect(x + 4, y + 4, 120, 120, { c: tint.getStyle(), r: 0.14, b: 0.4, e: on ? (r() < 0.7 ? '#fff0d0' : '#dde8ff') : '#000' });
    P.cx.c.fillStyle = 'rgba(200,220,235,0.12)'; P.cx.c.fillRect(x + 4, y + 4, 120, 50);
  }
  for (let i = 0; i <= 4; i++) P.rect(i * 128 - 4, 0, 8, S, { c: '#a8adb2', r: 0.35, b: 0.8, e: '#000' });       // mullions
  for (let j = 0; j < 2; j++) P.rect(0, j * 256 - 14, S, 30, { c: '#2a2f34', r: 0.4, b: 0.7, e: '#000' });      // slab band
  P.rect(0, S - 14, S, 14, { c: '#2a2f34', r: 0.4, b: 0.7, e: '#000' });
  return { ...finish(P), TW: 6, TH: 8.4, bump: 0.5 };
}

/** Profiled metal cladding for sheds, garages and business units. 4 m x 4 m. */
function metal(seed = 17) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#9ea3a6', r: 0.5, b: 0.5 });
  for (let x = 0; x < S; x += 16) {
    P.rect(x, 0, 6, S, { c: '#b3b8bb', r: 0.45, b: 0.8 });
    P.rect(x + 6, 0, 2, S, { c: '#81878b', r: 0.5, b: 0.3 });
  }
  P.noise(0.06, seed);
  P.streaks(0.07, seed);
  return { ...finish(P), TW: 4, TH: 4, bump: 0.7 };
}

/** Glazed ground floor with entrance doors, used under tile, concrete and glass buildings. 8 m x 1 floor. */
function shopfront(seed = 19) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#3a3e42', r: 0.4, b: 0.5 });
  for (let i = 0; i < 4; i++) {
    const x = i * 128 + 8;
    const on = r() < 0.7;
    P.rect(x, 70, 112, 420, { c: '#2a343c', r: 0.16, b: 0.3, e: on ? '#ffe3b8' : '#000' });
    P.cx.c.fillStyle = 'rgba(200,215,230,0.16)'; P.cx.c.fillRect(x, 70, 112, 150);
    if (i === 1) { P.rect(x + 54, 160, 4, 330, { c: '#9aa0a4', b: 0.8, e: '#000' }); P.rect(x + 40, 300, 30, 6, { c: '#c0c4c8', b: 0.9, e: '#000' }); }
  }
  P.rect(0, 0, S, 60, { c: '#2c2f33', r: 0.5, b: 0.7, e: '#000' });      // fascia
  P.rect(0, 490, S, 22, { c: '#55585b', r: 0.8, b: 0.6, e: '#000' });     // plinth
  return { ...finish(P), TW: 8, TH: 1, bump: 0.6 };
}

// ---- facades matched to photos (round 2026-12-24) ----

/**
 * Cream concrete blockwork with dark glazing, as on the Students' Union walls
 * round the Piazza (Boar photo of Jidong, 2023). 6 m x 7.6 m (two floors).
 */
function block(seed = 81) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#b9b2a3', r: 0.95, b: 0.3 });                 // mortar
  const bw = 38, bh = 19;                                                   // 0.45 m x 0.225 m blocks
  for (let row = 0; row * bh < S; row++) for (let x = (row % 2) * bw / 2 - bw; x < S; x += bw) {
    const l = 0.95 + r() * 0.07;
    P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: new THREE.Color('#e3dccb').multiplyScalar(l).getStyle(), r: 0.9, b: 0.6 });
  }
  P.noise(0.05, seed, 3); P.streaks(0.07, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 60;
    windowAt(P, r, 40, y, 250, 130, { frame: '#2c2f33', glass: '#1e262d', sill: '#cfc8b8', bars: 3, lit: 0.5, deep: 0.3 });
  }
  return { ...finish(P), TW: 6, TH: 7.6, bump: 1.0 };
}

/**
 * Buff (yellow) brick with white-framed windows and a white panel band, as on the
 * SU's east side and SUHQ (Boar photos 2013, 2024). 6 m x 7 m.
 */
function buff(seed = 83) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#c9bfae', r: 0.95, b: 0.35 });
  const bw = 22, bh = 8;
  for (let row = 0; row * bh < S; row++) for (let x = (row % 2) * bw / 2 - bw; x < S; x += bw) {
    const l = 0.85 + r() * 0.25, hue = r();
    const c = new THREE.Color(hue < 0.2 ? '#b98c52' : hue < 0.5 ? '#cfa465' : '#c69a5c').multiplyScalar(l);
    P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: c.getStyle(), r: 0.9, b: 0.6 + r() * 0.1 });
  }
  P.noise(0.1, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256;
    P.rect(0, y + 200, S, 40, { c: '#efeeea', r: 0.4, b: 0.8 });          // white panel band at each floor
    for (let i = 0; i < 2; i++) windowAt(P, r, i * 256 + 50, y + 40, 150, 140, { frame: '#f4f4f2', glass: '#26313a', sill: null, bars: 1, lit: 0.45, deep: 0.25 });
  }
  return { ...finish(P), TW: 6, TH: 7, bump: 1.1 };
}

/**
 * White render with thin brown bands at the floor lines and grouped dark windows,
 * as on the Ramphal and Zeeman buildings. 6 m x 7 m.
 */
function whiterender(seed = 85) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#f0eee8', r: 0.8, b: 0.5 });
  P.noise(0.04, seed, 3); P.streaks(0.05, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256;
    P.rect(0, y + 236, S, 16, { c: '#8a5a3c', r: 0.7, b: 0.7 });          // brown band
    for (let i = 0; i < 3; i++) windowAt(P, r, i * 170 + 30, y + 50, 110, 150, { frame: '#3a3d42', glass: '#24303a', sill: '#d8d5cd', bars: 0, lit: 0.5, deep: 0.25 });
  }
  return { ...finish(P), TW: 6, TH: 7, bump: 0.8 };
}

/**
 * White panels with tall narrow punched windows in a steady rhythm, as on
 * Senate House (Boar photo 2013). 6 m x 7.6 m.
 */
function punched(seed = 87) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#c8c6c0', r: 0.6, b: 0.4 });
  for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 128) P.rect(x + 1, y + 1, 126, 62, { c: new THREE.Color('#f3f2ee').multiplyScalar(0.95 + r() * 0.06).getStyle(), r: 0.4, b: 0.6 });
  P.streaks(0.06, seed);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++)
    windowAt(P, r, i * 128 + 44, j * 256 + 40, 40, 170, { frame: '#2d3034', glass: '#1c242b', sill: null, bars: 0, lit: 0.5, deep: 0.35 });
  return { ...finish(P), TW: 6, TH: 7.6, bump: 0.8 };
}

/**
 * 1960s ribbon windows with sand-coloured spandrel panels, as on Physics
 * (Boar photo 2013). 8 m x 7.6 m.
 */
function ribbon(seed = 89, spandrel = '#c9b99a') {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: spandrel, r: 0.8, b: 0.5 });                  // spandrel panels
  for (let x = 0; x < S; x += 64) P.rect(x, 0, 2, S, { c: 'rgba(60,50,40,0.25)', b: 0.4 });
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 40;
    P.rect(0, y - 6, S, 140, { c: '#d8d8d4', r: 0.5, b: 0.7 });           // pale frame band
    for (let k = 0; k < 8; k++) windowAt(P, r, k * 64 + 4, y, 56, 128, { frame: '#e6e6e2', glass: '#2c3944', sill: null, bars: 0, lit: 0.5, deep: 0.25 });
  }
  P.streaks(0.08, seed);
  return { ...finish(P), TW: 8, TH: 7.6, bump: 0.7 };
}

/**
 * Pale grey brick with tall deep-set slot windows, as on the WBS extension
 * (Boar photo 2020). 6 m x 7.6 m.
 */
function palebrick(seed = 91, tone = '#cfccc3', mortar = '#a9a8a2') {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: mortar, r: 0.95, b: 0.35 });
  const bw = 22, bh = 8;
  for (let row = 0; row * bh < S; row++) for (let x = (row % 2) * bw / 2 - bw; x < S; x += bw)
    P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: new THREE.Color(tone).multiplyScalar(0.9 + r() * 0.15).getStyle(), r: 0.9, b: 0.6 });
  const nWin = tone === '#cfccc3' ? 4 : 3;                                     // Bluebell's slots are wider apart
  for (let i = 0; i < nWin; i++) {
    const x = i * (S / nWin) + 44;
    windowAt(P, r, x, 20, 44, 470, { frame: tone === '#cfccc3' ? '#222528' : '#7d8186', glass: '#1b2329', sill: null, bars: 0, lit: 0.45, deep: 0.5 });
  }
  return { ...finish(P), TW: 6, TH: 7.6, bump: 1.2 };
}

/** White horizontal weatherboard cladding with a dark window band, as on Chemistry. 6 m x 7 m. */
function cladding(seed = 93) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#eceeee', r: 0.5, b: 0.5 });
  for (let y = 0; y < S; y += 14) { P.rect(0, y, S, 2, { c: 'rgba(0,0,0,0.13)', b: 0.25 }); }
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 60;
    P.rect(0, y - 4, S, 120, { c: '#26292d', r: 0.4, b: 0.3 });
    for (let k = 0; k < 6; k++) windowAt(P, r, k * 85 + 4, y, 78, 112, { frame: '#2a2d31', glass: '#26313b', sill: null, bars: 0, lit: 0.5, deep: 0.2 });
  }
  P.streaks(0.04, seed);
  return { ...finish(P), TW: 6, TH: 7, bump: 0.6 };
}

/**
 * Red brick with dark grey window bays and bright magenta-red panels, as on the
 * Sherbourne halls (Boar/Wikimedia photo 2023). 6 m x 6 m.
 */
function sherbourne(seed = 95) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#a99d90', r: 0.95, b: 0.35 });
  const bw = 22, bh = 8;
  for (let row = 0; row * bh < S; row++) for (let x = (row % 2) * bw / 2 - bw; x < S; x += bw)
    P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: new THREE.Color(r() < 0.3 ? '#7a3a2c' : '#94473a').multiplyScalar(0.85 + r() * 0.25).getStyle(), r: 0.9, b: 0.6 });
  P.noise(0.1, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256;
    P.rect(40, y + 20, 200, 216, { c: '#3d4045', r: 0.5, b: 0.7 });          // grey window bay
    windowAt(P, r, 56, y + 36, 168, 184, { frame: '#3d4045', glass: '#25303a', sill: null, bars: 2, lit: 0.5, deep: 0.3 });
    P.rect(300, y + 20, 60, 216, { c: '#d8245a', r: 0.5, b: 0.65 });          // magenta panel
    windowAt(P, r, 380, y + 60, 90, 140, { frame: '#3d4045', glass: '#25303a', sill: null, bars: 0, lit: 0.45, deep: 0.25 });
  }
  return { ...finish(P), TW: 6, TH: 6, bump: 1.0 };
}

/**
 * Large pale grey square tiles with no windows: the blank walls of the
 * Arts Centre's theatre and concert hall blocks (Boar/Wikimedia photo 2015). 6 m x 6 m.
 */
function blanktile(seed = 99) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#9fa19f', r: 0.7, b: 0.35 });
  const t = 64;                                                              // 0.75 m tiles
  for (let y = 0; y < S; y += t) for (let x = 0; x < S; x += t)
    P.rect(x + 2, y + 2, t - 4, t - 4, { c: new THREE.Color('#d6d7d4').multiplyScalar(0.93 + r() * 0.09).getStyle(), r: 0.45, b: 0.6, e: '#000' });
  P.streaks(0.07, seed);
  return { ...finish(P), TW: 6, TH: 6, bump: 0.6 };
}

/**
 * Brown brick with continuous white ribbon windows over a white sill strip, as on
 * the 1960s Westwood blocks (Wikimedia Commons / Rwendland photo, on The Boar 2021). 6 m x 6 m.
 */
function westwood(seed = 103) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#9c8f80', r: 0.95, b: 0.35 });
  const bw = 22, bh = 8;
  for (let row = 0; row * bh < S; row++) for (let x = (row % 2) * bw / 2 - bw; x < S; x += bw)
    P.rect(x + 1, row * bh + 1, bw - 2, bh - 2, { c: new THREE.Color(r() < 0.3 ? '#6b4632' : '#7d543c').multiplyScalar(0.85 + r() * 0.25).getStyle(), r: 0.9, b: 0.6 });
  P.noise(0.1, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 70;
    P.rect(0, y + 104, S, 30, { c: '#eeeeea', r: 0.5, b: 0.8 });           // white sill strip
    for (let k = 0; k < 6; k++) windowAt(P, r, k * 85 + 3, y, 80, 104, { frame: '#f2f2ee', glass: '#26313a', sill: null, bars: 0, lit: 0.45, deep: 0.25 });
  }
  return { ...finish(P), TW: 6, TH: 6, bump: 1.0 };
}

/**
 * Plain pale cream render with only a high band of small windows: the SU main
 * hall's walls seen over the Piazza (Street View, Sept 2026). 6 m x 6 m.
 */
function suhall(seed = 107) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#e6e0d2', r: 0.85, b: 0.5 });
  P.noise(0.04, seed, 3); P.streaks(0.06, seed);
  for (let x = 0; x < S; x += 128) P.rect(x, 0, 3, S, { c: 'rgba(0,0,0,0.07)', b: 0.4 });   // panel joints
  for (let i = 0; i < 4; i++) windowAt(P, r, i * 128 + 34, 40, 60, 48, { frame: '#3a3d42', glass: '#24303a', sill: null, bars: 0, lit: 0.4, deep: 0.2 });
  return { ...finish(P), TW: 6, TH: 6, bump: 0.6 };
}

/**
 * Large cream concrete panels with narrow ribbon windows, as on the Engineering
 * building's cantilevered upper floors (Warwick 360 tour, Engineering view). 6 m x 7.6 m.
 */
function creampanel(seed = 109) {
  const P = painter(), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#bdb8ac', r: 0.8, b: 0.35 });
  for (let y = 0; y < S; y += 128) for (let x = 0; x < S; x += 170)
    P.rect(x + 2, y + 2, 166, 124, { c: new THREE.Color('#e4dfd2').multiplyScalar(0.95 + r() * 0.06).getStyle(), r: 0.8, b: 0.6 });
  P.streaks(0.08, seed);
  for (let j = 0; j < 2; j++) {
    const y = j * 256 + 150;
    P.rect(0, y - 4, S, 66, { c: '#30363c', r: 0.4, b: 0.25 });
    for (let k = 0; k < 8; k++) windowAt(P, r, k * 64 + 3, y, 58, 58, { frame: '#c9c5bb', glass: '#2a3741', sill: null, bars: 0, lit: 0.5, deep: 0.25 });
  }
  return { ...finish(P), TW: 6, TH: 7.6, bump: 0.8 };
}

// ------------------------------------------------------------------ roofs

/** Overlapping roof tiles or slates in rows. kind 'slate' (grey) or 'clay' (red-brown). 4 m x 4 m. */
function roofTiles(kind, seed = 23) {
  const P = painter(['c', 'r', 'b']), r = rng(seed);
  const base = kind === 'slate' ? '#4b5057' : '#8b4a36';
  P.rect(0, 0, S, S, { c: base, r: 0.8, b: 0.3 });
  const rowH = 20, w = kind === 'slate' ? 40 : 28;
  for (let y = 0; y < S; y += rowH) {
    const off = (y / rowH) % 2 ? w / 2 : 0;
    for (let x = -off; x < S; x += w) {
      const c = new THREE.Color(base).multiplyScalar(0.8 + r() * 0.35);
      P.rect(x + 1, y, w - 2, rowH - 3, { c: c.getStyle(), r: kind === 'slate' ? 0.55 : 0.8, b: 0.75 });
      P.rect(x + 1, y + rowH - 3, w - 2, 3, { c: 'rgba(0,0,0,0.35)', b: 0.1 });
    }
  }
  P.noise(0.1, seed);
  // moss and lichen patches on clay roofs
  if (kind === 'clay') for (let i = 0; i < 25; i++) { P.cx.c.fillStyle = 'rgba(90,100,50,0.18)'; P.cx.c.beginPath(); P.cx.c.arc(r() * S, r() * S, 6 + r() * 20, 0, 7); P.cx.c.fill(); }
  return { ...finish(P), TW: 4, TH: 4, bump: 0.8 };
}

/** Standing-seam metal roof: light grey with raised seams every 50 cm. 6 m x 6 m. */
function seamRoof(seed = 67) {
  const P = painter(['c', 'r', 'b']);
  P.rect(0, 0, S, S, { c: '#a3a8ab', r: 0.4, b: 0.4 });
  for (let x = 0; x < S; x += 43) { P.rect(x, 0, 4, S, { c: '#c3c7ca', r: 0.3, b: 0.95 }); P.rect(x + 4, 0, 3, S, { c: '#7f8487', b: 0.2 }); }
  P.noise(0.05, seed);
  return { ...finish(P), TW: 6, TH: 6, bump: 0.6 };
}

/** Laminated timber boards (the underside of the Oculus roof). 6 m x 6 m. */
function timber(seed = 71) {
  const P = painter(['c', 'r', 'b']), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#b9864f', r: 0.7, b: 0.5 });
  for (let y = 0; y < S; y += 32) {
    const c = new THREE.Color('#c79459').multiplyScalar(0.85 + r() * 0.25);
    P.rect(0, y + 1, S, 30, { c: c.getStyle(), r: 0.65, b: 0.6 });
    for (let k = 0; k < 6; k++) { P.cx.c.fillStyle = 'rgba(90,55,25,0.12)'; P.cx.c.fillRect(0, y + 3 + r() * 26, S, 1); }   // grain
  }
  return { ...finish(P), TW: 6, TH: 6, bump: 0.4 };
}

/** Flat roof: grey membrane or gravel with seams. 10 m x 10 m. */
function flatRoof(seed = 29) {
  const P = painter(['c', 'r', 'b']), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#7d7a74', r: 0.95, b: 0.5 });
  P.noise(0.22, seed, 2);
  for (let x = 0; x < S; x += 102) P.rect(x, 0, 3, S, { c: 'rgba(0,0,0,0.12)', b: 0.6 });
  for (let i = 0; i < 12; i++) { P.cx.c.fillStyle = 'rgba(30,30,30,0.12)'; P.cx.c.beginPath(); P.cx.c.arc(r() * S, r() * S, 10 + r() * 40, 0, 7); P.cx.c.fill(); } // puddle stains
  return { ...finish(P), TW: 10, TH: 10, bump: 0.3 };
}

// ------------------------------------------------------------------ ground

/** Grass with mottled light and dark patches. 12 m square. */
function grass(seed = 31) {
  const P = painter(['c', 'b']), r = rng(seed);
  P.rect(0, 0, S, S, { c: '#82975a', b: 0.5 });
  const c = P.cx.c;
  for (let i = 0; i < 400; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(40,70,20,${0.05 + r() * 0.08})` : `rgba(170,190,90,${0.04 + r() * 0.07})`;
    c.beginPath(); c.arc(r() * S, r() * S, 8 + r() * 40, 0, 7); c.fill();
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(40,55,25,0.3)' : 'rgba(170,175,120,0.22)'; c.fillRect(r() * S, r() * S, 1, 3); }
  return { ...finish(P), T: 12 };
}

/** Asphalt with aggregate speckle. 6 m square. */
function asphalt(seed = 37, tint = '#4d4e50') {
  const P = painter(['c', 'b']);
  P.rect(0, 0, S, S, { c: tint, b: 0.5 });
  P.noise(0.25, seed, 2);
  P.noise(0.12, seed + 1, 5);
  return { ...finish(P), T: 6 };
}

/** Concrete paving slabs for footpaths. 3 m square (6 x 6 slabs). */
function paving(seed = 41) {
  const P = painter(['c', 'b']), r = rng(seed), n = 6, s = S / n;
  P.rect(0, 0, S, S, { c: '#8f8a80', b: 0.3 });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const c = new THREE.Color('#aaa59a').multiplyScalar(0.9 + r() * 0.12);
    P.rect(i * s + 2, j * s + 2, s - 4, s - 4, { c: c.getStyle(), b: 0.6 });
  }
  P.noise(0.1, seed);
  return { ...finish(P), T: 3 };
}

/**
 * Asphalt with painted markings for roads: u runs across the carriageway (0-1),
 * v along it, one dash cycle per 6 m.
 */
function roadMarked(seed = 59) {
  const P = painter(['c', 'b']);
  P.rect(0, 0, S, S, { c: '#4b4c4e', b: 0.5 });
  P.noise(0.25, seed, 2);
  P.noise(0.12, seed + 1, 5);
  P.rect(S / 2 - 5, 0, 10, S * 0.5, { c: 'rgba(235,235,228,0.85)', b: 0.6 });   // centre dash
  P.rect(18, 0, 7, S, { c: 'rgba(235,235,228,0.55)', b: 0.6 });                  // edge lines
  P.rect(S - 25, 0, 7, S, { c: 'rgba(235,235,228,0.55)', b: 0.6 });
  return { ...finish(P), T: 6 };
}

/** Gentle ripple height map for water (used as a bump map). */
function ripples(seed = 43) {
  const P = painter(['b']), r = rng(seed), c = P.cx.b;
  P.rect(0, 0, S, S, { b: 0.5 });
  for (let i = 0; i < 500; i++) {
    const v = r();
    c.strokeStyle = `rgba(${v < 0.5 ? '0,0,0' : '255,255,255'},0.12)`;
    c.lineWidth = 2 + r() * 3;
    c.beginPath(); const x = r() * S, y = r() * S; c.ellipse(x, y, 10 + r() * 30, 3 + r() * 6, 0, 0, 7); c.stroke();
  }
  return finish(P).b;
}

/** Build every texture once. Returns a dictionary used by app.js. */
export function makeTextures() {
  return {
    facade: { brick: brick(), render: render(), tile: tile(), concrete: concrete(), glass: glass(), metal: metal(), shop: shopfront(), terracotta: terracotta(),
      block: block(), buff: buff(), whiterender: whiterender(), punched: punched(), ribbon: ribbon(), palebrick: palebrick(), cladding: cladding(),
      taupe: palebrick(97, '#a8957f', '#8f8172'), greyribbon: ribbon(101, '#b4b7b6'), blanktile: blanktile(), libribbon: ribbon(105, '#cdcac0'), westwood: westwood(), suhall: suhall(), creampanel: creampanel(), sherbourne: sherbourne() },
    roof: { slate: roofTiles('slate'), clay: roofTiles('clay', 24), flat: flatRoof(), seam: seamRoof(), timber: timber() },
    ground: { grass: grass(), asphalt: asphalt(), cycle: asphalt(47, '#7a4a40'), parking: asphalt(53, '#5a5b5c'), paving: paving(), road: roadMarked(), ripples: ripples() }
  };
}
