/**
 * Warwick Explorer: a 3D model of the University of Warwick campus.
 *
 * Data: campus.json, made from OpenStreetMap by tools/export.py.
 *   Coordinates are local metres from the Piazza: x east, y north.
 *   In the 3D world, x is east, y is up and -z is north (so world z = -map y).
 *
 * Modes:
 *   fly  - map-style camera (MapControls): drag to pan, right-drag to orbit.
 *   walk - first person at eye height, WASD or joystick, drag to look.
 *   bike - same as walk, faster and a little higher.
 *
 * The sun is placed from the real solar position for Coventry at the chosen
 * UK time, and building windows glow at night.
 */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { makeTextures } from './textures.js';
import { createClimbing } from './climb.js';
import { createLife } from './life.js';
import { createPiazza, SHOPS, PLACES } from './piazza.js';
import { createGame } from './game.js';

{ // block scope so nothing leaks to window

// ---------------------------------------------------------------- constants
const LAT = 52.3793, LON = -1.5615;          // the Piazza, used for the sun
const EYE = { walk: 1.7, bike: 2.1 };        // eye heights in metres
const SPEED = { walk: 2.4, bike: 7.5 };      // metres per second (Shift x2.5)
const COLORS = {                              // wall colour per building category
  uni: 0xe6e0d4, res: 0xc08a66, sport: 0xd8dadb, faith: 0xcdb99a, town: 0xb47c5c, other: 0xcfc8bb
};
const KIND_LABEL = {
  uni: 'Teaching, research or services', res: 'Student residences', sport: 'Sport',
  faith: 'Place of worship', town: 'House', other: 'Building'
};
const AREA_STYLE = {                          // [colour, height above ground]
  farm: [0xa8b27a, 0.02], grass: [0x86a95c, 0.04], wood: [0x4f7a3e, 0.05],
  pitch: [0x6fae4f, 0.06], parking: [0x9a9a96, 0.07], water: [0x4a7fa6, 0.09]
};
const ROAD_STYLE = {                          // [width m, colour, height]
  foot: [2.2, 0xd9d2c3, 0.11], cycle: [2.6, 0xc9a58f, 0.115], service: [4, 0x8d8d8a, 0.12],
  road: [6.5, 0x6f6f6d, 0.125], main: [8, 0x606060, 0.13], trunk: [12, 0x555555, 0.135]
};

/**
 * Short, factual notes for well-known buildings, matched by OSM name.
 * Kept deliberately modest: what the building is used for.
 */
const NOTES = {
  'Warwick Arts Centre': "One of the UK's largest arts centres. Opened in 1974, it holds Butterworth Hall (about 1,340 seats), a 547-seat theatre, studios, three cinemas and the Mead Gallery, and reopened in 2021 after a four-year redevelopment.",
  'The Oculus': 'A teaching and learning hub: two lecture theatres stacked under a curved laminated-timber roof, behind an 18 m glazed front onto University Road.',
  'Warwick University Library': 'The main university library, with study floors open long hours, especially in exam season.',
  'Zeeman Building': 'Home of the Mathematics Institute, named after Sir Christopher Zeeman, the founding professor of mathematics at Warwick.',
  'Mathematical Sciences Building': 'A building for the mathematical sciences, with teaching rooms and study spaces.',
  'Department of Computer Science': 'Home of the Department of Computer Science, including the Discrete Mathematics degree, which it runs together with Mathematics.',
  'Warwick Business School': 'Home of Warwick Business School (WBS).',
  'WBS Social Sciences': 'The Warwick Business School building beside Social Sciences.',
  'Social Sciences': 'The Faculty of Social Sciences building, in red brick with white windows.',
  'Warwick Students Union': "The Students' Union: Curiositea and the Terrace Bar face the Piazza, with The Dirty Duck, Jidong, the Food Station and the Co-op inside, plus space for societies.",
  'SUHQ': "Students' Union HQ, the buff brick tower that carries the SU sign.",
  'Senate House': "The university's central administration building, completed in 1974.",
  'Rootes': 'The Rootes Building at the south end of the Piazza: Pret A Manger on the ground floor, Fusion Sports Bar on the first floor, and the big screen on its side.',
  'Sports and Wellness Hub': 'Opened in 2019: a 25 m pool, a 230-station gym, six squash courts, a sports hall with seating for over 1,000, and a climbing centre with 15 m walls. Go inside to try the climbing wall.',
  'Lord Bhattacharyya Building': 'Home of the National Automotive Innovation Centre at WMG, named after Lord Kumar Bhattacharyya, who founded WMG.',
  'Interdisciplinary Biomedical Research Building': 'A life sciences research building on the Gibbet Hill side of campus.',
  'Ramphal Building': 'A large teaching building with lecture theatres and seminar rooms, named after Sir Shridath Ramphal, a former Chancellor.',
  'Faculty of Arts': 'Opened in 2022 and shortlisted for the 2023 Stirling Prize. Designed by Feilden Clegg Bradley Studios, it is clad in fluted terracotta and built as four offset clusters around a full-height atrium.',
  'Humanities Building': "One of the original 1960s buildings of Eugene Rosenberg's modernist campus, clad in the white horizontal tiles that once defined Warwick.",
  'Physics': 'The Department of Physics.',
  'Chemistry': 'The Department of Chemistry.',
  'Engineering': 'The School of Engineering.',
  'Scarman House': 'A conference centre with accommodation.',
  'University House': 'Offices and student-facing services on the edge of central campus.',
  'The Slate': 'A conference and events venue.',
  'Health Centre': 'The campus health centre.',
  'Chaplaincy': 'The multi-faith Chaplaincy.',
  'The Marsh Observatory': 'A small observatory on campus.',
  'International Manufacturing Centre': 'Part of WMG, working with industry on manufacturing and engineering.',
  'Westwood Teaching and Westwood Lecture Theatre': 'Teaching rooms and a lecture theatre on Westwood campus.'
};

/** Names that get floating labels, chosen for being easy to spot. */
const LANDMARKS = ['Warwick Arts Centre', 'The Oculus', 'Warwick University Library', 'Zeeman Building',
  'Mathematical Sciences Building', 'Department of Computer Science', 'Warwick Business School',
  'Warwick Students Union', 'Senate House', 'Rootes', 'Sports and Wellness Hub', 'Social Sciences',
  'Ramphal Building', 'Faculty of Arts', 'Physics', 'Engineering', 'Scarman House',
  'Lord Bhattacharyya Building', 'Interdisciplinary Biomedical Research Building', 'University House',
  'Humanities Building', 'Chemistry', 'Westwood House', 'The Slate', 'Health Centre'];

// ---------------------------------------------------------------- helpers
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Signed area of a 2D ring (positive when anticlockwise in map x/y). */
function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}

/** Even-odd point-in-polygon test for a ring of [x, y] points. */
function inRing(x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Centroid of a ring (average of vertices; good enough for labels and camera targets). */
function centre(r) {
  let x = 0, y = 0;
  for (const p of r) { x += p[0]; y += p[1]; }
  return [x / r.length, y / r.length];
}

/**
 * Solar altitude and azimuth (radians) for a date at lat/lon in degrees.
 * Low-precision formula from the Astronomical Almanac, accurate to about 1 degree.
 * Azimuth is measured from north, clockwise.
 */
function sunPosition(date, lat, lon) {
  const rad = Math.PI / 180;
  const d = date.getTime() / 86400000 - 10957.5;            // days since J2000.0
  const g = (357.528 + 0.9856003 * d) * rad;                 // mean anomaly
  const L = 280.46 + 0.9856474 * d;                          // mean longitude (deg)
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * d) * rad;                // obliquity
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (280.46061837 + 360.98564736629 * d) * rad;   // sidereal time
  const H = gmst + lon * rad - ra;                           // hour angle
  const phi = lat * rad;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}

/** Current UK clock time as decimal hours (handles GMT/BST automatically). */
function ukHourNow() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date());
  const v = k => +parts.find(p => p.type === k).value;
  return v('hour') + v('minute') / 60 + v('second') / 3600;
}

// ---------------------------------------------------------------- load data
const bar = document.querySelector('#bar i'), loadMsg = $('loadMsg');
const EXPECTED_BYTES = 810182;               // size of campus.json, for the progress bar

async function loadCampus() {
  const res = await fetch('campus.json');
  if (!res.ok) throw new Error('campus.json: HTTP ' + res.status);
  const reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    bar.style.width = Math.min(95, got / EXPECTED_BYTES * 95) + '%';
    loadMsg.textContent = `Downloading map data · ${(got / 1e6).toFixed(1)} MB`;
  }
  return JSON.parse(await new Blob(chunks).text());
}

// ---------------------------------------------------------------- renderer, scene
const mount = $('scene');
const mobile = matchMedia('(pointer:coarse)').matches;
// No logarithmic depth buffer: it turns off the GPU's early depth test and made
// every layer of ground get shaded. Ground layers use polygon offset instead.
/**
 * Name of the graphics processor the browser is using, e.g. "ANGLE (NVIDIA, ...)".
 * Asked from a throwaway context, because antialiasing has to be decided before
 * the real renderer is made. Empty if the browser will not say.
 */
const gpuName = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch (e) { return ''; }
})();
/** True when there is no graphics card behind WebGL and the processor draws every pixel itself. */
const softwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
const renderer = new THREE.WebGLRenderer({ antialias: !mobile && !softwareGL, stencil: true, powerPreference: 'high-performance' });
const MAX_PIXELS = 2560 * 1440;               // never shade more than this, even on a 4K screen
let ratioCap = 1.5;                           // lowered by adaptQuality on slow machines
/** Size the canvas for the window, the quality level and the pixel budget. */
function sizeCanvas() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, ratioCap, Math.sqrt(MAX_PIXELS / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight);
}
sizeCanvas();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;   // shadows are redrawn only when the view or sun moves (see placeSun)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc8d5e0, 900, 4200);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 20000);
camera.position.set(-520, 620, 820);

