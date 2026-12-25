/**
 * The Warwick Explorer game: be a student for a while.
 *
 * You pick a hall, collect coins on the footpaths, eat, go to lectures, work shifts,
 * deliver parcels, visit every hall and finally graduate. Everything here is
 * single-player and saved in this browser only (localStorage 'wx-game').
 *
 * createGame(ctx) returns the few hooks app.js calls: update, key, drawMap and so on.
 * Halls, shops, questions and quests live in game-data.js; walk-in rooms in interior.js.
 *
 * Coordinates are map metres (x east, y north); in the 3D world z = -y.
 */
import * as THREE from 'three';
import { createInterior } from './interior.js';
import { HALLS, FOOD, GAME_SHOPS, FURNITURE, LECTURES, EGGS, LEVELS, QUESTS, STUDENTS, PUZZLES } from './game-data.js';

const SAVE = 'wx-game';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = list => list[Math.floor(Math.random() * list.length)];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** Fisher-Yates shuffle of a copy, so every order is equally likely. */
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Repeatable pseudo-random number in [0, 1) from an integer, so coins sit in the same places each visit. */
const hash = n => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

const fresh = () => ({
  v: 1, hall: null, coins: 20, xp: 0, energy: 100, bag: {}, owned: [], stamps: [], eggs: [], quest: 0, qid: '', friends: {}, favour: null, mute: false, day: '',
  stats: { home: 0, pret: 0, coins: 0, lectures: 0, bestShift: 0, deliveries: 0, fed: 0, climbs: 0, grad: 0, sprint: 0, favours: 0 }
});

