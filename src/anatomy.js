import * as THREE from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';

// Anatomical limb surfaces. A limb is a tube along local +Y (proximal → distal) whose cross-section at
// each station is an egg: separate anterior, posterior, lateral and medial radii, plus a forward offset
// of the centre. That is enough to carry the forms the anatomy drawings depend on:
//   thigh  – quad mass swelling forward and high, hamstrings behind, the vastus medialis teardrop low on the inside
//   shin   – straight tibial edge in front, gastrocnemius bulging behind and high, lateral head higher than medial
//   arms   – biceps forward, triceps behind, forearm mass high near the elbow
// Each station: [t, anterior, posterior, lateral, medial, centreOffsetForward]
export const SPECS = {
  thigh: [
    [0.00, 0.080, 0.085, 0.085, 0.085, 0.000],
    [0.18, 0.096, 0.084, 0.090, 0.084, 0.010],
    [0.42, 0.090, 0.074, 0.082, 0.078, 0.012],
    [0.66, 0.076, 0.062, 0.070, 0.070, 0.008],
    [0.84, 0.066, 0.052, 0.058, 0.066, 0.006],   // vastus medialis: inner side still full
    [1.00, 0.052, 0.046, 0.052, 0.054, 0.004],
  ],
  shin: [
    [0.00, 0.046, 0.050, 0.050, 0.050, 0.000],
    [0.16, 0.044, 0.070, 0.058, 0.050, -0.006],  // lateral head of gastrocnemius, high
    [0.30, 0.042, 0.068, 0.052, 0.056, -0.008],  // medial head, lower and rounder
    [0.55, 0.038, 0.052, 0.044, 0.046, -0.006],
    [0.80, 0.032, 0.036, 0.036, 0.036, -0.003],
    [1.00, 0.028, 0.030, 0.034, 0.030, 0.000],
  ],
  upperArm: [
    [0.00, 0.040, 0.040, 0.042, 0.042, 0.000],
    [0.35, 0.048, 0.040, 0.044, 0.040, 0.006],
    [0.70, 0.040, 0.036, 0.038, 0.036, 0.004],
    [1.00, 0.032, 0.030, 0.032, 0.030, 0.000],
  ],
  forearm: [
    [0.00, 0.032, 0.032, 0.034, 0.034, 0.000],
    [0.22, 0.038, 0.034, 0.040, 0.036, 0.004],
    [0.65, 0.030, 0.028, 0.030, 0.028, 0.002],
    [1.00, 0.024, 0.022, 0.026, 0.024, 0.000],
  ],
  pelvis: [[0.0, 0.1, 0.1, 0.1, 0.1, 0], [0.5, 0.098, 0.1, 0.1, 0.1, 0.004], [1.0, 0.088, 0.09, 0.09, 0.09, 0.004]],
  lowerTorso: [[0.0, 0.086, 0.088, 0.088, 0.088, 0.004], [0.5, 0.09, 0.09, 0.092, 0.092, 0.006], [1.0, 0.096, 0.09, 0.096, 0.096, 0.008]],
  upperTorso: [[0.0, 0.096, 0.09, 0.096, 0.096, 0.008], [0.5, 0.09, 0.084, 0.092, 0.092, 0.006], [1.0, 0.07, 0.066, 0.082, 0.082, 0.004]],
  neck: [[0.0, 0.042, 0.042, 0.042, 0.042, 0], [1.0, 0.04, 0.04, 0.04, 0.04, 0]],
  // one continuous trunk from hip to shoulders: pelvis, waist, chest, shoulder girdle
  torso: [
    [0.00, 0.100, 0.105, 0.105, 0.105, 0.000],
    [0.20, 0.094, 0.098, 0.100, 0.100, 0.006],
    [0.42, 0.084, 0.086, 0.090, 0.090, 0.010],   // waist
    [0.68, 0.100, 0.088, 0.104, 0.104, 0.014],   // chest forward, ribcage wide
    [0.88, 0.090, 0.078, 0.112, 0.112, 0.008],   // shoulder girdle, widest
    [1.00, 0.060, 0.056, 0.090, 0.090, 0.004],
  ],
};