const sky = new Sky();
sky.scale.setScalar(15000);
Object.assign(sky.material.uniforms.turbidity, { value: 6 });
sky.material.uniforms.rayleigh.value = 1.6;
sky.material.uniforms.mieCoefficient.value = 0.004;
sky.material.uniforms.mieDirectionalG.value = 0.8;
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x5a6b48, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 10, far: 3000 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// Ground: a large plane with grass texture, tinted to the colour of the surrounding fields.
const TEX = makeTextures();
const groundTex = TEX.ground.grass.c.clone();
groundTex.repeat.set(14000 / 12, 14000 / 12);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000),
  new THREE.MeshStandardMaterial({ color: 0xc7c49a, map: groundTex, roughness: 1, envMapIntensity: 0.5 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Sky reflections: a copy of the sky in its own scene, rendered into an
// environment map so glass, water and wet roofs reflect the real sky colour.
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky();
envSky.scale.setScalar(1000);
envScene.add(envSky);
let envRT = null, envSun = new THREE.Vector3(0, -1, 0), envTimer = 0;
function updateEnvironment(force) {
  if (!force && (envSun.angleTo(sunDir) < 0.01 || performance.now() < envTimer)) return;
  envTimer = performance.now() + 1500;
  envSun.copy(sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG'])
    envSky.material.uniforms[k].value = sky.material.uniforms[k].value;
  envSky.material.uniforms.sunPosition.value.copy(sunDir);
  const old = envRT;
  envRT = pmrem.fromScene(envScene, 0.02, 1, 3000);
  scene.environment = envRT.texture;
  old?.dispose();
}

const controls = new MapControls(camera, renderer.domElement);
controls.target.set(-60, 0, 80);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 15;
controls.maxDistance = 4500;
controls.screenSpacePanning = false;

// ---------------------------------------------------------------- materials
/** Floor height per facade style, matching tools/export.py. */
const FLOOR = { brick: 2.8, render: 3.0, tile: 3.8, concrete: 3.8, glass: 4.2, metal: 4.0, terracotta: 4.2,
  block: 3.8, buff: 3.5, whiterender: 3.5, punched: 3.8, ribbon: 3.8, palebrick: 3.8, cladding: 3.5, taupe: 3.0, sherbourne: 3.0, greyribbon: 3.8, blanktile: 5, libribbon: 3.8, westwood: 3.0, suhall: 6 };

/**
 * Researched looks for landmarks, overriding the guesses made from map data:
 *  - Faculty of Arts: clad in fluted terracotta (Feilden Clegg Bradley Studios, 2022), about five storeys.
 *  - The Oculus: an 18 m glazed front under a curved laminated-timber roof.
 *  - Humanities: Eugene Rosenberg's white horizontal tiles.
 */
/**
 * Facade and roof overrides checked against photos (Warwick Media Library, Wikimedia
 * Commons and Geograph images, December 2026). Buildings not listed keep the style
 * guessed by tools/export.py from OpenStreetMap tags.
 */
const LOOK = {
  'Faculty of Arts': { style: 'terracotta', h: 21 },            // fluted terracotta
  'The Oculus': { style: 'glass', h: 12, roofForm: 'vault' },   // glazed front under a curved timber roof
  'Humanities Building': { style: 'greyribbon' },               // grey cladding bands and ribbon windows (Boar 2014, 2015)
  'Humanities Studio': { style: 'tile' },                       // the low white-tiled wing
  'Senate House': { style: 'punched' },                         // white panels, tall narrow windows (Boar 2013)
  'Warwick Arts Centre': { style: 'blanktile' },                // pale grey square tiles, windowless theatre blocks (2015 photo)
  'Warwick University Library': { style: 'libribbon' },         // ribbon windows with pale stone-grey panels (Boar 2022)
  'Rootes': { style: 'tile' },                                  // white with grey glazing bands
  'Zeeman Building': { style: 'whiterender' },                  // white panels and glass bands (Boar 2017)
  'Ramphal Building': { style: 'whiterender' },                 // white render with brown floor bands (Boar 2013)
  'Department of Computer Science': { style: 'glass' },         // glazed front with a grey drum
  'Warwick Business School': { style: 'palebrick' },            // pale grey brick, tall slot windows, dark drum (Boar 2020)
  'Warwick Students Union': { style: 'suhall', roofForm: 'hipped' },  // plain pale walls under a dark sloping roof (Street View 2026, Boar 2014)
  'SUHQ': { style: 'buff' },                                    // buff brick with white panels (Boar 2013)
  'Physics': { style: 'ribbon' },                               // ribbon windows, sand spandrels (Boar 2013)
  'Physical Sciences': { style: 'ribbon' },
  'Social Sciences': { style: 'brick' },                        // red brick with white windows
  'University House': { style: 'brick', roofForm: 'hipped' },   // red brick, dark hipped roofs
  'Chemistry': { style: 'cladding' },                           // white horizontal weatherboard (Boar 2013)
  'Scarman House': { style: 'brick', roofForm: 'gabled', roof: 'clay' }   // buff brick, steep clay-tiled gables
};
/** Hall and building families matched by name, checked against Boar/Wikimedia photos (2026-12-24). */
const LOOK_RULES = [
  [/^Cryfield [1-3]$/, { style: 'brick', h: 10, roofForm: 'gabled' }],   // four storeys of red brick under a shallow gable (header photo at warwick.ac.uk .../residences/cryfield-standard)
  [/^Arden$/, { style: 'brick', h: 8.6 }],                   // three storeys of red brick (header photo at warwick.ac.uk .../residences/westwood-en-suite)
  [/^Bluebell/, { style: 'taupe' }],                         // taupe brick, tall slot windows
  [/^Cryfield \d/, { style: 'brick' }],                      // red brick
  [/^Sherbourne/, { style: 'sherbourne' }],                  // red brick, grey bays, magenta panels
  [/^(Lakeside|Heronbank|Claycroft|Jack Martin|Arthur Vick|Tocil Flats)/, { style: 'brick', roofForm: 'hipped' }],   // brick under slate roofs
  [/^Rootes [A-P]/, { style: 'tile' }],                      // white 1960s blocks with ribbon windows
  [/^Hampton$/, { style: 'westwood' }]                         // Westwood hall: brown brick, white window bands (Boar 2014, 2021 photos)                       // white 1960s blocks with ribbon windows
];
const lookFor = name => LOOK[name] || (name && LOOK_RULES.find(([re]) => re.test(name))?.[1]) || {};
const MAT = {};       // material per surface key, e.g. MAT.brick, MAT.slate
const nightMats = []; // materials whose windows glow at night

for (const [k, t] of Object.entries(TEX.facade)) {
  MAT[k] = new THREE.MeshStandardMaterial({
    vertexColors: true, map: t.c, roughnessMap: t.r, bumpMap: t.b, bumpScale: t.bump,
    emissiveMap: t.e, emissive: 0xffffff, emissiveIntensity: 0, metalness: 0, roughness: 1,
    envMapIntensity: k === 'glass' ? 0.8 : 0.6, side: THREE.DoubleSide
  });
  nightMats.push(MAT[k]);
}
for (const [k, t] of Object.entries(TEX.roof))
  MAT[k] = new THREE.MeshStandardMaterial({ vertexColors: true, map: t.c, roughnessMap: t.r, bumpMap: t.b, bumpScale: t.bump, roughness: 1, side: THREE.DoubleSide });
const envMats = [];   // every material that reflects the sky, dimmed at night
MAT.coping = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });

// ---------------------------------------------------------------- campus geometry
let B = [];                // building records: {name, cat, style, h, ring, holes, cx, cy, r, parts:[[key,start,count]]}
const meshes = {};         // surface key -> mesh
const owners = {};         // surface key -> Int32Array: vertex -> building index
const grid = new Map();    // 50 m spatial grid of building indices, for collisions
const GRID = 50;
const key = (gx, gy) => gx + ',' + gy;

/** Collects triangles for one surface key; turned into a mesh by toMesh(). */
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.o = []; }
  get count() { return this.p.length / 3; }
  /** Add one vertex: position, normal, uv, colour, owning building. */
  v(x, y, z, nx, ny, nz, u, v, col, o) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col.r, col.g, col.b); this.o.push(o);
  }
  /** Add a triangle with a flat normal worked out from its corners (facing up or outward). */
  tri(a, b, c, col, o, uvs, up = true) {
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = ab.cross(ac).normalize();
    if (up === true && n.y < 0) n.negate();
    else if (up === 'down' && n.y > 0) n.negate();
    [a, b, c].forEach((p, i) => this.v(p[0], p[1], p[2], n.x, n.y, n.z, uvs[i][0], uvs[i][1], col, o));
  }
  toMesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/**
 * Minimum-area oriented rectangle around a ring, tried along each edge direction.
 * Returns corners [A, B, C, D] (AB the long side) and how much of it the ring fills.
 */
/**
 * Inset a simple ring by d metres (towards its inside), mitring the corners:
 * vertex k of the result is where the offset lines of edges k-1 and k meet.
 * Returns null if the result folds over itself (an edge flips direction, gets
 * shorter than 0.3 m, or a corner leaves the original ring), so callers can try
 * a smaller d.
 */
function simplifyRing(ring) {
  // drop corners that barely turn (< 10 degrees) and edges shorter than 0.8 m,
  // which OpenStreetMap outlines often have and which make insets fold over
  let r = ring.slice();
  for (let pass = 0; pass < 3; pass++) {
    const out = [];
    for (let k = 0; k < r.length; k++) {
      const p = r[(k - 1 + r.length) % r.length], c = r[k], n = r[(k + 1) % r.length];
      const ax = c[0] - p[0], ay = c[1] - p[1], bx = n[0] - c[0], by = n[1] - c[1];
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la < 0.8) continue;
      if (Math.abs(ax * by - ay * bx) / (la * lb) < 0.17 && ax * bx + ay * by > 0) continue;
      out.push(c);
    }
    r = out;
  }
  return r.length >= 3 ? r : null;
}

function insetRing(ring, d) {
  const n = ring.length, sgn = ringArea(ring) > 0 ? 1 : -1, lines = [];
  for (let k = 0; k < n; k++) {
    const a = ring[k], b = ring[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) return null;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    lines.push({ px: a[0] - uy * d * sgn, py: a[1] + ux * d * sgn, ux, uy });   // inward normal (-uy, ux) for anticlockwise
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const P = lines[(k - 1 + n) % n], C = lines[k], cr = P.ux * C.uy - P.uy * C.ux;
    if (Math.abs(cr) < 1e-3) { out.push([C.px, C.py]); continue; }
    const t = ((C.px - P.px) * C.uy - (C.py - P.py) * C.ux) / cr;
    out.push([P.px + P.ux * t, P.py + P.uy * t]);
  }
  for (let k = 0; k < n; k++) {
    const a = out[k], b = out[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.hypot(dx, dy) < 0.3 || dx * lines[k].ux + dy * lines[k].uy <= 0) return null;
    if (!inRing(a[0], a[1], ring)) return null;
  }
  return out;
}

function orientedRect(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.5) continue;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) {
      const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, ux, uy, u0, u1, v0, v1 };
  }
  const { ux, uy, u0, u1, v0, v1 } = best;
  const P = (u, v) => [u * ux - v * uy, u * uy + v * ux];
  let corners = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  if (u1 - u0 < v1 - v0) corners = [corners[1], corners[2], corners[3], corners[0]];   // make AB the long side
  return { corners, fill: Math.abs(ringArea(ring)) / best.area, long: Math.max(u1 - u0, v1 - v0), short: Math.min(u1 - u0, v1 - v0) };
}

/**
 * Curved (barrel) roof over a building's oriented rectangle, as on the Oculus:
 * standing-seam metal on top, laminated timber underneath, glazed ends.
 * The curve runs across the short side: y = h + rise * 4s(1 - s), s in [0, 1].
 * Returns the rise in metres.
 */
