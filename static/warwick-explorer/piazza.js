/**
 * The Piazza: the sunken square at the heart of central campus, rebuilt from photos.
 *
 * What the photos show (aerial and ground shots from Warwick Media Library via The
 * Boar, Wikimedia Commons, and the university's big-screen news item):
 *   - red brick paving crossed by pale "ladder" bands running north-south;
 *   - a round pale stone stage ringed with two red circles at the north end;
 *   - a horseshoe of broad pale stone seating tiers around that stage, with a
 *     central aisle of steps up to the paved upper level, and a wide straight
 *     flight of steps on its east side;
 *   - red brick retaining walls with stone coping and light railings along the west;
 *   - the Students' Union cafe extension pushing into the Piazza under a dark
 *     triangular roof with a polished copper underside (MJP Architects, Dezeen 2012),
 *     with Curiositea on the ground floor and the Terrace Bar's glass-fronted
 *     balcony above;
 *   - a large LED screen on Rootes above the Rootes Building fascia, beside Pret;
 *   - slim lamp posts with flat disc heads, and trees in round grates on the upper level.
 *
 * Positions come from OpenStreetMap (Piazza way 92244796, stage 92289343, steps
 * 92246175 and the tier areas 243872100-105). The Piazza is one storey (about 1.9 m)
 * below the upper level.
 *
 * Drawing the drop: the campus ground is one flat plane at height 0. A stencil mask
 * marks the sunken outline; the ground and flat ground layers skip those pixels, and
 * the floor, walls and tiers are drawn below.
 *
 * Coordinates: map metres (x east, y north) from the app's origin; world = (x, height, -y).
 */
import * as THREE from 'three';

/** Depth of the Piazza below the upper level: 11 risers of about 0.17 m. */
export const DROP = 1.9;

// ---------------------------------------------------------------- layout (map metres)
const PIAZZA = [[51.7, -39.2], [52.0, -31.0], [48.5, -30.8], [45.1, -30.6], [42.3, -27.5], [42.7, -28.6], [42.8, -29.8], [42.5, -31.0], [41.9, -32.0], [41.0, -32.8], [40.0, -33.3], [38.8, -33.6], [37.7, -33.4], [36.6, -33.0], [35.7, -32.3], [35.0, -31.4], [34.6, -30.3], [34.6, -29.2], [34.3, -34.7], [33.4, -35.5], [32.7, -36.1], [31.3, -37.4], [29.9, -38.6], [28.4, -63.1], [28.0, -70.6], [36.8, -73.3], [42.6, -79.8], [43.1, -80.2], [44.4, -79.0], [46.6, -77.1], [51.2, -73.7], [51.3, -71.8], [51.3, -70.1], [49.4, -69.8]];
/** The round stage: centre and radius from OSM way 92289343. */
const STAGE = { x: 38.8, y: -29.5, r: 4.1 };
/** Seating tiers: horseshoe round the stage, open to the south, with a west arm. */
const TIERS = { r0: 5.0, r1: 9.8, n: 5, arm: 8.5 };
/** The wide straight flight east of the tiers (OSM 92246175): bottom, top, steps, outline. */
const FLIGHT = { a: [48.5, -30.8], b: [48.8, -23.2], n: 11, ring: [[48.5, -30.8], [52.0, -31.0], [52.4, -23.4], [48.8, -23.2], [45.6, -23.0], [45.1, -30.6]] };
/** Benches mapped on OpenStreetMap along Benefactors Place, next to the Piazza. */
const BENCHES = [[10, -28], [-18, -27], [0, -28], [17, -29], [-11, -27], [-21, -26], [-4, -28], [13, -29], [-14, -27], [4, -28], [-27, -45], [-29, -60]];
/** The SU cafe extension's triangular roof: two corners on the SU wall and the apex. */
const ROOF = [[51.9, -40.5], [50.6, -68.5], [37.5, -60.5]];

/**
 * Signs, only for outlets confirmed on the Warwick Food Group and Warwick SU sites
 * (checked December 2026), at their OpenStreetMap positions.
 */
export const SHOPS = [
  { name: 'Curiositea', x: 46, y: -55, level: 0, colour: '#f3ecd6', ink: '#2c6e66', text: 'CURIOSITEA', kind: 'Café', on: 'roof', note: "The Students' Union's own coffee shop, on the Piazza under the copper-lined roof of the SU cafe extension. Coffee, tea, hot chocolate, shakes, frappes, smoothies, toasties, paninis and wraps. In Walk mode you can go in through the timber doors, and the doorway at the back leads up to the Terrace Bar." },
  { name: 'Terrace Bar', x: 46, y: -55, level: 1, colour: '#1b1b1f', kind: 'Bar', on: 'roof', text: 'the terrace bar', note: "Students' Union bar on the first floor of the SU Atrium, with a glass-fronted balcony looking over the whole Piazza. Walk in through Curiositea and take the doorway at the back to go up." },
  { name: 'Pret A Manger', x: 26.3, y: -78.8, level: 0, colour: '#862633', kind: 'Café', note: 'Sandwich and coffee shop in the Rootes Building, beside the big screen at the south end of the Piazza.' },
  { name: 'Co-op', x: 85.7, y: 20.4, level: 0, colour: '#00a1d6', kind: 'Shop', note: "Warwick's Co-op food shop, on the ground floor of the Students' Union building." },
  { name: 'Caffè Nero', x: 120.7, y: 154.8, level: 0, colour: '#0f2747', kind: 'Café', note: 'Coffee shop in the Faculty of Arts building. There is a second Caffè Nero in the Sports and Wellness Hub.' },
  { name: 'Jidong', x: 51.0, y: -35.5, level: 0, on: 'jidong', kind: 'Bubble tea', note: "Dessert and bubble tea shop, opened in 2023. Down the Piazza steps: its glass doors are in the cream block wall of the Students' Union, just north of the cafe extension (The Boar, June 2023)." },
  { name: 'Benugo Bar & Kitchen', x: -8.7, y: 10.4, level: 0, colour: '#1b1b1b', kind: 'Restaurant and bar', note: 'Restaurant and bar in Warwick Arts Centre serving pizza, pasta, burgers and salads.' }
];
/** Outlets with no sign: their exact door is not known, so they are searchable only. */
export const PLACES = [
  { name: 'The Dirty Duck', x: 90.7, y: -32.4, kind: 'Pub', note: "Students' Union pub: pub-style food, quiz and karaoke nights." },
  { name: 'The Food Station', x: 75, y: -45, kind: 'Lunch counter', note: "Students' Union lunch counter: paninis, baguettes, burrito bowls and nachos." },
  { name: 'Fusion Sports Bar', x: 27.6, y: -92.5, kind: 'Bar', note: 'A relaxed space for drinks, live sport and games, on the first floor of the Rootes Building.' },
  { name: 'Spud', x: 40, y: -52, kind: 'Food', note: 'Loaded baked potatoes and wedges with vegetarian and vegan toppings, on the Piazza.' },
  { name: 'Easy Streat Food Market', x: 40, y: -55, kind: 'Market', note: 'Local street food vans on the Piazza on Wednesdays in term time.' },
  { name: 'Panda Mami', x: -8.7, y: 14, kind: 'Restaurant', note: 'A global buffet restaurant at Warwick Arts Centre.' }
];

