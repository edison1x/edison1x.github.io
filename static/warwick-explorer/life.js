/**
 * Campus life and weather for Warwick Explorer.
 *
 * - People walk along footpaths, turning back at the ends of a path.
 * - Buses and cars drive along roads (keeping to the left, as in the UK).
 * - Weather: clear, overcast, rain or snow, with falling particles around the camera.
 *
 * Everything moving is an InstancedMesh, so hundreds of people cost a handful of draw calls.
 * Coordinates follow app.js: map metres (x east, y north) -> world (x, height, -y).
 */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * A walker or vehicle following one polyline. d is the distance along it,
 * dir +1 or -1, speed in m/s, side offset in metres (left of travel).
 */
class Mover {
  constructor(line, d, dir, speed, side) {
    Object.assign(this, { line, d, dir, speed, side });
  }
  /** Advance by dt seconds; bounce at the ends. */
  step(dt) {
    this.d += this.dir * this.speed * dt;
    if (this.d < 0) { this.d = -this.d; this.dir = 1; }
    if (this.d > this.line.len) { this.d = 2 * this.line.len - this.d; this.dir = -1; }
  }
  /** World position and heading (radians) at the current distance. */
  pose(out) {
    const L = this.line;
    let i = 0;
    while (i < L.cum.length - 2 && L.cum[i + 1] < this.d) i++;
    const seg = L.cum[i + 1] - L.cum[i] || 1, t = clamp((this.d - L.cum[i]) / seg, 0, 1);
    const [ax, ay] = L.pts[i], [bx, by] = L.pts[i + 1];
    let dx = (bx - ax) / seg, dy = (by - ay) / seg;
    if (this.dir < 0) { dx = -dx; dy = -dy; }
    // offset to the left of travel: (-dy, dx)
    const x = ax + (bx - ax) * t - dy * this.side, y = ay + (by - ay) * t + dx * this.side;
    out.x = x; out.y = y; out.heading = Math.atan2(dx, dy);
    return out;
  }
}