export function createGame(ctx) {
  const { scene, renderer, walker, keys, stick, buildings, index, piazza, hAt, insideBuilding, freeSpotNear, setMode, getMode, enterClimbing, mobile } = ctx;
  const room = createInterior(renderer);
  let s = fresh(), playing = false, modal = null, here = null, armed = true;

  // ---------------------------------------------------------------- saving
  /** Read the save, keeping defaults for anything missing or of the wrong kind. */
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (!d || d.v !== 1 || !HALLS.some(h => h.id === d.hall)) return false;
      const base = fresh();
      s = { ...base, ...d, stats: { ...base.stats, ...d.stats } };
      // Quests are found by id, so adding one to the list never moves a saved game. The first
      // version stored only a position in this order:
      const FIRST = ['movein', 'breakfast', 'coins', 'lecture', 'shift', 'room', 'deliver', 'halls5', 'geese', 'climb', 'eggs3', 'halls14', 'xp', 'grad', 'end'];
      const id = d.qid || FIRST[d.quest | 0], at = QUESTS.findIndex(q => q.id === id);
      s.quest = at < 0 ? (id === 'end' ? QUESTS.length : 0) : at;
      if (s.favour && (s.favour.type === 'race' || !STUDENTS.some(p => p.id === s.favour.from))) s.favour = null;   // a race cannot be paused
      return true;
    } catch (e) { return false; }
  }
  const save = () => { s.qid = QUESTS[s.quest]?.id || 'end'; try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch (e) { /* storage may be blocked */ } };

  // ---------------------------------------------------------------- sound: short synthesised notes
  let audio = null;
  /** Play notes [frequency Hz, start s, length s] with one waveform. */
  function play(notes, type = 'sine', vol = 0.08) {
    if (s.mute) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      for (const [f, at, len] of notes) {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
        o.type = type; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
      }
    } catch (e) { /* no sound is fine */ }
  }
  const SOUND = {
    coin: () => play([[988, 0, 0.08], [1319, 0.07, 0.22]]), buy: () => play([[660, 0, 0.1], [880, 0.09, 0.16]], 'triangle'),
    good: () => play([[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.3]], 'triangle'), bad: () => play([[220, 0, 0.2], [165, 0.14, 0.3]], 'triangle'),
    honk: () => play([[330, 0, 0.16], [262, 0.13, 0.25]], 'sawtooth', 0.05), big: () => play([[523, 0, 0.18], [659, 0.15, 0.18], [784, 0.3, 0.18], [1047, 0.45, 0.6]], 'triangle')
  };

  // ---------------------------------------------------------------- small messages
  function toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = 'gToast panel ' + kind; el.textContent = text;
    $('gToasts').append(el);
    while ($('gToasts').children.length > 3) $('gToasts').firstChild.remove();
    setTimeout(() => el.remove(), 3600);
  }

  // ---------------------------------------------------------------- rewards
  const levelOf = xp => { let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++; return i; };
  function earn(coins, xp = 0) {
    const before = levelOf(s.xp);
    s.coins += coins; s.xp += xp;
    const after = levelOf(s.xp);
    if (after > before) { s.coins += 10 * after; SOUND.big(); toast(`Level up: ${LEVELS[after][1]}. Bonus of ${10 * after} coins.`, 'win'); }
    save();
  }
  /** Finish the current quest if its condition holds; loops, as one action can finish several. */
  function checkQuests() {
    while (s.quest < QUESTS.length && QUESTS[s.quest].done(s)) {
      const q = QUESTS[s.quest++];
      SOUND.good();
      toast(`Quest done: ${q.title}. +${q.coins} coins${q.xp ? `, +${q.xp} XP` : ''}`, 'win');
      earn(q.coins, q.xp);
    }
  }

  // ---------------------------------------------------------------- doors
  /** Shortest distance from (x, y) to segment ab. */
  function segDist(x, y, [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  }
  const walkable = ctx.roads.filter(([, k]) => ['foot', 'service', 'road', 'cycle'].includes(k)).map(([p]) => p);
  /**
   * Pick a front door: the point on a building's walls that is nearest to a mapped path
   * and has clear ground in front of it. Real entrances are not in the map data.
   */
  function findDoor(b) {
    const near = walkable.filter(p => p.some(([x, y]) => Math.hypot(x - b.cx, y - b.cy) < b.r + 90));
    let area = 0; for (let i = 0, j = b.ring.length - 1; i < b.ring.length; j = i++) area += b.ring[j][0] * b.ring[i][1] - b.ring[i][0] * b.ring[j][1];
    let best = null;
    b.ring.forEach((a, i) => {
      const c = b.ring[(i + 1) % b.ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 3.6) return;
      const sg = area > 0 ? 1 : -1, nx = (c[1] - a[1]) / L * sg, ny = -(c[0] - a[0]) / L * sg;
      for (const t of L > 12 ? [0.25, 0.5, 0.75] : [0.5]) {
        const x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t;
        if ([1.2, 3, 5].some(d => insideBuilding(x + nx * d, y + ny * d, 0.6))) continue;
        let d = 60;
        for (const p of near) for (let k = 0; k + 1 < p.length; k++) d = Math.min(d, segDist(x + nx * 2, y + ny * 2, p[k], p[k + 1]));
        if (!best || d < best.d) best = { d, x, y, nx, ny };
      }
    });
    return best;
  }
  const named = n => buildings.filter(b => b.name === n).sort((a, b) => b.area - a.area)[0];
  const doors = [];      // { id, kind, name, colour, x, y (on the wall), nx, ny, ref }
  function addDoor(kind, id, name, colour, b, ref = null) {
    const d = b && findDoor(b);
    if (d) doors.push({ kind, id, name, colour, ref, ...d });
  }
  for (const h of HALLS) addDoor('hall', h.id, h.name, h.colour, named(h.door), h);
  for (const l of LECTURES) addDoor('lecture', l.id, l.building, '#3a3f8f', named(l.building), l);
  addDoor('library', 'library', 'Library', '#0b5c7a', named('Warwick University Library'));
  addDoor('climb', 'climb', 'Sports and Wellness Hub', '#d35400', named('Sports and Wellness Hub'));
  addDoor('grad', 'grad', 'Warwick Arts Centre', '#6a1b9a', named('Warwick Arts Centre'));
  // shops: under their own signs, which piazza.js has already put on the right wall
  for (const shop of GAME_SHOPS) {
    const sign = piazza?.pickables.find(m => m.userData.item?.name === shop.sign);
    if (!sign) continue;
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(sign.quaternion);
    doors.push({ kind: 'shop', id: shop.id, name: shop.name, colour: '#' + new THREE.Color(shop.theme?.accent ?? 0x2c6e66).getHexString(), ref: shop, x: sign.position.x, y: -sign.position.z, nx: n.x, ny: -n.z });
  }
  const doorOf = (kind, id) => doors.find(d => d.kind === kind && d.id === id);
  /** Standing point in front of a door, d metres out from the wall. */
  const front = (d, out = 0.8) => [d.x + d.nx * out, d.y + d.ny * out];
  for (const d of doors) d.h = hAt(...front(d, 1.5));

  /** Draw the doors as four instanced meshes, plus one name sign each. */
  (function buildDoors() {
    const list = doors.filter(d => d.kind !== 'shop' || ['pret', 'coop', 'nero', 'benugo'].includes(d.id));   // Curiositea and Jidong have doors already
    const part = (geo, mat, use = list) => { const m = new THREE.InstancedMesh(geo, mat, use.length); m.userData.use = use; scene.add(m); return m; };
    const at = (w, h, dp, y, z) => { const g = new THREE.BoxGeometry(w, h, dp); g.translate(0, y + h / 2, z); return g; };
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
    const roofed = list.filter(d => d.kind !== 'shop');
    const meshes = [
      part(at(2.1, 2.5, 0.16, 0, 0.06), std(0x2b2e33)),
      part(at(1.8, 2.3, 0.2, 0.05, 0.07), std(0x9cc4d8, { roughness: 0.1, emissive: 0xffd9a0, emissiveIntensity: 0.25 })),
      part(at(0.05, 2.3, 0.24, 0.05, 0.07), std(0x2b2e33)),
      part(at(1.8, 0.03, 1.1, 0.13, 0.75), std(0x3b3b3b, { roughness: 1 })),
      part(at(2.9, 0.14, 1.3, 2.62, 0.6), std(0xffffff), roofed)
    ];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const m of meshes) {
      m.userData.use.forEach((d, i) => {
        m.setMatrixAt(i, m4.compose(new THREE.Vector3(d.x, d.h, -d.y), q.setFromAxisAngle(up, Math.atan2(d.nx, -d.ny)), one));
        if (m === meshes[4]) m.setColorAt(i, new THREE.Color(d.colour));
      });
      m.computeBoundingSphere();
    }
    for (const d of roofed) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 112;
      const g = c.getContext('2d');
      g.fillStyle = d.colour; g.fillRect(0, 0, 512, 112); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 58px Figtree, sans-serif'; g.fillText(d.name, 256, 60, 480);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.74), std(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.4 }));
      m.position.set(d.x + d.nx * 1.27, d.h + 3.14, -(d.y + d.ny * 1.27)); m.rotation.y = Math.atan2(d.nx, -d.ny);
      scene.add(m);
    }
  })();

  // ---------------------------------------------------------------- coins on the footpaths
  const coins = [];      // { x, y, h, value, back: game time when it may be collected again }
  {
    let n = 0;
    for (const [pts, kind] of ctx.roads) {
      if (kind !== 'foot' && kind !== 'cycle') continue;
      for (let i = 0, carry = 12; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay);
        for (; carry < L; carry += 34) {
          const x = ax + (bx - ax) * carry / L, y = ay + (by - ay) * carry / L; n++;
          if (hash(n) < 0.35 || Math.hypot(x, y - 200) > 1250 || insideBuilding(x, y, 0.8)) continue;
          coins.push({ x, y, h: hAt(x, y), value: hash(n + 0.5) > 0.92 ? 5 : 1, back: 0 });
        }
        carry -= L;
      }
    }
  }
  const SHOWN = 48, SIGHT = 130;               // at most this many coins drawn, within this many metres
  const coinGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.07, 20); coinGeo.rotateX(Math.PI / 2);
  const coinMesh = new THREE.InstancedMesh(coinGeo, new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.5, roughness: 0.3, emissive: 0xc98200, emissiveIntensity: 0.6 }), SHOWN);
  coinMesh.frustumCulled = false; coinMesh.count = 0; scene.add(coinMesh);

  // ---------------------------------------------------------------- golden eggs
  const inWater = (x, y) => ctx.areas.some(([r, kind]) => {
    if (kind !== 'water') return false;
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    return c;
  });
  const eggs = EGGS.map((e, i) => {
    const it = index.find(o => o.name === e.near); if (!it) return null;
    const out = it.b ? it.b.r + 7 : e.near === 'Piazza' ? 11 : 16, a = hash(i + 40) * 6.28;
    // first direction, going round from a, that is clear of buildings and not in a lake
    let x, y;
    for (let k = 0; k < 16; k++) { [x, y] = freeSpotNear(it.x + Math.cos(a + k * 0.4) * (out + k), it.y + Math.sin(a + k * 0.4) * (out + k)); if (!inWater(x, y)) break; }
    return { i, x, y, h: hAt(x, y), clue: e.clue, near: e.near };
  }).filter(Boolean);
  const eggGeo = new THREE.SphereGeometry(0.34, 18, 14); eggGeo.scale(1, 1.32, 1);
  const eggMesh = new THREE.InstancedMesh(eggGeo, new THREE.MeshStandardMaterial({ color: 0xffd84a, metalness: 0.7, roughness: 0.2, emissive: 0xb87400, emissiveIntensity: 0.7 }), eggs.length);
  eggMesh.frustumCulled = false; scene.add(eggMesh);

  // ---------------------------------------------------------------- geese by the lakes
  const geese = [];
  for (const [ring, kind] of ctx.areas) {
    if (kind !== 'water' || geese.length >= 36) continue;
    const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cy = ring.reduce((t, p) => t + p[1], 0) / ring.length;
    const size = Math.max(...ring.map(p => Math.hypot(p[0] - cx, p[1] - cy)));
    if (size < 12 || Math.hypot(cx, cy) > 900) continue;
    const start = Math.floor(hash(geese.length + 7) * ring.length), n = size > 60 ? 7 : 4;
    for (let k = 0; k < n; k++) {
      const [px, py] = ring[(start + k * (size > 60 ? 3 : 1)) % ring.length], L = Math.hypot(px - cx, py - cy) || 1;
      const x = px + (px - cx) / L * (3 + hash(k + 3) * 4), y = py + (py - cy) / L * (3 + hash(k + 9) * 4);
      if (!insideBuilding(x, y, 1)) geese.push({ x, y, hx: x, hy: y, yaw: hash(k) * 6.28, tx: x, ty: y, wait: hash(k) * 4, angry: 0, calm: 0, friend: 0 });
    }
  }
  /** Merge [geometry, colour] parts into one geometry with painted vertices, so it is one draw call. */
  function painted(parts) {
    const pos = [], nor = [], col = [];
    for (const [part, hex] of parts) {
      const g = part.toNonIndexed(), c = new THREE.Color(hex);
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function gooseGeometry() {
    const body = new THREE.SphereGeometry(0.24, 10, 8); body.scale(0.85, 0.8, 1.5); body.translate(0, 0.42, 0);
    const tail = new THREE.ConeGeometry(0.13, 0.3, 6); tail.rotateX(-Math.PI / 2 + 0.3); tail.translate(0, 0.48, -0.42);
    const neck = new THREE.CylinderGeometry(0.045, 0.075, 0.46, 7); neck.rotateX(0.18); neck.translate(0, 0.76, 0.3);
    const head = new THREE.SphereGeometry(0.085, 8, 7); head.translate(0, 1.0, 0.36);
    const beak = new THREE.ConeGeometry(0.04, 0.14, 6); beak.rotateX(Math.PI / 2); beak.translate(0, 0.98, 0.48);
    const legs = [-0.08, 0.08].map(x => { const leg = new THREE.CylinderGeometry(0.018, 0.018, 0.26, 5); leg.translate(x, 0.13, 0); return [leg, 0xf0872c]; });
    return painted([[body, 0xc4b59d], [tail, 0xf2efe8], [neck, 0xa39480], [head, 0xa39480], [beak, 0xf0872c], ...legs]);
  }
  const gooseMesh = new THREE.InstancedMesh(gooseGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 1.6 }), Math.max(1, geese.length));
  gooseMesh.frustumCulled = false; gooseMesh.count = 0; scene.add(gooseMesh);

  // ---------------------------------------------------------------- the marker over the current goal
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 60, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff5a2e, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  beam.renderOrder = 6; beam.visible = false; scene.add(beam);
  let job = null;        // parcel delivery: { door, left, pay }
  const lastPass = {};   // lecture id -> time passed, for the rest before a repeat
  const REST = 240;      // seconds between passes of the same lecture
  const near2 = list => list.reduce((a, d) => { const q = Math.hypot(d.x - walker.x, d.y - walker.y); return !a || q < a.q ? { q, d } : a; }, null)?.d;
  /** Map point of the current goal, or null when the quest has no single place. */
  function goal() {
    if (job) return { x: job.door.x, y: job.door.y, door: job.door };
    if (s.favour) return favourGoal();
    const t = QUESTS[s.quest]?.target(s); if (!t) return null;
    if (t === 'home') return doorOf('hall', s.hall);
    if (t.startsWith('shop:')) return doorOf('shop', t.slice(5));
    if (t === 'climb') return doorOf('climb', 'climb');
    if (t === 'grad') return doorOf('grad', 'grad');
    if (t === 'lecture') return QUESTS[s.quest].id === 'lecture' ? doorOf('lecture', 'zeeman') : near2(doors.filter(d => d.kind === 'lecture' && !(clock - lastPass[d.id] < REST)));
    if (t === 'hall') return near2(doors.filter(d => d.kind === 'hall' && !s.stamps.includes(d.id)));
    if (t === 'goose') return near2(geese);
    if (t === 'student') return near2(students);
    return null;
  }

  // ---------------------------------------------------------------- students who ask for favours
  /** A standing person as one mesh with painted vertices. */
  function personGeometry({ coat, hair, skin }) {
    const parts = [];
    const add = (geo, hex, x, y, z) => { geo.translate(x, y, z); parts.push([geo, hex]); };
    for (const x of [-0.1, 0.1]) add(new THREE.BoxGeometry(0.14, 0.82, 0.17), 0x2f3542, x, 0.41, 0);
    const body = new THREE.CylinderGeometry(0.17, 0.23, 0.64, 12); body.scale(1, 1, 0.7); add(body, coat, 0, 1.12, 0);
    for (const x of [-1, 1]) { const arm = new THREE.CylinderGeometry(0.05, 0.055, 0.58, 7); arm.rotateZ(x * 0.12); add(arm, coat, x * 0.25, 1.13, 0.02); add(new THREE.SphereGeometry(0.055, 7, 6), skin, x * 0.285, 0.82, 0.02); }
    const head = new THREE.SphereGeometry(0.13, 14, 10); head.scale(1, 1.15, 1); add(head, skin, 0, 1.6, 0);
    add(new THREE.SphereGeometry(0.142, 14, 10), hair, 0, 1.655, -0.03);
    for (const x of [-0.045, 0.045]) add(new THREE.SphereGeometry(0.014, 6, 5), 0x111111, x, 1.61, 0.125);
    add(new THREE.BoxGeometry(0.3, 0.42, 0.14), 0x3b3f4a, 0, 1.14, -0.2);     // rucksack
    return painted(parts);
  }
  /** A round mark to float over a head: yellow "!" for a favour, green "✓" when you can finish one. */
  function mark(sign, colour) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = colour; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
    x.fillStyle = '#1d1b22'; x.font = '800 90px Figtree, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sign, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, fog: false });
  }
  const MARK = { ask: mark('!', '#ffd35c'), done: mark('✓', '#7ddc8f') };
  /** A place name as it reads in a sentence: 'the Library', but 'Rootes'. */
  const the = n => /^(Library|Department|Sports|Zeeman|Mathematical)/.test(n) ? 'the ' + n : n;
  const students = [];
  for (const p of STUDENTS) {
    const [kind, id] = p.at.split(':'), d = doorOf(kind, id); if (!d) continue;
    // beside the door rather than in front of it, on the first clear patch of ground
    let spot = null;
    for (const [out, side] of [[4, 4], [4, -4], [6, 5], [6, -5], [5, 3], [5, -3], [8, 3], [8, -3]]) {
      const x = d.x + d.nx * out - d.ny * side, y = d.y + d.ny * out + d.nx * side;
      if (!insideBuilding(x, y, 1) && Math.abs(hAt(x, y) - d.h) < 0.3) { spot = [x, y]; break; }
    }
    if (!spot) continue;
    const mesh = new THREE.Mesh(personGeometry(p), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 1.6 }));
    const sprite = new THREE.Sprite(MARK.ask); sprite.scale.setScalar(0.42); sprite.position.y = 2.2; mesh.add(sprite);
    mesh.position.set(spot[0], hAt(...spot), -spot[1]); mesh.rotation.y = Math.atan2(d.nx, -d.ny); scene.add(mesh);
    students.push({ ...p, x: spot[0], y: spot[1], place: d.name, mesh, sprite, next: 0 });
  }
  const friendly = p => s.friends[p.id] || 0;
  const student = id => students.find(p => p.id === id);
  // the lost thing: one glowing parcel-sized box, moved to wherever it is needed
  const lostMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0x4fc3f7, emissive: 0x0288d1, emissiveIntensity: 0.9 }));
  lostMesh.visible = false; scene.add(lostMesh);

  /** True when talking to p would finish the current favour. */
  function ready(p) {
    const f = s.favour; if (!f) return false;
    if (f.type === 'message') return f.to === p.id;
    return f.from === p.id && ((f.type === 'fetch' && s.bag[f.item] > 0) || (f.type === 'lost' && f.found));
  }
  /** Where the marker points for the current favour. */
  function favourGoal() {
    const f = s.favour, from = student(f.from);
    if (f.type === 'message') return student(f.to);
    if (f.type === 'race') return doors.find(d => d.kind + ':' + d.id === f.to);
    if (f.type === 'lost') return f.found ? from : { x: f.ax, y: f.ay };
    if (s.bag[f.item] > 0) return from;
    return near2(doors.filter(d => d.kind === 'shop' && d.ref.menu.includes(f.item)));
  }
  /** Heads-up text for the current favour. */
  function favourText() {
    const f = s.favour, who = student(f.from).name;
    return {
      fetch: () => [`${FOOD[f.item].name} for ${who}`, s.bag[f.item] > 0 ? `Take it back to ${who}.` : 'Buy one at the marked shop.'],
      lost: () => [`${who}’s ${f.thing}`, f.found ? `Take it back to ${who}.` : 'Look for a blue glow around the marker.'],
      message: () => [`Message for ${student(f.to).name}`, `Pass on what ${who} told you.`],
      race: () => [`Race: ${mmss(f.left)}`, `Get to ${f.name} on foot before ${who} does.`]
    }[f.type]();
  }
  /** Make up the next favour for a student. Kinds take turns, so each person varies. */
  function offerFavour(p) {
    const n = friendly(p) + students.indexOf(p);
    switch (['fetch', 'message', 'lost', 'puzzle', 'race'][n % 5]) {
      case 'fetch': { const item = pick(p.likes); return { type: 'fetch', from: p.id, item, pay: FOOD[item].price + 10, say: `Could you get me something? I would love ${/^[aeiou]/i.test(FOOD[item].name) ? 'an' : 'a'} ${FOOD[item].name.toLowerCase()}. I will pay you back, with a bit extra.` }; }
      case 'message': { const to = pick(students.filter(o => o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 900)) || students.find(o => o !== p); return { type: 'message', from: p.id, to: to.id, pay: 10 + Math.round(Math.hypot(to.x - p.x, to.y - p.y) / 60), say: `My phone is dead. Can you find ${to.name} near ${the(to.place)} and say ${pick(['we moved the meeting to six', 'the group project is saved', 'I have the spare key', 'dinner is at ours tonight'])}?` }; }
      case 'lost': {
        const d = pick(doors.filter(o => o.kind !== 'shop' && o.h === 0 && Math.hypot(o.x - p.x, o.y - p.y) < 500 && Math.hypot(o.x - p.x, o.y - p.y) > 60)) || doors[0];
        let x, y; for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = 7 + Math.random() * 8; [x, y] = freeSpotNear(d.x + d.nx * 9 + Math.cos(a) * r, d.y + d.ny * 9 + Math.sin(a) * r); if (!inWater(x, y) && hAt(x, y) === 0) break; }
        return { type: 'lost', from: p.id, thing: p.lost, x, y, ax: d.x + d.nx * 9, ay: d.y + d.ny * 9, found: false, pay: 18, say: `I have lost my ${p.lost}. I had it outside ${the(d.name)}, so it must be around there. Would you look?` };
      }
      case 'puzzle': return { type: 'puzzle', from: p.id, q: pick(PUZZLES), pay: 10, say: 'Somebody set me a puzzle and it is driving me mad. Want a go?' };
      default: {
        const d = pick(doors.filter(o => ['lecture', 'library', 'grad', 'hall', 'climb'].includes(o.kind) && Math.hypot(o.x - p.x, o.y - p.y) < 450 && Math.hypot(o.x - p.x, o.y - p.y) > 100));
        if (!d) return { type: 'puzzle', from: p.id, q: pick(PUZZLES), pay: 10, say: 'Quick puzzle while you are here?' };
        // paths wind, so allow 1.5 times the straight line at a little under running speed
        return { type: 'race', from: p.id, to: d.kind + ':' + d.id, name: the(d.name), left: Math.round(Math.hypot(d.x - p.x, d.y - p.y) * 1.5 / 5 + 8), pay: 20, say: `Race you to ${the(d.name)}. On foot, no bikes. Ready?` };
      }
    }
  }
  function finishFavour(line, speaker = student(s.favour.from)) {
    const f = s.favour, p = student(f.from);
    s.favour = null; lostMesh.visible = false; s.stats.favours++; s.friends[p.id] = friendly(p) + 1; p.next = clock + 90;
    const now = friendly(p) === 3, pay = f.pay + (now ? 25 : 0);
    SOUND.good(); earn(pay, now ? 45 : 20);
    talkBox(speaker, `${line}${!now ? '' : speaker === p ? ' You are a proper friend, so here is something extra.' : ` ${p.name} calls you a proper friend now, so there is something extra.`}`, `<p><b>+${pay} coins, +${now ? 45 : 20} XP.</b></p><div class="gRow"><button class="primary" data-act="close">${now ? 'Any time' : 'No problem'}</button></div>`);
    checkQuests();
  }
  function dropFavour(why) { s.favour = null; lostMesh.visible = false; save(); if (why) { SOUND.bad(); toast(why, 'bad'); } }
  const talkBox = (p, say, rest, on) => open(`${X}<h2>${p.name}</h2><p class="gSmall">${p.course}${friendly(p) >= 3 ? ' · friend' : ''}</p><p class="gQ">“${say}”</p>${rest}`, on, { side: true });
  function talk(p) {
    const f = s.favour, bye = '<div class="gRow"><button class="primary" data-act="close">See you</button></div>';
    if (ready(p)) {
      if (f.type === 'fetch' && !--s.bag[f.item]) delete s.bag[f.item];
      finishFavour({ fetch: 'You are a lifesaver. I was fading.', lost: 'You found it! I had looked everywhere.', message: `Thanks for coming to tell me. ${student(f.from).name} owes you one, so take this.` }[f.type], p);
      return;
    }
    if (f?.from === p.id) { talkBox(p, 'Any luck yet? No rush. Well, a little rush.', '<div class="gRow"><button class="primary" data-act="close">Working on it</button><button data-act="drop">Sorry, I can’t</button></div>', { drop: () => { close(); dropFavour(); p.next = clock + 30; } }); return; }
    if (f || job || clock < p.next) { talkBox(p, p.hello, (f || job ? '<p class="gSmall">Finish what you are doing first, and they may have a favour to ask.</p>' : '') + bye); return; }
    const o = offerFavour(p);
    talkBox(p, `${p.hello} ${o.say}`, '<div class="gRow"><button class="primary" data-act="yes">Sure</button><button data-act="close">Not now</button></div>', { yes: () => {
      if (o.type === 'puzzle') { puzzle(p, o); return; }
      s.favour = o; close(); save(); SOUND.buy();
      if (o.type === 'lost') { lostMesh.position.set(o.x, hAt(o.x, o.y) + 0.35, -o.y); }
      if (o.type === 'race') { if (getMode() === 'bike') setMode('walk', { x: walker.x, y: walker.y }); lastPos = [walker.x, walker.y]; toast(`Go! ${mmss(o.left)} to ${o.name}.`); }
    } });
  }
  function puzzle(p, o, chosen = -1) {
    const [q, options, answer, why] = o.q, shown = chosen >= 0;
    if (shown && chosen === answer) { s.favour = o; finishFavour(`Of course! ${why}`); return; }
    talkBox(p, q, `<ul class="gMenu">${options.map((t, i) => `<li><button data-act="a" data-arg="${i}" ${shown ? 'disabled' : ''} class="gKey ${shown && i === answer ? 'right' : shown && i === chosen ? 'wrong' : ''}"><i>${i + 1}</i><span><b>${t}</b></span></button></li>`).join('')}</ul>${shown ? `<p><b>Not quite.</b> ${why}</p><div class="gRow"><button class="primary" data-act="close">Good to know</button></div>` : ''}`,
      { a: i => { if (+i !== answer) { SOUND.bad(); p.next = clock + 45; } puzzle(p, o, +i); } });
  }
  /** Each frame outdoors: turn nearby students to face you, update marks, races and lost things. */
  function updateStudents(dt, moved) {
    let close1 = null;
    for (const p of students) {
      const dx = walker.x - p.x, dy = walker.y - p.y, d = Math.hypot(dx, dy);
      p.mesh.visible = d < 220; if (!p.mesh.visible) continue;
      const m = ready(p) ? MARK.done : !s.favour && !job && clock >= p.next ? MARK.ask : null;
      p.sprite.visible = !!m; if (m) { p.sprite.material = m; p.sprite.position.y = 2.2 + Math.sin(clock * 3) * 0.05; }
      if (d < 7) { const to = Math.atan2(dx, -dy), a = Math.atan2(Math.sin(to - p.mesh.rotation.y), Math.cos(to - p.mesh.rotation.y)); p.mesh.rotation.y += a * Math.min(1, dt * 6); }
      if (d < 3.2 && walker.level === 0 && (!close1 || d < close1.d)) close1 = { p, d };
    }
    const f = s.favour;
    if (f?.type === 'lost') {
      lostMesh.visible = !f.found;
      if (!f.found) {
        lostMesh.position.set(f.x, hAt(f.x, f.y) + 0.45 + Math.sin(clock * 2) * 0.06, -f.y); lostMesh.rotation.y = clock;
        if (Math.hypot(walker.x - f.x, walker.y - f.y) < 1.8) { f.found = true; lostMesh.visible = false; SOUND.coin(); toast(`Found the ${f.thing}. Take it back to ${student(f.from).name}.`, 'win'); save(); }
      }
    } else lostMesh.visible = false;
    if (f?.type === 'race') {
      const g = favourGoal(), p = student(f.from);
      if (moved > 20) dropFavour('Race off: no map jumps.');
      else if (getMode() === 'bike') dropFavour('Race off: that was on foot only.');
      else if (Math.hypot(walker.x - g.x, walker.y - g.y) < 6) { finishFavour('You are quick! I took a wrong turn, obviously.'); }
      else if ((f.left -= dt) <= 0) { p.next = clock + 45; dropFavour(`${p.name} got there first.`); }
    }
    return close1?.p;
  }

  // ---------------------------------------------------------------- dialogs
  const box = $('gModal');
  /** Open a dialog. html is built only from this file's own data. on: handlers by data-act name. */
  function open(html, on = {}, { sticky = false, side = false } = {}) {
    modal = { on, sticky }; keys.clear();
    box.innerHTML = html; box.hidden = false; box.classList.toggle('side', side); box.scrollTop = 0;
    document.body.classList.add('gOpen');
    if (!mobile) box.querySelector('button:not(.gX)')?.focus({ preventScroll: true });
  }
  function close() { modal = null; box.hidden = true; box.innerHTML = ''; document.body.classList.remove('gOpen'); document.activeElement?.blur(); }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || !modal) return;
    if (b.dataset.act === 'close') close(); else modal.on[b.dataset.act]?.(b.dataset.arg, b);
  });
  const X = '<button class="gX" data-act="close" aria-label="Close">×</button>';

  // ---- start and hall picker
  function welcome() {
    const had = load();
    open(`<h2>Student life at Warwick</h2>
      <p>Move into a hall, pick up coins around campus, eat at Pret, pass your lectures and graduate. ${had ? `You have a game saved at <b>${hallOf().name}</b>.` : ''}</p>
      <div class="gRow"><button class="primary" data-act="${had ? 'go' : 'new'}">${had ? 'Continue' : 'Play'}</button>${had ? '<button data-act="new">New game</button>' : ''}<button data-act="close">Just explore</button></div>
      <p class="gSmall">The halls and shops are real places. Their insides, menus, prices and lectures are made up for the game. Your game is saved in this browser only.</p>`,
    { go: begin, new: () => { s = fresh(); pickHall(); } });
  }
  const hallOf = (id = s.hall) => HALLS.find(h => h.id === id);
  const hallFacts = h => `${h.rooms ? plural(h.rooms, 'room') + ' · ' : ''}${h.bath === 'ensuite' ? 'en suite' : 'shared bathrooms'} · ${h.bed} bed`;
  function pickHall() {
    open(`${X}<h2>Choose your hall</h2><p>This is where your room will be. You can visit the others later.</p>
      <ul class="gHalls">${HALLS.filter(h => doorOf('hall', h.id)).map(h => `<li><button data-act="hall" data-arg="${h.id}"><i style="background:${h.colour}"></i><span><b>${h.name}</b><small>${h.area} · ${hallFacts(h)}</small></span></button></li>`).join('')}</ul>`,
    { hall: id => { s.hall = id; begin(); } });
  }
  /** Start or continue: stand a short walk from your hall, facing it. */
  function begin() {
    close(); playing = true; job = null; here = null; armed = true;
    document.body.classList.add('playing'); $('gHud').hidden = false; $('gPlay').hidden = true;
    const d = doorOf('hall', s.hall), out = s.stats.home ? 3 : 45;
    let [x, y] = front(d, 3);
    for (let k = 3; k <= out; k += 2) { const p = front(d, k); if (insideBuilding(p[0], p[1], 1.5)) break; [x, y] = p; }   // stop before anything in the way
    ctx.select(null);
    setMode('walk', { x, y });
    Object.assign(walker, { x, y, level: 0, pitch: 0, yaw: Math.atan2(d.x - x, d.y - y) });
    lastPos = [x, y];
    try { if (!s.stats.climbs) s.stats.climbs = Object.keys(JSON.parse(localStorage.getItem('wx-climb') || '{}')).length; } catch (e) { /* ignore */ }
    if (ctx.daylight()) toast('It is dark in Coventry, so it is 11:00 here. Time has the live clock.');
    const today = new Date().toDateString();
    if (s.day && s.day !== today) { toast('Welcome back. Your daily allowance: +20 coins.', 'win'); s.coins += 20; }
    s.day = today; save();
  }

  // ---- notebook: quests, passport, bag, clues
  function notebook(tab = 'quests') {
    if (tab === 'mute') { s.mute = !s.mute; save(); tab = 'quests'; }
    const tabs = [['quests', 'Quests'], ['halls', 'Halls'], ['people', 'People'], ['bag', 'Bag'], ['eggs', 'Eggs']];
    const bag = Object.entries(s.bag).filter(([, n]) => n > 0);
    const body = {
      quests: () => `<ol class="gList">${QUESTS.slice(0, s.quest + 3).map((q, i) => `<li class="${i < s.quest ? 'done' : i === s.quest ? 'now' : ''}"><b>${i < s.quest ? '✓ ' : ''}${q.title}</b><span>${i <= s.quest ? q.text(s) : 'Finish the quests before it first.'}</span></li>`).join('')}</ol>
        <p class="gSmall">${plural(s.stats.coins, 'coin')} found · best shift ${s.stats.bestShift} served · ${plural(s.stats.lectures, 'lecture')} passed · ${s.stats.deliveries} delivered · <button class="gLink" data-act="mute">Sound: ${s.mute ? 'off' : 'on'}</button></p>`,
      halls: () => `<p>Go in through a hall's front door to stamp your passport: ${s.stamps.length} of ${HALLS.length}.</p><ul class="gList">${HALLS.map(h => `<li class="${s.stamps.includes(h.id) ? 'done' : ''}"><b><i class="gDot" style="background:${h.colour}"></i>${h.name}${s.stamps.includes(h.id) ? ' ✓' : ''}${h.id === s.hall ? ' (home)' : ''}</b><span>${h.area} · ${hallFacts(h)}</span></li>`).join('')}</ul>`,
      people: () => `<p>Do three favours for someone and you become friends.</p><ul class="gList">${students.map(p => `<li class="${friendly(p) >= 3 ? 'done' : ''}"><b>${p.name}${friendly(p) >= 3 ? ' ✓ friend' : ''}</b><span>${p.course} · usually near ${the(p.place)} · ${plural(friendly(p), 'favour')}</span></li>`).join('')}</ul>`,
      bag: () => bag.length ? `<ul class="gMenu">${bag.map(([id, n]) => `<li><button data-act="eat" data-arg="${id}"><i>${FOOD[id].icon}</i><span><b>${FOOD[id].name} × ${n}</b><small>${effect(FOOD[id])}</small></span><em>Eat</em></button></li>`).join('')}</ul>` : '<p>Your bag is empty. Pret, the Co-op and the cafés sell food and drink.</p>',
      eggs: () => `<p>${plural(eggs.length, 'golden egg')} hidden around campus. You have found ${s.eggs.length}.</p><ul class="gList">${eggs.map(e => `<li class="${s.eggs.includes(e.i) ? 'done' : ''}"><b>${s.eggs.includes(e.i) ? '✓ ' + e.near : 'Clue ' + (e.i + 1)}</b><span>${e.clue}</span></li>`).join('')}</ul>`
    };
    open(`${X}<h2>Notebook</h2><div class="gTabs">${tabs.map(([id, n]) => `<button data-act="tab" data-arg="${id}" aria-pressed="${id === tab}">${n}</button>`).join('')}</div>${body[tab]()}`,
      { tab: notebook, eat: id => { eat(id); notebook('bag'); }, mute: () => notebook('mute') });
  }
  const effect = f => `+${f.energy} energy${f.boost ? ` · walk faster for ${f.boost} s` : ''}${f.geese ? ' · geese love it' : ''}`;
  let boost = 0;
  function eat(id) {
    if (!(s.bag[id] > 0)) return;
    if (!--s.bag[id]) delete s.bag[id];
    s.energy = clamp(s.energy + FOOD[id].energy, 0, 100); if (FOOD[id].boost) boost = Math.max(boost, FOOD[id].boost);
    SOUND.buy(); toast(`${FOOD[id].name}: ${effect(FOOD[id])}`); save();
  }

  // ---- shops
  function shopMenu(shop) {
    const have = Object.entries(s.bag).filter(([, n]) => n > 0);
    open(`${X}<h2>${shop.name}</h2><p>You have <b>${plural(s.coins, 'coin')}</b> and ${Math.round(s.energy)}% energy.</p>
      <ul class="gMenu">${shop.menu.map(id => `<li><button data-act="buy" data-arg="${id}" ${s.coins < FOOD[id].price ? 'disabled' : ''}><i>${FOOD[id].icon}</i><span><b>${FOOD[id].name}</b><small>${effect(FOOD[id])}</small></span><em>${FOOD[id].price}</em></button></li>`).join('')}</ul>
      ${have.length ? `<h3>In your bag</h3><div class="gRow">${have.map(([id, n]) => `<button data-act="eat" data-arg="${id}">${FOOD[id].icon} Eat ${FOOD[id].name.toLowerCase()} (${n})</button>`).join('')}</div>` : ''}
      ${shop.shift ? '<h3>Work here</h3><div class="gRow"><button class="primary" data-act="shift">Start a 60-second shift</button></div>' : ''}
      ${shop.id === 'coop' ? `<h3>Parcel jobs</h3><div class="gRow"><button class="primary" data-act="parcel" ${job ? 'disabled' : ''}>${job ? 'Parcel already in hand' : 'Take a parcel to a hall'}</button></div>` : ''}
      <p class="gSmall">Menu and prices are made up for the game.</p>`,
    {
      buy: id => {
        if (s.coins < FOOD[id].price) return;
        s.coins -= FOOD[id].price; s.bag[id] = (s.bag[id] || 0) + 1;
        if (shop.id === 'pret') s.stats.pret++;
        SOUND.buy(); save(); checkQuests(); shopMenu(shop);
      },
      eat: id => { eat(id); shopMenu(shop); },
      shift: () => startShift(shop), parcel: () => { close(); startParcel(); }
    });
  }

  // ---- barista shift: put the right things on the tray before time runs out
  let shift = null;
  function startShift(shop) {
    close(); shift = { shop, left: 60, served: 0, pay: 0, order: [], tray: [] };
    room.behindCounter(true); room.setQueue(3); nextOrder(); shiftUI();
  }
  function nextOrder() {
    const n = 1 + Math.floor(Math.random() * (shift.served < 3 ? 2 : 3));
    shift.order = shuffled(shift.shop.menu).slice(0, n); shift.tray = []; shift.began = shift.left;
  }
  function shiftUI() {
    open(`<h2><span id="gShiftT">${mmss(shift.left)}</span> · ${shift.served} served</h2>
      <p class="gOrder">“${pick(['Hi, can I get', 'Hello! Could I have', 'Hey, please may I have', 'Morning! I would like'])} ${shift.order.map(id => `<span class="${shift.tray.includes(id) ? 'got' : ''}">${FOOD[id].icon} ${FOOD[id].name.toLowerCase()}</span>`).join(', ')}, please?”</p>
      <ul class="gMenu gTight">${shift.shop.menu.map(id => `<li><button data-act="add" data-arg="${id}" ${shift.tray.includes(id) ? 'disabled' : ''}><i>${FOOD[id].icon}</i><span><b>${FOOD[id].name}</b></span></button></li>`).join('')}</ul>
      <div class="gRow"><button data-act="stop">End shift</button></div>`,
    { add: addToTray, stop: () => endShift() }, { sticky: true, side: true });
  }
  function addToTray(id) {
    if (!shift.order.includes(id)) { shift.left -= 3; SOUND.bad(); toast('Not on this order: 3 seconds lost.', 'bad'); return; }
    shift.tray.push(id);
    if (shift.tray.length === shift.order.length) {
      const quick = shift.began - shift.left < 2 + shift.order.length * 2;
      shift.served++; shift.pay += 1 + shift.order.length + (quick ? 2 : 0);
      SOUND.coin(); if (quick) toast('Quick service: +2 tip');
      room.setQueue(1 + Math.floor(Math.random() * 3)); nextOrder();
    } else SOUND.buy();
    shiftUI();
  }
  function endShift() {
    const { served, pay } = shift; shift = null; room.behindCounter(false);
    s.stats.bestShift = Math.max(s.stats.bestShift, served);
    earn(pay, served * 5); if (served) SOUND.good();
    open(`<h2>Shift over</h2><p>You served <b>${plural(served, 'customer')}</b> and earned <b>${plural(pay, 'coin')}</b>. Your best shift is ${s.stats.bestShift}.</p><div class="gRow"><button class="primary" data-act="close">Done</button></div>`);
    checkQuests();
  }

  // ---- parcels
  function startParcel() {
    const from = doorOf('shop', 'coop');
    const door = pick(doors.filter(d => d.kind === 'hall' && Math.hypot(d.x - from.x, d.y - from.y) > 150));
    const dist = Math.hypot(door.x - from.x, door.y - from.y);
    job = { door, left: Math.round(35 + dist / 3), pay: Math.round(10 + dist / 40) };   // a steady jog or a relaxed bike ride
    leave();
    toast(`Parcel for ${door.name}: ${mmss(job.left)} to get there. Bike mode is quicker.`);
  }
  function endParcel(won, why) {
    const j = job; job = null;
    if (won) { s.stats.deliveries++; SOUND.good(); toast(`Delivered to ${j.door.name}: +${j.pay} coins, +20 XP`, 'win'); earn(j.pay, 20); checkQuests(); }
    else { SOUND.bad(); toast(why, 'bad'); }
  }

  // ---- lectures
  let quiz = null;
  function startQuiz(l) { quiz = { l, list: shuffled(l.q).slice(0, 3), at: 0, right: 0 }; askQuestion(); }
  function askQuestion(chosen = -1) {
    const [q, options, answer, why] = quiz.list[quiz.at], shown = chosen >= 0;
    if (!shown) room.setBoard(q, `Question ${quiz.at + 1} of 3`);
    open(`<h2>Question ${quiz.at + 1} of 3</h2><p class="gQ">${q}</p>
      <ul class="gMenu">${options.map((o, i) => `<li><button data-act="answer" data-arg="${i}" ${shown ? 'disabled' : ''} class="${shown && i === answer ? 'right' : shown && i === chosen ? 'wrong' : ''}"><i>${i + 1}</i><span><b>${o}</b></span></button></li>`).join('')}</ul>
      ${shown ? `<p><b>${chosen === answer ? 'Correct.' : 'Not quite.'}</b> ${why}</p><div class="gRow"><button class="primary" data-act="next">${quiz.at === 2 ? 'Finish' : 'Next question'}</button></div>` : ''}`,
    {
      answer: i => { if (+i === answer) { quiz.right++; SOUND.coin(); } else SOUND.bad(); askQuestion(+i); },
      next: () => { if (++quiz.at < 3) askQuestion(); else endQuiz(); }
    }, { sticky: true, side: true });
    if (shown) box.querySelector('[data-act=next]').focus({ preventScroll: true });
  }
  function endQuiz() {
    const { l, right } = quiz, pass = right >= 2; quiz = null;
    room.setBoard(pass ? 'Class dismissed' : 'Same time next week?', `${right} of 3 correct`);
    if (pass) { s.stats.lectures++; lastPass[l.id] = clock; SOUND.good(); }
    earn(right * 5, right * 15);
    open(`<h2>${pass ? 'Lecture passed' : 'So close'}</h2><p>${right} of 3 correct: +${right * 5} coins, +${right * 15} XP.${pass ? '' : ' You need 2 to pass, and you can try again now.'}</p>
      <div class="gRow">${pass ? '' : '<button class="primary" data-act="again">Try again</button>'}<button data-act="close">Done</button></div>`, { again: () => startQuiz(l) });
    checkQuests();
  }

  // ---- library: quick modular arithmetic
  let sprint = null;
  function library() {
    open(`${X}<h2>Study sprint</h2><p>Work out as many remainders as you can in 45 seconds. Each right answer is worth 1 coin and 3 XP. A wrong one costs 3 seconds. Your best is ${s.stats.sprint}.</p>
      <div class="gRow"><button class="primary" data-act="go">Start</button></div>`, { go: () => { sprint = { left: 45, score: 0 }; ask(); } });
    function ask() {
      const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), a = r(3, 12), b = r(3, 12), m = r(5, 11), ans = a * b % m;
      const opts = shuffled([ans, ...shuffled([...Array(m).keys()].filter(k => k !== ans)).slice(0, 3)]);
      open(`<h2><span id="gSprintT">${mmss(sprint.left)}</span> · ${sprint.score} right</h2><p class="gBig">${a} × ${b} mod ${m}</p>
        <div class="gRow gFour">${opts.map(o => `<button data-act="a" data-arg="${o}">${o}</button>`).join('')}</div>`,
      { a: v => { if (+v === ans) { sprint.score++; SOUND.coin(); } else { sprint.left -= 3; SOUND.bad(); } ask(); } }, { sticky: true });
    }
  }
  function endSprint() {
    const n = sprint.score; sprint = null; s.stats.sprint = Math.max(s.stats.sprint, n); earn(n, n * 3);
    open(`<h2>Time</h2><p>${n} right: +${n} coins, +${n * 3} XP.</p><div class="gRow"><button class="primary" data-act="again">Go again</button><button data-act="close">Done</button></div>`, { again: library });
    checkQuests();
  }

  // ---- your room
  let slept = -1e9;
  function desk() {
    open(`${X}<h2>Order for your room</h2><p>You have <b>${plural(s.coins, 'coin')}</b>. Things arrive straight away.</p>
      <ul class="gMenu">${Object.entries(FURNITURE).map(([id, f]) => `<li><button data-act="get" data-arg="${id}" ${s.owned.includes(id) || s.coins < f.price ? 'disabled' : ''}><i>${f.icon}</i><span><b>${f.name}</b></span><em>${s.owned.includes(id) ? 'Yours' : f.price}</em></button></li>`).join('')}</ul>`,
    { get: id => { if (s.owned.includes(id) || s.coins < FURNITURE[id].price) return; s.coins -= FURNITURE[id].price; s.owned.push(id); SOUND.buy(); save(); room.refresh(roomSpec(hallOf())); checkQuests(); desk(); } });
  }
  function sleep() {
    if (clock - slept < 120) { toast('You just slept. Give it a couple of minutes.'); return; }
    slept = clock; s.energy = clamp(s.energy + 60, 0, 100); save(); SOUND.good(); toast('A good nap: +60 energy');
    $('gFade').classList.remove('on'); void $('gFade').offsetWidth; $('gFade').classList.add('on');
  }
  const roomSpec = h => ({ type: 'room', hall: h, owned: h.id === s.hall ? s.owned : [] });

  // ---- graduation
  function graduate() {
    s.stats.grad++; SOUND.big(); confetti();
    const all = s.stamps.length === HALLS.length && s.eggs.length === eggs.length;
    earn(0); checkQuests();
    open(`<h2>Congratulations, graduate</h2><p>You passed ${plural(s.stats.lectures, 'lecture')}, served ${s.stats.bestShift} customers in your best shift, made ${s.stats.deliveries === 1 ? '1 delivery' : s.stats.deliveries + ' deliveries'} and stamped ${s.stamps.length} halls.</p>
      <p>${all ? 'You also found every golden egg. There is nothing left to teach you.' : `There is more to find: ${eggs.length - s.eggs.length} golden eggs are still out there. Campus stays open.`}</p>
      <div class="gRow"><button class="primary" data-act="close">Keep exploring</button></div>`);
  }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (let i = 0; i < 70; i++) {
      const el = document.createElement('i'); el.className = 'gConfetti';
      el.style.cssText = `left:${Math.random() * 100}vw;background:${pick(['#e4572e', '#ffd35c', '#5a4fcf', '#2fa84f', '#1976d2'])};animation-delay:${Math.random() * 1.2}s`;
      document.body.append(el); setTimeout(() => el.remove(), 5000);
    }
  }

  // ---------------------------------------------------------------- going in and out
  function enter(d) {
    if (d.kind === 'climb') { climbBefore = readClimbs(); here = d; enterClimbing(); return; }
    if (d.kind === 'library') { here = d; armed = false; library(); return; }
    if (d.kind === 'grad') { here = d; armed = false; if (QUESTS[s.quest]?.id === 'grad') graduate(); else toast('Graduation happens here, once you finish the other quests.'); return; }
    here = d; keys.clear(); document.body.classList.add('indoors');
    renderer.toneMappingExposure = 1;
    if (d.kind === 'shop') room.enter({ type: 'shop', name: d.ref.name, theme: d.ref.theme, items: d.ref.menu.map(id => FOOD[id]) });
    if (d.kind === 'lecture') room.enter({ type: 'lecture', title: d.ref.title });
    if (d.kind === 'hall') {
      room.enter(roomSpec(d.ref));
      if (job?.door === d) endParcel(true);
      if (d.id === s.hall) s.stats.home++;
      if (!s.stamps.includes(d.id)) { s.stamps.push(d.id); SOUND.good(); toast(`${d.name} stamped: ${s.stamps.length} of ${HALLS.length}. +5 coins, +10 XP`, 'win'); earn(5, 10); }
      save(); checkQuests();
    }
    $('gPlace').textContent = d.kind === 'hall' ? (d.id === s.hall ? `Your room, ${d.name}` : `${d.name} show room`) : d.name;
  }
  function leave() {
    if (!room.active) return;
    room.leave(); document.body.classList.remove('indoors');
    const [x, y] = front(here, 2.8);
    [walker.x, walker.y] = insideBuilding(x, y, 0.5) ? freeSpotNear(x, y) : [x, y];
    Object.assign(walker, { level: 0, pitch: 0, yaw: Math.atan2(here.nx, here.ny), h: hAt(walker.x, walker.y) });
    lastPos = [walker.x, walker.y]; armed = false; keys.clear();
    ctx.refreshSky();
  }
  let climbBefore = null;
  const readClimbs = () => { try { return JSON.parse(localStorage.getItem('wx-climb') || '{}'); } catch (e) { return {}; } };
  /** Called when you come back from the climbing wall: pay for every new best. */
  function climbed() {
    if (!playing || !climbBefore) return;
    const now = readClimbs(), n = Object.keys(now).filter(k => JSON.stringify(now[k]) !== JSON.stringify(climbBefore[k])).length;
    climbBefore = null; armed = false;
    if (n) { s.stats.climbs += n; toast(`${plural(n, 'new best climb')}: +${n * 15} coins, +${n * 30} XP`, 'win'); earn(n * 15, n * 30); checkQuests(); }
  }

  // ---------------------------------------------------------------- what E does here
  let action = null;     // { text, run }
  function offer(a) {
    if (a?.text !== action?.text) { const b = $('gDo'); b.hidden = !a; if (a) b.innerHTML = `${mobile ? '' : '<kbd>E</kbd> '}${a.text}`; }
    action = a;
  }
  $('gDo').addEventListener('click', () => action?.run());
  $('gLeave').addEventListener('click', () => { if (shift) endShift(); quiz = null; close(); leave(); });
  $('gBook').addEventListener('click', () => { if (!modal?.sticky) notebook(); });
  $('gBag').addEventListener('click', () => { if (!modal?.sticky) notebook('bag'); });
  $('gPlay').addEventListener('click', welcome);

  // ---------------------------------------------------------------- each frame
  let clock = 0, lastPos = null, hudT = 0, warm = 0;
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), BIG = new THREE.Vector3(1.5, 1.5, 1.5);

  function updateCoins() {
    let n = 0;
    const reach = getMode() === 'bike' ? 2.4 : 1.5;
    q4.setFromAxisAngle(UP, clock * 2.4);
    for (const c of coins) {
      const dx = c.x - walker.x, dy = c.y - walker.y, d2 = dx * dx + dy * dy;
      if (d2 > SIGHT * SIGHT || clock < c.back) continue;
      if (d2 < reach * reach && walker.level === 0) {
        c.back = clock + 300; s.stats.coins++; SOUND.coin(); earn(c.value, 1);
        if (c.value > 1) toast(`Lucky find: +${c.value} coins`); checkQuests(); continue;
      }
      if (n < SHOWN) coinMesh.setMatrixAt(n++, m4.compose(v3.set(c.x, c.h + 0.85 + Math.sin(clock * 2 + c.x) * 0.08, -c.y), q4, c.value > 1 ? BIG : ONE));
    }
    coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
  }

  function updateEggs(dt) {
    let n = 0; warm -= dt;
    for (const e of eggs) {
      if (s.eggs.includes(e.i)) continue;
      const d = Math.hypot(e.x - walker.x, e.y - walker.y);
      if (d < 1.8) { s.eggs.push(e.i); SOUND.big(); toast(`Golden egg ${s.eggs.length} of ${eggs.length}: +15 coins, +25 XP`, 'win'); earn(15, 25); checkQuests(); continue; }
      if (d < 45 && warm <= 0) { warm = 40; toast('Something golden is glinting nearby.'); }
      eggMesh.setMatrixAt(n++, m4.makeRotationY(clock).setPosition(e.x, e.h + 0.7 + Math.sin(clock * 1.6) * 0.08, -e.y));
    }
    eggMesh.count = n; eggMesh.instanceMatrix.needsUpdate = true;
  }

  function updateGeese(dt) {
    let n = 0, close1 = null;
    const running = getMode() === 'walk' && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    for (const g of geese) {
      const dx = walker.x - g.x, dy = walker.y - g.y, d = Math.hypot(dx, dy);
      if (d > 160) continue;
      g.calm -= dt; g.friend -= dt; g.wait -= dt;
      let speed = 0;
      if (g.friend > 0) { g.yaw = Math.atan2(dx, dy); if (d > 2.2 && d < 40) speed = 2.6; }
      else if (g.angry > 0) {
        g.angry -= dt; g.yaw = Math.atan2(dx, dy); speed = 3.3;
        if (d < 0.9) {
          const lost = Math.min(3, s.coins); s.coins -= lost; save(); g.angry = 0; g.calm = 25; SOUND.honk();
          toast(lost ? `Honk! The goose took ${plural(lost, 'coin')}.` : 'Honk! You had nothing worth taking.', 'bad');
        }
      } else if (d < (running ? 6 : 2.6) && g.calm <= 0 && getMode() === 'walk') { g.angry = 7; SOUND.honk(); toast('A goose is coming for you. Run, or feed it oats.'); }
      else {
        const wx = g.tx - g.x, wy = g.ty - g.y;
        if (Math.hypot(wx, wy) > 0.3) { g.yaw = Math.atan2(wx, wy); speed = 0.5; }
        else if (g.wait <= 0) { g.wait = 3 + Math.random() * 6; const a = Math.random() * 6.28, r = Math.random() * 5; const tx = g.hx + Math.cos(a) * r, ty = g.hy + Math.sin(a) * r; if (!insideBuilding(tx, ty, 1)) { g.tx = tx; g.ty = ty; } }
      }
      if (speed) { const nx = g.x + Math.sin(g.yaw) * speed * dt, ny = g.y + Math.cos(g.yaw) * speed * dt; if (!insideBuilding(nx, ny, 0.4)) { g.x = nx; g.y = ny; } else g.angry = 0; }
      if (d < 5 && g.friend <= 0 && (!close1 || d < close1.d)) close1 = { g, d };
      // a waddle: roll a little from side to side while moving
      gooseMesh.setMatrixAt(n++, m4.compose(v3.set(g.x, hAt(g.x, g.y), -g.y), q4.setFromEuler(new THREE.Euler(0, Math.PI - g.yaw, speed ? Math.sin(clock * 12) * 0.12 : 0)), ONE));
    }
    gooseMesh.count = n; gooseMesh.instanceMatrix.needsUpdate = true;
    return close1?.g;
  }
  function feed(g) {
    if (!(s.bag.oats > 0)) return;
    if (!--s.bag.oats) delete s.bag.oats;
    g.angry = 0; g.friend = 30; g.calm = 90; s.stats.fed++; SOUND.good(); toast('The goose trusts you now. +5 coins, +10 XP', 'win'); earn(5, 10); checkQuests();
  }

  const seen = {};
  /** Write to the page only when the text has changed. */
  const put = (id, text) => { if (seen[id] !== text) { seen[id] = text; $(id).textContent = text; } };
  function hud(g) {
    const lv = levelOf(s.xp), next = LEVELS[lv + 1];
    put('gCoins', String(s.coins)); put('gLevel', `${LEVELS[lv][1]} · ${next ? `${s.xp} of ${next[0]} XP` : `${s.xp} XP`}`);
    put('gEnergyT', `${Math.round(s.energy)}%${boost > 0 ? ` · boost ${Math.ceil(boost)} s` : ''}`);
    $('gEnergy').style.width = s.energy + '%'; $('gEnergy').classList.toggle('low', s.energy < 25);
    const q = QUESTS[s.quest], flying = getMode() === 'fly';
    put('gQuest', job ? `Deliver to ${job.door.name}: ${mmss(job.left)}` : s.favour ? favourText()[0] : q ? q.title : 'All quests done');
    put('gQuestT', flying ? 'Game paused while you fly. Choose Walk or Bike to carry on.' : job ? 'Go in through the hall’s front door.' : s.favour ? favourText()[1] : q ? q.text(s) : 'Campus is yours. Keep exploring.');
    if (g) {
      const d = Math.hypot(g.x - walker.x, g.y - walker.y);
      // which way to turn, from the heading you face to the goal's bearing, in (-180, 180]
      let a = (Math.atan2(g.x - walker.x, g.y - walker.y) - walker.yaw) * 180 / Math.PI; a = ((a + 180) % 360 + 360) % 360 - 180;
      $('gArrow').style.transform = `rotate(${a}deg)`; put('gDist', `${Math.round(d)} m`);
    }
    $('gWay').hidden = !g || flying || room.active;
  }

  const api = {
    get inside() { return room.active; },
    get paused() { return !!modal; },
    get playing() { return playing; },
    canRun: () => !playing || s.energy > 0,
    speed: () => !playing ? 1 : (boost > 0 ? 1.35 : 1) * (s.energy <= 0 ? 0.7 : 1),
    climbed, welcome,
    hallItems: () => doors.filter(d => d.kind === 'hall').map(d => { const [x, y] = front(d, 6); return { name: d.name + ' halls', kind: 'Accommodation hall · ' + d.ref.area, x, y, note: d.ref.blurb + ` ${hallFacts(d.ref)[0].toUpperCase()}${hallFacts(d.ref).slice(1)}.`, colour: d.colour, top: Math.max(...buildings.filter(b => d.ref.match.test(b.name || '')).map(b => b.top)) }; }),
    /** Handle a key press. True means app.js should do nothing more with it. */
    key(e) {
      const k = e.key.toLowerCase();
      if (modal) {
        if (k === 'escape' && !modal.sticky) close();
        else if (/^[1-4]$/.test(k)) box.querySelector(`:is([data-act=answer],[data-act=a].gKey)[data-arg="${k - 1}"]:not(:disabled)`)?.click();
        return true;
      }
      if (!playing) return false;
      if (k === 'e' && action) { action.run(); return true; }
      if (k === 'n') { notebook(); return true; }
      if (k === 'b') { notebook('bag'); return true; }
      if (room.active) { if (k === 'escape') leave(); if (e.code.startsWith('Arrow')) e.preventDefault(); return true; }
      return false;
    },
    /** Turn the view while dragging indoors. */
    look(dx, dy) { room.look.yaw -= dx * 0.004; room.look.pitch = clamp(room.look.pitch - dy * 0.004, -1.2, 1.2); },
    /** Hall and goal markers on the minimap. X and Y turn map metres into pixels. */
    drawMap(c, X, Y) {
      for (const d of doors) if (d.kind === 'hall') {
        c.fillStyle = d.colour; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(X(d.x), Y(d.y), playing && d.id === s.hall ? 7 : 4.5, 0, 7); c.fill(); c.stroke();
      }
      const g = playing && goal(); if (!g) return;
      const x = clamp(X(g.x), 9, c.canvas.width - 9), y = clamp(Y(g.y), 9, c.canvas.height - 9);
      c.strokeStyle = '#ffd35c'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 10 + Math.sin(clock * 4) * 2, 0, 7); c.stroke();
    },
    /** One frame of the game. Draws the room itself when you are indoors. */
    update(dt) {
      if (!playing) return;
      if (!modal || shift || sprint) clock += dt;
      if (shift && (shift.left -= dt) <= 0) endShift(); else if (shift) put2('gShiftT', mmss(shift.left));
      if (sprint && (sprint.left -= dt) <= 0) endSprint(); else if (sprint) put2('gSprintT', mmss(sprint.left));
      if (!modal && boost > 0) boost -= dt;
      const flying = getMode() === 'fly';

      if (room.active) {
        const on = c => keys.has(c) ? 1 : 0;
        const f = on('KeyW') + on('ArrowUp') - on('KeyS') - on('ArrowDown') - stick.y, sd = on('KeyD') - on('KeyA') + stick.x, L = Math.max(1, Math.hypot(f, sd));
        const at = room.update(dt, modal ? { f: 0, s: 0, turn: 0 } : { f: f / L, s: sd / L, turn: (on('ArrowLeft') - on('ArrowRight')) * dt * 1.8, run: on('ShiftLeft') || on('ShiftRight') });
        if (at === 'door' && !modal && f > 0 && Math.cos(room.look.yaw) > 0.3) { leave(); return; }   // walked into the way out
        const home = here.kind === 'hall' && here.id === s.hall;
        offer(modal ? null : at === 'door' ? { text: 'Go outside', run: leave }
          : at === 'counter' ? { text: `Order at ${here.name}`, run: () => shopMenu(here.ref) }
          : at === 'bed' && home ? { text: 'Have a nap', run: sleep } : at === 'desk' && home ? { text: 'Order for your room', run: desk }
          : here.kind === 'lecture' ? (clock - lastPass[here.id] < REST ? { text: 'Passed. Next one soon', run: () => toast(`This lecture runs again in ${mmss(REST - clock + lastPass[here.id])}. Others are open.`) } : { text: 'Start the lecture', run: () => startQuiz(here.ref) }) : null);
        if ((hudT -= dt) <= 0) { hud(null); hudT = 0.15; }
        room.render();
        return;
      }

      const g = goal();
      beam.visible = !!g && !flying;
      if (beam.visible) { const d = Math.hypot(g.x - walker.x, g.y - walker.y), out = g.nx ? 1.4 : 0; beam.position.set(g.x + (g.nx || 0) * out, 30 + (g.nx ? 4.4 : 0) + hAt(g.x, g.y), -(g.y + (g.ny || 0) * out)); beam.scale.set(1 + d / 160, 1, 1 + d / 160); beam.material.opacity = d < 6 ? 0.1 : 0.34; }
      if (flying) { offer(null); coinMesh.count = gooseMesh.count = 0; lostMesh.visible = false; if (job) endParcel(false, 'Parcel returned: no flying on a delivery.'); if (s.favour?.type === 'race') dropFavour('Race off: no flying.'); }
      else if (!modal) {
        const moved = lastPos ? Math.hypot(walker.x - lastPos[0], walker.y - lastPos[1]) : 0;
        if (moved > 20) { if (job) endParcel(false, 'Parcel returned: no map jumps on a delivery.'); }
        else {
          const perKm = getMode() === 'bike' ? 22 : keys.has('ShiftLeft') || keys.has('ShiftRight') ? 75 : 38;   // energy used per kilometre
          const before = s.energy; s.energy = Math.max(0, s.energy - moved * perKm / 1000);
          if (before > 0 && s.energy === 0) toast('Out of energy: no running until you eat or nap.', 'bad');
          if (before >= 25 && s.energy < 25) toast('Getting hungry. Pret, the Co-op or a café will help.');
        }
        lastPos = [walker.x, walker.y];
        if (job && (job.left -= dt) <= 0) endParcel(false, 'Too late: the parcel went back to the Co-op.');
        updateCoins(); updateEggs(dt);
        const goose = updateGeese(dt), person = updateStudents(dt, moved);
        if (modal) return;                                      // a race just finished
        // doors: walk right up to one to go in
        let act = null, away = true;
        for (const d of doors) {
          const inside = d.ref?.outdoors;                       // Curiositea: its counter is inside the campus model
          const [x, y] = inside ? front(d, -2.6) : front(d, 0.8), r = Math.hypot(walker.x - x, walker.y - y);
          if (r > (inside ? 2.6 : 4.5) || walker.level !== 0) continue;
          if (inside) { act = { text: `Order at ${d.name}`, run: () => { here = d; shopMenu(d.ref); } }; continue; }
          if (r < 2) away = false;
          if (r < 1.3 && armed) { offer(null); enter(d); return; }
          const label = { hall: `Go into ${d.name}`, shop: `Go into ${d.name}`, lecture: `Go to a lecture: ${d.ref?.title}`, library: 'Study in the library', climb: 'Go to the climbing wall', grad: 'Go into the Arts Centre' }[d.kind];
          act ||= { text: label, run: () => enter(d) };
        }
        if (away) armed = true;
        if (person) act = { text: `Talk to ${person.name}`, run: () => talk(person) };
        if (!act && goose && s.bag.oats > 0) act = { text: 'Feed the goose', run: () => feed(goose) };
        offer(act);
      } else offer(null);
      if ((hudT -= dt) <= 0) { hud(goal()); hudT = 0.15; }
    }
  };
  const put2 = (id, text) => { const el = $(id); if (el && el.textContent !== text) el.textContent = text; };
  coinMesh.visible = eggMesh.visible = gooseMesh.visible = true; eggMesh.count = 0;
  if (location.hostname === '127.0.0.1') api.debug = { get s() { return s; }, set s(v) { s = v; }, doors, coins, eggs, geese, room, enter, leave, begin, front, get modal() { return modal; }, get shift() { return shift; }, get job() { return job; }, checkQuests, startParcel, students, talk, offerFavour, load, save };
  return api;
}