function vaultRoof(rect, h, i, A, mark, col) {
  const [Ac, Bc, , Dc] = rect.corners;
  const rise = Math.min(6, rect.short * 0.22), N = 18;
  const P = (s, t, dy = 0) => {
    const x = Ac[0] + (Bc[0] - Ac[0]) * t + (Dc[0] - Ac[0]) * s, y = Ac[1] + (Bc[1] - Ac[1]) * t + (Dc[1] - Ac[1]) * s;
    return [x, h + rise * 4 * s * (1 - s) + dy, -y];
  };
  const white = new THREE.Color(1, 1, 1);
  for (const [k, dy, dir] of [['seam', 0.05, true], ['timber', -0.12, 'down']]) {
    mark(k);
    const a = A(k), T = TEX.roof[k];
    for (let j = 0; j < N; j++) {
      const s0 = j / N, s1 = (j + 1) / N;
      const p00 = P(s0, 0, dy), p01 = P(s0, 1, dy), p10 = P(s1, 0, dy), p11 = P(s1, 1, dy);
      const uv = (s, t) => [t * rect.long / T.TW, s * rect.short / T.TH];
      a.tri(p00, p10, p11, white, i, [uv(s0, 0), uv(s1, 0), uv(s1, 1)], dir);
      a.tri(p00, p11, p01, white, i, [uv(s0, 0), uv(s1, 1), uv(s0, 1)], dir);
    }
  }
  // glazed gable ends under the curve
  mark('glass');
  const g = A('glass'), GT = TEX.facade.glass;
  for (const t of [0, 1]) for (let j = 0; j < N; j++) {
    const s0 = j / N, s1 = (j + 1) / N;
    const b0 = P(s0, t), b1 = P(s1, t), u = s => s * rect.short / GT.TW;
    const lo0 = [b0[0], h, b0[2]], lo1 = [b1[0], h, b1[2]];
    g.tri(lo0, b0, b1, col, i, [[u(s0), h / GT.TH], [u(s0), b0[1] / GT.TH], [u(s1), b1[1] / GT.TH]], false);
    g.tri(lo0, b1, lo1, col, i, [[u(s0), h / GT.TH], [u(s1), b1[1] / GT.TH], [u(s1), h / GT.TH]], false);
  }
  return rise;
}

/** Random number from a building's index, so a building always gets the same look. */
const hashRand = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/**
 * Build all buildings: facade walls split into a glazed ground floor and upper
 * floors, a parapet on flat roofs, pitched roofs on houses, and plant boxes on
 * large flat roofs. Vertex colours carry a per-building tint and fake ambient
 * occlusion (walls darken towards the ground).
 */
function buildBuildings(list) {
  const acc = {};
  const A = k => (acc[k] ||= new Acc());
  const plant = [];                       // [x, y, z, sx, sy, sz] boxes on roofs
  const col = new THREE.Color(), dark = new THREE.Color(), cop = new THREE.Color(), roofCol = new THREE.Color();

  list.forEach(([ring, holes, name, h, cat, style = 'brick', roofForm = 'flat']) => {
    const look = lookFor(name);
    style = look.style ?? style; h = look.h ?? h; roofForm = look.roofForm ?? roofForm;
    const area = Math.abs(ringArea(ring));
    if (area < 4) return;
    const [cx, cy] = centre(ring);
    const rad = Math.max(...ring.map(p => Math.hypot(p[0] - cx, p[1] - cy)));
    const i = B.length;
    const rec = { name, cat, style, h, ring, holes, cx, cy, r: rad, area, i, parts: [] };
    const starts = {};
    const mark = k => { if (!(k in starts)) starts[k] = A(k).count; };

    // per-building tint: brick varies in tone, render and tile stay pale
    const t = hashRand(i);
    if (style === 'brick') col.setHSL(0.06 + t * 0.03, 0.15 + t * 0.25, 0.72 + hashRand(i, 1) * 0.28);
    else col.setScalar(0.9 + t * 0.1);
    dark.copy(col).multiplyScalar(0.55);   // ambient occlusion at the foot of the wall
    cop.setScalar(0.62 + t * 0.15);

    const fh = FLOOR[style] || 3;
    const split = ['tile', 'concrete', 'glass', 'terracotta', 'ribbon', 'greyribbon', 'libribbon', 'blanktile', 'palebrick', 'whiterender'].includes(style) && h >= fh * 1.8;
    const vault = roofForm === 'vault';
    let pitched = roofForm !== 'flat' && rec.holes.length === 0;
    let rect = null;
    if (pitched) { rect = orientedRect(ring); pitched = rect.fill > 0.82 && rect.short > 3; }
    // pitched roofs on irregular plans (L-shapes, long ranges of halls): slope every
    // edge up to an inset ridge line, like a hipped roof, with a flat top if wide
    let hip = null;
    if (!pitched && !vault && roofForm !== 'flat' && rec.holes.length === 0 && ring.length <= 48)
      for (const d of [3.6, 2.6, 1.8, 1.2]) {
        const outer = simplifyRing(ring), inner = outer && insetRing(outer, d);
        if (inner) { hip = { outer, inner, d }; break; }
      }
    const parapet = !pitched && !vault && !hip && h > 3.5 ? 0.6 : 0;

    // ---- walls
    const bands = split ? [[0, fh, 'shop'], [fh, h, style]] : [[0, Math.min(h, 2.4), style], [Math.min(h, 2.4), h, style]];
    if (parapet) bands.push([h, h + parapet, 'coping']);
    for (const r of [ring, ...holes]) {
      const ccw = ringArea(r) > 0;
      let u = 0;
      for (let k = 0; k < r.length; k++) {
        const a = r[k], b = r[(k + 1) % r.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.05) continue;
        let nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;   // outward for anticlockwise rings
        if (!ccw) { nx = -nx; ny = -ny; }
        for (const [y0, y1, mk] of bands) {
          if (y1 - y0 < 0.01) continue;
          const tx = TEX.facade[mk];
          const TW = tx ? tx.TW : 4;
          const vOf = y => mk === 'shop' ? y / fh : mk === 'coping' ? y : (split ? (y - fh) : y) / tx.TH;
          const cOf = y => mk === 'coping' ? cop : (y <= 0 ? dark : col);
          mark(mk);
          const ac = A(mk);
          const q = [[a, y0, u], [b, y0, u + len], [b, y1, u + len], [a, y0, u], [b, y1, u + len], [a, y1, u]];
          for (const [p, y, uu] of q) ac.v(p[0], y, -p[1], nx, 0, -ny, uu / TW, vOf(y), cOf(y), i);
        }
        u += len;
      }
    }

    // ---- roof
    if (vault) {
      rec.top = h + vaultRoof(orientedRect(ring), h, i, A, mark, col);
    } else if (pitched) {
      const [Ac, Bc, Cc, Dc] = rect.corners;
      const rh = Math.min(rect.short * 0.42, 5.5);                 // about 40 degree pitch
      const hipped = roofForm === 'hipped' && rect.long - rect.short > 1;
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      let R0 = mid(Dc, Ac), R1 = mid(Bc, Cc);
      if (hipped) {   // pull the ridge ends in by half the width
        const ux = (R1[0] - R0[0]) / rect.long, uy = (R1[1] - R0[1]) / rect.long, s = rect.short / 2;
        R0 = [R0[0] + ux * s, R0[1] + uy * s]; R1 = [R1[0] - ux * s, R1[1] - uy * s];
      }
      const W = (p, y) => [p[0], y, -p[1]];
      const rk = look.roof || (cat === 'town' && hashRand(i, 2) < 0.55 ? 'clay' : 'slate');
      roofCol.setScalar(0.85 + hashRand(i, 3) * 0.3);
      mark(rk);
      const ra = A(rk);
      // UVs: u along the eaves, v up the slope (both in 4 m tiles)
      const slope = Math.hypot(rect.short / 2, rh);
      const face = (pts, eA, eB) => {
        const ex = eB[0] - eA[0], ey = eB[1] - eA[1], el = Math.hypot(ex, ey) || 1;
        const uv = p => {
          const along = ((p[0] - eA[0]) * ex + (-p[2] - eA[1]) * ey) / el;
          const up = (p[1] - h) / rh * slope;
          return [along / 4, up / 4];
        };
        for (let k = 1; k + 1 < pts.length; k++) ra.tri(pts[0], pts[k], pts[k + 1], roofCol, i, [uv(pts[0]), uv(pts[k]), uv(pts[k + 1])]);
      };
      face([W(Ac, h), W(Bc, h), W(R1, h + rh), W(R0, h + rh)], Ac, Bc);
      face([W(Cc, h), W(Dc, h), W(R0, h + rh), W(R1, h + rh)], Cc, Dc);
      if (hipped) {
        face([W(Dc, h), W(Ac, h), W(R0, h + rh)], Dc, Ac);
        face([W(Bc, h), W(Cc, h), W(R1, h + rh)], Bc, Cc);
      } else {
        // gable ends in the wall material
        mark(style);
        const fa = A(style), tx = TEX.facade[style];
        for (const [p, q, r] of [[Dc, Ac, R0], [Bc, Cc, R1]]) {
          const pl = Math.hypot(q[0] - p[0], q[1] - p[1]);
          fa.tri(W(p, h), W(q, h), W(r, h + rh), col, i, [[0, h / tx.TH], [pl / tx.TW, h / tx.TH], [pl / 2 / tx.TW, (h + rh) / tx.TH]], false);
        }
      }
      rec.top = h + rh;
    } else if (hip) {
      const rk = look.roof || 'slate', rh = Math.min(hip.d * 0.85, 3.2);   // about 40 degrees
      roofCol.setScalar(0.85 + hashRand(i, 3) * 0.3);
      mark(rk);
      const ra = A(rk), W = (p, y) => [p[0], y, -p[1]], slope = Math.hypot(hip.d, rh) / 4;
      const ring2 = hip.outer;
      for (let k = 0; k < ring2.length; k++) {
        const a = ring2[k], b = ring2[(k + 1) % ring2.length], a2 = hip.inner[k], b2 = hip.inner[(k + 1) % ring2.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
        const u = p => ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / 4;   // along the eaves, 4 m tiles
        ra.tri(W(a, h), W(b, h), W(b2, h + rh), roofCol, i, [[u(a), 0], [u(b), 0], [u(b2), slope]]);
        ra.tri(W(a, h), W(b2, h + rh), W(a2, h + rh), roofCol, i, [[u(a), 0], [u(b2), slope], [u(a2), slope]]);
      }
      const cv = hip.inner.map(p => new THREE.Vector2(p[0], p[1]));
      for (const tr of THREE.ShapeUtils.triangulateShape(cv, [])) {
        const pts = tr.map(j => [cv[j].x, h + rh, -cv[j].y]);
        ra.tri(pts[0], pts[1], pts[2], roofCol, i, pts.map(p => [p[0] / 4, p[2] / 4]));
      }
      rec.top = h + rh;
    } else {
      const k = 'flat';
      mark(k);
      const fa = A(k);
      roofCol.setScalar(0.8 + hashRand(i, 3) * 0.3);
      const contour = ring.map(p => new THREE.Vector2(p[0], p[1]));
      const hv = holes.map(hh => hh.map(p => new THREE.Vector2(p[0], p[1])));
      const all = contour.concat(...hv);
      for (const tr of THREE.ShapeUtils.triangulateShape(contour, hv)) {
        const pts = tr.map(j => [all[j].x, h, -all[j].y]);
        fa.tri(pts[0], pts[1], pts[2], roofCol, i, pts.map(p => [p[0] / 10, p[2] / 10]));
      }
      rec.top = h + parapet;
      // plant rooms and air-handling units on big flat roofs
      if (area > 250 && style !== 'metal') {
        const n = Math.min(6, Math.floor(area / 400) + 1);
        for (let k2 = 0, tries = 0; k2 < n && tries < 30; tries++) {
          const px = cx + (hashRand(i, 10 + tries) - 0.5) * rad, py = cy + (hashRand(i, 50 + tries) - 0.5) * rad;
          const sx = 2 + hashRand(i, 90 + tries) * 5, sz = 2 + hashRand(i, 130 + tries) * 4;
          if (!inRing(px, py, ring) || !inRing(px + sx / 2, py + sz / 2, ring) || !inRing(px - sx / 2, py - sz / 2, ring)) continue;
          plant.push([px, h, -py, sx, 1.2 + hashRand(i, 170 + tries) * 1.6, sz]);
          k2++;
        }
      }
    }
    for (const k in starts) rec.parts.push([k, starts[k], A(k).count - starts[k]]);
    B.push(rec);

    // register in the collision grid
    const x0 = Math.floor((cx - rad) / GRID), x1 = Math.floor((cx + rad) / GRID);
    const y0 = Math.floor((cy - rad) / GRID), y1 = Math.floor((cy + rad) / GRID);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
      const k = key(gx, gy);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
  });

  for (const [k, a] of Object.entries(acc)) {
    meshes[k] = a.toMesh(MAT[k]);
    owners[k] = Int32Array.from(a.o);
    meshes[k].userData.key = k;
    scene.add(meshes[k]);
  }

  // rooftop plant as one instanced mesh of boxes
  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  const pm = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0xa7abad, roughness: 0.5, metalness: 0.3 }), plant.length);
  const m4 = new THREE.Matrix4();
  plant.forEach(([x, y, z, sx, sy, sz], k) => pm.setMatrixAt(k, m4.makeScale(sx, sy, sz).setPosition(x, y, z)));
  pm.castShadow = pm.receiveShadow = true;
  scene.add(pm);
}