/** Prepare a polyline with cumulative lengths. */
function prepLine(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

/**
 * Build people and traffic. roads: campus.json "r" entries [points, kind, name].
 * mobile: fewer of everything. Returns an object with update(dt, camera, dayFactor).
 */
export function createLife(scene, roads, { mobile = false, near = 1300, heightAt = () => 0 } = {}) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const nearCentre = pts => pts.some(([x, y]) => Math.hypot(x, y) < near);
  const paths = roads.filter(([p, k]) => (k === 'foot' || k === 'cycle') && nearCentre(p)).map(([p]) => prepLine(p)).filter(l => l.len > 25);
  const streets = roads.filter(([p, k]) => ['road', 'main', 'service'].includes(k) && nearCentre(p)).map(([p, k]) => ({ ...prepLine(p), kind: k })).filter(l => l.len > 60);
  const mains = streets.filter(l => l.kind !== 'service');

  // ---------------- people: body, head, legs as one merged figure with vertex colours
  const nPeople = Math.min(mobile ? 160 : 450, paths.length * 3);
  const people = [];
  for (let i = 0; i < nPeople; i++) {
    const line = paths[Math.floor(Math.random() * paths.length)];
    people.push(new Mover(line, rnd(0, line.len), Math.random() < 0.5 ? 1 : -1, rnd(1.1, 1.6), rnd(-0.7, 0.7)));
  }
  const body = new THREE.CapsuleGeometry(0.19, 0.6, 3, 8); body.translate(0, 1.12, 0);
  const head = new THREE.SphereGeometry(0.12, 8, 6); head.translate(0, 1.66, 0);
  const legs = new THREE.BoxGeometry(0.3, 0.8, 0.18); legs.translate(0, 0.4, 0);
  const coatMesh = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.9 }), nPeople);
  const headMesh = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.8 }), nPeople);
  const legMesh = new THREE.InstancedMesh(legs, new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.9 }), nPeople);
  const coats = [0x2b3a55, 0x3c3c3c, 0x7a2e2e, 0x2f5d50, 0xc9a23a, 0x5b4a7a, 0x1d1d1d, 0x8a8f96, 0xb85c2e, 0x3f6fb0];
  const skins = [0xf1c9a5, 0xd9a47f, 0xb07a52, 0x7d5236, 0x4a3022];
  const c = new THREE.Color();
  for (let i = 0; i < nPeople; i++) {
    coatMesh.setColorAt(i, c.setHex(coats[i % coats.length]));
    headMesh.setColorAt(i, c.setHex(skins[Math.floor(Math.random() * skins.length)]));
  }
  const coatCols = coatMesh.instanceColor.array.slice(), headCols = headMesh.instanceColor.array.slice();
  for (const m of [coatMesh, headMesh, legMesh]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }

  // ---------------- vehicles: buses on main roads, cars everywhere
  const nCars = Math.min(mobile ? 50 : 140, streets.length * 2), nBus = Math.min(6, mains.length);
  const cars = [], buses = [];
  for (let i = 0; i < nCars; i++) {
    const line = streets[Math.floor(Math.random() * streets.length)];
    cars.push(new Mover(line, rnd(0, line.len), Math.random() < 0.5 ? 1 : -1, line.kind === 'service' ? rnd(3, 5) : rnd(7, 11), line.kind === 'service' ? -1.1 : -1.8));
  }
  for (let i = 0; i < nBus; i++) {
    const line = mains[Math.floor(Math.random() * mains.length)];
    buses.push(new Mover(line, rnd(0, line.len), Math.random() < 0.5 ? 1 : -1, rnd(6, 8), -1.9));
  }
  // UK keep-left: offset is to the left of travel, so a negative "side" means... see Mover.pose: positive side = left.
  for (const v of [...cars, ...buses]) v.side = Math.abs(v.side);

  const carBody = new THREE.BoxGeometry(1.8, 0.75, 4.3); carBody.translate(0, 0.62, 0);
  const carCab = new THREE.BoxGeometry(1.6, 0.6, 2.3); carCab.translate(0, 1.27, -0.2);
  const carMesh = new THREE.InstancedMesh(carBody, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.5 }), nCars);
  const cabMesh = new THREE.InstancedMesh(carCab, new THREE.MeshStandardMaterial({ color: 0x1c2228, roughness: 0.1, metalness: 0.2 }), nCars);
  const palette = [0xf2f2f2, 0x1a1a1a, 0x9da3a8, 0x5b6066, 0x2a4a7a, 0x8a1f1f, 0x3c5a3c, 0xd0c9b8];
  for (let i = 0; i < nCars; i++) carMesh.setColorAt(i, c.setHex(palette[i % palette.length]));
  // single-deck bus: body, a dark window band, and lights
  const busBody = new THREE.BoxGeometry(2.5, 2.6, 11.5); busBody.translate(0, 1.6, 0);
  const busWin = new THREE.BoxGeometry(2.55, 0.9, 10.6); busWin.translate(0, 2.15, 0.2);
  const busMesh = new THREE.InstancedMesh(busBody, new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.5 }), nBus);
  const busWinMesh = new THREE.InstancedMesh(busWin, new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.1, emissive: 0xfff1d0, emissiveIntensity: 0 }), nBus);
  const busStripe = new THREE.BoxGeometry(2.56, 0.35, 11.4); busStripe.translate(0, 0.9, 0);
  const stripeMesh = new THREE.InstancedMesh(busStripe, new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.5 }), nBus);
  for (const m of [carMesh, cabMesh, busMesh, busWinMesh, stripeMesh]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  // headlights at night: small emissive boxes at the front of every vehicle
  const lampGeo = new THREE.BoxGeometry(1.5, 0.15, 0.05); lampGeo.translate(0, 0.75, 2.17);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, nCars + nBus);
  lampMesh.frustumCulled = false; scene.add(lampMesh);

  // ---------------- weather particles around the camera
  const N = mobile ? 2500 : 7000, BOX = 90;
  const wpos = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) {
    const x = rnd(-BOX, BOX), y = rnd(0, 70), z = rnd(-BOX, BOX);
    wpos.set([x, y, z, x, y - 0.6, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.45 }));
  const spos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) spos.set([rnd(-BOX, BOX), rnd(0, 70), rnd(-BOX, BOX)], i * 3);
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.9 }));
  rain.frustumCulled = snow.frustumCulled = false;
  rain.visible = snow.visible = false;
  scene.add(rain, snow);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), pose = {};
  let t = 0, weather = 'clear';

  return {
    /** Move everyone. day: 0 night .. 1 day (fewer people about at night, lights on). */
    update(dt, camera, day) {
      t += dt;
      const awake = Math.round(nPeople * (0.25 + 0.75 * day));
      let n = 0;                                    // people drawn this frame, packed to the front of the buffers
      for (let i = 0; i < awake; i++) {
        const w = people[i];
        w.step(dt * (weather === 'rain' ? 1.35 : 1));
        w.pose(pose);
        // someone further than FAR metres away is only a pixel or two tall: skip them
        if (Math.hypot(pose.x - camera.position.x, camera.position.y, -pose.y - camera.position.z) > FAR) continue;
        const bob = Math.abs(Math.sin(t * 7 + i)) * 0.05;
        const g = heightAt(pose.x, pose.y);
        m4.compose(p.set(pose.x, g + bob, -pose.y), q.setFromAxisAngle(up, pose.heading), one);
        coatMesh.setMatrixAt(n, m4); headMesh.setMatrixAt(n, m4);
        // legs scissor a little while walking
        m4.compose(p.set(pose.x, g, -pose.y), q.setFromAxisAngle(up, pose.heading), p2.set(1, 1, 0.6 + 0.4 * Math.abs(Math.sin(t * 7 + i))));
        legMesh.setMatrixAt(n, m4);
        for (let k = 0; k < 3; k++) {
          coatMesh.instanceColor.array[n * 3 + k] = coatCols[i * 3 + k];
          headMesh.instanceColor.array[n * 3 + k] = headCols[i * 3 + k];
        }
        n++;
      }
      for (const m of [coatMesh, headMesh, legMesh]) { m.count = n; m.visible = n > 0; }
      coatMesh.instanceColor.needsUpdate = headMesh.instanceColor.needsUpdate = true;
      coatMesh.instanceMatrix.needsUpdate = headMesh.instanceMatrix.needsUpdate = legMesh.instanceMatrix.needsUpdate = true;
      let li = 0;
      const place = (v, meshes) => {
        v.step(dt);
        v.pose(pose);
        // vehicles face their direction of travel: model forward is +z, world forward is (sin h, -cos h)
        m4.compose(p.set(pose.x, 0, -pose.y), q.setFromAxisAngle(up, Math.PI - pose.heading), one);
        return m4;
      };
      cars.forEach((v, i) => { const m = place(v); carMesh.setMatrixAt(i, m); cabMesh.setMatrixAt(i, m); lampMesh.setMatrixAt(li++, m); });
      buses.forEach((v, i) => { const m = place(v); busMesh.setMatrixAt(i, m); busWinMesh.setMatrixAt(i, m); stripeMesh.setMatrixAt(i, m); lampMesh.setMatrixAt(li++, m4.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 3.6))); });
      for (const m of [carMesh, cabMesh, busMesh, busWinMesh, stripeMesh, lampMesh]) m.instanceMatrix.needsUpdate = true;
      lampMesh.visible = day < 0.6;
      busWinMesh.material.emissiveIntensity = (1 - day) * 0.8;

      // weather follows the camera; particles wrap inside a box around it
      if (weather === 'rain' || weather === 'snow') {
        const geo = weather === 'rain' ? rainGeo : snowGeo, a = geo.attributes.position.array;
        const stride = weather === 'rain' ? 6 : 3, fall = (weather === 'rain' ? 22 : 1.4) * dt;
        const cx = camera.position.x, cz = camera.position.z, cy = Math.max(0, camera.position.y - 30);
        for (let i = 0; i < N; i++) {
          const k = i * stride;
          a[k + 1] -= fall;
          if (weather === 'snow') { a[k] += Math.sin(t + i) * 0.3 * dt; }
          if (a[k + 1] < cy || a[k + 1] > cy + 70 || Math.abs(a[k] - cx) > BOX || Math.abs(a[k + 2] - cz) > BOX) {
            a[k] = cx + rnd(-BOX, BOX); a[k + 1] = cy + rnd(40, 70); a[k + 2] = cz + rnd(-BOX, BOX);
          }
          if (stride === 6) { a[k + 3] = a[k]; a[k + 4] = a[k + 1] - 0.6; a[k + 5] = a[k + 2] + 0.05; }
        }
        geo.attributes.position.needsUpdate = true;
      }
    },
    setWeather(w) { weather = w; rain.visible = w === 'rain'; snow.visible = w === 'snow'; },
    get weather() { return weather; }
  };
}
const p2 = new THREE.Vector3();
const FAR = 700;   // metres
