/**
 * Walk-in rooms for the Warwick Explorer game: shops, your bedroom and lecture theatres.
 *
 * Each room is its own small scene, drawn instead of the campus while you are in it, so
 * it adds nothing to the cost of drawing campus. The layouts are invented for the game:
 * no floor plans are published. Bedrooms use the bed type, bathroom type and floor area
 * that Warwick publishes for each hall.
 *
 * Room coordinates: metres, x to the right and z towards you as you look from the door
 * into the room. The way out is always in the middle of the wall at z = +depth / 2.
 */
import * as THREE from 'three';

const EYE = 1.65, BODY = 0.28;          // eye height and body radius in metres
const WALK = 2.6;                       // walking speed in metres per second
const HAIR = [0x2b1d14, 0x5b3a22, 0xb98a4e, 0x1a1a1a, 0x8c4a2f];
const SKIN = [0xf0c8a8, 0xc98f68, 0x8d5a3b, 0xe3b08a, 0x5f3b27];
const COAT = [0x2f6fd6, 0xb23a48, 0x2f8a5b, 0xe0a030, 0x5a4fcf, 0x3a3d40];

/** Paint a canvas and wrap it in a texture. */
function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const css = hex => '#' + new THREE.Color(hex).getHexString();

/** Floor boards in a base colour, one texture per 2 m. */
function boards(hex) {
  const t = paint(256, 256, (c, W, H) => {
    c.fillStyle = css(hex); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${0.03 + (i * 37 % 5) * 0.012})`;
      c.fillRect(0, i * 32, W, 32);
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, i * 32, W, 1.5); c.fillRect((i * 97) % W, i * 32, 1.5, 32);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createInterior(renderer) {
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.05, 60);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  let scene = null, W = 8, D = 8, solids = [], spots = [], people = [], movers = [], group = null;
  const me = { x: 0, z: 0, yaw: 0, pitch: 0 };

  // ---- building blocks -------------------------------------------------------
  const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  /** Add a box centred at (x, z) standing on height y. solid: people cannot walk through it. */
  function box(w, h, d, color, x, y, z, { solid = false, parent = scene, glow = 0, map = null } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, { map, ...(glow ? { emissive: color, emissiveIntensity: glow } : {}) }));
    m.position.set(x, y + h / 2, z); parent.add(m);
    if (solid) solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
    return m;
  }
  /** Add an upright cylinder standing on height y. */
  function tube(r0, r1, h, color, x, y, z, { parent = scene, sides = 14, glow = 0 } = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, sides), mat(color, glow ? { emissive: color, emissiveIntensity: glow } : {}));
    m.position.set(x, y + h / 2, z); parent.add(m); return m;
  }
  function ball(r, color, x, y, z, { parent = scene, sx = 1, sy = 1, sz = 1, glow = 0 } = {}) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, glow ? { emissive: color, emissiveIntensity: glow } : {}));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); parent.add(m); return m;
  }
  /** A flat picture or sign facing +z, turned by yaw. */
  function panel(w, h, tex, x, y, z, yaw = 0, parent = scene) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(x, y, z); m.rotation.y = yaw; parent.add(m); return m;
  }
  /** A simple person facing +z. */
  function person(x, z, yaw, i, { apron = null, sit = false } = {}) {
    const g = new THREE.Group(), coat = COAT[i % COAT.length], drop = sit ? -0.42 : 0;
    if (!sit) for (const s of [-0.1, 0.1]) box(0.14, 0.82, 0.16, 0x2b2f3a, s, 0, 0, { parent: g });
    else box(0.36, 0.16, 0.5, 0x2b2f3a, 0, 0.44, 0.18, { parent: g });
    const body = tube(0.17, 0.23, 0.62, coat, 0, 0.8 + drop, 0, { parent: g }); body.scale.z = 0.7;
    if (apron !== null) box(0.36, 0.7, 0.03, apron, 0, 0.62, 0.17, { parent: g });
    for (const s of [-1, 1]) { const a = tube(0.05, 0.055, 0.56, coat, s * 0.25, 0.84 + drop, 0.03, { parent: g }); a.rotation.z = s * 0.12; }
    ball(0.13, SKIN[i % SKIN.length], 0, 1.58 + drop, 0, { parent: g, sy: 1.15 });
    ball(0.14, HAIR[i % HAIR.length], 0, 1.64 + drop, -0.03, { parent: g });
    for (const s of [-0.045, 0.045]) ball(0.014, 0x111111, s, 1.59 + drop, 0.125, { parent: g });
    g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
    g.userData = { base: 0, phase: i * 1.7 };
    people.push(g);
    return g;
  }

  /** Empty room shell with a door in the near wall. */
  function shell(w, d, h, wall, floor, light) {
    scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7ee);
    W = w; D = d; solids = []; spots = []; people = []; movers = []; group = null;
    scene.add(new THREE.HemisphereLight(light, 0x857c72, 2.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 6, 4); scene.add(key);
    const ft = boards(floor); ft.repeat.set(w / 2, d / 2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0xffffff, { map: ft })); f.rotation.x = -Math.PI / 2; scene.add(f);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0xf6f4ef, { emissive: 0xf6f4ef, emissiveIntensity: 0.25 })); c.rotation.x = Math.PI / 2; c.position.y = h; scene.add(c);
    const wm = mat(wall);
    const side = (len, x, z, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wm); m.position.set(x, h / 2, z); m.rotation.y = yaw; scene.add(m); };
    side(w, 0, -d / 2, 0); side(w, 0, d / 2, Math.PI); side(d, -w / 2, 0, Math.PI / 2); side(d, w / 2, 0, -Math.PI / 2);
    for (const [len, x, z, r] of [[w, 0, -d / 2 + 0.02, 0], [d, -w / 2 + 0.02, 0, Math.PI / 2], [d, w / 2 - 0.02, 0, Math.PI / 2]]) box(len, 0.1, 0.03, 0xffffff, x, 0, z).rotation.y = r;
    // the way out
    box(1.15, 2.2, 0.06, 0x4a4f55, 0, 0, d / 2 - 0.03); box(0.98, 2.05, 0.08, 0x9fc3d6, 0, 0.05, d / 2 - 0.04);
    box(0.5, 0.2, 0.05, 0x1f8a4c, 0, 2.3, d / 2 - 0.04, { glow: 0.7 });
    spots.push({ id: 'door', x: 0, z: d / 2, r: 0.85 });
    me.x = 0; me.z = d / 2 - 1.5; me.yaw = Math.PI; me.pitch = -0.04;       // just inside, facing the room
  }

  // ---- shops -----------------------------------------------------------------
  /** items: [{ name, icon, price }] for the menu board. */
  function shop({ name, theme: T, items }) {
    shell(9, 9.5, 3.2, T.wall, T.floor, T.light);
    const back = -D / 2;
    box(W, 0.9, 0.05, T.accent, 0, 2.3, back + 0.03);
    panel(3.6, 0.8, paint(720, 160, (c, w, h) => { c.fillStyle = '#fff'; c.font = '800 92px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2, w - 30); }), 0, 2.76, back + 0.07);
    // menu boards behind the counter
    const half = Math.ceil(items.length / 2);
    [items.slice(0, half), items.slice(half)].forEach((list, k) => {
      if (!list.length) return;
      panel(2.4, 1.1, paint(720, 330, (c, w, h) => {
        c.fillStyle = '#1d1b1b'; c.fillRect(0, 0, w, h); c.font = '600 34px Figtree, sans-serif'; c.textBaseline = 'middle';
        list.forEach((it, i) => { const y = 36 + i * 62; c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(it.name, 24, y); c.textAlign = 'right'; c.fillStyle = '#ffd35c'; c.fillText(it.price + ' coins', w - 24, y); });
      }), k ? 1.9 : -1.9, 1.72, back + 0.07);
    });
    // counter with a glass cake case, till and coffee machine
    box(5.6, 1.02, 0.7, T.counter, -0.4, 0, back + 1.75, { solid: true });
    box(5.7, 0.05, 0.8, 0xe9e2d6, -0.4, 1.02, back + 1.75);
    box(5.6, 0.12, 0.02, T.accent, -0.4, 0.5, back + 2.11);
    box(0.34, 0.26, 0.3, 0x22262b, 0.4, 1.07, back + 1.7); box(0.3, 0.2, 0.02, 0x7fd0ff, 0.4, 1.12, back + 1.54, { glow: 0.5 });
    box(0.9, 0.5, 0.5, 0xb9bec4, 1.6, 1.07, back + 1.7); box(0.7, 0.12, 0.05, 0x22262b, 1.6, 1.32, back + 1.97);
    const glass = box(1.8, 0.45, 0.55, 0xcfe6ee, -2.1, 1.07, back + 1.75); glass.material.transparent = true; glass.material.opacity = 0.35;
    for (let i = 0; i < 12; i++) ball(0.075, [0xc98a3c, 0x7a4a26, 0xe3b04f][i % 3], -2.8 + (i % 6) * 0.28, 1.13, back + 1.62 + Math.floor(i / 6) * 0.24, { sy: 0.6 });
    solids.push([-W / 2, 2.4, back, back + 2.1]);                      // staff side of the counter
    person(0.4, back + 1.05, 0, 1, { apron: T.accent }); person(1.7, back + 1.0, 0.4, 2, { apron: T.accent });
    spots.push({ id: 'counter', x: 0.4, z: back + 2.75, r: 1.35 });
    if (T.fridge) {
      // open chiller of sandwiches and drinks along the right wall
      box(0.7, 2.1, 3, 0xe8ecee, W / 2 - 0.35, 0, 0.2, { solid: true });
      for (let s = 0; s < 4; s++) {
        box(0.5, 0.03, 2.8, 0xb7c0c6, W / 2 - 0.62, 0.4 + s * 0.42, 0.2);
        for (let i = 0; i < 9; i++) box(0.16, 0.2, 0.22, [0xc9a15a, 0x5a9b52, 0xd96b4a, 0x4a86c5, 0xe8d9b0][(i + s * 2) % 5], W / 2 - 0.75, 0.43 + s * 0.42, -1.05 + i * 0.31);
      }
    }
    if (T.aisles) for (let a = 0; a < T.aisles; a++) {
      const x = -3.2 + a * 1.9;
      box(0.6, 1.5, 3.4, 0xdfe3e6, x, 0, 0.9, { solid: true });
      for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) for (const e of [-1, 1])
        box(0.08, 0.26, 0.28, [0xd94f4f, 0xf2c14e, 0x4a9d6e, 0x3a7bc8, 0x9b59b6, 0xf08a4b][(i * 2 + s + a) % 6], x + e * 0.33, 0.15 + s * 0.46, -0.6 + i * 0.37);
    }
    // tables, some with people sitting at them
    const TABLES = [[-3.2, 0.4], [-3.2, 2.7], [-1.3, 1.6], [2, 3.1], [1.9, 0.9], [-1.3, -0.3]].slice(0, T.tables || 0);
    TABLES.forEach(([x, z], i) => {
      tube(0.4, 0.4, 0.04, 0xa9794c, x, 0.72, z); tube(0.04, 0.05, 0.72, 0x2a2a2a, x, 0, z);
      solids.push([x - 0.4, x + 0.4, z - 0.4, z + 0.4]);
      for (const s of [-1, 1]) { box(0.38, 0.05, 0.38, 0x6d4a31, x + s * 0.72, 0.44, z); tube(0.03, 0.03, 0.44, 0x2a2a2a, x + s * 0.72, 0, z); box(0.04, 0.42, 0.38, 0x6d4a31, x + s * 0.92, 0.48, z); }
      if (i % 2 === 0) person(x - 0.72, z, Math.PI / 2, i + 2, { sit: true });
      if (i % 3 === 0) person(x + 0.72, z, -Math.PI / 2, i + 4, { sit: true });
      tube(0.04, 0.03, 0.1, 0xffffff, x + 0.1, 0.76, z + 0.08);
    });
    for (const x of [-2.6, 0, 2.6]) { tube(0.01, 0.01, 0.7, 0x222222, x, 2.5, 0.8); ball(0.13, 0xffe0a8, x, 2.45, 0.8, { glow: 0.9 }); }
    // shop window looking out on the near wall
    for (const s of [-1, 1]) box(2.6, 1.7, 0.03, 0xbfe0ee, s * 2.6, 0.8, D / 2 - 0.02, { glow: 0.35 });
  }

  /** People queueing in front of the counter while you work a shift. Returns their group list. */
  function setQueue(n) {
    if (group) { scene.remove(group); people = people.filter(p => p.parent !== group); }
    group = new THREE.Group(); scene.add(group);
    for (let i = 0; i < n; i++) { const p = person(0.4, -D / 2 + 2.6 + i * 0.85, Math.PI, i + 3 + Math.floor(Math.random() * 20)); group.add(p); }
  }
  /** Stand behind the till (true) for a shift, or back in front of it (false). */
  function behindCounter(on) {
    if (on) { me.x = 0.4; me.z = -D / 2 + 1.05; me.yaw = 0; me.pitch = 0; people.forEach(p => { if (p.position.z < -D / 2 + 1.5 && Math.abs(p.position.x - 0.4) < 0.1) p.visible = false; }); }
    else { me.x = 0.4; me.z = -D / 2 + 2.9; me.yaw = Math.PI; people.forEach(p => { p.visible = true; }); setQueue(0); }
    me.locked = on;
  }

  // ---- bedrooms --------------------------------------------------------------
  /** Draw each piece of furniture you can buy. w and d are the room's half sizes. */
  const DRAW = {
    rug: (w, d) => { const t = paint(256, 256, (c, W2, H) => { ['#b23a48', '#e8c07d', '#2f6f73', '#e8c07d', '#b23a48'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 14, i * 14, W2 - i * 28, H - i * 28); }); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), mat(0xffffff, { map: t })); m.rotation.x = -Math.PI / 2; m.position.set(0.1, 0.012, 0.2); scene.add(m); },
    plant: (w, d) => { tube(0.15, 0.11, 0.26, 0xc4683c, w - 0.25, 0, d - 0.35); for (let i = 0; i < 9; i++) { const l = ball(0.13, 0x3c8a4a, w - 0.25 + Math.cos(i * 2.4) * 0.13, 0.42 + i * 0.05, d - 0.35 + Math.sin(i * 2.4) * 0.13, { sx: 0.5, sy: 1.5, sz: 0.5 }); l.rotation.z = Math.cos(i * 2.4) * 0.6; } },
    poster: (w, d) => panel(0.6, 0.84, paint(300, 420, (c, W2, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a4fcf'); g.addColorStop(1, '#f08a4b'); c.fillStyle = g; c.fillRect(0, 0, W2, H); c.fillStyle = '#fff'; c.beginPath(); c.arc(220, 100, 40, 0, 7); c.fill(); c.fillStyle = '#2b2350'; c.fillRect(30, 250, 60, 110); c.fillRect(95, 210, 80, 150); c.fillRect(180, 270, 90, 90); c.fillStyle = '#fff'; c.font = '800 40px sans-serif'; c.textAlign = 'center'; c.fillText('CAMPUS', W2 / 2, 400); }), -w + 0.02, 1.75, 0.35, Math.PI / 2),
    fairy: (w, d) => { for (let i = 0; i < 26; i++) { const t = i / 25; ball(0.025, [0xffd35c, 0xff8a5c, 0x8ad8ff, 0xff9ad5][i % 4], -w + t * w * 2, 2.3 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.18, -d + 0.06, { glow: 1 }); } },
    lamp: (w, d) => { tube(0.14, 0.14, 0.03, 0x2a2a2a, -w + 0.25, 0, d - 0.35); tube(0.015, 0.015, 1.4, 0x2a2a2a, -w + 0.25, 0, d - 0.35); tube(0.1, 0.18, 0.24, 0xffe2a8, -w + 0.25, 1.35, d - 0.35, { glow: 0.9 }); },
    beanbag: (w, d) => { ball(0.4, 0x2f8a8f, w - 0.55, 0.24, d - 0.95, { sy: 0.65 }); ball(0.28, 0x2f8a8f, w - 0.45, 0.45, d - 0.85, { sy: 0.75 }); },
    monitor: (w, d, desk) => { box(0.05, 0.34, 0.56, 0x16181b, w - 0.18, 0.92, desk + 0.5); box(0.01, 0.29, 0.5, 0x8fd3a8, w - 0.21, 0.945, desk + 0.5, { glow: 0.6 }); box(0.12, 0.17, 0.05, 0x16181b, w - 0.15, 0.76, desk + 0.5); },
    guitar: (w, d) => { const g = new THREE.Group(); ball(0.19, 0xb5651d, 0, 0.25, 0, { parent: g, sz: 0.28 }); ball(0.14, 0xb5651d, 0, 0.5, 0, { parent: g, sz: 0.32 }); box(0.05, 0.62, 0.03, 0x3b2417, 0, 0.55, 0.02, { parent: g }); tube(0.05, 0.05, 0.01, 0x1a1a1a, 0, 0.36, 0.055, { parent: g }).rotation.x = Math.PI / 2; g.position.set(-w + 0.9, 0.02, d - 0.18); g.rotation.x = 0.12; g.rotation.y = Math.PI; scene.add(g); },
    fridge: (w, d) => { box(0.48, 0.75, 0.48, 0xf2f2f2, w - 0.27, 0, d - 1.65, { solid: true }); box(0.02, 0.25, 0.03, 0x9aa0a6, w - 0.52, 0.4, d - 1.48); },
    board: (w, d) => { box(0.72, 0.18, 0.07, 0xc98a3c, 0.0, 2.3, d - 0.1); for (const x of [-0.24, -0.08, 0.08, 0.24]) box(0.1, 0.05, 0.02, 0x5b3a22, x, 2.34, d - 0.145); },
    goose: (w, d) => { const g = new THREE.Group(); ball(0.24, 0xffffff, 0, 0.24, 0, { parent: g, sz: 1.35 }); tube(0.05, 0.075, 0.36, 0xffffff, 0, 0.32, 0.24, { parent: g }); ball(0.09, 0xffffff, 0, 0.72, 0.25, { parent: g }); const b = tube(0, 0.04, 0.13, 0xf39c12, 0, 0.65, 0.38, { parent: g }); b.rotation.x = Math.PI / 2; for (const s of [-0.05, 0.05]) ball(0.014, 0x111111, s, 0.75, 0.32, { parent: g }); g.position.set(-w + 0.55, 0.52, -d + 1.55); g.rotation.y = 0.9; scene.add(g); }
  };
  let desk = 0;
  /** hall: a HALLS entry; owned: ids from FURNITURE; mine: false for someone else's hall. */
  function room({ hall, owned }) {
    const area = Math.max(9.5, hall.size), w = Math.max(2.7, Math.sqrt(area * 0.72)), d = Math.max(3.6, area / w);
    shell(w, d, 2.55, 0xf4f1ea, 0x8f8579, 0xfff4e2);
    const hw = w / 2, hd = d / 2, bw = hall.bed === 'single' ? 0.9 : 1.2;
    box(0.02, 2.55, d, hall.colour, -hw + 0.012, 0, 0).scale.y = 0.32;                      // painted band in the hall's colour
    // window with a view of trees, and curtains
    panel(1.5, 1.15, paint(300, 230, (c, W2, H) => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fc3ea'); g.addColorStop(1, '#e8f2f7'); c.fillStyle = g; c.fillRect(0, 0, W2, H);
      for (let i = 0; i < 12; i++) { c.fillStyle = `hsl(${95 + i * 4},35%,${28 + i}%)`; c.beginPath(); c.arc(i * 28, 205 - (i * 53 % 40), 36, 0, 7); c.fill(); }
      c.fillStyle = '#7fa35c'; c.fillRect(0, 205, W2, 30); c.strokeStyle = '#fff'; c.lineWidth = 9; c.strokeRect(4, 4, W2 - 8, H - 8); c.fillStyle = '#fff'; c.fillRect(W2 / 2 - 4, 0, 8, H);
    }), 0.1, 1.55, -hd + 0.02);
    for (const s of [-1, 1]) box(0.22, 1.5, 0.07, hall.colour, 0.1 + s * 0.85, 0.8, -hd + 0.06);
    // bed along the left wall
    const bx = -hw + bw / 2 + 0.05, bz = -hd + 1.05;
    box(bw, 0.3, 1.95, 0xb98a5a, bx, 0.05, bz, { solid: true }); box(bw - 0.04, 0.18, 1.9, 0xffffff, bx, 0.35, bz);
    box(bw, 0.1, 1.3, hall.colour, bx, 0.46, bz + 0.32); box(bw * 0.62, 0.12, 0.34, 0xf7f7f7, bx, 0.52, bz - 0.7); box(bw, 0.8, 0.05, 0xa97a4a, bx, 0, -hd + 0.05);
    spots.push({ id: 'bed', x: bx + 0.3, z: bz + 0.3, r: 1.05 });
    // desk with a laptop on the right wall
    desk = -hd + 0.95;
    box(0.62, 0.05, 1.5, 0xc79a63, hw - 0.33, 0.7, desk, { solid: true }); for (const s of [-0.7, 0.7]) box(0.55, 0.7, 0.04, 0xb98a5a, hw - 0.33, 0, desk + s);
    box(0.24, 0.02, 0.34, 0x9aa0a6, hw - 0.4, 0.75, desk - 0.15); const lid = box(0.015, 0.23, 0.34, 0x5b6b7a, hw - 0.27, 0.77, desk - 0.15, { glow: 0.5 }); lid.rotation.z = -0.25;
    tube(0.2, 0.2, 0.06, 0x2a2d31, hw - 0.92, 0.44, desk); tube(0.03, 0.03, 0.44, 0x2a2d31, hw - 0.92, 0, desk); box(0.05, 0.4, 0.36, 0x2a2d31, hw - 1.12, 0.55, desk);
    box(0.22, 0.03, 1.3, 0xc79a63, hw - 0.12, 1.55, desk);
    for (let i = 0; i < 9; i++) box(0.16, 0.2 + (i * 7 % 4) * 0.02, 0.045, [0xb23a48, 0x2f6fd6, 0xe0a030, 0x2f8a5b, 0x5a4fcf][i % 5], hw - 0.12, 1.58, desk - 0.5 + i * 0.052);
    spots.push({ id: 'desk', x: hw - 0.95, z: desk, r: 0.85 });
    // wardrobe, and a wash basin or an en suite door
    box(0.6, 2.05, 0.9, 0xb98a5a, -hw + 0.32, 0, hd - 1.15, { solid: true }); box(0.02, 0.2, 0.02, 0x333333, -hw + 0.64, 1, hd - 1.12);
    if (hall.bath === 'ensuite') { box(0.05, 2.05, 0.8, 0xdfe6ea, hw - 0.03, 0, hd - 0.62); ball(0.03, 0x777777, hw - 0.08, 1, hd - 0.32); }
    else { box(0.34, 0.14, 0.48, 0xffffff, hw - 0.17, 0.78, hd - 0.6); tube(0.03, 0.03, 0.78, 0xffffff, hw - 0.12, 0, hd - 0.6); box(0.02, 0.6, 0.45, 0xbfd9e6, hw - 0.02, 1.25, hd - 0.6, { glow: 0.2 }); }
    ball(0.16, 0xfff3d6, 0, 2.5, 0.1, { sy: 0.4, glow: 0.9 });
    for (const id of owned) DRAW[id]?.(hw, hd, desk);
  }

  // ---- lecture theatres ------------------------------------------------------
  let board = null;
  function lecture({ title }) {
    shell(13, 13, 5, 0xe9e4da, 0x6c6257, 0xffffff);
    box(8.4, 3.2, 0.1, 0x22262b, 0, 1.4, -D / 2 + 0.06);
    board = panel(8.1, 2.95, null, 0, 3, -D / 2 + 0.13);
    setBoard(title, 'Take a seat, then press Start');
    box(1.5, 1.05, 0.6, 0xa9794c, -3.4, 0, -D / 2 + 1.6, { solid: true }); person(-3.4, -D / 2 + 1.05, 0, 5);
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) {
      const z = -1.6 + r * 1.35, x = s * 3.4;
      box(4.8, 0.05, 0.42, 0xb98a5a, x, 0.74, z, { solid: true }); box(4.8, 0.72, 0.04, 0x8a6642, x, 0, z - 0.2);
      for (let k = 0; k < 6; k++) { box(0.44, 0.05, 0.4, 0x3a4a6b, x - 2 + k * 0.8, 0.43, z + 0.52); if ((r * 7 + k * 3 + (s > 0 ? 1 : 0)) % 4 === 0) person(x - 2 + k * 0.8, z + 0.5, Math.PI, r + k, { sit: true }); }
    }
    for (const x of [-4, 0, 4]) for (const z of [-3, 1.5]) box(2.2, 0.05, 0.3, 0xffffff, x, 4.9, z, { glow: 0.9 });
  }
  /** Write on the lecture screen. */
  function setBoard(big, small = '') {
    if (!board) return;
    board.material.map?.dispose();
    board.material.map = paint(1024, 373, (c, w, h) => {
      c.fillStyle = '#10243f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center';
      c.font = '800 52px Figtree, sans-serif';
      const lines = []; let cur = '';
      for (const word of big.split(' ')) { if (c.measureText(cur + ' ' + word).width > w - 80) { lines.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
      lines.push(cur);
      lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 - (lines.length - 1) * 32 + i * 64 - (small ? 12 : -14)));
      c.font = '400 32px Figtree, sans-serif'; c.fillStyle = '#ffd35c'; c.fillText(small, w / 2, h - 34);
    });
    board.material.needsUpdate = true;
  }

  // ---- moving about ----------------------------------------------------------
  const free = (x, z) => Math.abs(x) < W / 2 - BODY && Math.abs(z) < D / 2 - BODY &&
    !solids.some(([x0, x1, z0, z1]) => x > x0 - BODY && x < x1 + BODY && z > z0 - BODY && z < z1 + BODY);
  let t = 0;
  const BUILD = { shop, room, lecture };
  const api = {
    active: false, spec: null, look: me,
    enter(spec) {
      api.leave(); api.spec = spec; api.active = true; board = null; me.locked = false;
      BUILD[spec.type](spec);
    },
    /** Rebuild the current room, keeping your place in it (after buying furniture). */
    refresh(spec) {
      const keep = { ...me }; api.spec = spec; api.free(); BUILD[spec.type](spec); Object.assign(me, keep);
    },
    /** Release the room's graphics memory. */
    free() {
      scene?.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    },
    leave() { if (scene) api.free(); scene = null; api.active = false; api.spec = null; },
    /**
     * Move the camera. input: { f, s } forward and sideways from -1 to 1, turn in radians, run.
     * Returns the id of the spot you are standing at ('door', 'counter', 'bed', 'desk') or null.
     */
    update(dt, { f, s, turn, run }) {
      t += dt;
      me.yaw += turn;
      // yaw 0 looks along +z; right is then -x
      const v = WALK * (run ? 1.7 : 1) * dt, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw);
      if (!me.locked) {
        const dx = (sn * f - cs * s) * v, dz = (cs * f + sn * s) * v;
        if (free(me.x + dx, me.z)) me.x += dx;
        if (free(me.x, me.z + dz)) me.z += dz;
      }
      const bob = !me.locked && Math.hypot(f, s) > 0.1 ? Math.sin(t * 9) * 0.02 : 0, cp = Math.cos(me.pitch);
      camera.position.set(me.x, EYE + bob, me.z);
      camera.lookAt(me.x + sn * cp, EYE + bob + Math.sin(me.pitch), me.z + cs * cp);
      for (const p of people) p.position.y = Math.sin(t * 1.6 + p.userData.phase) * 0.008;   // breathing
      // the nearest spot in reach, measured against each spot's own radius
      let best = null, bestK = 1;
      for (const o of spots) { const k = Math.hypot(me.x - o.x, me.z - o.z) / o.r; if (k < bestK) { best = o.id; bestK = k; } }
      return best;
    },
    render() { renderer.render(scene, camera); },
    setQueue, behindCounter, setBoard, camera
  };
  return api;
}