/**
 * Draw order for flat ground layers lying on top of each other: a higher layer
 * is pulled towards the camera in the depth test so it never flickers through.
 */
function layer(mat, n) {
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -2 * n;
  return mat;
}

/** Give a flat ground geometry world-space UVs (metres / tile size). */
function flatGeometry(pos, tile) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const n = new Float32Array(pos.length), uv = new Float32Array(pos.length / 3 * 2);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { n[i + 1] = 1; uv[j] = pos[i] / tile; uv[j + 1] = pos[i + 2] / tile; }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

let waterMat = null;
const groundMats = [], roadMats = [];   // kept for weather: snow cover and wet roads

/** Flat ground areas (grass, woods, lakes, pitches, car parks), one textured mesh per kind. */
function buildAreas(list) {
  const byKind = {};
  for (const [ring, kind] of list) (byKind[kind] ||= []).push(ring);
  for (const [kind, rings] of Object.entries(byKind)) {
    const [color, y] = AREA_STYLE[kind] || AREA_STYLE.grass;
    const pos = [];
    for (const ring of rings) {
      const v = ring.map(p => new THREE.Vector2(p[0], p[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const k of t) pos.push(v[k].x, y, -v[k].y);
    }
    let mat;
    if (kind === 'water') {
      const rip = TEX.ground.ripples; rip.repeat.set(1, 1);
      mat = waterMat = new THREE.MeshStandardMaterial({ color: 0x2f5266, roughness: 0.06, metalness: 0.1, bumpMap: rip, bumpScale: 0.6, envMapIntensity: 1.4, side: THREE.DoubleSide });
    } else if (kind === 'parking') {
      mat = new THREE.MeshStandardMaterial({ map: TEX.ground.parking.c, bumpMap: TEX.ground.parking.b, roughness: 0.9, side: THREE.DoubleSide });
    } else {
      // grass-family areas share the grass texture with different tints
      const tint = { farm: 0xd8cf9e, grass: 0xf2f2e6, wood: 0x8a9668, pitch: 0xe6ffd6 }[kind] ?? 0xffffff;
      mat = new THREE.MeshStandardMaterial({ map: TEX.ground.grass.c, color: tint, roughness: 1, side: THREE.DoubleSide });
    }
    layer(mat, ['farm', 'grass', 'wood', 'pitch', 'parking', 'water'].indexOf(kind) + 1);
    if (kind !== 'water') groundMats.push(mat);
    const m = new THREE.Mesh(flatGeometry(pos, kind === 'parking' ? TEX.ground.parking.T : kind === 'water' ? 30 : TEX.ground.grass.T), mat);
    m.receiveShadow = true;
    scene.add(m);
  }
}

/**
 * Roads and paths as flat ribbons with UVs: u across the ribbon, v along it.
 * Roads get painted markings, footways paving slabs, cycleways red asphalt.
 */
function buildRoads(list) {
  const byKind = {};
  for (const [pts, kind] of list) (byKind[kind] ||= []).push(pts);
  const texFor = { foot: TEX.ground.paving, cycle: TEX.ground.cycle, service: TEX.ground.asphalt, road: TEX.ground.road, main: TEX.ground.road, trunk: TEX.ground.road };
  for (const [kind, lines] of Object.entries(byKind)) {
    const [w, , y] = ROAD_STYLE[kind];
    const tx = texFor[kind];
    const marked = tx === TEX.ground.road;
    const uAcross = marked ? 1 : w / tx.T;     // marked roads stretch one texture across the width
    const pos = [], uv = [];
    for (const pts of lines) {
      let along = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const len = Math.hypot(bx - ax, by - ay); if (len < 0.01) continue;
        const ox = -(by - ay) / len * w / 2, oy = (bx - ax) / len * w / 2;
        const e = marked ? 0 : w * 0.3;       // overlap joints on paths; roads join end to end so dashes line up
        const ex = (bx - ax) / len * e, ey = (by - ay) / len * e;
        const q = [[ax - ex + ox, ay - ey + oy], [ax - ex - ox, ay - ey - oy], [bx + ex - ox, by + ey - oy], [bx + ex + ox, by + ey + oy]];
        const v0 = (along - e) / tx.T, v1 = (along + len + e) / tx.T;
        const quv = [[0, v0], [uAcross, v0], [uAcross, v1], [0, v1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], y, -q[k][1]); uv.push(quv[k][0], quv[k][1]); }
        along += len;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, layer(new THREE.MeshStandardMaterial({ map: tx.c, bumpMap: tx.b, bumpScale: 0.5, roughness: 0.92, side: THREE.DoubleSide }),
      7 + ['service', 'foot', 'cycle', 'road', 'main', 'trunk'].indexOf(kind)));
    roadMats.push(m.material);
    m.receiveShadow = true;
    scene.add(m);
  }
}

// ---------------------------------------------------------------- instancing in chunks
const chunks = [];   // {mesh, levels, hideAt}: see addChunks and updateChunks
/**
 * Draw many copies of one shape, split into square cells of the map so that cells
 * outside the view (or outside the shadow area) are skipped, and distant cells use
 * a simpler shape.
 *   levels: [[geometry, from], ...] nearest first; each is used from that many metres away
 *   items:  [[Matrix4, Color or null], ...]
 *   opts:   cell size (m), hideAt distance (m), cast and receive shadows
 */
function addChunks(levels, mat, items, { cell = 250, hideAt = Infinity, cast = false, receive = false } = {}) {
  const cells = new Map();
  for (const it of items) {
    const e = it[0].elements, k = key(Math.floor(e[12] / cell), Math.floor(e[14] / cell));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(it);
  }
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(levels[0][0], mat, list.length);
    list.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); if (c) mesh.setColorAt(i, c); });
    mesh.computeBoundingSphere();             // measured on the full shape, which contains the simpler ones
    mesh.castShadow = cast; mesh.receiveShadow = receive;
    scene.add(mesh);
    chunks.push({ mesh, levels, hideAt });
  }
}
/** Choose each chunk's level of detail from the distance to its nearest edge. */
function updateChunks() {
  for (const { mesh, levels, hideAt } of chunks) {
    const d = camera.position.distanceTo(mesh.boundingSphere.center) - mesh.boundingSphere.radius;
    mesh.visible = d < hideAt;
    let k = levels.length - 1;
    while (k > 0 && d < levels[k][1]) k--;
    if (mesh.geometry !== levels[k][0]) mesh.geometry = levels[k][0];
  }
}

/** Crown geometry for a broadleaf tree: a lumpy cluster of spheres with darker undersides. */
function broadleafCrown(parts = [[0, 5.6, 0, 3.1], [1.6, 5.0, 0.6, 2.2], [-1.4, 5.2, -0.8, 2.3], [0.3, 6.8, -0.5, 2.2], [-0.5, 4.6, 1.4, 2.0]]) {
  const geos = parts.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {        // push vertices in and out a little for a leafy outline
      const k = 1 + (Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2.3) * 0.5 + Math.sin(p.getZ(i) * 4.7) * 0.5) * 0.12;
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k + z);
    }
    return g;
  });
  return mergeShaded(geos, 3.2, 8.5);
}

/** Crown geometry for a conifer: three stacked cones. */
function coniferCrown(cones = [[3.0, 5, 3.5], [2.3, 4.2, 6.2], [1.5, 3.4, 8.6]], sides = 8) {
  const geos = cones.map(([r, h, y]) => {
    const g = new THREE.ConeGeometry(r, h, sides); g.translate(0, y, 0); return g;
  });
  return mergeShaded(geos, 1.5, 10.5);
}

/** Merge geometries and add a vertex colour that darkens towards the bottom (self-shading). */
function mergeShaded(geos, y0, y1) {
  const pos = [], nor = [];
  for (let g of geos) {
    g = g.index ? g.toNonIndexed() : g;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const c = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) c[i] = c[i + 1] = c[i + 2] = 0.55 + 0.45 * clamp((pos[i + 1] - y0) / (y1 - y0), 0, 1);
  out.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return out;
}

/**
 * Trees: the mapped individual trees, plus trees scattered inside woodland
 * (one per ~140 m², capped) and lightly over large grass areas. Broadleaf and
 * conifer crowns are instanced meshes, so thousands of trees stay cheap.
 */