// ---------------------------------------------------------------- helpers
const inRing = (x, y, ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const signedArea = ring => ring.reduce((s, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return s + x * v - u * y; }, 0) / 2;
const clamp01 = v => Math.max(0, Math.min(1, v));
/** Rotation about the vertical that turns a geometry's +z to map direction (dx, dy): world z is minus map y. */
const yawOf = (dx, dy) => Math.atan2(dx, -dy);
/** Centroid of the roof triangle, and a copy of it scaled about that centroid. */
const ROOF_C = [(ROOF[0][0] + ROOF[1][0] + ROOF[2][0]) / 3, (ROOF[0][1] + ROOF[1][1] + ROOF[2][1]) / 3];
const roofScaled = k => ROOF.map(([x, y]) => [ROOF_C[0] + (x - ROOF_C[0]) * k, ROOF_C[1] + (y - ROOF_C[1]) * k]);

/** Outline of the seating tiers (outer arc, west arm and the stage), used for the mask and walls. */
function tiersOutline() {
  const { x, y } = STAGE, { r1, arm } = TIERS, pts = [];
  for (let a = 0; a <= 180; a += 7.5) pts.push([x + r1 * Math.cos(a * Math.PI / 180), y + r1 * Math.sin(a * Math.PI / 180)]);
  pts.push([x - r1, y - arm], [x + r1, y - arm]);
  return pts;
}
const OUTLINE = tiersOutline();

/** A horizontal geometry from map rings at height h, UVs in metres / tile. */
function flatShape(rings, h, tile) {
  const g = new THREE.ShapeGeometry(rings.map(r => new THREE.Shape(r.map(([x, y]) => new THREE.Vector2(x, y)))), 24);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  g.rotateX(-Math.PI / 2);         // (x, y, 0) -> (x, 0, -y)
  g.translate(0, h, 0);
  return g;
}

/** Vertical quads with UVs: u along the wall in metres / tw, v up in metres / th. */
class Quads {
  constructor() { this.p = []; this.uv = []; }
  wall([ax, ay], [bx, by], y0, y1, tw, th) {
    const u1 = Math.hypot(bx - ax, by - ay) / tw, v1 = (y1 - y0) / th;
    this.p.push(ax, y0, -ay, bx, y0, -by, bx, y1, -by, ax, y0, -ay, bx, y1, -by, ax, y1, -ay);
    this.uv.push(0, 0, u1, 0, u1, v1, 0, 0, u1, v1, 0, v1);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

/** Merge geometries (made non-indexed) that have position, normal and uv. */
function merge(geos) {
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g);
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// ---------------------------------------------------------------- painted textures
function canvasTex(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** 6 m x 6 m of red brick paving with one pale "ladder" band (two lines and rungs) running north-south. */
function brickPaving() {
  return canvasTex(512, 512, (c, W, H) => {
    const r = seeded(7);
    c.fillStyle = '#6e372c'; c.fillRect(0, 0, W, H);
    const bw = 17, bh = 8.5;                          // 0.2 m x 0.1 m pavers
    for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = (row % 2) * bw / 2 - bw; x < W; x += bw) {
      const k = 0.85 + r() * 0.3;
      c.fillStyle = `rgb(${150 * k | 0},${74 * k | 0},${58 * k | 0})`;
      c.fillRect(x + 0.8, y + 0.8, bw - 1.6, bh - 1.6);
    }
    c.fillStyle = '#d8b864';                          // the buff band (Boar photo, 2023): two lines with a rung every 0.6 m
    c.fillRect(236, 0, 9, H); c.fillRect(267, 0, 9, H);
    for (let y = 0; y < H; y += 51) c.fillRect(245, y, 22, 9);
  });
}
/** Pale stone with faint joints, 3 m square. */
function paleStone() {
  return canvasTex(256, 256, (c, W, H) => {
    const r = seeded(3);
    c.fillStyle = '#c9c1b2'; c.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += 43, row++) for (let x = (row % 2) * 32 - 64; x < W; x += 64) {
      const k = 0.94 + r() * 0.08; c.fillStyle = `rgb(${221 * k | 0},${214 * k | 0},${200 * k | 0})`; c.fillRect(x + 1, y + 1, 62, 41);
    }
  });
}
/** The stage disc: pale stone rings with two red brick circles. */
function stageTex() {
  return canvasTex(512, 512, (c, W) => {
    const C = W / 2, R = W / 2;
    c.fillStyle = '#7d4034'; c.fillRect(0, 0, W, W);
    const ring = (r, col) => { c.beginPath(); c.arc(C, C, r * R, 0, 7); c.fillStyle = col; c.fill(); };
    ring(1, '#d8d0c0'); ring(0.86, '#934a3a'); ring(0.8, '#d8d0c0'); ring(0.42, '#934a3a'); ring(0.36, '#ded7c9');
    c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1.5;
    for (const r of [0.2, 0.6, 0.93]) { c.beginPath(); c.arc(C, C, r * R, 0, 7); c.stroke(); }
    for (let a = 0; a < 24; a++) {
      const t = a * Math.PI / 12;
      c.beginPath(); c.moveTo(C + Math.cos(t) * 0.36 * R, C + Math.sin(t) * 0.36 * R); c.lineTo(C + Math.cos(t) * R, C + Math.sin(t) * R); c.stroke();
    }
  }, false);
}
/** Red brick with a pale stone coping along the top; the texture spans one wall height h (m) and 3 m along. */
function brickWall(h) {
  return canvasTex(256, 256, (c, W, H) => {
    const r = seeded(11);
    c.fillStyle = '#b9ae9c'; c.fillRect(0, 0, W, H);
    const cope = H * 0.12 / h, bh = H * 0.075 / h, bw = W * 0.215 / 3;   // 0.12 m coping, 75 mm courses, 215 mm bricks
    // canvas y runs downwards, texture v upwards: row 0 at the top of the canvas is the top of the wall
    for (let y = cope + 2, row = 0; y < H; y += bh, row++) for (let x = (row % 2) * bw / 2 - bw; x < W; x += bw) {
      const k = 0.8 + r() * 0.35; c.fillStyle = `rgb(${158 * k | 0},${70 * k | 0},${50 * k | 0})`;
      c.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
    c.fillStyle = '#d6cfc1'; c.fillRect(0, 0, W, cope);
  });
}
/** A sign texture: the text in white on a colour. */
function signTexture(text, colour, ink = '#fff') {
  return canvasTex(512, 112, (c) => {
    c.fillStyle = colour; c.fillRect(0, 0, 512, 112);
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    let size = 64;
    do { c.font = `600 ${size}px system-ui, sans-serif`; size -= 4; } while (c.measureText(text).width > 470);
    c.fillText(text, 256, 60);
  }, false);
}

/**
 * Build the Piazza. Options: TEX (textures.js), buildings ([{ring, cx, cy, r}]),
 * isBuilding(x, y), mobile. Returns { heightAt, pickables, holeIn, update, market }.
 */
export function createPiazza(scene, { TEX, buildings, isBuilding, mobile = false }) {
  const group = new THREE.Group(); group.name = 'piazza';
  const pits = [PIAZZA, OUTLINE, FLIGHT.ring];
  const metal = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.45, metalness: 0.7 });
  const lightMetal = new THREE.MeshStandardMaterial({ color: 0xd7dadc, roughness: 0.4, metalness: 0.5 });
  const stone = new THREE.MeshStandardMaterial({ map: paleStone(), roughness: 0.85 });

  // ---- stencil mask: the ground is not drawn inside the sunken outline
  const mask = new THREE.Mesh(flatShape(pits, 0, 1), new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp
  }));
  mask.renderOrder = -100; mask.frustumCulled = false;
  group.add(mask);

  // ---- floor: red brick with pale bands, and the stage disc
  const floor = new THREE.Mesh(flatShape([PIAZZA, OUTLINE], -DROP, 6), new THREE.MeshStandardMaterial({ map: brickPaving(), roughness: 0.92 }));
  floor.receiveShadow = true;
  const stageGeo = new THREE.CircleGeometry(STAGE.r, 64); stageGeo.rotateX(-Math.PI / 2);
  const stage = new THREE.Mesh(stageGeo, new THREE.MeshStandardMaterial({ map: stageTex(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  stage.position.set(STAGE.x, -DROP + 0.02, -STAGE.y); stage.receiveShadow = true;
  group.add(floor, stage);

  // ---- seating tiers: each a solid horseshoe slab one rise taller than the last
  {
    const { r0, r1, n, arm } = TIERS, depth = (r1 - r0) / n, rise = DROP / n, geos = [];
    for (let k = 0; k < n; k++) {
      const ri = r0 + k * depth, sh = new THREE.Shape();
      sh.moveTo(STAGE.x + r1, STAGE.y);
      sh.absarc(STAGE.x, STAGE.y, r1, 0, Math.PI, false);       // outer arc, east to west
      sh.lineTo(STAGE.x - r1, STAGE.y - arm);                    // down the west arm
      sh.lineTo(STAGE.x - ri, STAGE.y - arm);
      sh.lineTo(STAGE.x - ri, STAGE.y);
      sh.absarc(STAGE.x, STAGE.y, ri, Math.PI, 0, true);         // inner arc, west to east
      sh.lineTo(STAGE.x + r1, STAGE.y);
      const g = new THREE.ExtrudeGeometry(sh, { depth: rise * (k + 1), bevelEnabled: false, curveSegments: 40 });
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      g.rotateX(-Math.PI / 2); g.translate(0, -DROP, 0);
      geos.push(g);
    }
    // the central aisle: 11 small steps up the middle of the tiers
    const aisle = 2.2, nA = 11, tA = (r1 - r0) / nA;
    for (let k = 0; k < nA; k++) {
      const h = DROP / nA * (k + 1), g = new THREE.BoxGeometry(aisle, h, tA);
      g.translate(STAGE.x, -DROP + h / 2 + 0.005, -(STAGE.y + r0 + tA * (k + 0.5)));
      geos.push(g);
    }
    const tiers = new THREE.Mesh(merge(geos), stone);
    tiers.castShadow = tiers.receiveShadow = true;
    group.add(tiers);
  }

  // ---- the wide east flight, one box per tread
  {
    const f = FLIGHT, dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const across = f.ring.map(([x, y]) => (x - f.a[0]) * -uy + (y - f.a[1]) * ux);
    const w0 = Math.min(...across), w1 = Math.max(...across), W = w1 - w0, wc = (w0 + w1) / 2;
    const tread = L / f.n, rise = DROP / f.n, yaw = yawOf(ux, uy), geos = [];
    for (let k = 0; k < f.n; k++) {
      const h = rise * (k + 1), d = tread * (k + 0.5), g = new THREE.BoxGeometry(W, h, tread + 0.02);
      g.rotateY(yaw);
      g.translate(f.a[0] + ux * d - uy * wc, -DROP + h / 2, -(f.a[1] + uy * d + ux * wc));
      geos.push(g);
    }
    const steps = new THREE.Mesh(merge(geos), stone);
    steps.castShadow = steps.receiveShadow = true;
    group.add(steps);
  }

  /** Ground height (m) at map point (x, y): 0 above, -DROP in the Piazza, ramps over steps and tiers. */
  function heightAt(x, y) {
    if (inRing(x, y, FLIGHT.ring)) {
      const f = FLIGHT, dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1];
      return -DROP * (1 - clamp01(((x - f.a[0]) * dx + (y - f.a[1]) * dy) / (dx * dx + dy * dy)));
    }
    if (inRing(x, y, OUTLINE)) {
      const { r0, r1 } = TIERS;
      const r = y >= STAGE.y ? Math.hypot(x - STAGE.x, y - STAGE.y) : (x < STAGE.x - r0 ? STAGE.x - x : 0);
      return -DROP * (1 - clamp01((r - r0) / (r1 - r0)));
    }
    if (inRing(x, y, roofScaled(0.72))) return -DROP;   // inside the cafe: walls are handled by the glass
    return inRing(x, y, PIAZZA) ? -DROP : 0;
  }

  // ---- retaining walls: red brick with coping; glazed shopfronts where the edge is a building
  const pickables = [], signMats = [];
  let PLAZA_RING = null;   // the paved upper plaza, set below
  const brick = new Quads(), fronts = new Quads(), blocks = new Quads(), railEdges = [];
  for (const ring of pits) {
    const ccw = signedArea(ring) > 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 0.05) continue;
      const nx = (ccw ? dy : -dy) / L, ny = (ccw ? -dx : dx) / L;
      const mx = (a[0] + b[0]) / 2 + nx * 0.6, my = (a[1] + b[1]) / 2 + ny * 0.6;
      if (pits.some(r => r !== ring && inRing(mx, my, r))) continue;       // inside another part of the sunken area
      if (ring === PIAZZA && i === 0) { blocks.wall(a, b, -DROP, 2.2, 2, 2); continue; }   // SU cream blockwork (Jidong)
      if (isBuilding(mx, my)) { fronts.wall(a, b, -DROP, 0, 8, DROP); continue; }
      brick.wall(a, b, -DROP, 0.12, 3, DROP + 0.12);
      if (ring === PIAZZA && (a[1] + b[1]) / 2 < -36) railEdges.push([a, b]);   // north edges get seating walls instead
    }
  }
  const shopTex = TEX.facade.shop;
  const shopMat = new THREE.MeshStandardMaterial({ map: shopTex.c, roughnessMap: shopTex.r, emissiveMap: shopTex.e, emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, side: THREE.DoubleSide });
  const walls = new THREE.Mesh(brick.geometry(), new THREE.MeshStandardMaterial({ map: brickWall(DROP + 0.12), roughness: 0.95, side: THREE.DoubleSide }));
  const frontMesh = new THREE.Mesh(fronts.geometry(), shopMat);
  walls.receiveShadow = frontMesh.receiveShadow = true;
  group.add(walls, frontMesh);
  // cream concrete blockwork, as on the SU wall either side of Jidong's door
  const blockTex = canvasTex(256, 256, (c, W, H) => {
    const r = seeded(11); c.fillStyle = '#bdb6a6'; c.fillRect(0, 0, W, H);
    const bw = 57, bh = 28;                                     // 0.45 m x 0.225 m blocks on a 2 m tile
    for (let y = 0, row = 0; y < H; y += bh + 1, row++) for (let x = (row % 2) * bw / 2 - bw; x < W; x += bw + 1) {
      const k = 0.94 + r() * 0.08; c.fillStyle = `rgb(${226 * k | 0},${219 * k | 0},${203 * k | 0})`; c.fillRect(x, y, bw, bh);
    }
  });
  group.add(new THREE.Mesh(blocks.geometry(), new THREE.MeshStandardMaterial({ map: blockTex, roughness: 0.95, side: THREE.DoubleSide })));
  // Jidong: dark-framed glazed double doors, red mat, white lettering with the pink logo above
  {
    const [a, b] = [PIAZZA[0], PIAZZA[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let nx = -uy, ny = ux; if (!inRing(a[0] + ux * L / 2 + nx, a[1] + uy * L / 2 + ny, PIAZZA)) { nx = -nx; ny = -ny; }
    const at = (t, off) => [a[0] + ux * L * t + nx * off, a[1] + uy * L * t + ny * off];
    const face = (o, p, h) => { o.position.set(p[0], h, -p[1]); o.lookAt(p[0] + nx, h, -(p[1] + ny)); return o; };
    const frame = face(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5 })), at(0.45, 0.03), -DROP + 1.2);
    const glassD = face(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.08, metalness: 0.4, emissive: 0x6b4a2a, emissiveIntensity: 0.25 })), at(0.45, 0.05), -DROP + 1.15);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshStandardMaterial({ color: 0xb3262a, roughness: 0.9 }));
    mat.rotation.x = -Math.PI / 2; const mp = at(0.45, 0.45); mat.position.set(mp[0], -DROP + 0.01, -mp[1]); mat.rotation.z = Math.atan2(uy, ux);
    const tex = canvasTex(512, 160, (c, W, H) => {
      c.fillStyle = '#e2dbcb'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#d6246e'; c.beginPath(); c.arc(70, 62, 34, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '700 26px sans-serif'; c.textAlign = 'center'; c.fillText('J', 70, 72);
      c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 3;
      c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = '#6d6a62';
      c.font = '800 78px sans-serif'; c.strokeText('JiDONG', 118, 92); c.fillText('JiDONG', 118, 92);
      c.lineWidth = 3; c.font = '600 26px sans-serif'; c.strokeText('Dessert & Bubble Tea', 118, 136); c.fillText('Dessert & Bubble Tea', 118, 136);
    }, false);
    const signM = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.6 });
    signMats.push(signM);
    const signMesh = face(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.81), signM), at(0.45, 0.06), -DROP + 2.95);
    const item = SHOPS.find(x => x.on === 'jidong');
    signMesh.userData.item = { name: item.name, kind: item.kind, x: item.x, y: item.y, note: item.note };
    pickables.push(signMesh);
    group.add(frame, glassD, mat, signMesh);
  }

  // ---- the paved upper plaza between University Road and the Piazza, and the SU's north front.
  // From Google Street View (Sept 2026, sent by Edison): wide grey-beige concrete block paving,
  // the SU's white front with two ribbon-window bands over a glazed ground floor with pink
  // pillars and a pink "Warwick Students' Union" fascia, and an orange-brown tower with the
  // pink SU roundel. Kept cheap: one paving mesh, two textured planes and one box.
  {
    const pavers = canvasTex(512, 512, (c, W, H) => {
      const r = seeded(29); c.fillStyle = '#8f8a82'; c.fillRect(0, 0, W, H);
      const bw = 26, bh = 13;                                   // 0.2 m x 0.1 m blocks on a 4 m tile
      for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = (row % 2) * bw / 2 - bw; x < W; x += bw) {
        const k = 0.9 + r() * 0.14; c.fillStyle = `rgb(${190 * k | 0},${184 * k | 0},${172 * k | 0})`; c.fillRect(x + 0.7, y + 0.7, bw - 1.4, bh - 1.4);
      }
    });
    const PLAZA = [[20, -3], [50, 5], [63, -3], [72.6, -10.2], [72.2, -22.5], [58, -25.2], [57.5, -30.2], [52, -31.2], [30, -31], [20, -25]];
    const pm = new THREE.MeshStandardMaterial({ map: pavers, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    pm.stencilWrite = true; pm.stencilRef = 1; pm.stencilFunc = THREE.NotEqualStencilFunc;
    pm.stencilFail = pm.stencilZFail = pm.stencilZPass = THREE.KeepStencilOp;
    const plaza = new THREE.Mesh(flatShape([PLAZA], 0.03, 4), pm);
    plaza.receiveShadow = true; group.add(plaza);

    // white front with ribbon windows, glazed ground floor, pink pillars and fascia
    const front = canvasTex(1024, 1024, (c, W, H) => {
      const m = W / 12.3;                                       // px per metre across, 12.3 m wide
      const yOf = h => H - h * (H / 11.8);
      c.fillStyle = '#e9ebea'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += m * 1.5) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(x, 0, 2, H); }
      for (const [h0, h1] of [[4.6, 6.6], [8.0, 10.0]]) {          // two ribbon bands
        c.fillStyle = '#2b3640'; c.fillRect(0, yOf(h1), W, yOf(h0) - yOf(h1));
        c.fillStyle = 'rgba(190,210,230,0.18)'; c.fillRect(0, yOf(h1), W, (yOf(h0) - yOf(h1)) * 0.4);
        c.fillStyle = '#d9dcdc'; for (let x = 0; x < W; x += m * 1.2) c.fillRect(x, yOf(h1), 5, yOf(h0) - yOf(h1));
      }
      c.fillStyle = '#26303a'; c.fillRect(0, yOf(3.4), W, yOf(0) - yOf(3.4));   // glazed ground floor
      c.fillStyle = 'rgba(255,225,180,0.15)'; c.fillRect(0, yOf(3.4), W, yOf(0) - yOf(3.4));
      c.fillStyle = '#e0457b'; c.fillRect(0, yOf(4.1), W, yOf(3.4) - yOf(4.1));    // pink fascia
      c.fillStyle = '#fff'; c.font = `600 ${m * 0.45 | 0}px sans-serif`; c.textAlign = 'center';
      c.fillText("Warwick Students' Union", W * 0.45, yOf(3.62));
      for (const t of [0.12, 0.3, 0.62, 0.8]) { c.fillStyle = '#e0457b'; c.fillRect(W * t, yOf(3.4), m * 0.35, yOf(0) - yOf(3.4)); }   // pink pillars
    }, false);
    const frontMat = new THREE.MeshStandardMaterial({ map: front, roughness: 0.6 });
    const facePlane = (a, b, h, mat) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
      if (isBuilding(mx + nx * 0.5, my + ny * 0.5)) { nx = -nx; ny = -ny; }   // outward
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, h), mat);
      m.position.set(mx + nx * 0.06, h / 2, -(my + ny * 0.06)); m.lookAt(mx + nx, h / 2, -(my + ny));
      group.add(m); return { nx, ny };
    };
    facePlane([72.4, -22.5], [73.1, -10.2], 11.8, frontMat);          // west face of the north wing
    facePlane([64.5, -25.7], [79.1, -26.5], 11.8, frontMat);          // north face beside the tower

    // the orange-brown tower with the pink SU roundel, at the corner over the Piazza
    const towerTex = canvasTex(704, 1024, (c, W, H) => {
      const r = seeded(31); c.fillStyle = '#b8743f'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 12) for (let x = (y / 12 % 2) * 14 - 28; x < W; x += 28) {
        const k = 0.9 + r() * 0.15; c.fillStyle = `rgb(${196 * k | 0},${126 * k | 0},${70 * k | 0})`; c.fillRect(x + 1, y + 1, 26, 10);
      }
      c.fillStyle = '#e0457b'; c.beginPath(); c.arc(W * 0.5, 120, 92, 0, 7); c.fill();          // SU roundel near the top
      c.fillStyle = '#fff'; c.font = '800 96px sans-serif'; c.textAlign = 'center'; c.fillText('SU', W * 0.5, 154);
      c.fillStyle = '#e0457b'; c.fillRect(W * 0.08, 250, W * 0.84, 210);                      // pink banner with faces
      c.fillStyle = '#fff'; c.font = '600 26px sans-serif'; c.fillText('Your Officers', W * 0.5, 290);
      c.fillStyle = '#f6d7e3'; for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) c.fillRect(W * 0.15 + i * W * 0.19, 310 + j * 72, W * 0.13, 62);
      c.fillStyle = '#1e252c'; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) c.fillRect(W * 0.3 + i * W * 0.26, 520 + j * 105, W * 0.12, 70);   // small windows
      c.fillStyle = '#1e252c'; for (let i = 0; i < 3; i++) c.fillRect(W * 0.16 + i * W * 0.26, 860, W * 0.16, 164);  // dark doors below
    }, false);
    const brickOrange = new THREE.MeshStandardMaterial({ color: 0xb8743f, roughness: 0.9 });
    const towerFace = new THREE.MeshStandardMaterial({ map: towerTex, roughness: 0.85 });
    const tw = 9, td = 1.6, th = 13;                                  // wide, only just above the SU roof (11.8 m)
    const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), [brickOrange, brickOrange, brickOrange, brickOrange, towerFace, brickOrange]);
    tower.position.set(61.3, th / 2, -(-25.6 + td / 2 - 0.3));      // flush with the north wall, a little proud
    tower.lookAt(61.3, th / 2, -(-25.6 + 10));                       // +z face (the roundel) faces north
    tower.castShadow = true; group.add(tower);

    // the tall pale slab tower that rises behind the SU's sloping roof (Boar photo 2010 and Street View)
    // pale grey with four vertical slits at the top and "warwick SU" on its Piazza side (Warwick 360 tour, Piazza view)
    const slabTex = canvasTex(256, 512, (c, W, H) => {
      c.fillStyle = '#d9d8d3'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 54) { c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(0, y, W, 2); }
      c.fillStyle = '#3a3d41'; for (let i = 0; i < 4; i++) c.fillRect(W * 0.3 + i * W * 0.12, 28, W * 0.05, 70);   // slits
      c.fillStyle = '#4a4d52'; c.fillRect(W * 0.08, H * 0.62, W * 0.84, H * 0.16);                                // sign panel
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '600 30px sans-serif'; c.fillText('warwick', W / 2, H * 0.68);
      c.font = '800 58px sans-serif'; c.fillText('SU', W / 2, H * 0.765);
    }, false);
    const slabPlain = new THREE.MeshStandardMaterial({ color: 0xd9d8d3, roughness: 0.9 }), slabFace = new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.85 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(7, 19, 4.5), [slabPlain, slabFace, slabPlain, slabPlain, slabPlain, slabPlain]);   // -x face looks west over the Piazza
    slab.position.set(64, 9.5, 48); slab.castShadow = true; group.add(slab);

    // low red-brick seating walls with pale caps round the top of the Piazza, where people sit
    const seat = new Quads(), caps = [], H = 0.5;
    const along = (pts) => { for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      seat.wall(a, b, 0, H, 3, H);
      const g = new THREE.BoxGeometry(0.42, 0.07, L + 0.02); g.rotateY(yawOf(b[0] - a[0], b[1] - a[1]));
      g.translate((a[0] + b[0]) / 2, H + 0.035, -(a[1] + b[1]) / 2); caps.push(g);
    } };
    const arc = []; for (let k = 0; k <= 24; k++) { const t = Math.PI * k / 24, r = TIERS.r1 + 0.25; arc.push([STAGE.x + r * Math.cos(t), STAGE.y + r * Math.sin(t)]); }
    along(arc);
    const seatMat = new THREE.MeshStandardMaterial({ map: brickWall(H), roughness: 0.95, side: THREE.DoubleSide });
    const seatMesh = new THREE.Mesh(seat.geometry(), seatMat), capMesh = new THREE.Mesh(merge(caps), new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.8 }));
    seatMesh.castShadow = capMesh.castShadow = true; group.add(seatMesh, capMesh);
    // a dark concrete cube seat by the paving edge, as in the photo
    const cube = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.0), new THREE.MeshStandardMaterial({ color: 0x5e6063, roughness: 0.9 }));
    cube.position.set(27, 0.45, 24); group.add(cube);
    PLAZA_RING = PLAZA;

    // Warwick Arts Centre's 2021 entrance on its south side facing the plaza: tall gold columns under a dark
    // canopy, with pale teal glazing above (Warwick 360 tour Piazza view; Boar photo Jan 2026)
    {
      const a = [14.8, 16.7], b = [38.2, 16.0], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = uy, ny = -ux;      // outward: south
      const at = (t, off) => [a[0] + ux * L * t + nx * off, a[1] + uy * L * t + ny * off];
      const gold = new THREE.MeshStandardMaterial({ color: 0xc9a45a, metalness: 0.6, roughness: 0.35 });
      const cols = [];
      for (let k = 0; k < 6; k++) { const p = at(0.2 + k * 0.12, 3.0), g = new THREE.BoxGeometry(0.7, 7.5, 0.7); g.translate(p[0], 3.75, -p[1]); cols.push(g); }
      const colMesh = new THREE.Mesh(merge(cols), gold); colMesh.castShadow = true;
      const c0 = at(0.15, 1.7), c1 = at(0.89, 1.7), cm = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2], cl = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(cl + 1.2, 0.6, 3.8), [gold, gold, gold, new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.6 }), gold, gold]);
      canopy.position.set(cm[0], 7.8, -cm[1]); canopy.rotation.y = Math.atan2(-uy, ux); canopy.castShadow = true;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x9fd3d1, roughness: 0.15, metalness: 0.3 }));
      const gp = at(0.5, 0.08); glass.position.set(gp[0], 11.5, -gp[1]); glass.lookAt(gp[0] + nx, 11.5, -(gp[1] + ny));
      group.add(colMesh, canopy, glass);
    }
  }

  // ---- light railings along the top of the brick walls: posts every 1.5 m, two rails
  {
    const parts = [];
    for (const [a, b] of railEdges) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.8) continue;
      const yaw = yawOf(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      for (const [h, s] of [[1.1, 0.05], [0.6, 0.03]]) { const g = new THREE.BoxGeometry(s, s, L); g.rotateY(yaw); g.translate(mx, h, -my); parts.push(g); }
      for (let d = 0; d <= L; d += 1.5) {
        const t = d / L, g = new THREE.BoxGeometry(0.045, 1.0, 0.045);
        g.translate(a[0] + (b[0] - a[0]) * t, 0.62, -(a[1] + (b[1] - a[1]) * t)); parts.push(g);
      }
    }
    if (parts.length) { const m = new THREE.Mesh(merge(parts), lightMetal); m.castShadow = true; group.add(m); }
  }

  // ---- the SU cafe extension: glazed ground floor, Terrace Bar deck, dark triangular roof lined with copper
  const glowMats = [];
  const HOT = [], doors = [];   // walk-in hotspots (stairs) and the cafe's swinging doors
  const f0 = -DROP, f1 = f0 + 3.8, eave = f0 + 7.6;
  const inner0 = roofScaled(0.72), inner1 = roofScaled(0.62), deckRing = roofScaled(0.86), rim = roofScaled(1);
  // the north-west glass (corners 2 -> 0), facing up the Piazza, carries the signs; outward normal points away from the centroid
  /** The two pieces of edge a -> b either side of a centred gap of width w. */
  function splitGap(a, b, w) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t0 = 0.5 - w / 2 / L, t1 = 0.5 + w / 2 / L;
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return [at(t0), at(t1)];
  }
  function splitAt(a, b, w) { const [g0, g1] = splitGap(a, b, w); return [[a, g0], [g1, b]]; }
  const DOOR = { w: 2.0, h: 2.6 };
  [DOOR.a, DOOR.b] = splitGap(inner0[2], inner0[0], DOOR.w);
  const sign = (() => {
    const a = inner0[2], b = inner0[0], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
    if (nx * (mx - ROOF_C[0]) + ny * (my - ROOF_C[1]) < 0) { nx = -nx; ny = -ny; }
    const c = inner1, mx1 = (c[2][0] + c[0][0]) / 2, my1 = (c[2][1] + c[0][1]) / 2;
    return { x: mx, y: my, x1: mx1, y1: my1, nx, ny };
  })();
  {
    const glass = new THREE.MeshStandardMaterial({ color: 0x24313a, roughness: 0.08, metalness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    glowMats.push(glass);
    const q0 = new Quads(), q1 = new Quads();
    q0.wall(inner0[1], inner0[2], f0, f1, 2, 3.8); q1.wall(inner1[1], inner1[2], f1, eave, 2, 3.8);
    // the north-west faces have door openings: Curiositea's timber doors below, a glass door to the balcony above
    for (const [a, b] of splitAt(inner0[2], inner0[0], DOOR.w)) q0.wall(a, b, f0, f1, 2, 3.8);
    q0.wall(DOOR.a, DOOR.b, f0 + DOOR.h, f1, 2, 3.8);                     // glass over the doors
    for (const [a, b] of splitAt(inner1[2], inner1[0], 1.6)) q1.wall(a, b, f1, eave, 2, 3.8);
    const top1 = splitGap(inner1[2], inner1[0], 1.6); q1.wall(top1[0], top1[1], f1 + 2.3, eave, 2, 3.8);
    group.add(new THREE.Mesh(q0.geometry(), glass), new THREE.Mesh(q1.geometry(), glass));
    // first-floor timber deck with a dark edge and glass balustrade
    const deck = new THREE.Mesh(flatShape([deckRing], f1, 2), new THREE.MeshStandardMaterial({ color: 0x9b7650, roughness: 0.8, side: THREE.DoubleSide }));
    const edge = new Quads(), bal = new Quads();
    for (const [i, j] of [[1, 2], [2, 0]]) { edge.wall(deckRing[i], deckRing[j], f1 - 0.35, f1, 3, 1); bal.wall(deckRing[i], deckRing[j], f1, f1 + 1.05, 2, 1.05); }
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.6, side: THREE.DoubleSide });
    const balGlass = new THREE.MeshStandardMaterial({ color: 0xa9c6d2, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide });
    group.add(deck, new THREE.Mesh(edge.geometry(), dark), new THREE.Mesh(bal.geometry(), balGlass));
    // roof: polished copper soffit, a low dark pyramid above it, slim columns near the corners
    const soffit = new THREE.Mesh(flatShape([rim], eave, 1.2), new THREE.MeshStandardMaterial({ color: 0xc27a4a, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }));
    const pos = [], apex = [ROOF_C[0], eave + 1.6, -ROOF_C[1]];
    for (let i = 0; i < 3; i++) { const a = rim[i], b = rim[(i + 1) % 3]; pos.push(a[0], eave + 0.25, -a[1], b[0], eave + 0.25, -b[1], ...apex); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.computeVertexNormals();
    const pyramid = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }));
    const fascia = new Quads();
    for (let i = 0; i < 3; i++) fascia.wall(rim[i], rim[(i + 1) % 3], eave, eave + 0.25, 3, 1);
    const cols = roofScaled(0.9).map(([x, y]) => { const g = new THREE.CylinderGeometry(0.14, 0.14, eave - f0, 10); g.translate(x, (eave + f0) / 2, -y); return g; });
    soffit.receiveShadow = true; pyramid.castShadow = true;
    group.add(soffit, pyramid, new THREE.Mesh(fascia.geometry(), dark), new THREE.Mesh(merge(cols), metal));
  }

  // ---------------------------------------------------------------- walk-in interiors
  // Curiositea (ground floor of the extension) and the Terrace Bar (first floor).
  // From photos: Curiositea has a glass front, tall timber double doors, teal chairs
  // and wooden tables; the Terrace Bar's 2024 refit has a dark ceiling with strip
  // lights, a patterned tiled bar front and a wooden floor. No interior photo of
  // Curiositea is published, so its counter and seating layout are a plausible
  // arrangement; the menu board lists what the SU's Curiositea page says it serves.
  const interior = new THREE.Group();
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const toward = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L]; };
  /** Place a mesh at map point p, height h, facing map direction (dx, dy). */
  const place = (o, p, h, dx, dy) => { o.position.set(p[0], h, -p[1]); o.lookAt(p[0] + dx, h, -(p[1] + dy)); return o; };
  const inwardOf = (a, b) => {            // unit normal of edge a -> b pointing into the triangle
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const m = lerp2(a, b, 0.5); if (nx * (ROOF_C[0] - m[0]) + ny * (ROOF_C[1] - m[1]) < 0) { nx = -nx; ny = -ny; }
    return [nx, ny];
  };
  const oak = new THREE.MeshStandardMaterial({ color: 0xa47a4f, roughness: 0.7 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.9, side: THREE.DoubleSide });
  const teal = new THREE.MeshStandardMaterial({ color: 0x2f8a83, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.2, metalness: 0.9 });
  const warm = [];

  // ---- Curiositea
  {
    const [c0, c1, c2] = inner0;                            // c0 -> c1 is the back wall against the SU
    const floorG = flatShape([inner0], f0 + 0.01, 1.5);
    const planks = canvasTex(256, 256, (c, W, H) => {
      const r = seeded(21);
      for (let y = 0; y < H; y += 32) for (let x = (y / 32 % 2) * 90 - 180; x < W; x += 180) {
        const k = 0.85 + r() * 0.25; c.fillStyle = `rgb(${176 * k | 0},${128 * k | 0},${84 * k | 0})`; c.fillRect(x, y, 179, 31);
      }
    });
    interior.add(new THREE.Mesh(floorG, new THREE.MeshStandardMaterial({ map: planks, roughness: 0.6 })));
    const back = new Quads(); back.wall(c0, c1, f0, f1, 3, 3.8);
    interior.add(new THREE.Mesh(back.geometry(), cream));
    // ceiling: the underside of the Terrace Bar floor, with pendant lights
    interior.add(new THREE.Mesh(flatShape([inner0], f1 - 0.05, 2), new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.9, side: THREE.DoubleSide })));
    const [bn0, bn1] = inwardOf(c0, c1), backLen = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
    const ux = (c1[0] - c0[0]) / backLen, uy = (c1[1] - c0[1]) / backLen;
    // counter along the back wall: oak front, pale top, espresso machine and a cake cabinet
    const cMid = lerp2(c0, c1, 0.42), cPos = [cMid[0] + bn0 * 1.6, cMid[1] + bn1 * 1.6], cLen = backLen * 0.42;
    const counter = place(new THREE.Mesh(new THREE.BoxGeometry(cLen, 1.05, 0.7), oak), cPos, f0 + 0.525, bn0, bn1);
    const top = place(new THREE.Mesh(new THREE.BoxGeometry(cLen + 0.1, 0.05, 0.8), cream), cPos, f0 + 1.07, bn0, bn1);
    const machine = place(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), chrome), [cPos[0] - ux * cLen * 0.25, cPos[1] - uy * cLen * 0.25], f0 + 1.35, bn0, bn1);
    const cabinet = place(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.6), new THREE.MeshStandardMaterial({ color: 0xcfe3e8, transparent: true, opacity: 0.45, roughness: 0.05 })), [cPos[0] + ux * cLen * 0.28, cPos[1] + uy * cLen * 0.28], f0 + 1.37, bn0, bn1);
    const cakes = [];
    for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10); g.translate(-0.42 + k * 0.28, -0.1, 0); cakes.push(g); }
    const cakeMesh = place(new THREE.Mesh(merge(cakes), new THREE.MeshStandardMaterial({ color: 0xc68a5a, roughness: 0.8 })), [cPos[0] + ux * cLen * 0.28, cPos[1] + uy * cLen * 0.28], f0 + 1.37, bn0, bn1);
    interior.add(counter, top, machine, cabinet, cakeMesh);
    // menu board on the back wall: the categories from Curiositea's own page
    const menu = canvasTex(1024, 384, (c, W, H) => {
      c.fillStyle = '#26302e'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f3ecd6'; c.textAlign = 'center';
      c.font = '600 64px Georgia, serif'; c.fillText('CURIOSITEA', W / 2, 78);
      c.font = '400 30px Georgia, serif';
      const cols = [['Coffee', 'Tea', 'Hot chocolate'], ['Milkshakes', 'Frappes', 'Fruit smoothies'], ['Toasties', 'Paninis', 'Wraps']];
      cols.forEach((col, i) => col.forEach((t, j) => c.fillText(t, W * (i + 0.5) / 3, 160 + j * 62)));
      c.font = 'italic 26px Georgia, serif'; c.fillStyle = '#9fd1c9'; c.fillText('Five milks to choose from · weekly specials', W / 2, 360);
    }, false);
    const board = place(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), new THREE.MeshStandardMaterial({ map: menu, emissiveMap: menu, emissive: 0xffffff, emissiveIntensity: 0.25 })), [cMid[0] + bn0 * 0.05, cMid[1] + bn1 * 0.05], f0 + 2.65, bn0, bn1);
    interior.add(board);
    // the way through to the SU Atrium (and up to the Terrace Bar), at the end of the back wall
    const atriumAt = lerp2(c0, c1, 0.85);
    const doorway = place(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.3), new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.8 })), [atriumAt[0] + bn0 * 0.03, atriumAt[1] + bn1 * 0.03], f0 + 1.15, bn0, bn1);
    const atriumSign = place(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshStandardMaterial({ map: signTexture('SU Atrium · Terrace Bar ↑', '#2c6e66', '#f3ecd6') })), [atriumAt[0] + bn0 * 0.04, atriumAt[1] + bn1 * 0.04], f0 + 2.55, bn0, bn1);
    interior.add(doorway, atriumSign);
    HOT.push({ at: [atriumAt[0] + bn0 * 1.0, atriumAt[1] + bn1 * 1.0], level: 0, label: 'Up to the Terrace Bar', go: 'bar' });
    // tables with teal chairs, on a grid inside the triangle, clear of the counter and the door
    const spots = [];
    for (let i = 1; i < 9; i++) for (let j = 1; j < 9; j++) {
      const p = [c2[0] + (c0[0] - c2[0]) * i / 9 + (c1[0] - c0[0]) * j / 9 * i / 9, c2[1] + (c0[1] - c2[1]) * i / 9 + (c1[1] - c0[1]) * j / 9 * i / 9];
      if (!inRing(p[0], p[1], roofScaled(0.62))) continue;
      const dBack = (p[0] - c0[0]) * bn0 + (p[1] - c0[1]) * bn1;
      if (dBack < 3.4) continue;                                                 // keep the counter clear
      if (Math.hypot(p[0] - sign.x, p[1] - sign.y) < 3) continue;                // and the doorway
      if (spots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.4)) spots.push(p);
    }
    const tTop = new THREE.CylinderGeometry(0.4, 0.4, 0.04, 14); tTop.translate(0, 0.74, 0);
    const tLeg = new THREE.CylinderGeometry(0.04, 0.05, 0.74, 6); tLeg.translate(0, 0.37, 0);
    const seat = new THREE.BoxGeometry(0.42, 0.05, 0.42); seat.translate(0, 0.45, 0);
    const backR = new THREE.BoxGeometry(0.42, 0.42, 0.04); backR.translate(0, 0.68, -0.2);
    const chairG = merge([seat, backR]);
    const T = new THREE.InstancedMesh(merge([tTop, tLeg]), oak, spots.length);
    const Ch = new THREE.InstancedMesh(chairG, teal, spots.length * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    spots.forEach((p, i) => {
      m4.makeTranslation(p[0], f0, -p[1]); T.setMatrixAt(i, m4);
      for (const k of [0, 1]) {
        const a = i * 0.7 + k * Math.PI;
        m4.compose(v.set(p[0] + Math.sin(a) * 0.7, f0, -p[1] + Math.cos(a) * 0.7), q.setFromAxisAngle(up, a), one);
        Ch.setMatrixAt(i * 2 + k, m4);
      }
    });
    T.castShadow = Ch.castShadow = true;
    interior.add(T, Ch);
    // pendant lights
    const pend = [];
    for (const t of [[0.3, 0.3], [0.55, 0.2], [0.3, 0.55], [0.5, 0.45]]) {
      const p = [c2[0] + (c0[0] - c2[0]) * t[0] + (c1[0] - c2[0]) * t[1], c2[1] + (c0[1] - c2[1]) * t[0] + (c1[1] - c2[1]) * t[1]];
      const g = new THREE.SphereGeometry(0.16, 10, 8); g.translate(p[0], f1 - 0.7, -p[1]); pend.push(g);
      const cord = new THREE.CylinderGeometry(0.01, 0.01, 0.65, 4); cord.translate(p[0], f1 - 0.37, -p[1]); pend.push(cord);
    }
    const bulbs = new THREE.MeshStandardMaterial({ color: 0xffe9c4, emissive: 0xffd08a, emissiveIntensity: 1.2 });
    interior.add(new THREE.Mesh(merge(pend), bulbs));
    // the tall timber double doors, which swing open as you come near
    const leafW = DOOR.w / 2, leafG = new THREE.BoxGeometry(leafW, DOOR.h, 0.06); leafG.translate(leafW / 2, DOOR.h / 2, 0);
    const handle = new THREE.BoxGeometry(0.03, 0.9, 0.05); handle.translate(leafW - 0.15, 1.1, 0.05);
    const timber = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.55 });
    const dx = DOOR.b[0] - DOOR.a[0], dy = DOOR.b[1] - DOOR.a[1];
    for (const [hinge, dir] of [[DOOR.a, 1], [DOOR.b, -1]]) {
      const pivot = new THREE.Group();
      pivot.position.set(hinge[0], f0, -hinge[1]);
      // rotation.y = θ turns the leaf's local +x to world (cos θ, 0, -sin θ), i.e. map (cos θ, sin θ)
      const base = Math.atan2(dy * dir, dx * dir);
      // swing inward: choose the open angle whose leaf direction points away from the outward normal
      const open = [1.45, -1.45].find(d => Math.cos(base + d) * sign.nx + Math.sin(base + d) * sign.ny < 0);
      pivot.rotation.y = base;
      pivot.add(new THREE.Mesh(leafG, timber), new THREE.Mesh(handle, chrome));
      pivot.userData = { base, open };
      interior.add(pivot); doors.push(pivot);
    }
  }

  // ---- the Terrace Bar, first floor
  {
    const [d0, d1] = inner1;
    const floorWood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.55 });
    interior.add(new THREE.Mesh(flatShape([inner1], f1 + 0.01, 2), floorWood));
    const ceilH = eave - 0.06;
    interior.add(new THREE.Mesh(flatShape([inner1], ceilH, 2), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.8, side: THREE.DoubleSide })));
    const back = new Quads(); back.wall(d0, d1, f1, eave, 3, 3.8);
    interior.add(new THREE.Mesh(back.geometry(), new THREE.MeshStandardMaterial({ color: 0x4a3326, roughness: 0.8, side: THREE.DoubleSide })));
    const [bn0, bn1] = inwardOf(d0, d1), L = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]);
    // bar counter with a black and white geometric tiled front and a copper top
    const tiles = canvasTex(256, 128, (c, W, H) => {
      c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#1c1c1e';
      for (let x = 0; x < W; x += 32) for (let y = 0; y < H; y += 32) {
        c.beginPath(); if ((x + y) / 32 % 2) { c.moveTo(x, y); c.lineTo(x + 32, y); c.lineTo(x, y + 32); } else { c.moveTo(x + 32, y); c.lineTo(x + 32, y + 32); c.lineTo(x, y + 32); } c.fill();
      }
    });
    tiles.repeat.set(6, 1);
    const bMid = lerp2(d0, d1, 0.45), bPos = [bMid[0] + bn0 * 1.5, bMid[1] + bn1 * 1.5], bLen = L * 0.5;
    const front = place(new THREE.Mesh(new THREE.BoxGeometry(bLen, 1.1, 0.6), [floorWood, floorWood, floorWood, floorWood, new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.4 }), floorWood]), bPos, f1 + 0.55, bn0, bn1);
    const bTop = place(new THREE.Mesh(new THREE.BoxGeometry(bLen + 0.1, 0.05, 0.75), new THREE.MeshStandardMaterial({ color: 0xc27a4a, metalness: 0.8, roughness: 0.3 })), bPos, f1 + 1.12, bn0, bn1);
    // back bar shelves with softly lit bottles
    const shelfPos = [bMid[0] + bn0 * 0.25, bMid[1] + bn1 * 0.25];
    const shelves = place(new THREE.Mesh(new THREE.BoxGeometry(bLen, 1.6, 0.35), new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.7 })), shelfPos, f1 + 1.6, bn0, bn1);
    const bottles = [];
    for (let row = 0; row < 3; row++) for (let k = 0; k < 14; k++) { const g = new THREE.CylinderGeometry(0.04, 0.045, 0.28, 6); g.translate(-bLen / 2 + 0.25 + k * (bLen - 0.5) / 13, -0.45 + row * 0.5, 0.2); bottles.push(g); }
    const bot = place(new THREE.Mesh(merge(bottles), new THREE.MeshStandardMaterial({ color: 0x3f5a3a, emissive: 0x6a3a10, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3 })), shelfPos, f1 + 1.6, bn0, bn1);
    interior.add(front, bTop, shelves, bot);
    // strip lights across the dark ceiling
    const strips = [];
    for (let k = 1; k <= 4; k++) {
      const a = lerp2(d0, inner1[2], k / 5), b = lerp2(d1, inner1[2], k / 5), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const g = new THREE.BoxGeometry(0.06, 0.03, len * 0.9); g.rotateY(yawOf(b[0] - a[0], b[1] - a[1])); g.translate((a[0] + b[0]) / 2, ceilH - 0.03, -(a[1] + b[1]) / 2); strips.push(g);
    }
    interior.add(new THREE.Mesh(merge(strips), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 2 })));
    // metal stools at high tables
    const spots = [];
    for (const t of [[0.62, 0.15], [0.5, 0.3], [0.7, 0.05], [0.4, 0.42]]) {
      spots.push([inner1[2][0] + (d0[0] - inner1[2][0]) * t[0] + (d1[0] - d0[0]) * t[1], inner1[2][1] + (d0[1] - inner1[2][1]) * t[0] + (d1[1] - d0[1]) * t[1]]);
    }
    const hTop = new THREE.CylinderGeometry(0.35, 0.35, 0.04, 12); hTop.translate(0, 1.05, 0);
    const hLeg = new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6); hLeg.translate(0, 0.52, 0);
    const st = []; for (const a of [0, Math.PI]) { const g = new THREE.CylinderGeometry(0.17, 0.15, 0.75, 8); g.translate(Math.sin(a) * 0.65, 0.37, Math.cos(a) * 0.65); st.push(g); }
    const HT = new THREE.InstancedMesh(merge([hTop, hLeg]), metal, spots.length), ST = new THREE.InstancedMesh(merge(st), new THREE.MeshStandardMaterial({ color: 0x4a4d52, metalness: 0.7, roughness: 0.4 }), spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach((p, i) => { m4.makeRotationY(i); m4.setPosition(p[0], f1, -p[1]); HT.setMatrixAt(i, m4); ST.setMatrixAt(i, m4); });
    interior.add(HT, ST);
    const exitAt = lerp2(d0, d1, 0.88);
    const exitDoor = place(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), new THREE.MeshStandardMaterial({ color: 0x111214 })), [exitAt[0] + bn0 * 0.03, exitAt[1] + bn1 * 0.03], f1 + 1.1, bn0, bn1);
    interior.add(exitDoor);
    HOT.push({ at: [exitAt[0] + bn0 * 1.0, exitAt[1] + bn1 * 1.0], level: 1, label: 'Down to Curiositea', go: 'cafe' });
  }
  group.add(interior);

  /**
   * Walls you cannot walk through, per level: the glass and back walls, with the
   * door openings left out. Level 1 also has the balcony edge.
   */
  const WALLS = [
    [[inner0[0], inner0[1]], [inner0[1], inner0[2]], ...splitAt(inner0[2], inner0[0], DOOR.w)],
    [[inner1[0], inner1[1]], [inner1[1], inner1[2]], ...splitAt(inner1[2], inner1[0], 1.6),
      [deckRing[0], deckRing[1]], [deckRing[1], deckRing[2]], [deckRing[2], deckRing[0]]]
  ];
  const cross = (p, q, a, b) => {   // do segments p-q and a-b intersect?
    const o = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]));
    return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q);
  };

  // ---- signs
  const nearestWall = (x, y) => {
    let best = null;
    for (const b of buildings) {
      if (Math.hypot(x - b.cx, y - b.cy) > b.r + 40) continue;
      const ring = b.ring, ccw = signedArea(ring) > 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
        if (L < 3) continue;
        const t = Math.max(0.15, Math.min(0.85, ((x - a[0]) * dx + (y - a[1]) * dy) / (L * L)));
        const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
        if (!best || d < best.d) best = { d, px, py, nx: (ccw ? dy : -dy) / L, ny: (ccw ? -dx : dx) / L, L };
      }
    }
    return best;
  };
  const signGeo = new THREE.PlaneGeometry(1, 1);
  for (const s of SHOPS) {
    let px, py, nx, ny, y, width;
    if (s.on === 'jidong') continue;                       // has its own door and sign, built with the walls
    if (s.on === 'roof') {
      ({ nx, ny } = sign); width = 3.4;
      if (s.level) { px = sign.x1 + nx * 0.06; py = sign.y1 + ny * 0.06; y = eave - 0.8; }   // high on the upper glass
      else { px = sign.x + nx * 0.06; py = sign.y + ny * 0.06; y = f1 - 0.75; }                 // over the cafe doors
    } else {
      const w = nearestWall(s.x, s.y); if (!w) continue;
      ({ nx, ny } = w); px = w.px + nx * 0.12; py = w.py + ny * 0.12; width = Math.min(4.2, w.L * 0.6);
      y = heightAt(w.px + nx * 1.2, w.py + ny * 1.2) + 3.1;
    }
    const tex = signTexture(s.text || s.name, s.colour, s.ink);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.6 });
    signMats.push(mat);
    const m = new THREE.Mesh(signGeo, mat);
    m.scale.set(width, width * 112 / 512, 1);
    m.position.set(px, y, -py);
    m.lookAt(px + nx, y, -(py + ny));
    m.userData.item = { name: s.name, kind: s.kind, x: s.x, y: s.y, note: s.note };
    group.add(m); pickables.push(m);
  }

  // ---- tall tables on the Terrace Bar deck, cafe tables outside Curiositea
  {
    const list = [], deckIn = roofScaled(0.78);
    for (let k = 0; k < 6; k++) {
      const [i, j] = k < 3 ? [1, 2] : [2, 0], t = (k % 3 + 0.5) / 3, a = deckIn[i], b = deckIn[j];
      list.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, f1, 1.05]);
    }
    for (let k = -1; k <= 1; k++) list.push([sign.x + sign.nx * 3.5 - sign.ny * k * 3, sign.y + sign.ny * 3.5 + sign.nx * k * 3, -DROP, 0.74]);
    const top = new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12), leg = new THREE.CylinderGeometry(0.035, 0.035, 1, 5);
    const stool = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8);
    const T = new THREE.InstancedMesh(top, metal, list.length), Lg = new THREE.InstancedMesh(leg, metal, list.length);
    const S = new THREE.InstancedMesh(merge([stool.clone().translate(0.8, 0, 0), stool.clone().translate(-0.8, 0, 0)]), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }), list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(([x, y, h, th], i) => {
      m4.makeTranslation(x, h + th, -y); T.setMatrixAt(i, m4);
      m4.makeScale(1, th, 1).setPosition(x, h + th / 2, -y); Lg.setMatrixAt(i, m4);
      m4.makeTranslation(x, h + th * 0.68, -y); S.setMatrixAt(i, m4);
    });
    T.castShadow = S.castShadow = true;
    group.add(T, Lg, S);
  }

  // ---- lamp posts with flat disc heads, trees in round grates, curved stone benches at the top of the tiers
  const lampHeads = new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0xfff0d0, emissiveIntensity: 0 });
  {
    const deg = Math.PI / 180, m = new THREE.Matrix4();
    const lampSpots = [35, 145].map(a => [STAGE.x + 11.2 * Math.cos(a * deg), STAGE.y + 11.2 * Math.sin(a * deg), 0]);
    for (const y of [-44, -58, -72]) lampSpots.push([30.5, y, -DROP]);
    lampSpots.push([47, -36, -DROP], [40, -75, -DROP]);
    const pole = new THREE.CylinderGeometry(0.06, 0.08, 6, 6); pole.translate(0, 3, 0);
    const disc = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16); disc.translate(0, 6.05, 0);
    const poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.5, metalness: 0.5 }), lampSpots.length);
    const heads = new THREE.InstancedMesh(disc, lampHeads, lampSpots.length);
    lampSpots.forEach(([x, y, h], i) => { m.makeTranslation(x, h, -y); poles.setMatrixAt(i, m); heads.setMatrixAt(i, m); });
    poles.castShadow = true;
    group.add(poles, heads);

    // no trees round the top of the amphitheatre: Street View (Sept 2026) shows open paving there
    const treeSpots = [];
    for (let y = -42; y > -76; y -= 7) treeSpots.push([25.8, y]);
    const ok = treeSpots.filter(([x, y]) => !isBuilding(x, y));
    const trunk = new THREE.CylinderGeometry(0.1, 0.14, 2.6, 6); trunk.translate(0, 1.3, 0);
    const crown = new THREE.IcosahedronGeometry(1.5, 1); crown.scale(1, 1.25, 1); crown.translate(0, 3.6, 0);
    const grate = new THREE.CylinderGeometry(0.7, 0.7, 0.03, 16); grate.translate(0, 0.015, 0);
    const T = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 1 }), ok.length);
    const Cr = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: 0x6d7a3e, roughness: 0.95, flatShading: true }), ok.length);
    const G = new THREE.InstancedMesh(grate, metal, ok.length);
    ok.forEach(([x, y], i) => { m.makeRotationY(i * 1.7); m.setPosition(x, heightAt(x, y), -y); T.setMatrixAt(i, m); Cr.setMatrixAt(i, m); G.setMatrixAt(i, m); });
    T.castShadow = Cr.castShadow = true;
    group.add(T, Cr, G);

    const benches = [[28, 72], [108, 152]].map(([a0, a1]) => {
      const sh = new THREE.Shape();
      sh.absarc(STAGE.x, STAGE.y, 10.9, a0 * deg, a1 * deg, false);
      sh.absarc(STAGE.x, STAGE.y, 10.4, a1 * deg, a0 * deg, true);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false, curveSegments: 16 });
      g.rotateX(-Math.PI / 2); return g;
    });
    const bm = new THREE.Mesh(merge(benches), stone); bm.castShadow = true; group.add(bm);
  }

  // ---- mapped benches on Benefactors Place
  {
    const seat = new THREE.BoxGeometry(1.8, 0.06, 0.45); seat.translate(0, 0.45, 0);
    const back = new THREE.BoxGeometry(1.8, 0.4, 0.05); back.translate(0, 0.7, -0.2);
    const legs = [-0.8, 0.8].map(x => { const g = new THREE.BoxGeometry(0.06, 0.45, 0.4); g.translate(x, 0.22, 0); return g; });
    const wood = new THREE.InstancedMesh(merge([seat, back]), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.85 }), BENCHES.length);
    const iron = new THREE.InstancedMesh(merge(legs), metal, BENCHES.length);
    const m = new THREE.Matrix4();
    BENCHES.forEach(([x, y], i) => { m.makeRotationY(Math.PI); m.setPosition(x, heightAt(x, y), -y); wood.setMatrixAt(i, m); iron.setMatrixAt(i, m); });
    wood.castShadow = true;
    group.add(wood, iron);
  }

  // ---- the big screen on Rootes, above a "Rootes Building" fascia
  const screenCv = document.createElement('canvas'); screenCv.width = 512; screenCv.height = 288;
  const screenTex = new THREE.CanvasTexture(screenCv); screenTex.colorSpace = THREE.SRGBColorSpace;
  {
    const a = [27.3, -72.4], b = [33.6, -79.4];                  // the Rootes wall facing up the Piazza
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;     // outward, towards the Piazza
    const base = 3.4, put = (o, d, h) => { o.position.set(mx + nx * d, base + h, -(my + ny * d)); o.lookAt(mx + nx * (d + 1), base + h, -(my + ny * (d + 1))); };
    const box = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.9, 0.45), new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.5 }));
    put(box, 0.25, 1.95); box.castShadow = true;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.1), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    put(scr, 0.49, 1.95);
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.74), new THREE.MeshStandardMaterial({ map: signTexture('Rootes Building', '#f4f4f4', '#333') }));
    put(fascia, 0.3, -0.5);
    scr.userData.item = { name: 'Piazza big screen', kind: 'LED screen', x: mx, y: my, note: 'The big LED screen on the side of Rootes, used for sport, films and events on the Piazza.' };
    group.add(box, scr, fascia); pickables.push(scr);
  }
  let lastScreen = -1;
  /** Redraw the big screen once a second: a slow slideshow under a date and time bar. */
  function drawScreen(now) {
    const sec = Math.floor(now / 1000); if (sec === lastScreen) return; lastScreen = sec;
    const c = screenCv.getContext('2d'), slide = Math.floor(sec / 6) % 3;
    c.fillStyle = '#111'; c.fillRect(0, 0, 512, 288);
    c.fillStyle = '#2a2a2e'; c.fillRect(0, 0, 512, 34);
    c.fillStyle = '#ddd'; c.font = '500 18px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText(new Date(now).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }), 14, 23);
    const lines = [['Welcome to the Piazza', 'University of Warwick'], ['Easy Streat Food Market', 'Wednesdays in term time'], ['Live sport and films', 'on the big screen']][slide];
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '700 40px system-ui, sans-serif'; c.fillText(lines[0], 256, 150);
    c.font = '400 24px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText(lines[1], 256, 195);
    screenTex.needsUpdate = true;
  }

  // ---- Easy Streat food market: street food vans down the west side on Wednesdays in term time
  const market = new THREE.Group();
  {
    const body = new THREE.BoxGeometry(2.2, 2.5, 5); body.translate(0, 1.45, 0);
    const hatch = new THREE.BoxGeometry(0.05, 0.9, 2.6); hatch.translate(1.12, 1.7, 0.4);
    const awning = new THREE.BoxGeometry(0.9, 0.05, 2.8); awning.translate(1.5, 2.25, 0.4);
    const spots = [];
    for (let y = -44; y > -70; y -= 6.5) spots.push([32.2, y]);
    const cols = [0x2f6fd6, 0xd23c3c, 0x3c8f5a, 0xe4a52e, 0xf2efe8];
    const Bd = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.6 }), spots.length);
    const H = new THREE.InstancedMesh(hatch, new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe2b0, emissiveIntensity: 0.4 }), spots.length);
    const A = new THREE.InstancedMesh(awning, new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 }), spots.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    spots.forEach(([x, y], i) => { m.makeTranslation(x, -DROP, -y); Bd.setMatrixAt(i, m); H.setMatrixAt(i, m); A.setMatrixAt(i, m); Bd.setColorAt(i, c.setHex(cols[i % cols.length])); });
    Bd.castShadow = true;
    market.add(Bd, H, A);
  }
  group.add(market);

  scene.add(group);
  let forceMarket = null;
  /** Warwick's terms, roughly: October to early December, January to March, late April to June. */
  const termTime = d => { const mo = d.getMonth() + 1, day = d.getDate(); return [1, 2, 3, 5, 6, 10, 11].includes(mo) || (mo === 4 && day > 20) || (mo === 12 && day < 6); };

  return {
    heightAt,
    /** True where the ground must stay free of trees: the paved upper plaza and the sunken Piazza. */
    treeFree(x, y) { return (PLAZA_RING && inRing(x, y, PLAZA_RING)) || pits.some(r => inRing(x, y, r)); },
    /** Centre of Curiositea's doors and the outward normal, for tours and tests. */
    cafeDoor: { x: (DOOR.a[0] + DOOR.b[0]) / 2, y: (DOOR.a[1] + DOOR.b[1]) / 2, nx: sign.nx, ny: sign.ny },
    /** Floor height at (x, y) on a level: 0 is the Piazza and ground, 1 the Terrace Bar floor. */
    floorAt(x, y, level = 0) { return level === 1 ? f1 : heightAt(x, y); },
    /** True if moving from p to q on this level passes through a wall (or off the balcony). */
    blocked(p, q, level = 0) {
      if (level === 1 && !inRing(q[0], q[1], deckRing)) return true;
      return WALLS[level].some(([a, b]) => cross(p, q, a, b));
    },
    /**
     * The stairs hotspot near (x, y) on this level, or null. Its go() result
     * says where to put the walker: { x, y, level, yaw }.
     */
    hotspot(x, y, level = 0) {
      const h = HOT.find(h => h.level === level && Math.hypot(x - h.at[0], y - h.at[1]) < 1.6);
      if (!h) return null;
      const to = HOT.find(o => o.go !== h.go);
      const yaw = Math.atan2(ROOF_C[0] - to.at[0], ROOF_C[1] - to.at[1]);
      return { label: h.label, go: () => ({ x: to.at[0] + Math.sin(yaw) * 1.2, y: to.at[1] + Math.cos(yaw) * 1.2, level: to.level, yaw }) };
    },
    /** Swing the cafe doors open when someone (the walker at map p) is within 3 m. */
    doorsNear(p, dt) {
      const near = p && Math.hypot(p[0] - sign.x, p[1] - sign.y) < 3;
      for (const d of doors) {
        const target = d.userData.base + (near ? d.userData.open : 0);
        d.rotation.y += (target - d.rotation.y) * Math.min(1, dt * 4);
      }
    },
    pickables,
    /** Make a flat ground-layer material skip the sunken area's pixels. */
    holeIn(m) {
      m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc;
      m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
    },
    /** day: 0 night .. 1 day. Lights glass, signs and lamps; runs the screen and the market. */
    update(day, now = Date.now()) {
      shopMat.emissiveIntensity = (1 - day) * 1.1 + 0.08;
      for (const m of glowMats) m.emissiveIntensity = (1 - day) * 0.9 + 0.05;
      for (const m of signMats) m.emissiveIntensity = 0.15 + (1 - day) * 0.9;
      lampHeads.emissiveIntensity = (1 - day) * 3;
      drawScreen(now);
      const uk = new Date(new Date(now).toLocaleString('en-US', { timeZone: 'Europe/London' }));
      market.visible = forceMarket ?? (uk.getDay() === 3 && termTime(uk) && uk.getHours() >= 10 && uk.getHours() < 16);
    },
    /** Force the market on (true) or off (false); null goes back to the timetable. */
    set market(v) { forceMarket = v; }
  };
}
