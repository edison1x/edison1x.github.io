/**
 * Inside the Sports and Wellness Hub: the climbing wall, with a climbing game.
 *
 * Facts from Warwick Sport and climbing listings: walls up to 15 m with a 5 m
 * overhang, about 20 auto-belays, lead and top-rope lines, an Olympic-standard
 * speed wall, and 750 m² of bouldering. No floor plan is published, so the hall
 * follows the order of the real centre as described by a regular: the
 * auto-belay zone (with the speed wall), then the lead wall, then bouldering.
 * It is an impression, not a survey.
 *
 * Wall geometry: each section is a flat panel along the x axis. A point on it is
 * given by (u, v): u metres along the wall from the section's left edge, v metres
 * up the panel surface. The panel leans by `tilt` radians: positive = overhang
 * (leaning out over the climber), negative = slab (leaning back).
 *   P(u, v) = (x0 + u, v cos(tilt), v sin(tilt))
 *   normal  = (0, -sin(tilt), cos(tilt))   (points out of the wall into the room)
 *
 * Game: tap a glowing hold of your route to move the right hand onto it; your
 * feet follow automatically. Pump builds faster on steep walls and small holds;
 * hold "Shake out" on a good hold to recover. At 100% pump you fall: on a roped
 * route the auto-belay lowers you, in the bouldering cave you drop onto the mats.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ------------------------------------------------------------------ layout
/**
 * Zones of the hall, left to right, and the wall sections in each.
 * kind: 'auto' (auto-belay), 'lead' (clip quickdraws) or 'boulder' (no rope, mats).
 * pump: how hard the wall angle is on the arms.
 */
const ZONES = [
  { id: 'auto', name: 'Auto-belays', note: 'Clip in and climb: the auto-belay takes in the rope and lowers you.' },
  { id: 'lead', name: 'Lead wall', note: 'Clip each quickdraw as you pass it. Skip one and a fall gets much longer.' },
  { id: 'boulder', name: 'Bouldering', note: 'Short, powerful problems over deep mats. No rope: top out with both hands.' }
];
const SECTIONS = [
  { id: 'aslab', zone: 'auto', name: 'Auto-belay slab', tilt: -0.12, width: 6, height: 15, pump: 0.45 },
  { id: 'avert', zone: 'auto', name: 'Auto-belay wall', tilt: 0.04, width: 7, height: 15, pump: 0.7 },
  { id: 'speed', zone: 'auto', name: 'Speed wall', tilt: 0.087, width: 6, height: 15, pump: 0.8, speed: true },   // 5 degree overhang, as standard
  { id: 'lvert', zone: 'lead', name: 'Lead wall', tilt: 0.05, width: 8, height: 15, pump: 0.8 },
  { id: 'lover', zone: 'lead', name: 'Lead overhang', tilt: Math.atan(5 / 15), width: 10, height: 15, pump: 1.25 },
  { id: 'bslab', zone: 'boulder', name: 'Boulder slab', tilt: -0.22, width: 5, height: 4.2, pump: 0.6 },
  { id: 'bvert', zone: 'boulder', name: 'Boulder wall', tilt: 0.1, width: 6, height: 4.5, pump: 1.0 },
  { id: 'bcave', zone: 'boulder', name: 'Bouldering cave', tilt: 0.55, width: 7, height: 4.6, pump: 1.6 },
  { id: 'broof', zone: 'boulder', name: 'The roof', tilt: 0.85, width: 6, height: 4.4, pump: 2.0 }
];
const GAP = 0.6, ZONE_GAP = 3;   // pillar between sections; wider divider between zones
{
  let x = 0, prev = null;
  for (const s of SECTIONS) {
    s.gap = prev ? (prev.zone === s.zone ? GAP : ZONE_GAP) : 0;
    x += s.gap;
    s.x0 = x; x += s.width; prev = s;
    s.rope = s.zone !== 'boulder';
    s.up = new THREE.Vector3(0, Math.cos(s.tilt), Math.sin(s.tilt));
    s.n = new THREE.Vector3(0, -Math.sin(s.tilt), Math.cos(s.tilt));
  }
  for (const z of ZONES) {
    const ss = SECTIONS.filter(s => s.zone === z.id);
    z.x0 = ss[0].x0; z.x1 = ss[ss.length - 1].x0 + ss[ss.length - 1].width;
  }
}
const WALL_LEN = SECTIONS[SECTIONS.length - 1].x0 + SECTIONS[SECTIONS.length - 1].width;

/**
 * Routes: section, u position of the line, colour, grade, seed.
 * step: typical vertical gap between hand holds; spread: sideways wander;
 * mix: chance of each hold type [jug, pinch, sloper, crimp].
 */
const ROUTES = [
  // auto-belay zone
  { id: 'g', name: 'Green', grade: '4', sec: 'aslab', u: 1.8, color: 0x2fa84f, step: 0.5, spread: 0.35, mix: [0.7, 0.2, 0.1, 0] },
  { id: 'y', name: 'Yellow', grade: '5', sec: 'aslab', u: 4.3, color: 0xf2c615, step: 0.58, spread: 0.45, mix: [0.45, 0.25, 0.2, 0.1] },
  { id: 'b', name: 'Blue', grade: '5+', sec: 'avert', u: 2.0, color: 0x2f6fd6, step: 0.6, spread: 0.45, mix: [0.45, 0.25, 0.1, 0.2] },
  { id: 't', name: 'Teal', grade: '6a', sec: 'avert', u: 5.0, color: 0x18a6a6, step: 0.66, spread: 0.55, mix: [0.35, 0.25, 0.15, 0.25] },
  { id: 's', name: 'Speed lane', grade: '15 m', sec: 'speed', u: 1.6, color: 0xc7262c, step: 0.72, spread: 0.45, mix: [0.8, 0.2, 0, 0], speed: true },
  // lead wall
  { id: 'o', name: 'Orange', grade: '6a+', sec: 'lvert', u: 2.4, color: 0xf07a1a, step: 0.7, spread: 0.6, mix: [0.3, 0.25, 0.15, 0.3], lead: true },
  { id: 'r', name: 'Red', grade: '6c', sec: 'lover', u: 2.8, color: 0xd8262f, step: 0.75, spread: 0.6, mix: [0.3, 0.25, 0.2, 0.25], lead: true },
  { id: 'k', name: 'Black', grade: '7a', sec: 'lover', u: 7.0, color: 0x1b1b1d, step: 0.85, spread: 0.75, mix: [0.15, 0.25, 0.25, 0.35], lead: true },
  // bouldering
  { id: 'w', name: 'White', grade: 'V1', sec: 'bslab', u: 2.5, color: 0xf2f2f2, step: 0.55, spread: 0.45, mix: [0.5, 0.2, 0.2, 0.1] },
  { id: 'l', name: 'Lime', grade: 'V2', sec: 'bvert', u: 3.0, color: 0x9bd13b, step: 0.6, spread: 0.55, mix: [0.4, 0.25, 0.15, 0.2] },
  { id: 'p', name: 'Purple', grade: 'V3', sec: 'bcave', u: 3.5, color: 0x7a3fc4, step: 0.62, spread: 0.55, mix: [0.4, 0.3, 0.2, 0.1] },
  { id: 'i', name: 'Pink', grade: 'V5', sec: 'broof', u: 3.0, color: 0xf05aa6, step: 0.7, spread: 0.65, mix: [0.3, 0.3, 0.25, 0.15] }
];
/** Grip quality per hold type: how much it costs to hang on (1 = hardest). */
const GRIP = { jug: 0.2, pinch: 0.55, sloper: 0.75, crimp: 1, foot: 1 };
const TYPES = ['jug', 'pinch', 'sloper', 'crimp'];