function buildTrees(mapped, areas) {
  // no trees on the Piazza or the paved plaza beside it (piazza.treeFree is true there)
  const spots = mapped.filter(([x, y]) => !piazza?.treeFree?.(x, y)).map(p => [p[0], p[1]]);
  const rand = (a, b) => a + Math.random() * (b - a);
  const scatter = (ring, density, cap) => {
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const n = Math.min(cap, Math.abs(ringArea(ring)) * density);
    for (let k = 0, tries = 0; k < n && tries < n * 4; tries++) {
      const x = rand(x0, x1), y = rand(y0, y1);
      if (inRing(x, y, ring) && !insideBuilding(x, y, 3) && !piazza?.treeFree?.(x, y)) { spots.push([x, y]); k++; }
    }
  };
  for (const [ring, kind] of areas) {
    if (kind === 'wood') scatter(ring, 1 / 150, 700);
    else if (kind === 'grass' && Math.abs(ringArea(ring)) > 2000) scatter(ring, 1 / 1800, 50);
  }
  const limit = mobile ? 4000 : 9000;
  if (spots.length > limit) spots.length = limit;

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4, 6); trunkGeo.translate(0, 2, 0);
  // full shape nearby, then simpler ones once a crown is about 20 and then 7 pixels wide
  const crowns = [
    [[broadleafCrown(), 0], [broadleafCrown([[0.5, 5.3, 0.3, 3.4], [-0.6, 6.0, -0.5, 3.2]]), 300], [broadleafCrown([[0, 5.6, 0, 3.7]]), 700]],
    [[coniferCrown(), 0], [coniferCrown(undefined, 5), 300], [coniferCrown([[2.8, 9.3, 5.65]], 5), 700]]
  ];
  const kinds = spots.map(() => Math.random() < 0.18 ? 1 : 0);
  const trunks = [], crownItems = [[], []];
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  spots.forEach(([x, y], i) => {
    const k = rand(0.65, 1.45), kind = kinds[i], m = new THREE.Matrix4(), c = new THREE.Color();
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28));
    m.compose(p.set(x, hAt(x, y), -y), q, s.set(k, k * rand(0.85, 1.25), k));
    trunks.push([m, null]);
    // December: broadleaf trees mix bare-ish browns with evergreen; conifers stay dark green
    if (kind === 1) c.setHSL(rand(0.3, 0.38), rand(0.3, 0.45), rand(0.16, 0.24));
    else c.setHSL(rand(0.17, 0.28), rand(0.25, 0.42), rand(0.2, 0.3));
    crownItems[kind].push([m, c]);
  });
  addChunks([[trunkGeo, 0]], new THREE.MeshStandardMaterial({ color: 0x4d3b2a, roughness: 1 }), trunks, { hideAt: 600, cast: true });
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.4 });
  crownItems.forEach((items, k) => addChunks(crowns[k], leaf, items, { cast: true, receive: true }));
}

/** Street lamps along roads, every ~30 m on alternating sides. Heads glow at night. */
let lampHeadMat = null;
function buildLamps(roads) {
  const spots = [];
  for (const [pts, kind] of roads) {
    if (!['road', 'main', 'service', 'foot'].includes(kind)) continue;
    const w = ROAD_STYLE[kind][0], gap = kind === 'foot' ? 40 : 30;
    let carry = gap / 2, side = 1;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay); if (len < 0.01) continue;
      const dx = (bx - ax) / len, dy = (by - ay) / len;
      for (let d = carry; d < len; d += gap) {
        const off = w / 2 + 0.8;
        const x = ax + dx * d - dy * off * side, y = ay + dy * d + dx * off * side;
        if (Math.hypot(x, y) < 2200 && !insideBuilding(x, y, 1)) spots.push([x, y]);
        side = -side;
      }
      carry = (carry - len) % gap; if (carry < 0) carry += gap;
    }
  }
  const limit = mobile ? 1200 : 2500;
  if (spots.length > limit) spots.length = limit;
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 6, 5); poleGeo.translate(0, 3, 0);
  const headGeo = new THREE.BoxGeometry(0.35, 0.18, 0.7); headGeo.translate(0, 6, 0);
  lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0xffc77a, emissiveIntensity: 0 });
  const items = spots.map(([x, y]) => [new THREE.Matrix4().makeTranslation(x, hAt(x, y), -y), null]);
  addChunks([[poleGeo, 0]], new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.6, metalness: 0.4 }), items, { hideAt: 500 });   // under a third of a pixel wide beyond this
  addChunks([[headGeo, 0]], lampHeadMat, items, { cell: 400 });     // never hidden: they twinkle at night
}

/** Parked cars in car parks: rows aligned to the car park's longest side, about 65% full. */
function buildCars(areas) {
  const cars = [];
  const r = (a, b) => a + Math.random() * (b - a);
  for (const [ring, kind] of areas) {
    if (kind !== 'parking' || Math.abs(ringArea(ring)) < 150) continue;
    const { corners } = orientedRect(ring);
    const [A0, B0, , D0] = corners;
    const L = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]), Wd = Math.hypot(D0[0] - A0[0], D0[1] - A0[1]);
    const ux = (B0[0] - A0[0]) / L, uy = (B0[1] - A0[1]) / L, vx = (D0[0] - A0[0]) / Wd, vy = (D0[1] - A0[1]) / Wd;
    const yaw = Math.atan2(vx, vy);
    // double rows of bays 5 m deep with a 6 m aisle between pairs
    for (let v = 3; v < Wd - 2; v += 16) for (const dv of [0, 5.2]) for (let u = 1.5; u < L - 1.2; u += 2.5) {
      if (Math.random() > 0.65) continue;
      const x = A0[0] + ux * u + vx * (v + dv), y = A0[1] + uy * u + vy * (v + dv);
      if (!inRing(x, y, ring) || insideBuilding(x, y, 2)) continue;
      cars.push([x, y, yaw + (Math.random() < 0.5 ? 0 : Math.PI) + r(-0.04, 0.04)]);
    }
    if (cars.length > (mobile ? 1500 : 3000)) break;
  }
  const body = new THREE.BoxGeometry(1.8, 0.75, 4.3); body.translate(0, 0.62, 0);
  const cabin = new THREE.BoxGeometry(1.6, 0.6, 2.3); cabin.translate(0, 1.27, -0.2);
  const palette = [0xf2f2f2, 0x1a1a1a, 0x9da3a8, 0x5b6066, 0x2a4a7a, 0x8a1f1f, 0x3c5a3c, 0xd0c9b8, 0x1f2f4a];
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const items = cars.map(([x, y, yaw]) => [
    new THREE.Matrix4().compose(p.set(x, 0, -y), q.setFromAxisAngle(up, yaw), one),
    new THREE.Color(palette[Math.floor(Math.random() * palette.length)])
  ]);
  addChunks([[body, 0]], new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.5 }), items, { cell: 400 });
  addChunks([[cabin, 0]], new THREE.MeshStandardMaterial({ color: 0x1c2228, roughness: 0.1, metalness: 0.2 }), items.map(([m]) => [m, null]), { cell: 400 });
}

/** True if map point (x, y) is inside (or within pad metres of) any building. */
function insideBuilding(x, y, pad = 0.4) {
  const ids = grid.get(key(Math.floor(x / GRID), Math.floor(y / GRID)));
  if (!ids) return false;
  for (const i of ids) {
    const b = B[i];
    if (Math.hypot(x - b.cx, y - b.cy) > b.r + pad) continue;
    if (b.h < 1.2) continue;
    const pts = pad ? [[x, y], [x + pad, y], [x - pad, y], [x, y + pad], [x, y - pad]] : [[x, y]];
    for (const [px, py] of pts)
      if (inRing(px, py, b.ring) && !b.holes.some(h => inRing(px, py, h))) return true;
  }
  return false;
}

// ---------------------------------------------------------------- search index
let index = [];   // {name, kind, x, y, b?}
/**
 * OpenStreetMap lags behind campus: these mapped outlets are not on the Warwick Food
 * Group or Warwick SU lists (checked December 2026), so they are left out of search.
 */
const STALE = new Set(['Santander', 'Barclays', 'The Bread Oven', 'Rootes Restaurant', 'The Bar', 'Canopy', 'Cafe Social Sciences',
  'Cafe Humanities', 'Cafe Library (Restaurant)', 'Warwick Arts Centre Cafe Bar', 'Atrium Coffee Bar', 'University House Restaurant', 'Aroma']);
/** Mapped outlets that have since been renamed, per the same lists. */
const RENAMED = { 'Fusion': 'Fusion Sports Bar', 'NAIC Cafe': 'Nexus Café', 'Warwick Business School': 'District', 'Co-op Food': 'Co-op' };
/** The Piazza, centred on its OpenStreetMap outline (it lies south-east of the map origin). */
const PIAZZA_ITEM = { name: 'Piazza', kind: 'Open space', x: 40, y: -52, note: "The sunken square at the heart of central campus, a storey below University Road and Benefactors Place, with steps down on three sides. The Students' Union and its Terrace Bar balcony line one side, Rootes and its big screen the other, and a food market fills it on Wednesdays in term time." };