const cr = (t, p0, p1, p2, p3) => { const v0 = (p2 - p0) * 0.5, v1 = (p3 - p1) * 0.5, t2 = t * t, t3 = t * t2; return (2 * p1 - 2 * p2 + v0 + v1) * t3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 + v0 * t + p1; };
function sample(spec, t) {
  // Catmull-Rom across the stations for each channel
  const n = spec.length;
  let i = 0; while (i < n - 2 && t > spec[i + 1][0]) i++;
  const p0 = spec[Math.max(i - 1, 0)], p1 = spec[i], p2 = spec[i + 1], p3 = spec[Math.min(i + 2, n - 1)];
  const u = THREE.MathUtils.clamp((t - p1[0]) / Math.max(p2[0] - p1[0], 1e-6), 0, 1);
  const out = [t];
  for (let c = 1; c < 6; c++) out.push(cr(u, p0[c], p1[c], p2[c], p3[c]));
  return out;
}

// side = +1 when local +Z is lateral (the rider's right limbs seen from the right), -1 when medial
export function limbGeometry(length, spec, side = 1, slices = 40, stacks = 36) {
  const cap = 0.1;
  const fn = (u, v, target) => {
    const th = -u * Math.PI * 2; // negative so the faces wind outward
    const s = sample(spec, v);
    let a = s[1], p = s[2], lat = s[3], med = s[4], off = s[5];
    let k = 1;
    if (v < cap) k = Math.sqrt(Math.max(0, 1 - ((cap - v) / cap) ** 2));
    if (v > 1 - cap) k = Math.sqrt(Math.max(0, 1 - ((v - (1 - cap)) / cap) ** 2));
    const c = Math.cos(th), sn = Math.sin(th);
    const rx = THREE.MathUtils.lerp(p, a, THREE.MathUtils.smoothstep(c, -1, 1));
    const zPos = side > 0 ? lat : med, zNeg = side > 0 ? med : lat;
    const rz = THREE.MathUtils.lerp(zNeg, zPos, THREE.MathUtils.smoothstep(sn, -1, 1));
    target.set((c * rx + off) * k, (v - 0.5) * length, sn * rz * k);
  };
  const g = new ParametricGeometry(fn, slices, stacks);
  g.computeVertexNormals();
  return g;
}

// Orient a limb mesh from a to b with local +X pointing anterior (forward of the rider, +X world)
// for limbs that hang downward; pass anteriorSign = -1 for segments that run upward (the spine).
const _y = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
export function orientLimb(obj, a, b, anteriorSign = 1) {
  _y.subVectors(b, a).normalize();
  _x.crossVectors(new THREE.Vector3(0, 0, 1), _y).multiplyScalar(anteriorSign).normalize();
  _z.crossVectors(_x, _y).normalize();
  _m.makeBasis(_x, _y, _z);
  obj.quaternion.setFromRotationMatrix(_m);
  obj.position.copy(a).add(b).multiplyScalar(0.5);
}
// the same surface laid along a curve (the spine): frames follow the tangent, anterior = Z × tangent
export function curvedLimbGeometry(curve, spec, side = 1, anteriorSign = 1, slices = 40, stacks = 48) {
  const cap = 0.08;
  const P = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Zv = new THREE.Vector3();
  const fn = (u, v, target) => {
    const th = -u * Math.PI * 2;
    const s = sample(spec, v);
    const a = s[1], p = s[2], lat = s[3], med = s[4], off = s[5];
    let k = 1;
    if (v < cap) k = Math.sqrt(Math.max(0, 1 - ((cap - v) / cap) ** 2));
    if (v > 1 - cap) k = Math.sqrt(Math.max(0, 1 - ((v - (1 - cap)) / cap) ** 2));
    curve.getPointAt(v, P); curve.getTangentAt(v, T).normalize();
    X.set(0, 0, 1).cross(T).multiplyScalar(anteriorSign).normalize();
    Zv.crossVectors(X, T).normalize();
    const c = Math.cos(th), sn = Math.sin(th);
    const rx = THREE.MathUtils.lerp(p, a, THREE.MathUtils.smoothstep(c, -1, 1));
    const zPos = side > 0 ? lat : med, zNeg = side > 0 ? med : lat;
    const rz = THREE.MathUtils.lerp(zNeg, zPos, THREE.MathUtils.smoothstep(sn, -1, 1));
    target.copy(P).addScaledVector(X, (c * rx + off) * k).addScaledVector(Zv, sn * rz * k);
  };
  const g = new ParametricGeometry(fn, slices, stacks);
  g.computeVertexNormals();
  return g;
}
export function radiusAt(spec, t) { const s = sample(spec, t); return { a: s[1], p: s[2], lat: s[3], med: s[4], off: s[5] }; }