const ARM = [0.32, 0.3], LEG = [0.44, 0.44];   // upper/lower limb lengths, metres
const REACH = 1.85;                             // max hand-to-hand distance for a move

// ------------------------------------------------------------------ helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const secById = id => SECTIONS.find(s => s.id === id);
/** World position of wall point (u, v) on section s, pushed out from the wall by `off` metres. */
function wallPoint(s, u, v, off = 0, out = new THREE.Vector3()) {
  return out.set(s.x0 + u, 0, 0).addScaledVector(s.up, v).addScaledVector(s.n, off);
}

/**
 * Two-bone inverse kinematics: from joint A to target T with bone lengths l1, l2,
 * bending towards `pole`. Returns [middle joint, end point]. If the target is out
 * of reach the limb points straight at it.
 */
function ik(A, T, l1, l2, pole) {
  const d0 = T.clone().sub(A), dist = d0.length() || 1e-6;
  const dir = d0.divideScalar(dist);
  const d = Math.min(dist, l1 + l2 - 1e-3);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return [A.clone().addScaledVector(dir, a).addScaledVector(p, h), A.clone().addScaledVector(dir, d)];
}

// ------------------------------------------------------------------ textures
/** Climbing-wall panel: painted plywood with a grid of bolt holes (T-nuts) every 20 cm. */
function panelTexture(base) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), r = rng(9);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; x.fillRect(r() * S, r() * S, 2, 2); }
  for (let i = 0; i < 400; i++) { x.fillStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.arc(r() * S, r() * S, 2 + r() * 8, 0, 7); x.fill(); } // chalk marks
  x.fillStyle = 'rgba(20,20,20,0.75)';
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { x.beginPath(); x.arc(i * 51.2 + 25.6, j * 51.2 + 25.6, 3.2, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; x.strokeRect(1, 1, S - 2, S - 2);   // panel edge every 2 m
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** Blue crash-mat vinyl with seams. */
function matTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#1f4f9e'; x.fillRect(0, 0, S, S);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, S / 2 - 2, S, 4); x.fillRect(S / 2 - 2, 0, 4, S);
  for (let i = 0; i < 600; i++) { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(Math.random() * S, Math.random() * S, 3, 3); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ hold shapes
/** One geometry per hold type, built in hold space: x along the wall, y up the wall, z out of it. */
function holdGeometries() {
  const g = {};
  // jug: a big rounded bucket with a lip
  g.jug = new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  g.jug.scale(1.25, 0.8, 0.75); g.jug.rotateX(Math.PI / 2); g.jug.rotateX(-0.35);
  // pinch: an upright lozenge
  g.pinch = new THREE.CapsuleGeometry(0.045, 0.17, 6, 10);
  g.pinch.scale(1.2, 1, 0.9); g.pinch.translate(0, 0, 0.04);
  // sloper: a wide shallow dome
  g.sloper = new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  g.sloper.scale(1, 0.75, 0.35); g.sloper.rotateX(Math.PI / 2);
  // crimp: a thin rail
  g.crimp = new THREE.BoxGeometry(0.17, 0.035, 0.05); g.crimp.translate(0, 0, 0.025);
  // foot chip
  g.foot = new THREE.SphereGeometry(0.045, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.foot.scale(1.2, 0.8, 0.6); g.foot.rotateX(Math.PI / 2);
  for (const k in g) g[k].computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ factory
/**
 * Create the climbing hall. `ui` is the set of DOM elements it drives; onExit is
 * called when the player goes back to campus.
 */
export function createClimbing(renderer, { onExit }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x30343a);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.fog = new THREE.Fog(0x30343a, 40, 90);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 200);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true; orbit.enabled = false;
  orbit.maxPolarAngle = Math.PI * 0.55; orbit.minDistance = 3; orbit.maxDistance = 45;

  // ---------------- lighting: daylight from high windows plus ceiling panels
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x404448, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(WALL_LEN * 0.5, 22, 26); key.target.position.set(WALL_LEN * 0.5, 4, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 20, bottom: -6, near: 1, far: 70 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
  scene.add(key, key.target);

  // ---------------- hall shell
  const HALL = { x0: -6, x1: WALL_LEN + 6, z1: 30, h: 17.5 };
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xd9dbdd, emissive: 0x5a5e63, roughness: 0.9, side: THREE.BackSide });   // faint glow so the ceiling isn't black
  const shell = new THREE.Mesh(new THREE.BoxGeometry(HALL.x1 - HALL.x0, HALL.h, HALL.z1 + 6), shellMat);
  shell.position.set((HALL.x0 + HALL.x1) / 2, HALL.h / 2, HALL.z1 / 2 - 3);
  shell.receiveShadow = true;
  scene.add(shell);
  // polished concrete floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL.x1 - HALL.x0, HALL.z1 + 6),
    new THREE.MeshStandardMaterial({ color: 0x8f9192, roughness: 0.35, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(shell.position.x, 0.01, shell.position.z);
  floor.receiveShadow = true; scene.add(floor);
  // ceiling light panels and high windows on the back wall
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4 });
  for (let x = HALL.x0 + 4; x < HALL.x1 - 2; x += 6) for (let z = 3; z < HALL.z1; z += 7) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 0.6), lightMat); l.position.set(x, HALL.h - 0.3, z); scene.add(l);
  }
  const winMat = new THREE.MeshStandardMaterial({ color: 0xbfd6ea, emissive: 0xa9c6e2, emissiveIntensity: 0.9, roughness: 0.1 });
  for (let x = HALL.x0 + 3; x < HALL.x1 - 3; x += 5) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), winMat); w.position.set(x, 13.5, HALL.z1 + 2.95); w.rotation.y = Math.PI; scene.add(w);
  }
  // steel roof trusses
  const steel = new THREE.MeshStandardMaterial({ color: 0x5d6166, roughness: 0.5, metalness: 0.6 });
  for (let x = HALL.x0 + 2; x < HALL.x1; x += 8) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, HALL.z1 + 6), steel); t.position.set(x, HALL.h - 0.35, shell.position.z); scene.add(t);
  }

  // ---------------- wall panels, pillars, mats
  const panelColors = { aslab: '#c9cdd2', avert: '#a9b1ba', speed: '#2f4f8f', lvert: '#9aa3ad', lover: '#5b6470', bslab: '#d6d0c4', bvert: '#8fa3b8', bcave: '#3c4a5c', broof: '#4a3c5c' };
  for (const s of SECTIONS) {
    const tex = panelTexture(panelColors[s.id]); tex.repeat.set(s.width / 2, s.height / 2);
    const geo = new THREE.PlaneGeometry(s.width, s.height); geo.translate(s.width / 2, s.height / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.matrixAutoUpdate = false;
    m.matrix.makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n).setPosition(s.x0, 0, 0);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    // side cheeks so overhangs and slabs look solid from the side
    const top = wallPoint(s, 0, s.height);
    for (const ux of [0, s.width]) {
      const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(top.z, top.y), new THREE.Vector2(Math.min(0, top.z) - 0.6, top.y), new THREE.Vector2(Math.min(0, top.z) - 0.6, 0)]);
      const cheek = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.8, side: THREE.DoubleSide }));
      cheek.rotation.y = -Math.PI / 2; cheek.position.x = s.x0 + ux; scene.add(cheek);
    }
    // crash mats in front: deep under bouldering, thinner under roped walls
    const depth = s.rope ? 3.5 : 8, thick = s.rope ? 0.12 : 0.45;
    const mt = matTexture(); mt.repeat.set((s.width + s.gap) / 2, depth / 2);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(s.width + s.gap, thick, depth), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.6 }));
    mat.geometry.translate(-s.gap / 2, 0, 0);
    mat.position.set(s.x0 + s.width / 2, thick / 2, depth / 2);
    mat.receiveShadow = true; scene.add(mat);
    s.matTop = thick;
  }
  // pillars between sections (plain white wall between zones)
  for (let i = 1; i < SECTIONS.length; i++) {
    const s = SECTIONS[i];
    const h = s.gap > GAP ? HALL.h : Math.max(SECTIONS[i - 1].height, s.height);
    const p = new THREE.Mesh(new THREE.BoxGeometry(s.gap, h, 0.6), new THREE.MeshStandardMaterial({ color: s.gap > GAP ? 0xe3e5e7 : 0x2b2f35, roughness: 0.8 }));
    p.position.set(s.x0 - s.gap / 2, h / 2, -0.3); scene.add(p);
  }
  // back wall above every bouldering section (the hall wall continues up to the roof)
  for (const s of SECTIONS.filter(x => x.zone === 'boulder')) {
    const top = wallPoint(s, 0, s.height);
    const back = new THREE.Mesh(new THREE.BoxGeometry(s.width, HALL.h - top.y, 0.4), new THREE.MeshStandardMaterial({ color: 0xcfd2d5, roughness: 0.9 }));
    back.position.set(s.x0 + s.width / 2, top.y + (HALL.h - top.y) / 2, -0.4); scene.add(back);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(s.width, 0.25, top.z + 0.6), new THREE.MeshStandardMaterial({ color: 0x2b2f35 }));
    lip.position.set(s.x0 + s.width / 2, top.y + 0.12, top.z / 2 - 0.3); scene.add(lip);
  }

  // ---------------- zone signs: big printed banners above each zone
  function sign(text, sub, w) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#1d1b22'; x.fillRect(0, 0, 1024, 256);
    x.fillStyle = '#e4572e'; x.fillRect(0, 0, 18, 256);
    x.fillStyle = '#fff'; x.font = '800 110px Figtree, system-ui, sans-serif'; x.fillText(text, 54, 130);
    x.fillStyle = '#b9b3c4'; x.font = '500 46px Figtree, system-ui, sans-serif'; x.fillText(sub, 56, 210);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t }));
  }
  const ZONE_SUB = { auto: 'Auto-belays · speed wall', lead: 'Lead · 15 m · 5 m overhang', boulder: '750 m² · about 100 problems' };
  for (const z of ZONES) {
    const sg = sign(z.name, ZONE_SUB[z.id], Math.min(9, z.x1 - z.x0));
    const tall = z.id !== 'boulder';
    sg.position.set((z.x0 + z.x1) / 2, tall ? 16.0 : 7.2, tall ? 1.2 : 2.0);
    scene.add(sg);
  }
  // reception desk by the entrance, so the hall reads as the real "first thing you see"
  {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.6 }));
    desk.position.set(HALL.x0 + 7, 0.55, HALL.z1 - 3); desk.castShadow = true; scene.add(desk);
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.06, 1.4), new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.4 }));
    top.position.set(HALL.x0 + 7, 1.13, HALL.z1 - 3); scene.add(top);
    for (let i = 0; i < 4; i++) {   // benches facing the walls
      const b = new THREE.Mesh(new THREE.BoxGeometry(3, 0.45, 0.6), new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.7 }));
      b.position.set(8 + i * 14, 0.22, 11); b.castShadow = true; scene.add(b);
    }
  }

  // ---------------- holds
  const HG = holdGeometries();
  const holdMats = {};
  const drawMat = new THREE.MeshStandardMaterial({ color: 0x2b6fd6, roughness: 0.6 });
  const steelBright = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.9 });
  const matFor = (color, type) => (holdMats[color + type] ||= new THREE.MeshStandardMaterial({ color, roughness: type === 'sloper' ? 0.6 : 0.75 }));
  const basis = new THREE.Matrix4();

  /** Place a hold mesh on section s at (u, v), turned by `spin` radians on the wall. */
  function placeHold(s, u, v, type, mat, spin = 0) {
    const m = new THREE.Mesh(HG[type], mat);
    m.matrixAutoUpdate = false;
    basis.makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n).setPosition(wallPoint(s, u, v));
    m.matrix.copy(basis).multiply(new THREE.Matrix4().makeRotationZ(spin));
    scene.add(m);   // holds are small: no shadow casting keeps draw calls down
    return m;
  }

  /**
   * Generate a route's holds. Hand holds zig-zag up the line; small foot chips
   * sit between them. The first two are the start holds, the last is the top.
   */
  const occupied = [];   // [section id, u, v] of route holds, to keep decoration clear
  for (const R of ROUTES) {
    const s = secById(R.sec), r = rng(R.id.charCodeAt(0) * 977);
    const pick = () => { let x = r(), k = 0; while (k < 3 && x > R.mix[k]) { x -= R.mix[k]; k++; } return TYPES[k]; };
    R.hands = []; R.feet = [];
    let v = 1.35, side = -1;
    R.hands.push({ u: R.u - 0.25, v, type: 'jug' }, { u: R.u + 0.25, v: v + 0.1, type: 'jug' });
    v += 0.1;
    const topV = s.height - 0.55;
    while (v < topV - 0.2) {
      v = Math.min(topV - 0.2, v + R.step * (0.75 + r() * 0.5));
      side = -side;
      const u = clamp(R.u + side * R.spread * (0.4 + r() * 0.6), 0.5, s.width - 0.5);
      R.hands.push({ u, v, type: pick() });
    }
    R.hands.push({ u: R.u, v: topV, type: 'jug', top: true });
    // foot chips: two per hand hold, offset below and to the side
    for (let v2 = 0.3; v2 < topV - 1.2; v2 += 0.38) R.feet.push({ u: clamp(R.u + (r() - 0.5) * 1.1, 0.3, s.width - 0.3), v: v2, type: 'foot' });
    // hand holds are separate meshes (they are tapped and glow); foot chips are one instanced mesh per route
    const feetMesh = new THREE.InstancedMesh(HG.foot, matFor(R.color, 'foot'), R.feet.length);
    R.feet.forEach((h, k) => feetMesh.setMatrixAt(k, basis.makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n).setPosition(wallPoint(s, h.u, h.v))));
    scene.add(feetMesh);
    for (const h of [...R.hands, ...R.feet]) {
      if (h.type !== 'foot') {
        h.mesh = placeHold(s, h.u, h.v, h.type, new THREE.MeshStandardMaterial({ color: R.color, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0 }), (r() - 0.5) * 0.8);
        h.mesh.userData.hold = h;
      }
      h.route = R; h.sec = s;
      h.pos = wallPoint(s, h.u, h.v, h.type === 'jug' ? 0.1 : 0.06);
      occupied.push([s.id, h.u, h.v]);
    }
    // start marker tape
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.06), new THREE.MeshBasicMaterial({ color: R.color }));
    tape.matrixAutoUpdate = false;
    tape.matrix.makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n).setPosition(wallPoint(s, R.u, 0.85, 0.005));
    scene.add(tape);
    // auto-belay box at the top of auto-belay routes
    if (s.zone === 'auto') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.25), new THREE.MeshStandardMaterial({ color: 0x1d6f3a, roughness: 0.5 }));
      R.anchor = wallPoint(s, R.u, s.height + 0.6, 0.3);
      box.position.copy(R.anchor); scene.add(box);
    }
    // lead routes: a bolt with a quickdraw every 1.2 m, and lower-off chains at the top
    if (R.lead) {
      R.draws = [];
      for (let v2 = 2.2; v2 < s.height - 1.2; v2 += 1.2) {
        const d = { v: v2, u: R.u + 0.4, clipped: false };
        d.bolt = wallPoint(s, d.u, d.v, 0.03);
        d.biner = wallPoint(s, d.u, d.v - 0.2, 0.08);   // rope runs through the lower karabiner
        d.mesh = new THREE.Group();
        const dog = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.012), drawMat);
        const kb1 = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), steelBright);
        const kb2 = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 12), steelBright);
        kb1.position.y = 0.08; kb2.position.y = -0.1; kb1.rotation.y = kb2.rotation.y = Math.PI / 2;
        d.mesh.add(dog, kb1, kb2);
        d.mesh.position.copy(wallPoint(s, d.u, d.v - 0.08, 0.06));
        d.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n));
        d.glow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe4572e, transparent: true, opacity: 0 }));
        d.glow.position.copy(d.biner); scene.add(d.glow);
        scene.add(d.mesh);
        R.draws.push(d);
      }
      R.chains = wallPoint(s, R.u, s.height - 0.25, 0.08);
      const ch = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), steelBright);
      ch.position.copy(R.chains); scene.add(ch);
      R.belay = new THREE.Vector3(s.x0 + R.u - 1.2, 0.95, 2.4);   // belayer's belay device position
    }
  }

  // decoration: holds of other colours across every panel, kept clear of route holds
  {
    const deco = {};   // hold type -> [[matrix, colour]], drawn as one instanced mesh per type
    const r = rng(4242), cols = [0x2fa84f, 0xf2c615, 0x2f6fd6, 0xf07a1a, 0xd8262f, 0x7a3fc4, 0xf05aa6, 0xe9e9e9, 0x18a6a6, 0x8b5a2b];
    for (const s of SECTIONS) {
      const n = Math.round(s.width * s.height * 0.75);
      for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
        const u = 0.2 + r() * (s.width - 0.4), v = 0.4 + r() * (s.height - 0.6);
        if (occupied.some(([id, ou, ov]) => id === s.id && Math.hypot(ou - u, ov - v) < 0.45)) continue;
        const type = r() < 0.15 ? 'foot' : TYPES[Math.floor(r() * 4)];
        basis.makeBasis(new THREE.Vector3(1, 0, 0), s.up, s.n).setPosition(wallPoint(s, u, v)).multiply(new THREE.Matrix4().makeRotationZ(r() * 6.28));
        (deco[type] ||= []).push([basis.clone(), cols[Math.floor(r() * cols.length)]]);
        i++;
      }
      // a few geometric volumes
      for (let k = 0; k < Math.round(s.width / 3); k++) {
        const vol = new THREE.Mesh(new THREE.TetrahedronGeometry(0.6 + r() * 0.5), new THREE.MeshStandardMaterial({ color: [0xe8e2d0, 0x6a7d8f, 0xc76b3a][k % 3], roughness: 0.6 }));
        const u = 0.8 + r() * (s.width - 1.6), v = 1 + r() * (s.height - 2);
        if (occupied.some(([id, ou, ov]) => id === s.id && Math.hypot(ou - u, ov - v) < 1.0)) continue;
        vol.position.copy(wallPoint(s, u, v, 0.15)); vol.rotation.set(r() * 3, r() * 3, r() * 3); vol.castShadow = true;
        scene.add(vol);
      }
    }
    const c = new THREE.Color();
    for (const [type, list] of Object.entries(deco)) {
      const im = new THREE.InstancedMesh(HG[type], new THREE.MeshStandardMaterial({ roughness: 0.75 }), list.length);
      list.forEach(([m, col], k) => { im.setMatrixAt(k, m); im.setColorAt(k, c.setHex(col)); });
      scene.add(im);
    }
  }

  // ---------------- climber figure
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98f6a, roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xe4572e, roughness: 0.8 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.9 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const climber = new THREE.Group(); scene.add(climber);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 6, 12), shirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skin);
  const harness = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  climber.add(torso, head, harness);
  const seg = (mat, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, 1, 8), mat); m.castShadow = true; climber.add(m); return m; };
  const limbs = {
    lh: [seg(shirt, 0.05), seg(skin, 0.04)], rh: [seg(shirt, 0.05), seg(skin, 0.04)],
    lf: [seg(trousers, 0.07), seg(trousers, 0.055)], rf: [seg(trousers, 0.07), seg(trousers, 0.055)]
  };
  const ends = { lh: new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), skin), rh: new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), skin),
    lf: new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), shoe), rf: new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), shoe) };
  for (const k in ends) climber.add(ends[k]);
  torso.castShadow = head.castShadow = true;
  // rope: a polyline from the belay (auto-belay box or belayer) through clipped quickdraws to the harness
  const ROPE_MAX = 24;
  const rope = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROPE_MAX * 3), 3)),
    new THREE.LineBasicMaterial({ color: 0x2b8a3e }));
  rope.frustumCulled = false; scene.add(rope);
  function setRope(points) {
    const p = rope.geometry.attributes.position;
    points.slice(0, ROPE_MAX).forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z));
    rope.geometry.setDrawRange(0, Math.min(points.length, ROPE_MAX));
    p.needsUpdate = true;
  }

  // belayer for lead routes: a simple standing figure holding the rope
  const belayer = new THREE.Group();
  {
    const top = new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 6, 12), top); body.position.y = 1.25;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skin); hd.position.y = 1.72;
    const legGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.85, 8);
    const l1 = new THREE.Mesh(legGeo, trousers), l2 = new THREE.Mesh(legGeo, trousers);
    l1.position.set(-0.1, 0.45, 0); l2.position.set(0.1, 0.45, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.55, 8), top); arm.position.set(0.2, 1.1, -0.18); arm.rotation.x = 1.1;
    for (const m of [body, hd, l1, l2, arm]) { m.castShadow = true; belayer.add(m); }
    belayer.visible = false; scene.add(belayer);
  }

  /** Point a limb segment (a unit cylinder) from a to b. */
  const Y = new THREE.Vector3(0, 1, 0);
  function stretch(m, a, b) {
    const d = b.clone().sub(a), len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(Y, d.divideScalar(len || 1));
    m.scale.set(1, len, 1);
  }

  // ---------------- game state
  const st = {
    route: null, sec: null, mode: 'browse',   // browse | climb | fall | done
    hold: { lh: null, rh: null, lf: null, rf: null },     // hold objects (or ground points)
    pos: {}, from: {}, to: {}, anim: {},                   // current limb points and tweens
    pump: 0, moves: 0, t0: 0, time: 0, shake: false, fallV: 0, lowerY: 0, msgTimer: 0,
    clips: 0, warned: -1, stopY: null, hangUntil: 0, topped: false   // lead climbing
  };
  const ui = {
    root: document.getElementById('climbUI'), routes: document.getElementById('routeList'), list: document.getElementById('cRoutes'),
    hud: document.getElementById('cHud'), name: document.getElementById('hName'), pump: document.querySelector('#hPump i'),
    pumpTxt: document.getElementById('hPumpTxt'), stats: document.getElementById('hStats'), msg: document.getElementById('cMsg'),
    shake: document.getElementById('hShake'), clip: document.getElementById('hClip')
  };
  let best = {};
  try { best = JSON.parse(localStorage.getItem('wx-climb') || '{}'); } catch (e) { best = {}; }

  /** Route list grouped by zone; tapping a zone heading moves the camera to it. */
  function renderRouteList() {
    const fmt = t => t < 60 ? t.toFixed(1) + ' s' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    ui.routes.innerHTML = ZONES.map(z => `<li class="zone"><button data-z="${z.id}"><b>${z.name}</b><small>${z.note}</small></button></li>` +
      ROUTES.filter(R => secById(R.sec).zone === z.id).map(R => {
        const s = secById(R.sec), b = best[R.id];
        return `<li><button data-r="${R.id}"><i style="background:#${R.color.toString(16).padStart(6, '0')}"></i>
          <span><b>${R.name} · ${R.grade}</b><small>${s.name}${R.lead ? ` · ${R.draws.length} quickdraws` : ''}</small></span>
          <small class="best">${b ? 'Best ' + fmt(b.time) : ''}</small></button></li>`;
      }).join('')).join('');
  }
  ui.routes.addEventListener('click', e => {
    const b = e.target.closest('button[data-r]'); if (b) { startRoute(ROUTES.find(R => R.id === b.dataset.r)); return; }
    const z = e.target.closest('button[data-z]'); if (z) viewZone(ZONES.find(q => q.id === z.dataset.z));
  });

  function message(html, ms = 2200) {
    ui.msg.innerHTML = html; ui.msg.hidden = false;
    st.msgTimer = ms ? performance.now() + ms : Infinity;
  }

  /** Put the climber on the start holds of route R. */
  function startRoute(R) {
    const s = secById(R.sec);
    st.route = R; st.sec = s; st.mode = 'climb';
    st.hold = { lh: R.hands[0], rh: R.hands[1], lf: R.feet[1] || R.feet[0], rf: R.feet[2] || R.feet[0] };
    for (const k in st.hold) { st.pos[k] = st.hold[k].pos.clone(); st.anim[k] = null; }
    st.pump = 0; st.moves = 0; st.t0 = 0; st.time = 0; st.shake = false;
    st.clips = 0; st.warned = -1; st.stopY = null; st.hangUntil = 0; st.topped = false; st.fell = false;
    if (R.draws) for (const d of R.draws) d.clipped = false;
    belayer.visible = !!R.lead;
    if (R.lead) { belayer.position.set(R.belay.x, 0, R.belay.z + 0.2); belayer.lookAt(R.belay.x + 1, 0, 0); }
    ui.clip.hidden = !R.lead;
    ui.list.hidden = true; ui.hud.hidden = false; ui.msg.hidden = true;
    ui.name.textContent = `${R.name} · ${R.grade} · ${s.name}`;
    orbit.enabled = true;
    // camera: behind the climber, out from the wall
    const c = wallPoint(s, R.u, 1.6, 0);
    orbit.target.copy(c);
    camera.position.copy(c).add(new THREE.Vector3(1.5, 1.2, 6.5));
    updateReach();
    message(R.lead ? `Lead climb: tap the glowing holds, and press <b>Clip</b> (or C) when a quickdraw glows.`
      : R.speed ? `Speed lane: the clock starts on your first move. Go!`
      : `Tap the glowing <b>${R.name.toLowerCase()}</b> holds to climb. Your feet follow.`, 3600);
  }

  function backToList() {
    st.mode = 'browse'; st.route = null;
    ui.list.hidden = false; ui.hud.hidden = true; ui.msg.hidden = true;
    renderRouteList();
    for (const R of ROUTES) for (const h of R.hands) h.mesh.material.emissiveIntensity = 0;
    climber.visible = false; rope.visible = false; belayer.visible = false;
    for (const R of ROUTES) if (R.draws) for (const d of R.draws) d.glow.material.opacity = 0;
    viewWall();
  }

  /** Whole hall, seen from the entrance. */
  function viewWall() {
    orbit.enabled = true;
    orbit.target.set(WALL_LEN / 2, 6, 0);
    camera.position.set(WALL_LEN / 2, 9, 44);
  }
  /** One zone, closer up. */
  function viewZone(z) {
    const w = z.x1 - z.x0, tall = z.id !== 'boulder';
    orbit.target.set((z.x0 + z.x1) / 2, tall ? 6.5 : 2.4, 1);
    camera.position.set((z.x0 + z.x1) / 2 + 2, tall ? 7 : 3.2, w * 0.9 + (tall ? 8 : 5));
  }

  // ---------------- lead climbing
  const hipV = () => (st.hold.lf.v + st.hold.rf.v) / 2 + 0.9;
  /** The next quickdraw to clip, if it is within reach of a hand. */
  function clipTarget() {
    const R = st.route;
    if (!R?.lead || st.mode !== 'climb') return null;
    const d = R.draws[st.clips];
    if (!d) return null;
    const handTop = Math.max(st.hold.lh.v, st.hold.rh.v);
    return d.v <= handTop + 0.25 && d.v >= hipV() - 1.3 ? d : null;
  }
  function clip() {
    const d = clipTarget();
    if (!d) { if (st.route?.lead && st.mode === 'climb') message('No quickdraw in reach yet', 1200); return; }
    // reach down with the hand on the better hold's other side, then go back to the hold
    const k = GRIP[st.hold.lh.type] <= GRIP[st.hold.rh.type] ? 'rh' : 'lh';
    const back = st.hold[k];
    moveLimb(k, { pos: d.biner }, 0.25); st.hold[k] = back;
    setTimeout(() => moveLimb(k, back, 0.25), 300);
    d.clipped = true; st.clips++;
    st.pump = Math.min(100, st.pump + 1.5 + st.sec.pump * 2);   // holding on with one hand while clipping is tiring
    if (!st.t0) st.t0 = performance.now();
    message(`Clipped ${st.clips} of ${st.route.draws.length}`, 900);
  }
  /** Warn once per quickdraw when the climber has gone past it without clipping. */
  function checkRunout() {
    const R = st.route;
    if (!R?.lead || st.mode !== 'climb') return;
    const d = R.draws[st.clips];
    if (d && hipV() > d.v + 0.6 && st.warned !== st.clips) {
      st.warned = st.clips;
      message('You climbed past a quickdraw. Clip it now, or a fall will be long!', 2600);
    }
  }
  /** Height (wall v) of the highest clipped point: the rope catches you below it. */
  const lastClipV = () => st.clips ? st.route.draws[st.clips - 1].v - 0.2 : 0;

  // ---------------- move logic
  const torsoC = new THREE.Vector3();
  const avg = (...ps) => ps.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(ps.length);

  /** Which hand would take hold h, or null with a reason if it's out of reach. */
  function planMove(h) {
    if (h === st.hold.lh || h === st.hold.rh) {
      // matching: bring the other hand onto the same hold
      const k = h === st.hold.lh ? 'rh' : 'lh';
      return { hand: k };
    }
    // use the hand that is currently lower; if level, the one further from the target
    const L = st.hold.lh, R = st.hold.rh;
    let hand = L.v < R.v - 0.05 ? 'lh' : R.v < L.v - 0.05 ? 'rh' : (Math.abs(h.u - L.u) > Math.abs(h.u - R.u) ? 'lh' : 'rh');
    const other = st.hold[hand === 'lh' ? 'rh' : 'lh'];
    if (h.pos.distanceTo(other.pos) > REACH) {
      // maybe the other hand can reach instead
      const alt = hand === 'lh' ? 'rh' : 'lh';
      if (h.pos.distanceTo(st.hold[hand].pos) <= REACH) hand = alt; else return { err: 'Too far from your other hand' };
    }
    const feetTop = Math.max(st.hold.lf.v, st.hold.rf.v);
    if (h.v - feetTop > 2.6) return { err: 'Too high: get your feet up first', needFeet: true, hand };
    if (h.v < Math.min(st.hold.lf.v, st.hold.rf.v)) return { err: 'That one is below your feet' };
    return { hand };
  }

  /** Move the lower foot up to the best foothold under the hands, if the body is stretched out. */
  function stepFeetUp(force) {
    const R = st.route;
    const handsLow = Math.min(st.hold.lh.v, st.hold.rh.v), handsMid = (st.hold.lh.u + st.hold.rh.u) / 2;
    for (let pass = 0; pass < 2; pass++) {
      const k = st.hold.lf.v <= st.hold.rf.v ? 'lf' : 'rf', other = k === 'lf' ? 'rf' : 'lf';
      const feetGap = handsLow - st.hold[k].v;
      if (!force && feetGap < 1.2) return;
      // candidates: foot chips and hand holds well below the hands, within a step of the other foot
      const cands = [...R.feet, ...R.hands.filter(h => !h.top)].filter(f =>
        f !== st.hold[other] && f.v > st.hold[k].v + 0.05 && f.v < handsLow - 0.5 &&
        Math.abs(f.v - st.hold[other].v) < 1.3 && Math.abs(f.u - handsMid) < 1.2);
      if (!cands.length) return;
      cands.sort((a, b) => b.v - a.v);
      moveLimb(k, cands[0], 0.3);
      force = false;
    }
  }

  function moveLimb(k, h, dur) {
    st.anim[k] = { from: st.pos[k].clone(), to: h.pos.clone(), t0: performance.now(), dur: dur * 1000 };
    st.hold[k] = h;
  }

  function tryMove(h) {
    if (st.mode !== 'climb') return;
    let plan = planMove(h);
    if (plan.needFeet) { stepFeetUp(true); plan = planMove(h); }
    if (plan.err) { message(plan.err, 1400); shakeLimb(); return; }
    if (!st.t0) st.t0 = performance.now();
    moveLimb(plan.hand, h, 0.32);
    st.moves++;
    st.pump = Math.min(100, st.pump + (1.2 + st.sec.pump * 1.8) * (0.5 + GRIP[h.type]));
    setTimeout(() => { if (st.mode === 'climb') { stepFeetUp(false); updateReach(); checkRunout(); checkTop(); } }, 340);
  }

  let wobble = 0;
  function shakeLimb() { wobble = performance.now(); }

  function checkTop() {
    const R = st.route;
    if (!(st.hold.lh.top && st.hold.rh.top)) {
      if (st.hold.lh.top || st.hold.rh.top) message('Match the top hold with both hands!', 1600);
      return;
    }
    st.mode = 'done';
    const t = (performance.now() - st.t0) / 1000;
    const prev = best[R.id];
    const isBest = !prev || t < prev.time;
    if (isBest) { best[R.id] = { time: t, moves: st.moves }; try { localStorage.setItem('wx-climb', JSON.stringify(best)); } catch (e) { /* storage blocked */ } }
    st.topped = true;
    const clipNote = R.lead ? ` · clipped ${st.clips} of ${R.draws.length} draws` : '';
    st.topMsg = `<b>${R.lead ? 'Clipped the chains on' : 'Topped'} ${R.name} ${R.grade}!</b><br>${t.toFixed(1)} s · ${st.moves} moves${clipNote}${isBest ? ' · personal best' : ''}`;
    message(st.topMsg, 0);
    setTimeout(() => { if (st.mode === 'done') { if (st.sec.rope) beginLower(false); else beginDrop(); } }, 1600);
  }

  /** Auto-belay lower-off (after a fall or a top on a roped route). */
  function beginLower(fell) {
    st.mode = 'fall'; st.lowerY = 0; st.fallV = fell ? -3 : 0; st.fell = fell; st.stopY = null;
    for (const R of ROUTES) for (const h of R.hands) h.mesh.material.emissiveIntensity = 0;
    if (fell && st.route.lead) {
      // lead fall: twice the distance above the last clip, plus rope stretch
      const above = hipV() - lastClipV();
      const dist = 2 * above + 0.6;
      const endV = hipV() - dist;
      st.fallDist = dist;
      st.decked = endV < 1.2;
      st.stopY = st.decked ? null : wallPoint(st.sec, 0, endV).y;
      st.fallV = 0;
      st.drop = st.decked;   // no rope to catch you: straight to the mats
    }
  }
  /** Bouldering: drop onto the mats. */
  function beginDrop(fell) { beginLower(fell); st.drop = true; }

  /** Back on the ground: after a fall, start the route again; after a top, back to the route list. */
  function finishFall() {
    st.drop = false;
    if (st.mode !== 'fall') return;
    if (st.fell) {
      const moves = st.moves, lead = st.route.lead, dist = st.fallDist, decked = st.decked;
      startRoute(st.route);
      message(lead ? (decked ? 'Decked it! Clip the first quickdraws early to stay safe.' : `Took a ${dist.toFixed(1)} m lead fall. Clip often to keep falls short!`)
        : `Pumped out after ${moves} moves. Shake out on big holds and try again!`, 3400);
    } else if (st.topMsg) {
      const m = st.topMsg; st.topMsg = null;
      backToList(); message(m, 4000);
    } else backToList();
  }

  /** Make reachable holds of the current route glow, so you can see the next moves. */
  function updateReach() {
    for (const R of ROUTES) for (const h of R.hands) {
      const ok = R === st.route && st.mode === 'climb' && !planMove(h).err && h !== st.hold.lh && h !== st.hold.rh;
      h.mesh.material.emissiveIntensity = ok ? 0.35 : 0;
      h.mesh.userData.reach = ok;
    }
  }

  // ---------------- input
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { if (api.active) down = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', e => {
    if (!api.active || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved > 8) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const targets = (st.route ? st.route.hands : ROUTES.flatMap(R => R.hands)).map(h => h.mesh);
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) return;
    const h = hit.object.userData.hold;
    if (st.mode === 'browse') startRoute(h.route);
    else if (h.route === st.route) tryMove(h);
  });
  const setShake = on => { st.shake = on; ui.shake.setAttribute('aria-pressed', on); };
  ui.shake.addEventListener('pointerdown', e => { e.preventDefault(); setShake(true); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) ui.shake.addEventListener(ev, () => setShake(false));
  document.getElementById('hLetGo').addEventListener('click', () => { if (st.mode === 'climb') st.sec.rope ? beginLower(false) : beginDrop(false); });
  document.getElementById('hRoutes').addEventListener('click', backToList);
  ui.clip.addEventListener('click', clip);
  document.getElementById('cExit').addEventListener('click', () => api.exit());
  addEventListener('keydown', e => {
    if (!api.active) return;
    if (e.code === 'Space') { e.preventDefault(); setShake(true); }
    if (e.code === 'KeyC') clip();
    if (e.key === 'Escape') { if (st.mode === 'browse') api.exit(); else backToList(); }
  });
  addEventListener('keyup', e => { if (api.active && e.code === 'Space') setShake(false); });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  // ---------------- per-frame
  const tmp = new THREE.Vector3();
  function updateClimber(dt) {
    const s = st.sec, now = performance.now();
    if (!s) return;
    climber.visible = true;
    // limb tweens follow an arc away from the wall
    for (const k in st.anim) {
      const a = st.anim[k];
      if (!a) continue;
      const t = clamp((now - a.t0) / a.dur, 0, 1), e = t * t * (3 - 2 * t);
      st.pos[k].lerpVectors(a.from, a.to, e).addScaledVector(s.n, Math.sin(t * Math.PI) * 0.18);
      if (t >= 1) st.anim[k] = null;
    }
    let lh = st.pos.lh, rh = st.pos.rh, lf = st.pos.lf, rf = st.pos.rf;

    if (st.mode === 'fall') {
      // hang on the rope (or drop) and come down to the floor
      // bouldering: free fall onto the mats; roped: the auto-belay lowers at about 2 m/s
      // lead: free fall until the rope catches (stopY), hang a moment, then the belayer lowers you
      const free = st.drop || st.stopY != null;
      if (now < st.hangUntil) st.fallV = 0;
      else st.fallV = free ? st.fallV - 9.8 * dt : Math.max(st.fallV - 9.8 * dt, -2.2);
      const hip = avg(lf, rf).add(tmp.copy(s.up).multiplyScalar(0.9));
      const dy = st.fallV * dt;
      const floorY = s.matTop + 0.95;
      let newY = Math.max(floorY, hip.y + dy);
      if (st.stopY != null && newY <= st.stopY) { newY = st.stopY; st.stopY = null; st.hangUntil = now + 1100; st.fallV = 0; }
      const shift = newY - hip.y;
      const out = s.n.clone().multiplyScalar(st.drop ? 0 : 0.6 * dt);
      for (const k of ['lh', 'rh', 'lf', 'rf']) st.pos[k].y += shift, st.pos[k].add(out);
      // arms up holding the rope, legs hanging
      const hc = avg(lf, rf).add(tmp.copy(s.up).multiplyScalar(0.9));
      st.pos.lh.copy(hc).add(new THREE.Vector3(-0.12, 0.95, 0.05));
      st.pos.rh.copy(hc).add(new THREE.Vector3(0.12, 0.95, 0.05));
      if (newY <= floorY + 1e-3) finishFall();
    }

    // torso from hands and feet
    const handsC = avg(st.pos.lh, st.pos.rh), feetC = avg(st.pos.lf, st.pos.rf);
    const up = handsC.clone().sub(feetC); const span = up.length(); up.normalize();
    const hipT = feetC.clone().addScaledVector(up, Math.min(0.85, span * 0.45));
    const shT = handsC.clone().addScaledVector(up, -Math.min(0.55, span * 0.3));
    torsoC.copy(hipT).add(shT).multiplyScalar(0.5).addScaledVector(s.n, 0.32);
    let dir = shT.clone().sub(hipT); if (dir.lengthSq() < 1e-4) dir.copy(s.up); dir.normalize();
    if (wobble && now - wobble < 300) torsoC.x += Math.sin((now - wobble) / 25) * 0.03;
    const shoulder = torsoC.clone().addScaledVector(dir, 0.26), hip = torsoC.clone().addScaledVector(dir, -0.26);
    torso.position.copy(torsoC); torso.quaternion.setFromUnitVectors(Y, dir);
    head.position.copy(shoulder).addScaledVector(dir, 0.2).addScaledVector(s.n, 0.06);
    harness.position.copy(hip); harness.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    const right = new THREE.Vector3(1, 0, 0);
    for (const [k, root, lens, pole, endMesh] of [
      ['lh', shoulder.clone().addScaledVector(right, -0.2), ARM, s.n.clone().multiplyScalar(0.6).addScaledVector(right, -0.7).addScaledVector(dir, -0.5), ends.lh],
      ['rh', shoulder.clone().addScaledVector(right, 0.2), ARM, s.n.clone().multiplyScalar(0.6).addScaledVector(right, 0.7).addScaledVector(dir, -0.5), ends.rh],
      ['lf', hip.clone().addScaledVector(right, -0.11), LEG, s.n.clone().multiplyScalar(0.8).addScaledVector(right, -0.6), ends.lf],
      ['rf', hip.clone().addScaledVector(right, 0.11), LEG, s.n.clone().multiplyScalar(0.8).addScaledVector(right, 0.6), ends.rf]]) {
      const [mid, end] = ik(root, st.pos[k], lens[0], lens[1], pole);
      stretch(limbs[k][0], root, mid); stretch(limbs[k][1], mid, end);
      endMesh.position.copy(end);
      if (k[1] === 'f') endMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.n);
    }
    // rope: auto-belay box to harness, or on lead belayer -> clipped draws (-> chains once topped) -> harness
    rope.visible = !!(st.route.anchor || st.route.lead);
    if (st.route.anchor) setRope([st.route.anchor, hip]);
    else if (st.route.lead) {
      const pts = [st.route.belay, ...st.route.draws.filter(d => d.clipped).map(d => d.biner)];
      if (st.topped) pts.push(st.route.chains);
      pts.push(hip);
      setRope(pts);
    }
    // camera follows the climber's height
    const want = torsoC.clone();
    orbit.target.lerp(want, clamp(dt * 3, 0, 1));
    tmp.copy(want).add(new THREE.Vector3(1.2, 0.6, 6.5)).addScaledVector(s.n, s.tilt > 0.3 ? 1.5 : 0);
    if (!down) camera.position.lerp(tmp, clamp(dt * 1.2, 0, 1));
  }

  function updatePump(dt) {
    if (st.mode !== 'climb' || !st.t0) return;
    const s = st.sec, q = (GRIP[st.hold.lh.type] + GRIP[st.hold.rh.type]) / 2;
    const footOn = st.hold.lf !== st.hold.rf ? 1 : 1.3;
    let drain = s.pump * q * 3.2 * footOn;
    if (st.shake) {
      const good = Math.min(GRIP[st.hold.lh.type], GRIP[st.hold.rh.type]);
      drain = good <= 0.2 ? -9 : good <= 0.55 ? -4 : drain * 1.3;   // only good holds let you recover
    }
    st.pump = clamp(st.pump + drain * dt, 0, 100);
    st.time = (performance.now() - st.t0) / 1000;
    if (st.pump >= 100) { st.sec.rope ? beginLower(true) : beginDrop(true); }
  }

  function updateHud() {
    if (!ui.msg.hidden && performance.now() > st.msgTimer) ui.msg.hidden = true;
    if (!st.route) return;
    ui.pump.style.width = st.pump + '%';
    ui.pump.style.background = st.pump > 75 ? '#d8262f' : st.pump > 45 ? '#f2a516' : '#2fa84f';
    ui.pumpTxt.textContent = st.pump > 75 ? 'Forearms burning!' : st.pump > 45 ? 'Getting pumped' : 'Feeling fresh';
    const top = st.route.hands[st.route.hands.length - 1];
    const hv = Math.max(st.hold.lh.v, st.hold.rh.v);
    ui.stats.textContent = `${hv.toFixed(1)} of ${top.v.toFixed(1)} m · ${st.moves} moves · ${st.time.toFixed(1)} s` +
      (st.route.lead ? ` · clips ${st.clips}/${st.route.draws.length}` : '');
    if (st.route.lead) {
      const d = clipTarget();
      ui.clip.disabled = !d;
      for (const q of st.route.draws) q.glow.material.opacity = q === d ? 0.35 + 0.25 * Math.sin(pulseT * 6) : 0;
    }
    if (ui.msg && !ui.msg.hidden && performance.now() > st.msgTimer) ui.msg.hidden = true;
  }

  let pulseT = 0;
  const api = {
    active: false, scene, camera,
    enter() {
      api.active = true;
      ui.root.hidden = false;
      climber.visible = false; rope.visible = false;
      backToList();
    },
    exit() {
      api.active = false; ui.root.hidden = true; orbit.enabled = false;
      st.mode = 'browse'; st.route = null;
      onExit();
    },
    update(dt) {
      if (st.route) { updatePump(dt); updateClimber(dt); }
      pulseT += dt;
      if (st.mode === 'climb') for (const h of st.route.hands) if (h.mesh.userData.reach) h.mesh.material.emissiveIntensity = 0.2 + 0.2 * Math.sin(pulseT * 5);
      updateHud();
      orbit.update();
    },
    render() { renderer.render(scene, camera); },
    /** For automated checks: game state and a move helper. */
    debug: { st, tryMove, startRoute, planMove, clip, clipTarget, ROUTES }
  };
  return api;
}