function buildIndex(data) {
  const seen = new Map();
  for (const b of B) if (b.name) {
    const prev = seen.get(b.name);
    if (!prev || b.area > prev.area) seen.set(b.name, b);   // keep the biggest part of a named building
  }
  for (const b of seen.values()) index.push({ name: b.name, kind: KIND_LABEL[b.cat], x: b.cx, y: b.cy, b });
  const POI = { food: 'Café, bar or restaurant', shop: 'Shop', bus: 'Bus stop', library: 'Library', bank: 'Bank', pharmacy: 'Pharmacy' };
  const busSeen = new Set();
  for (const [x, y, kind, rawName] of data.p) {
    if (kind === 'bus') { if (busSeen.has(rawName)) continue; busSeen.add(rawName); }
    if (STALE.has(rawName)) continue;
    const name = RENAMED[rawName] || rawName;
    index.push({ name, kind: POI[kind] || 'Place', x, y });
  }
  const areaSeen = new Set();
  for (const [ring, kind, name] of data.a) if (name && !areaSeen.has(name)) {
    areaSeen.add(name);
    const [x, y] = centre(ring);
    index.push({ name, kind: { water: 'Lake or pond', wood: 'Woodland', pitch: 'Sports pitch', parking: 'Car park' }[kind] || 'Green space', x, y });
  }
  // outlets round the Piazza (verified list in piazza.js): give mapped ones their notes, add the rest
  for (const s of [...SHOPS, ...PLACES]) {
    const it = index.find(i => !i.b && (i.name === s.name || i.name.startsWith(s.name + ' ') || s.name.startsWith(i.name + ' ')));
    if (it) Object.assign(it, { name: s.name, note: s.note, kind: s.kind });
    else index.push({ name: s.name, kind: s.kind, x: s.x, y: s.y, note: s.note });
  }
  index.push(PIAZZA_ITEM);
  const hub = index.find(it => it.name === 'Sports and Wellness Hub');
  if (hub) index.push({ name: 'Climbing wall', kind: 'Inside the Sports and Wellness Hub', x: hub.x, y: hub.y, climb: true });
  index.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------- labels
const labelsEl = $('labels');
let labels = [];   // {el, pos: Vector3, item}

function buildLabels(data) {
  const html = [];
  for (const name of LANDMARKS) {
    const item = index.find(it => it.name === name && it.b);
    if (item) labels.push({ item, pos: new THREE.Vector3(item.x, item.b.top + 4, -item.y), cls: '' });
  }
  // the Piazza itself (the map origin) and named lakes
  labels.push({ item: PIAZZA_ITEM, pos: new THREE.Vector3(PIAZZA_ITEM.x, 3, -PIAZZA_ITEM.y), cls: '' });
  for (const it of index) if (it.kind === 'Lake or pond') labels.push({ item: it, pos: new THREE.Vector3(it.x, 3, -it.y), cls: 'water' });
  for (const it of index) if (it.colour) labels.push({ item: it, pos: new THREE.Vector3(it.x, it.top + 5, -it.y), cls: 'hall', colour: it.colour });
  labels.forEach((l, i) => html.push(`<div class="lab ${l.cls}" data-i="${i}"${l.colour ? ` style="background:${l.colour}"` : ''}>${esc(l.item.name)}</div>`));
  labelsEl.innerHTML = html.join('');
  labels.forEach((l, i) => { l.el = labelsEl.children[i]; });
  labelsEl.addEventListener('click', e => {
    const t = e.target.closest('.lab'); if (!t) return;
    const l = labels[+t.dataset.i]; select(l.item); flyTo(l.item);
  });
}

const tmpV = new THREE.Vector3();
/**
 * Place labels over their buildings. Nearer labels win: a label whose box would
 * overlap one already placed is hidden, so the overview never turns to mush.
 */
function updateLabels() {
  if (labelsEl.hidden) return;
  const W = innerWidth, H = innerHeight, camPos = camera.position;
  const maxD = mode === 'fly' ? 2600 : 420;
  for (const l of labels) {
    l.d = camPos.distanceTo(l.pos);
    l.w ||= l.el.offsetWidth || l.item.name.length * 7 + 16;
  }
  const placed = [];
  for (const l of [...labels].sort((a, b) => a.d - b.d)) {
    tmpV.copy(l.pos).project(camera);
    const x = (tmpV.x + 1) / 2 * W, y = (1 - tmpV.y) / 2 * H;
    let vis = tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05 && l.d < maxD;
    if (vis) {
      const box = [x - l.w / 2 - 3, y - 30, x + l.w / 2 + 3, y];
      vis = !placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      if (vis) placed.push(box);
    }
    if (!vis) { if (l.shown !== false) { l.el.style.display = 'none'; l.shown = false; } continue; }
    if (l.shown !== true) { l.el.style.display = ''; l.shown = true; }
    l.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    l.el.style.opacity = clamp(1.4 - l.d / maxD, 0.45, 1);
  }
}

// ---------------------------------------------------------------- selection card
let selected = null;
const highlight = new THREE.Color(0xe4572e);

/** Recolour a building's vertex range: to the accent when on, back to its own colour when off. */
function paint(b, on) {
  b.saved ||= {};
  for (const [k, start, count] of b.parts) {
    const attr = meshes[k].geometry.attributes.color;
    if (on) b.saved[k] = attr.array.slice(start * 3, (start + count) * 3);
    for (let i = 0; i < count; i++) {
      const j = (start + i) * 3;
      if (on) { attr.array[j] = highlight.r; attr.array[j + 1] = highlight.g; attr.array[j + 2] = highlight.b; }
      else attr.array.set(b.saved[k].subarray(i * 3, i * 3 + 3), j);
    }
    attr.needsUpdate = true;
  }
}

function select(item) {
  if (selected?.b) paint(selected.b, false);
  selected = item;
  if (!item) { $('card').hidden = true; return; }
  if (item.b) paint(item.b, true);
  $('cKind').textContent = item.kind || '';
  $('cName').textContent = item.name || 'Unnamed building';
  $('cDesc').textContent = item.note || NOTES[item.name] || (item.b && !item.name ? 'This building has no name on OpenStreetMap yet.' : '');
  $('cDesc').hidden = !$('cDesc').textContent;
  const facts = [];
  if (item.b) {
    facts.push(`About ${Math.round(item.b.h)} m tall`, `footprint about ${Math.round(item.b.area).toLocaleString('en-GB')} m²`);
  }
  facts.push(`${Math.round(Math.hypot(item.x, item.y))} m from the Piazza`);
  $('cFacts').textContent = facts.join(' · ');
  $('cInside').hidden = item.name !== 'Sports and Wellness Hub';
  $('card').hidden = false;
}

// ---------------------------------------------------------------- inside the Sports Hub
const climb = createClimbing(renderer, {
  onExit() {
    game?.climbed();
    document.body.classList.remove('inside');
    controls.enabled = mode === 'fly';
    clock.getDelta();
  }
});
function enterClimbing() {
  select(null);
  keys.clear();
  document.body.classList.add('inside');
  controls.enabled = false;
  climb.enter();
}

// ---------------------------------------------------------------- camera moves
let anim = null;   // {t0, dur, fromPos, toPos, fromTar, toTar}

/** Smoothly move the fly camera to look at an item from a pleasant angle. */
function flyTo(item) {
  if (mode !== 'fly') setMode('fly');
  const size = item.b ? Math.max(60, item.b.r * 3.2 + item.b.h * 2) : 160;
  const toTar = new THREE.Vector3(item.x, item.b ? item.b.h * 0.4 : 0, -item.y);
  const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
  if (!isFinite(dir.x)) dir.set(0, 0, 1);
  const toPos = toTar.clone().addScaledVector(dir, size).setY(toTar.y + size * 0.75);
  startAnim(toPos, toTar, 1400);
}

function startAnim(toPos, toTar, dur) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) dur = 1;
  anim = { t0: performance.now(), dur, fromPos: camera.position.clone(), toPos, fromTar: controls.target.clone(), toTar };
}

function fitCampus() {
  if (mode !== 'fly') setMode('fly');
  select(null);
  startAnim(new THREE.Vector3(-520, 620, 820), new THREE.Vector3(-60, 0, 80), 1400);
}

// ---------------------------------------------------------------- walk / bike
let mode = 'fly';
let game = null;                    // the student-life game (game.js), once campus is built
const walker = { x: 0, y: -40, yaw: 0, pitch: 0, h: 0, level: 0, armed: true };   // level 1 = the Terrace Bar floor   // h: ground height under the walker   // map coords; yaw 0 = facing north
const keys = new Set();
const stick = { x: 0, y: 0 };

/** Find a free spot near map point (x, y), outside buildings, for starting a walk. */
function freeSpotNear(x, y, minR = 0) {
  for (let r = minR; r < minR + 200; r += 4) for (let a = 0; a < 6.28; a += 0.4) {
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (!insideBuilding(px, py, 1)) return [px, py];
  }
  return [x, y];
}

function setMode(m, at) {
  mode = m;
  document.body.classList.toggle('walking', m !== 'fly');
  camera.near = m === 'fly' ? 1 : 0.25;   // close-up walking needs a nearer clip plane
  camera.updateProjectionMatrix();
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  controls.enabled = m === 'fly';
  $('stick').hidden = m === 'fly' || !mobile;
  if (m === 'fly') {
    // rise up above where we were walking
    const t = new THREE.Vector3(walker.x, 0, -walker.y);
    if (at === 'keep') return;
    camera.up.set(0, 1, 0);
    startAnim(t.clone().add(new THREE.Vector3(0, 160, 200)), t, 1000);
    return;
  }
  anim = null;
  let sx, sy;
  if (at) [sx, sy] = [at.x, at.y];
  else { sx = controls.target.x; sy = -controls.target.z; }
  const r0 = at?.b ? at.b.r + 6 : 0;   // outside the furthest corner, so never in a courtyard
  // start on the side of the building that faces the current camera
  const ang = Math.atan2(-camera.position.z - sy, camera.position.x - sx);
  let [px, py] = freeSpotNear(sx + Math.cos(ang) * r0, sy + Math.sin(ang) * r0, 0);
  walker.x = px; walker.y = py; walker.level = 0;
  walker.yaw = Math.atan2(sx - px, sy - py);   // face the target
  walker.pitch = at?.b ? 0.12 : 0;
  hint(mobile ? 'Use the joystick to move, drag to look' : 'W A S D to move · drag to look · Shift to run');
}

function stepWalker(dt) {
  let f = 0, s = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD')) s += 1;
  if (keys.has('KeyA')) s -= 1;
  if (keys.has('ArrowLeft')) walker.yaw -= dt * 1.8;
  if (keys.has('ArrowRight')) walker.yaw += dt * 1.8;
  f += -stick.y; s += stick.x;
  const len = Math.hypot(f, s);
  if (len > 1) { f /= len; s /= len; }
  const run = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && (game?.canRun() ?? true);
  const v = SPEED[mode] * (run ? 2.5 : 1) * (game?.speed() ?? 1) * dt;
  // forward is along yaw (0 = north = +y in map coords)
  const dx = (Math.sin(walker.yaw) * f + Math.cos(walker.yaw) * s) * v;
  const dy = (Math.cos(walker.yaw) * f - Math.sin(walker.yaw) * s) * v;
  // move each axis separately so you slide along walls instead of sticking
  // a sudden change of more than 0.6 m is a retaining wall: walk round to the steps
  // Inside the SU extension, piazza.blocked() stops you at the glass (but not the doorways).
  const L = walker.level, floor = (x, y) => piazza ? piazza.floorAt(x, y, L) : hAt(x, y);
  const here = floor(walker.x, walker.y);
  const pad = (d) => d === 0 ? 0 : Math.sign(d) * 0.3;          // look a little ahead so you stop short of glass
  const ok = (x, y, ex, ey) => (L === 1 || (!insideBuilding(x, y, 0.4) && Math.abs(hAt(x, y) - here) < 0.6))
    && !(piazza && piazza.blocked([walker.x, walker.y], [x + ex, y + ey], L));
  if (ok(walker.x + dx, walker.y, pad(dx), 0)) walker.x += dx;
  if (ok(walker.x, walker.y + dy, 0, pad(dy))) walker.y += dy;
  // stairs between Curiositea and the Terrace Bar: step on the spot to change floor
  const spot = piazza?.hotspot(walker.x, walker.y, L);
  if (spot && walker.armed) {
    const to = spot.go();
    Object.assign(walker, { x: to.x, y: to.y, level: to.level, yaw: to.yaw, armed: false });
    hint(spot.label.replace(/^(Up|Down) to /, ''));
  } else if (!spot && !piazza?.hotspot(walker.x, walker.y, walker.level)) walker.armed = true;
  if (piazza) piazza.doorsNear(walker.level === 0 ? [walker.x, walker.y] : null, dt);
  // ease the eye height so steps feel like steps, not a lift
  const target = piazza ? piazza.floorAt(walker.x, walker.y, walker.level) : hAt(walker.x, walker.y);
  walker.h += (target - walker.h) * Math.min(1, dt * (Math.abs(target - walker.h) > 2 ? 60 : 10));
  const bob = mode === 'walk' && len > 0.1 ? Math.sin(performance.now() / 160) * 0.035 : 0;
  const eye = EYE[mode] + walker.h + bob;
  camera.position.set(walker.x, eye, -walker.y);
  const cp = Math.cos(walker.pitch);
  camera.lookAt(walker.x + Math.sin(walker.yaw) * cp, eye + Math.sin(walker.pitch), -(walker.y + Math.cos(walker.yaw) * cp));
}

// ---------------------------------------------------------------- sky and time
let live = true, chosenHour = ukHourNow();
const sunDir = new THREE.Vector3();
const dayFog = new THREE.Color(0xc8d5e0), nightFog = new THREE.Color(0x0e1424), duskFog = new THREE.Color(0xd9a98a);

