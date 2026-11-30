import * as THREE from 'three';

// Poster meadow for the final stage: instanced flower heads on thin stems, scattered on the
// flat apron either side of the road. Scaled by the summit stage weight so they grow in.
const COLORS = [0xe8553a, 0xf2b544, 0xf7f0dc, 0xe97aa8, 0x6fb3e0];
export function createFlowers(count = 700) {
  const g = new THREE.Group();
  const headGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const headMat = new THREE.MeshToonMaterial({ color: 0xffffff });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x22282e, side: THREE.BackSide });
  const stemGeo = new THREE.CylinderGeometry(0.004, 0.005, 1, 5);
  const heads = new THREE.InstancedMesh(headGeo, headMat, count);
  const outlines = new THREE.InstancedMesh(headGeo, outlineMat, count);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshToonMaterial({ color: 0x4f8a3a }), count);
  const seeds = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  let rnd = 7;
  const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
  for (let i = 0; i < count; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const z = side * (1.35 + rand() * 6.5), x = (rand() - 0.5) * 2 * 14 + 1.5;
    const h = 0.12 + rand() * 0.22, size = 0.7 + rand() * 0.8, phase = rand() * Math.PI * 2;
    seeds.push({ x, z, h, size, phase });
    heads.setColorAt(i, new THREE.Color(COLORS[Math.floor(rand() * COLORS.length)]));
  }
  heads.instanceColor.needsUpdate = true;
  g.add(stems, outlines, heads);
  g.position.y = -0.27;
  function update(time, grow) {
    const e = grow * grow * (3 - 2 * grow);
    g.visible = e > 0.01;
    if (!g.visible) return;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const sway = Math.sin(time * 0.9 + s.phase) * 0.03;
      const hh = s.h * e;
      pos.set(s.x + sway, hh, s.z);
      sc.setScalar(s.size * e);
      m.compose(pos, q, sc); heads.setMatrixAt(i, m);
      sc.setScalar(s.size * e * 1.25); m.compose(pos, q, sc); outlines.setMatrixAt(i, m);
      pos.set(s.x + sway * 0.5, hh / 2, s.z); sc.set(1, Math.max(hh, 0.001), 1);
      m.compose(pos, q, sc); stems.setMatrixAt(i, m);
    }
    heads.instanceMatrix.needsUpdate = outlines.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true;
  }
  return { group: g, update };
}