function updateSky() {
  const now = new Date();
  const hour = live ? ukHourNow() : chosenHour;
  const date = new Date(now.getTime() + (hour - ukHourNow()) * 3600000);
  const { alt, az } = sunPosition(date, LAT, LON);
  sunDir.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
  sky.material.uniforms.sunPosition.value.copy(sunDir);

  const altDeg = alt * 180 / Math.PI;
  const day = clamp((altDeg + 4) / 14, 0, 1);         // 0 at night, 1 in full daylight
  const dusk = clamp(1 - Math.abs(altDeg - 2) / 8, 0, 1);
  sun.intensity = 2.2 * clamp(altDeg / 12, 0, 1);
  sun.color.setHSL(0.09, 0.6, 0.6 + 0.3 * clamp(altDeg / 30, 0, 1));
  // at night keep a cool moonlit fill so the campus stays readable
  hemi.intensity = 0.55 - 0.3 * day;          // the sky environment map supplies most daytime fill
  hemi.color.setHSL(0.6, 0.45 - 0.1 * day, 0.32 + 0.53 * day);
  hemi.groundColor.setHSL(0.25, 0.2, 0.12 + 0.2 * day);
  renderer.toneMappingExposure = 0.75 + 0.05 * day;
  for (const m of envMats) m.envMapIntensity = m.userData.env * (0.25 + 0.75 * day);
  for (const m of nightMats) m.emissiveIntensity = (1 - day) * 1.3;
  if (lampHeadMat) lampHeadMat.emissiveIntensity = (1 - day) * 3;
  updateEnvironment();
  scene.fog.color.copy(nightFog).lerp(dayFog, day).lerp(duskFog, dusk * 0.4);
  lastDay = day;
  applyWeather(day);

  const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 60);
  $('clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('sunInfo').textContent = (live ? 'Live UK time · ' : 'Chosen UK time · ') +
    (altDeg > 0 ? `sun ${Math.round(altDeg)}° above the horizon` : 'the sun is down');
  if (live) $('hour').value = hour;
}

// ---------------------------------------------------------------- minimap
/**
 * A small north-up map: the campus drawn once into an offscreen canvas, then
 * each frame copied with a marker for where you are and which way you face.
 * Tap it to jump there (walk mode) or fly there (fly mode).
 */
const MAP_R = 1300;                 // metres from the Piazza to the map edge
let mapBase = null;
const mapEl = $('minimap'), mapCtx = mapEl.getContext('2d');
function buildMinimap(data) {
  const S = 512, k = S / (2 * MAP_R);
  mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = S;
  const c = mapBase.getContext('2d');
  const X = x => (x + MAP_R) * k, Y = y => (MAP_R - y) * k;
  const poly = r => { c.beginPath(); r.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath(); };
  c.fillStyle = '#a9b58a'; c.fillRect(0, 0, S, S);
  const AC = { grass: '#93b06a', farm: '#c2c08f', wood: '#5f8a4c', pitch: '#7fbf63', parking: '#a7a7a3', water: '#5b8fb8' };
  for (const [ring, kind] of data.a) { c.fillStyle = AC[kind] || AC.grass; poly(ring); c.fill(); }
  for (const [pts, kind] of data.r) {
    c.strokeStyle = kind === 'foot' || kind === 'cycle' ? 'rgba(255,255,255,0.55)' : '#fff';
    c.lineWidth = { trunk: 4, main: 3, road: 2.2, service: 1.4 }[kind] || 0.8;
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.stroke();
  }
  for (const b of B) { c.fillStyle = b.cat === 'res' ? '#b07a5c' : b.cat === 'town' ? '#c9a58f' : '#6b6670'; poly(b.ring); c.fill(); }
}
function drawMinimap() {
  if (!mapBase || mapEl.hidden || climb.active) return;
  const S = mapEl.width, k = S / (2 * MAP_R);
  mapCtx.drawImage(mapBase, 0, 0, S, S);
  game?.drawMap(mapCtx, x => (x + MAP_R) * k, y => (MAP_R - y) * k);
  const px = mode === 'fly' ? controls.target.x : walker.x, py = mode === 'fly' ? -controls.target.z : walker.y;
  const yaw = mode === 'fly' ? Math.atan2(controls.target.x - camera.position.x, -(controls.target.z - camera.position.z)) : walker.yaw;
  const x = (px + MAP_R) * k, y = (MAP_R - py) * k;
  mapCtx.save(); mapCtx.translate(x, y); mapCtx.rotate(yaw);
  mapCtx.fillStyle = 'rgba(228,87,46,0.35)';
  mapCtx.beginPath(); mapCtx.moveTo(0, 0); mapCtx.arc(0, 0, 26, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); mapCtx.fill();
  mapCtx.fillStyle = '#e4572e'; mapCtx.strokeStyle = '#fff'; mapCtx.lineWidth = 2;
  mapCtx.beginPath(); mapCtx.arc(0, 0, 5, 0, 7); mapCtx.fill(); mapCtx.stroke();
  mapCtx.restore();
}
mapEl.addEventListener('click', e => {
  const r = mapEl.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * 2 * MAP_R - MAP_R, y = MAP_R - (e.clientY - r.top) / r.height * 2 * MAP_R;
  if (mode === 'fly') {
    const t = new THREE.Vector3(x, 0, -y), off = camera.position.clone().sub(controls.target);
    startAnim(t.clone().add(off), t, 900);
  } else {
    [walker.x, walker.y] = freeSpotNear(x, y); walker.level = 0;
  }
});

// ---------------------------------------------------------------- guided tour
/** Stops on the tour, in walking order from the Piazza. */
const TOUR = ['Piazza', 'Warwick Arts Centre', 'Faculty of Arts', 'Warwick University Library', 'Senate House', 'The Oculus',
  'Humanities Building', 'Mathematical Sciences Building', 'Department of Computer Science', 'Zeeman Building', 'Sports and Wellness Hub'];
let tourAt = -1;
function tourItem(name) {
  if (name === 'Piazza') return PIAZZA_ITEM;
  return index.find(it => it.name === name && it.b);
}
function tourGo(i) {
  const stops = TOUR.map(tourItem).filter(Boolean);
  if (i < 0 || i >= stops.length) { endTour(); return; }
  tourAt = i;
  const it = stops[i];
  select(it); flyTo(it);
  $('card').hidden = true;                                   // the tour box shows the text instead
  $('tourStep').textContent = `Stop ${i + 1} of ${stops.length}`;
  $('tourName').textContent = it.name;
  $('tourNote').textContent = it.note || NOTES[it.name] || '';
  $('tourBack').disabled = i === 0;
  $('tourNext').textContent = i === stops.length - 1 ? 'Finish' : 'Next';
  $('tourBox').hidden = false;
  $('tTour').setAttribute('aria-pressed', true);
}
function endTour() {
  tourAt = -1; $('tourBox').hidden = true; select(null);
  $('tTour').setAttribute('aria-pressed', false);
}
$('tTour').addEventListener('click', () => tourAt < 0 ? tourGo(0) : endTour());
$('tourNext').addEventListener('click', () => tourGo(tourAt + 1));
$('tourBack').addEventListener('click', () => tourGo(tourAt - 1));
$('tourEnd').addEventListener('click', endTour);
$('tMap').addEventListener('click', () => { mapEl.hidden = !mapEl.hidden; $('tMap').setAttribute('aria-pressed', !mapEl.hidden); });
if (mobile) { mapEl.hidden = true; $('tMap').setAttribute('aria-pressed', false); }
document.querySelectorAll('#weather button').forEach(b => b.addEventListener('click', () => { weather = b.dataset.w; updateSky(); }));

// ---------------------------------------------------------------- weather
let weather = 'clear', lastDay = 1, life = null, piazza = null, flatLayers = [], wasBelow = false;
/** Ground height at map point (x, y): 0 everywhere except the sunken Piazza and its steps. */
const hAt = (x, y) => piazza ? piazza.heightAt(x, y) : 0;
const WEATHER = {   // sun strength, fog start/end (m), sky visible, grey sky colour
  clear: { sun: 1, fog: [900, 4200], sky: true },
  cloudy: { sun: 0.25, fog: [300, 2200], sky: false, grey: 0xb9c0c7 },
  rain: { sun: 0.12, fog: [150, 1300], sky: false, grey: 0x8d969f },
  snow: { sun: 0.2, fog: [120, 1100], sky: false, grey: 0xd5dade }
};
const greyCol = new THREE.Color();
let snowOn = false;                 // whether the snow colours are on the ground and roofs now
/**
 * Layer the weather on top of the time of day: overcast skies hide the sun and
 * close the fog in; rain makes roads shiny; snow whitens grass and roofs.
 */
function applyWeather(day) {
  const W = WEATHER[weather];
  sun.intensity *= W.sun;
  sky.visible = W.sky;
  scene.fog.near = W.fog[0]; scene.fog.far = W.fog[1];
  if (!W.sky) {
    greyCol.setHex(W.grey).multiplyScalar(0.15 + 0.85 * day);
    scene.fog.color.copy(greyCol);
    scene.background = greyCol.clone();
    hemi.intensity = 0.35 + 0.6 * day;   // flat, shadowless overcast light
  } else scene.background = null;
  const snowy = weather === 'snow';
  if (snowy !== snowOn) for (const m of [...groundMats, ground.material, MAT.flat, MAT.slate, MAT.clay]) {
    if (m.userData.map === undefined) { m.userData.map = m.map; m.userData.col = m.color.getHex(); }
    m.map = snowy ? null : m.userData.map;
    m.color.setHex(snowy ? 0xf3f5f7 : m.userData.col);
    m.needsUpdate = true;
  }
  snowOn = snowy;
  for (const m of roadMats) m.roughness = weather === 'rain' ? 0.3 : 0.92;
  life?.setWeather(weather);
  document.querySelectorAll('#weather button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === weather));
}

/** Keep the shadow camera centred on what we are looking at, so shadows stay sharp nearby. */
function placeSun() {
  const focus = mode === 'fly' ? controls.target : camera.position;
  sun.target.position.set(focus.x, 0, focus.z);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 1500);
  const span = mode === 'fly' ? clamp(camera.position.distanceTo(controls.target) * 0.9, 120, 700) : 160;
  const sc = sun.shadow.camera;
  if (sc.right !== span) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix(); }
  // redraw the shadow map only when the shadowed area or the sun has moved noticeably
  const moved = lastShadow.pos.distanceTo(sun.target.position), turned = lastShadow.dir.angleTo(sunDir);
  // (and at most about eight times a second while the camera is moving)
  const now = performance.now();
  if (now - lastShadow.t > 120 && (moved > span * 0.03 || turned > 0.002 || Math.abs(lastShadow.span - span) > span * 0.05)) {
    lastShadow.t = now;
    renderer.shadowMap.needsUpdate = true;
    lastShadow.pos.copy(sun.target.position); lastShadow.dir.copy(sunDir); lastShadow.span = span;
  }
}
const lastShadow = { pos: new THREE.Vector3(1e9, 0, 0), dir: new THREE.Vector3(), span: 0, t: -1e9 };

/**
 * Automatic quality: while the typical frame takes longer than 24 ms (below about
 * 42 frames a second), step down one notch, about once a second. The median is used
 * so that a single stall, or a hidden tab, does not count as a slow machine.
 * The first notches are hard to see; shadows go only when nothing else was enough.
 */
const QUALITY = [
  () => { ratioCap = 1; sizeCanvas(); },
  () => {
    scene.traverse(o => { for (const m of [o.material].flat()) if (m?.bumpMap) { m.bumpMap = null; m.needsUpdate = true; } });
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.needsUpdate = true;
  },
  () => { ratioCap = 0.75; sizeCanvas(); },
  () => { sun.castShadow = false; },
  () => { ratioCap = 0.5; sizeCanvas(); }
];
const perf = { times: [], last: 0, level: 0, wait: 0 };
function lowerQuality() { QUALITY[perf.level++](); }
function adaptQuality() {
  const now = performance.now(), ms = now - perf.last;
  perf.last = now;
  if (document.hidden || perf.level >= QUALITY.length) return;
  if (perf.wait > 0) { perf.wait--; return; }      // let the last change settle
  perf.times.push(ms);
  const total = perf.times.reduce((a, t) => a + t, 0);
  if (total < 1000 || perf.times.length < 4) return;
  const median = perf.times.sort((a, b) => a - b)[perf.times.length >> 1];
  perf.times = [];
  if (median > 24) { lowerQuality(); perf.wait = 3; }
}

// ---------------------------------------------------------------- search UI
const q = $('q'), results = $('results');
let hits = [], cursor = 0;

function renderResults() {
  const s = q.value.trim().toLowerCase();
  if (!s) { results.innerHTML = ''; hits = []; return; }
  const words = s.split(/\s+/);
  hits = index.filter(it => words.every(w => (it.name + ' ' + it.kind).toLowerCase().includes(w)))
    .sort((a, b) => (b.name.toLowerCase().startsWith(s) - a.name.toLowerCase().startsWith(s)))
    .slice(0, 12);
  cursor = 0;
  results.innerHTML = hits.length
    ? hits.map((h, i) => `<li><button data-i="${i}" class="${i === 0 ? 'on' : ''}"><span>${esc(h.name)}</span><small>${esc(h.kind)}</small></button></li>`).join('')
    : '<li style="padding:8px 12px;color:var(--soft)">Nothing on the map by that name</li>';
}
function choose(i) {
  const it = hits[i]; if (!it) return;
  q.value = ''; renderResults(); q.blur();
  if (it.climb) { enterClimbing(); return; }
  select(it); flyTo(it);
}
q.addEventListener('input', renderResults);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    cursor = clamp(cursor + (e.key === 'ArrowDown' ? 1 : -1), 0, hits.length - 1);
    results.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === cursor));
  } else if (e.key === 'Enter') choose(cursor);
  else if (e.key === 'Escape') { q.value = ''; renderResults(); q.blur(); }
  e.stopPropagation();
});
results.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) choose(+b.dataset.i); });

// ---------------------------------------------------------------- other UI
let hintTimer;
function hint(text) {
  const h = $('hint');
  h.textContent = text; h.hidden = false; h.style.opacity = 1;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { h.style.opacity = 0; setTimeout(() => h.hidden = true, 500); }, 3200);
}

function toggle(btnId, panelId, force) {
  const p = $(panelId), on = force ?? p.hidden;
  p.hidden = !on;
  if (btnId) $(btnId).setAttribute('aria-pressed', on);
}
$('tTime').addEventListener('click', () => toggle('tTime', 'timeBox'));
$('tHelp').addEventListener('click', () => toggle(null, 'help'));
$('slowOk').addEventListener('click', () => { $('slow').hidden = true; });
$('helpOk').addEventListener('click', () => toggle(null, 'help', false));
$('tFit').addEventListener('click', fitCampus);
$('tLabels').addEventListener('click', () => {
  labelsEl.hidden = !labelsEl.hidden;
  $('tLabels').setAttribute('aria-pressed', !labelsEl.hidden);
});
$('hour').addEventListener('input', e => { live = false; chosenHour = +e.target.value; $('live').setAttribute('aria-pressed', false); });
$('live').addEventListener('click', () => { live = true; $('live').setAttribute('aria-pressed', true); });
$('cardClose').addEventListener('click', () => select(null));
$('cFly').addEventListener('click', () => selected && flyTo(selected));
$('cWalk').addEventListener('click', () => selected && setMode('walk', selected));
$('cInside').addEventListener('click', enterClimbing);
document.querySelectorAll('#modes button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.mode !== mode) setMode(b.dataset.mode);
}));

addEventListener('keydown', e => {
  if (e.target === q || climb.active) return;
  keys.add(e.code);
  if (game?.key(e)) return;
  const k = e.key.toLowerCase();
  if (k === '1') setMode('fly'); else if (k === '2') setMode('walk'); else if (k === '3') setMode('bike');
  else if (k === 't') toggle('tTime', 'timeBox');
  else if (k === 'l') $('tLabels').click();
  else if (k === 'f') fitCampus();
  else if (k === 'h' || k === '?') toggle(null, 'help');
  else if (k === '/') { e.preventDefault(); q.focus(); }
  else if (e.key === 'Escape') { select(null); toggle(null, 'help', false); toggle('tTime', 'timeBox', false); }
  if (mode !== 'fly' && e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// Pointer: click to pick a building; in walk mode, drag to look around.
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => {
  if (climb.active || game?.paused) return;
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, id: e.pointerId };
  if (mode !== 'fly') renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!down || mode === 'fly' || e.pointerId !== down.id) return;
  if (game?.inside) game.look(e.clientX - down.lx, e.clientY - down.ly);
  else {
    walker.yaw += (e.clientX - down.lx) * 0.004;
    walker.pitch = clamp(walker.pitch - (e.clientY - down.ly) * 0.004, -1.2, 1.2);
  }
  down.lx = e.clientX; down.ly = e.clientY;
});
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || climb.active) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6 || game?.inside) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(Object.values(meshes), false)[0];
  const sign = piazza && ray.intersectObjects(piazza.pickables, false)[0];
  if (sign && (!hit || sign.distance < hit.distance + 0.5)) { select(sign.object.userData.item); return; }
  if (!hit) { select(null); return; }
  const b = B[owners[hit.object.userData.key][hit.face.a]];
  const named = b.name && index.find(it => it.b && it.name === b.name);
  select({ name: b.name, kind: KIND_LABEL[b.cat], x: b.cx, y: b.cy, b, ...(named ? { x: named.x, y: named.y } : {}) });
});

// Touch joystick
{
  const el = $('stick'), nub = $('nub');
  let sid = null;
  const move = e => {
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y;
    nub.style.transform = `translate(${x * 34}px,${y * 34}px)`;
  };
  el.addEventListener('pointerdown', e => { sid = e.pointerId; el.setPointerCapture(sid); move(e); e.stopPropagation(); });
  el.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  const end = () => { sid = null; stick.x = stick.y = 0; nub.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  sizeCanvas();
  labelView.elements[0] = NaN;               // labels need placing again
});

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
let skyTimer = 0, piazzaTimer = 0, mapTimer = 0;
const labelView = new THREE.Matrix4().set(...Array(16).fill(NaN));   // camera view the labels were last placed for

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (climb.active) { climb.update(dt); climb.render(); return; }
  if (game?.inside) { game.update(dt); return; }      // indoors the game draws its own room
  if (anim) {
    const t = clamp((performance.now() - anim.t0) / anim.dur, 0, 1), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    camera.position.lerpVectors(anim.fromPos, anim.toPos, e);
    controls.target.lerpVectors(anim.fromTar, anim.toTar, e);
    if (t >= 1) anim = null;
  }
  if (mode === 'fly') controls.update(); else if (!game?.paused) stepWalker(dt);
  game?.update(dt);
  if (game?.inside) return;                           // just walked through a door
  if ((skyTimer -= dt) <= 0) { updateSky(); skyTimer = 1; }
  placeSun();
  if (waterMat?.bumpMap) waterMat.bumpMap.offset.set(performance.now() * 0.000012, performance.now() * 0.000007);
  life?.update(dt, camera, lastDay);
  if ((piazzaTimer -= dt) <= 0) { piazza?.update(lastDay); piazzaTimer = 0.5; }   // its screen and lights change slowly
  // Down in the Piazza the eye is below the upper ground level, where flat ground
  // layers could only ever be seen from underneath: hide them until we climb out.
  const below = camera.position.y < -0.02;
  if (below !== wasBelow) { wasBelow = below; for (const m of flatLayers) m.visible = !below; }
  updateChunks();
  if (!labelView.equals(camera.matrixWorldInverse)) { updateLabels(); labelView.copy(camera.matrixWorldInverse); }
  if ((mapTimer -= dt) <= 0) { drawMinimap(); mapTimer = 0.06; }
  adaptQuality();                            // before drawing: resizing the canvas clears it
  renderer.render(scene, camera);
}

// test hook for the local headless-browser checks only
if (location.hostname === '127.0.0.1') window.__wx = { get game() { return game; }, scene, THREE, sun, sky, perf, lowerQuality, get piazza() { return piazza; }, setMode, walker, flyTo, select, index, camera, controls, startAnim, enterClimbing, climb, renderer };

// ---------------------------------------------------------------- start
async function start() {
  try {
    const data = await loadCampus();
    loadMsg.textContent = 'Raising the buildings';
    await new Promise(r => setTimeout(r, 20));
    buildBuildings(data.b);
    piazza = createPiazza(scene, { TEX, buildings: B, isBuilding: (x, y) => insideBuilding(x, y, 0), mobile });
    buildAreas(data.a);
    buildRoads(data.r);
    // the flat ground layers leave a hole where the Piazza drops a storey
    flatLayers = [ground.material, ...groundMats, ...roadMats, waterMat].filter(Boolean);
    for (const m of flatLayers) piazza.holeIn(m);
    buildTrees(data.t, data.a);
    buildLamps(data.r);
    buildCars(data.a);
    life = createLife(scene, data.r, { mobile, heightAt: hAt });
    buildMinimap(data);
    buildIndex(data);
    game = createGame({
      scene, renderer, walker, keys, stick, buildings: B, roads: data.r, areas: data.a, index, piazza, hAt, insideBuilding, freeSpotNear,
      setMode, getMode: () => mode, select, enterClimbing, mobile, refreshSky: () => { updateSky(); clock.getDelta(); },
      /** If it is dark, move the clock to late morning so the game can be seen. True if it did. */
      daylight() {
        if (lastDay > 0.5) return false;
        live = false; chosenHour = 11; $('hour').value = 11; $('live').setAttribute('aria-pressed', false); updateSky();
        return true;
      }
    });
    for (const it of game.hallItems()) index.push(it);
    index.sort((a, b) => a.name.localeCompare(b.name));
    scene.traverse(o => { const m = o.material; if (m?.isMeshStandardMaterial && !envMats.includes(m)) { m.userData.env = m.envMapIntensity; envMats.push(m); } });
    buildLabels(data);
    $('hour').value = chosenHour;
    updateSky();
    updateEnvironment(true);
    // Draw order: ground layers from the top one down, then the sky, so the graphics
    // card can skip every pixel already covered by a building, tree or road.
    for (const o of scene.children) if (flatLayers.includes(o.material)) o.renderOrder = 3 + o.material.polygonOffsetUnits / 24;
    sky.renderOrder = 4;
    if (softwareGL) { while (perf.level < QUALITY.length) lowerQuality(); $('slow').hidden = false; }
    $('gpu').textContent = gpuName || 'not reported by this browser';
    loadMsg.textContent = 'Preparing the graphics';
    updateChunks();
    await renderer.compileAsync(scene, camera);   // now, rather than as stutters while exploring
    bar.style.width = '100%';
    $('loading').hidden = true;
    game.welcome();
    renderer.setAnimationLoop(frame);
  } catch (err) {
    loadMsg.textContent = 'Could not load the campus: ' + err.message;
    console.error(err);
  }
}
start();

} // end block scope
