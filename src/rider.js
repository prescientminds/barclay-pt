import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { SPECS, limbGeometry, curvedLimbGeometry, orientLimb, radiusAt } from './anatomy.js';

// Pencil-construction rider and bike, assembled progressively as the page scrolls.
// Each part is "drawn": an ink sweep crosses it first, the paper fill follows a little behind,
// construction ellipses and movement arrows draw on as strokes.
// Geometry in metres, side view, rider faces +x. Bottom bracket at the origin.
export const CRANK = 0.1725;
export const FEMUR = 0.45;
export const TIBIA = 0.42;
export const HIP = new THREE.Vector3(-0.24, 0.70, 0);
const ANKLE_OFF = new THREE.Vector3(-0.075, 0.085, 0); // ankle sits behind the spindle: ball of the foot over the pedal
const WHEEL_R = 0.335;
const REAR = new THREE.Vector3(-0.42, 0.065, 0), FRONT = new THREE.Vector3(0.60, 0.065, 0);
const L3 = new THREE.Vector3(-0.15, 0.87, 0), T8 = new THREE.Vector3(0.0, 0.99, 0), SHOULDER = new THREE.Vector3(0.19, 1.03, 0);
const ELBOW = new THREE.Vector3(0.40, 0.80, 0), HAND = new THREE.Vector3(0.50, 0.62, 0), HEAD = new THREE.Vector3(0.37, 1.1, 0);
const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

export const PALETTE = { paper: 0xf7f2e7, ink: 0x22282e, pencil: 0x8d877c, blue: 0x3f8fc4, teal: 0x1f5f6b, gold: 0xf2b544, grey: 0xd8d1c3, dark: 0x8a857a };

// ---------- pencil materials with a drawn-on reveal
const shared = { uLightDir: { value: new THREE.Vector3(-0.45, 0.7, 0.55) }, uScale: { value: 11 } };
export function setSketchLight(viewDir, pixelRatio) { shared.uLightDir.value.copy(viewDir); shared.uScale.value = 11 * pixelRatio; }

const REVEAL = /* glsl */ `
uniform vec3 uFrom; uniform vec3 uTo; uniform float uReveal;
varying vec3 vW;
float revealT() { vec3 d = uTo - uFrom; return dot(vW - uFrom, d) / max(dot(d, d), 1e-6); }`;
const vert = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec2 vUv;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vec4 mv = viewMatrix * w; vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
// the pen: outline pushed out along the view-space normal, heavier on the shadow side and at overlaps
const outlineVert = /* glsl */ `
uniform vec3 uLightDir; uniform float uWidth;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() {
  vec3 n = normalize(normalMatrix * normal);
  vN = n;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vec4 mv = viewMatrix * w; vV = -mv.xyz;
  float ndl = max(dot(n, normalize(uLightDir)), 0.0);
  float width = uWidth * (0.25 + 1.75 * pow(1.0 - ndl, 1.6));
  mv.xyz += n * width;
  gl_Position = projectionMatrix * mv;
}`;
const fillFrag = /* glsl */ `
uniform vec3 uColor; uniform vec3 uInk; uniform float uHatch; uniform vec3 uLightDir; uniform float uScale;
uniform float uContour; uniform vec2 uFreq; uniform float uAlpha;
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
${REVEAL}
void main() {
  float t = revealT();
  if (t > uReveal) discard;
  vec3 n = normalize(vN);
  float shade = 1.0 - max(dot(n, normalize(uLightDir)), 0.0);
  float a;
  if (uContour > 0.5) {
    // cross-contour: strokes wrap around the form, thicker and denser into the shade; a second set runs along it in the core
    float wob = sin(vUv.x * 37.0 + vUv.y * 11.0) * 0.012;
    float th = 0.05 + 0.1 * smoothstep(0.45, 1.0, shade);
    float row = floor(vUv.y * uFreq.y);
    float r1 = fract(vUv.y * uFreq.y + wob);
    float l1 = 1.0 - smoothstep(th, th + 0.05, r1);
    // break each wrapping line into strokes with ragged ends
    float seg = fract(vUv.x * 3.0 + fract(row * 0.618));
    l1 *= smoothstep(0.0, 0.08, seg) * (1.0 - smoothstep(0.62, 0.7, seg));
    float col = floor(vUv.x * uFreq.x);
    float r2 = fract(vUv.x * uFreq.x - wob);
    float l2 = 1.0 - smoothstep(th, th + 0.05, r2);
    float seg2 = fract(vUv.y * 4.0 + fract(col * 0.618));
    l2 *= smoothstep(0.0, 0.08, seg2) * (1.0 - smoothstep(0.55, 0.62, seg2));
    a = smoothstep(0.5, 0.7, shade) * l1 * 0.9 + smoothstep(0.8, 0.94, shade) * l2 * 0.8;
  } else {
    vec2 p = gl_FragCoord.xy / uScale;
    float jit = sin(p.y * 0.9) * 0.08 + sin(p.x * 0.6 + 1.7) * 0.06;
    float d1 = fract(p.x + p.y + jit), d2 = fract(p.x - p.y + 0.5 - jit);
    float l1 = smoothstep(0.84, 0.9, d1) * (1.0 - smoothstep(0.96, 1.0, d1));
    float l2 = smoothstep(0.84, 0.9, d2) * (1.0 - smoothstep(0.96, 1.0, d2));
    a = smoothstep(0.5, 0.66, shade) * l1 + smoothstep(0.78, 0.92, shade) * l2;
  }
  float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.5);
  vec3 c = mix(uColor, uInk, clamp(a, 0.0, 1.0) * uHatch * 0.6);
  c = mix(c, uInk, rim * 0.12);
  c = mix(c, uInk, 0.5 * smoothstep(uReveal - 0.012, uReveal - 0.004, t));
  gl_FragColor = vec4(c, uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const inkFrag = /* glsl */ `
uniform vec3 uInk;
varying vec3 vN; varying vec3 vV;
${REVEAL}
void main() {
  if (revealT() > uReveal) discard;
  gl_FragColor = vec4(uInk, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// one material set per part so each part can be drawn on independently
function makeMats() {
  const u = { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3(1, 0, 0) }, uReveal: { value: 1 } };   // ink sweep
  const f = { uFrom: u.uFrom, uTo: u.uTo, uReveal: { value: 1 } };                                                          // fill, lagging
  const fill = (color, hatch = 1, contour = 0, freq = [1, 1], alpha = 0.5) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fillFrag, transparent: alpha < 1, depthWrite: true, uniforms: { ...f, uColor: { value: new THREE.Color(color) }, uInk: { value: new THREE.Color(PALETTE.ink) }, uHatch: { value: hatch }, uLightDir: shared.uLightDir, uScale: shared.uScale, uContour: { value: contour }, uFreq: { value: new THREE.Vector2(...freq) }, uAlpha: { value: alpha } } });
  const ink = (color = PALETTE.pencil) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: inkFrag, uniforms: { ...u, uInk: { value: new THREE.Color(color) } } });
  const outline = (width) => new THREE.ShaderMaterial({ vertexShader: outlineVert, fragmentShader: inkFrag, uniforms: { ...u, uInk: { value: new THREE.Color(PALETTE.ink) }, uLightDir: shared.uLightDir, uWidth: { value: width } }, side: THREE.BackSide });
  const outlines = {};
  return { u, f, fill, card: fill(PALETTE.paper, 0.2, 0, [1, 1], 1), grey: fill(PALETTE.grey, 0.3, 0, [1, 1], 1), dark: fill(PALETTE.dark, 0.6, 0, [1, 1], 1), gold: fill(PALETTE.gold, 0.3, 0, [1, 1], 1), line: ink(),
    outline: (width = 0.0036) => (outlines[width] ??= outline(width)) };
}

// ---------- drawing helpers
function outlined(mesh, M, grow = 1.05) {
  // pen weight in metres; the old `grow` factors map onto thin / normal / heavy lines
  const width = grow >= 1.2 ? 0.0022 : grow >= 1.1 ? 0.0028 : 0.0034;
  const o = new THREE.Mesh(mesh.geometry, M.outline(width));
  mesh.add(o);
  return mesh;
}
function ellipse(M, radius, y = 0, tube = 0.0016) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 56).rotateX(Math.PI / 2), M.line);
  m.position.y = y;
  return m;
}
// a limb from a smooth radius profile: pts = [[radius, t], ...] from the start joint (t=0) to the end joint (t=1)
function profileLathe(length, pts) {
  const spline = new THREE.SplineCurve(pts.map(([r, t]) => new THREE.Vector2(r, t * length)));
  const p = spline.getPoints(48).map((v) => new THREE.Vector2(Math.max(v.x, 0.0008), v.y - length / 2));
  return new THREE.LatheGeometry(p, 44);
}
// anatomical limb: spec from anatomy.js, side = +1 when local +Z is lateral, anteriorSign flips the forward axis
function limb(M, a, b, spec, side = 1, anteriorSign = 1, stations = [0.3, 0.68]) {
  const L = a.distanceTo(b);
  const r = radiusAt(spec, 0.4);
  const circ = Math.PI * (r.a + r.p + r.lat + r.med) / 2;
  const mat = M.fill(PALETTE.paper, 0.18, 1, [Math.round(circ / 0.016), Math.round(L / 0.016)], 1);
  const m = outlined(new THREE.Mesh(limbGeometry(L, spec, side), mat), M, 1.1);
  for (const c of limbConstruction(spec, L, side, stations)) m.add(c);
  orientLimb(m, a, b, anteriorSign);
  m.userData.spec = spec; m.userData.L = L; m.userData.anteriorSign = anteriorSign;
  return m;
}
// a grey construction ellipse at station t, shaped and offset like the section it marks
function sectionRing(M, spec, t, L, side, scale = 1.015) {
  const r = radiusAt(spec, t);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.0016, 6, 64).rotateX(Math.PI / 2), M.line);
  const rx = (r.a + r.p) / 2, rz = (r.lat + r.med) / 2;
  ring.scale.set(rx * scale, 1, rz * scale);
  const zOff = side > 0 ? (r.lat - r.med) / 2 : (r.med - r.lat) / 2;
  ring.position.set((r.a - r.p) / 2 + r.off, (t - 0.5) * L, zOff);
  return ring;
}
// vertical construction circle (in the picture plane) for a joint
function jointCircle(M, r, z = 0) {
  const c = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0016, 6, 56), M.line); c.position.z = z; return c;
}
function reorient(m, a, b) { orientLimb(m, a, b, m.userData.anteriorSign ?? 1); }
function tube(M, a, b, r, mat = M.grey, grow = 1.1, rings = true) {
  const L = a.distanceTo(b);
  const m = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(r, L, 8, 16), mat), M, grow);
  if (rings && r > 0.012) for (const t of [0.3, 0.7]) m.add(ellipse(M, r * 1.02, (t - 0.5) * L, 0.0016));
  placeBetween(m, a, b);
  return m;
}
function ball(M, r, mat = M.card, grow = 1.1, circle = true) {
  const b = outlined(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat), M, grow);
  if (circle) { b.add(polyline(pencil([0.12, 0.3]), circlePts(0, 0, r * 1.02, 0))); b.add(polyline(pencil([0.3, 0.44], 1.0, 0.6), circlePts(0, 0, r * 1.02, 0, 40, 0.35, 1))); }
  return b;
}
function gearShape(teeth, rOuter, rInner, hole) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let j = 0; j < teeth; j++) {
    const a = j * step;
    const pts = [[a, rInner], [a + 0.2 * step, rOuter], [a + 0.5 * step, rOuter], [a + 0.7 * step, rInner]];
    pts.forEach(([ang, r], i) => (j === 0 && i === 0 ? s.moveTo(Math.cos(ang) * r, Math.sin(ang) * r) : s.lineTo(Math.cos(ang) * r, Math.sin(ang) * r)));
  }
  s.closePath();
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}
function gear(M, teeth, rOuter, depth, hole) {
  const geo = new THREE.ExtrudeGeometry(gearShape(teeth, rOuter, rOuter * 0.88, hole), { depth, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3 });
  geo.translate(0, 0, -depth / 2);
  return outlined(new THREE.Mesh(geo, M.grey), M, 1.03);
}
const _dir = new THREE.Vector3();
function placeBetween(obj, a, b) {
  _dir.subVectors(b, a);
  obj.position.copy(a).addScaledVector(_dir, 0.5);
  obj.quaternion.setFromUnitVectors(UP, _dir.normalize());
}
// stroke lines: solid while drawing on, then the dash pattern once complete
function stroke(color, opacity, width, dashed = false, dash = 0.03, gap = 0.02) {
  const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, dashed: true, dashSize: 1e3, gapSize: 1e3 });
  const m = new LineSegments2(new LineSegmentsGeometry(), mat);
  m.frustumCulled = false;
  m.userData = { baseOp: opacity, pattern: dashed ? [dash, gap] : null, length: 0 };
  return m;
}
// a construction stroke: pencil grey, drawn over the paper so the fill traces it instead of hiding it
function pencil(step, width = 1.0, opacity = 0.55) {
  const m = stroke(PALETTE.pencil, opacity, width);
  m.material.depthTest = false; m.renderOrder = 6;
  m.userData.step = step; m.userData.construction = true;
  return m;
}
function polyline(m, pts) { const a = []; for (let i = 0; i < pts.length - 1; i++) a.push(...pts[i], ...pts[i + 1]); setStroke(m, a); return m; }
function circlePts(cx, cy, r, z, n = 40, sx = 1, sz = 1) { const p = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; p.push([cx + Math.cos(t) * r * sx, cy + Math.sin(t) * r, z]); } return p; }
// construction for a limb in its local frame (Y along the bone, X anterior, Z lateral):
// axis guide → joint circles → section ellipses → anterior and posterior contours. Steps are in part-time 0..1.
function limbConstruction(spec, L, side, stations) {
  const out = [];
  out.push(polyline(pencil([0.0, 0.14]), [[0, -L / 2, 0], [0, L / 2, 0]]));
  const r0 = radiusAt(spec, 0.02), r1 = radiusAt(spec, 0.98);
  out.push(polyline(pencil([0.1, 0.24]), circlePts(r0.off, -L / 2, (r0.a + r0.p) / 2, 0)));
  out.push(polyline(pencil([0.18, 0.32]), circlePts(r1.off, L / 2, (r1.a + r1.p) / 2, 0)));
  stations.forEach((t, i) => {
    const r = radiusAt(spec, t), n = 40, pts = [];
    const zOff = side > 0 ? (r.lat - r.med) / 2 : (r.med - r.lat) / 2;
    for (let k = 0; k <= n; k++) { const th = (k / n) * Math.PI * 2; pts.push([(r.a - r.p) / 2 + r.off + Math.cos(th) * (r.a + r.p) / 2, (t - 0.5) * L, zOff + Math.sin(th) * (r.lat + r.med) / 2]); }
    const a = 0.28 + i * 0.1;
    out.push(polyline(pencil([a, a + 0.14]), pts));
  });
  const ant = [], post = [];
  for (let k = 0; k <= 24; k++) { const t = k / 24, r = radiusAt(spec, t); const cap = t < 0.1 ? Math.sqrt(Math.max(0, 1 - ((0.1 - t) / 0.1) ** 2)) : t > 0.9 ? Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2)) : 1; ant.push([(r.a + r.off) * cap, (t - 0.5) * L, 0]); post.push([(-r.p + r.off) * cap, (t - 0.5) * L, 0]); }
  const brushA = pencil([0.5, 0.66], 1.9, 0.95), brushB = pencil([0.56, 0.72], 1.9, 0.95);
  brushA.material.color.set(PALETTE.ink); brushB.material.color.set(PALETTE.ink); brushA.userData.brush = brushB.userData.brush = true;
  out.push(polyline(brushA, ant));
  out.push(polyline(brushB, post));
  return out;
}
function setStroke(m, arr) {
  m.geometry.setPositions(arr); m.computeLineDistances();
  let L = 0; for (let i = 0; i < arr.length; i += 6) L += Math.hypot(arr[i + 3] - arr[i], arr[i + 4] - arr[i + 1], arr[i + 5] - arr[i + 2]);
  m.userData.length = L;
}
function drawStroke(m, e) {
  const mat = m.material, d = m.userData;
  if (e >= 1) { if (d.pattern) { mat.dashSize = d.pattern[0]; mat.gapSize = d.pattern[1]; } else { mat.dashSize = 1e3; mat.gapSize = 1e3; } mat.userData.drawing = false; }
  else { mat.dashSize = Math.max(d.length * e, 1e-4); mat.gapSize = 1e3; mat.dashOffset = 0; mat.userData.drawing = true; } // while drawing on, no drift
  mat.opacity = d.baseOp * (e > 0 ? 1 : 0);
}
// movement annotation: arc with arrowheads; heads scale in as the stroke completes
function arcArrow(radius, a0, a1, heads = 'both', width = 2.2) {
  const g = new THREE.Group();
  const n = 32, arr = [];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    arr.push(Math.cos(t0) * radius, Math.sin(t0) * radius, 0, Math.cos(t1) * radius, Math.sin(t1) * radius, 0);
  }
  const l = stroke(PALETTE.blue, 0.95, width, true, 0.026, 0.016); setStroke(l, arr); g.add(l);
  const headMat = new THREE.MeshBasicMaterial({ color: PALETTE.blue });
  const head = (ang, dirSign) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.038, 10), headMat);
    c.position.set(Math.cos(ang) * radius, Math.sin(ang) * radius, 0);
    c.quaternion.setFromUnitVectors(UP, new THREE.Vector3(-Math.sin(ang), Math.cos(ang), 0).multiplyScalar(dirSign));
    c.userData.head = true; g.add(c);
  };
  if (heads === 'both' || heads === 'end') head(a1, Math.sign(a1 - a0));
  if (heads === 'both' || heads === 'start') head(a0, -Math.sign(a1 - a0));
  return g;
}
function straightArrow(a, b, heads = 'end', width = 2.2) {
  const g = new THREE.Group();
  const l = stroke(PALETTE.blue, 0.95, width, true, 0.026, 0.016); setStroke(l, [a.x, a.y, a.z, b.x, b.y, b.z]); g.add(l);
  const headMat = new THREE.MeshBasicMaterial({ color: PALETTE.blue });
  const d = new THREE.Vector3().subVectors(b, a).normalize();
  const head = (p, dir) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.038, 10), headMat); c.position.copy(p); c.quaternion.setFromUnitVectors(UP, dir); c.userData.head = true; g.add(c); };
  if (heads === 'end' || heads === 'both') head(b, d);
  if (heads === 'start' || heads === 'both') head(a, d.clone().negate());
  return g;
}

// ---------- IK
const _pedal = new THREE.Vector3(), _ankle = new THREE.Vector3(), _knee = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
function solve(theta, out) {
  _pedal.set(Math.cos(theta) * CRANK, Math.sin(theta) * CRANK, 0);
  _ankle.copy(_pedal).add(ANKLE_OFF);
  _d.subVectors(_ankle, HIP);
  const d = Math.min(_d.length(), FEMUR + TIBIA - 1e-4);
  const cosK = THREE.MathUtils.clamp((FEMUR * FEMUR + TIBIA * TIBIA - d * d) / (2 * FEMUR * TIBIA), -1, 1);
  const cosH = THREE.MathUtils.clamp((FEMUR * FEMUR + d * d - TIBIA * TIBIA) / (2 * FEMUR * d), -1, 1);
  _d.normalize().applyAxisAngle(Z, Math.acos(cosH));
  _knee.copy(HIP).addScaledVector(_d, FEMUR);
  out.pedal.copy(_pedal); out.ankle.copy(_ankle); out.knee.copy(_knee); out.kneeAngle = Math.acos(cosK);
  return out;
}
const pose = () => ({ pedal: new THREE.Vector3(), ankle: new THREE.Vector3(), knee: new THREE.Vector3(), kneeAngle: 0 });
const easeOut = (r) => 1 - Math.pow(1 - r, 3);

// limb profiles: [radius, t] from the proximal joint to the distal one
const THIGH = [[0.0, 0], [0.078, 0.03], [0.09, 0.3], [0.08, 0.62], [0.06, 0.92], [0.0, 1]];
const SHIN = [[0.0, 0], [0.05, 0.03], [0.058, 0.26], [0.046, 0.58], [0.033, 0.93], [0.0, 1]];
const UPPER_ARM = [[0.0, 0], [0.04, 0.04], [0.046, 0.35], [0.038, 0.75], [0.03, 0.95], [0.0, 1]];
const FOREARM = [[0.0, 0], [0.034, 0.03], [0.038, 0.25], [0.03, 0.7], [0.024, 0.95], [0.0, 1]];
const PELVIS = [[0.0, 0], [0.1, 0.1], [0.1, 0.5], [0.09, 0.9], [0.0, 1]];
const LOWER_TORSO = [[0.0, 0], [0.088, 0.05], [0.092, 0.5], [0.096, 0.95], [0.0, 1]];
const UPPER_TORSO = [[0.0, 0], [0.096, 0.05], [0.09, 0.5], [0.07, 0.95], [0.0, 1]];
const NECK = [[0.0, 0], [0.042, 0.1], [0.04, 0.9], [0.0, 1]];

export function createRider() {
  const root = new THREE.Group();
  const parts = [];
  // a part: its own material set, a sweep axis for the pen, strokes that draw on, heads that pop in
  function part(name, at, build, axis, window = 0.14, intro = null) {
    const M = makeMats();
    const group = new THREE.Group();
    const extra = build(M, group) || {};
    root.add(group);
    const strokes = [], heads = [];
    group.traverse((o) => { if (o.isLineSegments2) strokes.push(o); else if (o.userData.head) { heads.push(o); o.userData.base = 1; } });
    const p = { name, at, window, intro, group, M, axis, strokes, heads, e: -1, ...extra };
    parts.push(p);
    return p;
  }
  const _from = new THREE.Vector3(), _to = new THREE.Vector3();
  function applyReveal(p, e, rootX) {
    if (p.stepped && state.build < 0.004) e = THREE.MathUtils.clamp(state.intro / 8.4, 0, 1); // the opening foot runs on the clock
    p.e = e;
    p.group.visible = e > 0.0005;
    _from.copy(p.axis[0]); _to.copy(p.axis[1]); _from.x += rootX; _to.x += rootX;
    p.M.u.uFrom.value.copy(_from); p.M.u.uTo.value.copy(_to);
    // the drawing is lines first: construction strokes through the window, the ink contour from 0.5,
    // and only then the paper, late and under the line, from 0.78
    // (the ink shell is a hull behind the paper, so it must trail the paper or it reads as a black band)
    const gf = THREE.MathUtils.clamp((e - 0.78) / 0.22, 0, 1);
    p.M.f.uReveal.value = e >= 1 ? 10 : gf * 1.001;
    p.M.u.uReveal.value = e >= 1 ? 10 : Math.max(0, gf * 1.001 - 0.09);
    const settle = THREE.MathUtils.smoothstep(e, 0.9, 1.0); // construction settles to pencil strength under the paper
    for (const s of p.strokes) {
      const st = s.userData.step;
      drawStroke(s, st ? THREE.MathUtils.smoothstep(e, st[0], st[1]) : THREE.MathUtils.clamp(e * 1.35, 0, 1));
      if (s.userData.construction && !s.userData.brush) s.material.opacity *= 1 - 0.45 * settle;
    }
    const he = easeOut(THREE.MathUtils.clamp(e * 3.0 - 2.0, 0, 1));
    for (const h of p.heads) h.scale.setScalar(Math.max(he, 0.0001));
  }

  // ===== feet: a smooth wedge, ball ellipse, heel and ankle circles, toes as small capsules
  function makeFoot(M, side) {
    const shoe = new THREE.Group();
    const prof = new THREE.Shape();
    prof.moveTo(-0.08, 0.006); prof.lineTo(0.09, 0.006); prof.quadraticCurveTo(0.13, 0.012, 0.125, 0.034);
    prof.quadraticCurveTo(0.09, 0.062, 0.03, 0.07); prof.quadraticCurveTo(-0.05, 0.078, -0.085, 0.052); prof.quadraticCurveTo(-0.095, 0.02, -0.08, 0.006);
    const wedgeGeo = new THREE.ExtrudeGeometry(prof, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.011, bevelSegments: 5 }); wedgeGeo.translate(0, 0, -0.03);
    const wedge = outlined(new THREE.Mesh(wedgeGeo, M.card), M, 1.035);
    const ballE = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.002, 6, 48).rotateY(Math.PI / 2), M.line); ballE.position.set(0.1, 0.03, 0); ballE.scale.set(1, 0.8, 1.15);
    const heelC = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.002, 6, 48), M.line); heelC.position.set(-0.055, 0.036, 0.046 * side);
    const ankleC = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.002, 6, 48), M.line); ankleC.position.set(-0.02, 0.08, 0.046 * side);
    const ankle = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.055, 20), M.card), M, 1.045); ankle.position.set(-0.02, 0.09, 0);
    shoe.add(wedge, ankle);
    // --- the drawing, step by step, as the profile tutorial builds it (times in seconds from page load):
    // 1 ground and shin lines  2 the oblique guide  3 three circles, heel → ball → toes, shrinking along it
    // 4 sole, back of foot, Achilles and the dorsum joining them  5 ankle circle and toe ticks
    const zc = 0.047 * side;
    const step = (line, t0, t1) => { line.userData.step = [t0 / 8.4, t1 / 8.4]; line.userData.construction = true; line.material.depthTest = false; line.renderOrder = 6; shoe.add(line); return line; };
    const circle = (cx, cy, r, n = 40) => { const a = []; for (let i = 0; i < n; i++) { const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2; a.push(cx + Math.cos(t0) * r, cy + Math.sin(t0) * r, zc, cx + Math.cos(t1) * r, cy + Math.sin(t1) * r, zc); } const l = stroke(PALETTE.pencil, 0.9, 1.3); setStroke(l, a); return l; };
    const seg = (pts) => { const a = []; for (let i = 0; i < pts.length - 1; i++) a.push(pts[i][0], pts[i][1], zc, pts[i + 1][0], pts[i + 1][1], zc); const l = stroke(PALETTE.pencil, 0.9, 1.3); setStroke(l, a); return l; };
    const curve = (pts, n = 16) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, zc))); const P = c.getPoints(n), a = []; for (let i = 0; i < P.length - 1; i++) a.push(...P[i].toArray(), ...P[i + 1].toArray()); const l = stroke(PALETTE.pencil, 0.9, 1.3); setStroke(l, a); return l; };
    // 1. ground line and the shin line it stands under
    step(seg([[-0.13, 0.002], [0.21, 0.002]]), 0.3, 1.1);
    step(seg([[-0.03, 0.24], [-0.03, 0.09]]), 0.9, 1.5);
    // 2. the oblique guide from heel centre to toe centre
    step(seg([[-0.085, 0.05], [0.17, 0.01]]), 1.5, 2.1);
    // 3. three circles, smaller and smaller along the guide
    step(circle(-0.06, 0.036, 0.036), 2.1, 2.9);
    step(circle(0.09, 0.028, 0.028), 2.8, 3.4);
    step(circle(0.146, 0.016, 0.016), 3.3, 3.8);
    // 4. the lines that join them: sole, back of the heel and Achilles, the dorsum sloping to the toes, the arch underneath
    step(seg([[-0.095, 0.004], [0.165, 0.004]]), 3.8, 4.4);
    step(curve([[-0.094, 0.03], [-0.085, 0.07], [-0.06, 0.2]]), 4.2, 4.8);
    step(curve([[-0.03, 0.09], [0.0, 0.08], [0.06, 0.056], [0.12, 0.036], [0.16, 0.024]]), 4.6, 5.3);
    step(curve([[-0.03, 0.005], [0.01, 0.022], [0.06, 0.008]]), 5.1, 5.5);
    // 5. the ankle circle (outer malleolus, the lower one) and the toe ticks
    step(circle(-0.03, 0.076, 0.022, 32), 5.4, 5.9);
    step(seg([[0.135, 0.03], [0.13, 0.004]]), 5.8, 6.1);
    step(seg([[0.15, 0.028], [0.147, 0.004]]), 5.95, 6.25);
    step(seg([[0.162, 0.024], [0.16, 0.004]]), 6.1, 6.4);
    const toes = [[0.05, 0.012, -0.028], [0.044, 0.0095, -0.009], [0.04, 0.009, 0.007], [0.035, 0.0085, 0.022], [0.028, 0.008, 0.035]];
    toes.forEach(([l, r, z], i) => {
      const toe = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(r, l - 2 * r, 6, 12).rotateZ(Math.PI / 2), M.card), M, 1.07);
      toe.position.set(0.118 + l / 2 - i * 0.006, 0.015, z * side); toe.rotation.z = -0.12;
      shoe.add(toe);
    });
    const sole = outlined(new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.006, 0.084), M.dark), M, 1.03); sole.position.set(0.022, 0.003, 0);
    shoe.add(sole);
    return { shoe };
  }
  function makePedal(M, side) {
    const pedal = new THREE.Group();
    const pbody = outlined(new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.085), M.grey), M, 1.07); pbody.position.set(0, -0.012, 0);
    const spindle = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 12).rotateX(Math.PI / 2), M.grey), M, 1.12); spindle.position.set(0, -0.012, 0);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0016, 6, 24), M.line); cap.position.set(0, -0.012, 0.072 * side);
    const axle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0016, 6, 32), M.line); axle.position.set(0, -0.012, 0.075 * side);
    pedal.add(pbody, spindle, cap, axle);
    return pedal;
  }
  const SWEEP_LR = [new THREE.Vector3(-0.75, 0, 0), new THREE.Vector3(0.95, 0, 0)];
  const SWEEP_DOWN = (y0, y1) => [new THREE.Vector3(0, y0, 0), new THREE.Vector3(0, y1, 0)];

  let nearFoot, farFoot, ankleArc;
  // the opening: the foot draws itself over the first seconds, then the pedal draws beneath it
  const pFootNear = part('footNear', 0.0, (M, g) => { nearFoot = makeFoot(M, 1); g.add(nearFoot.shoe); }, [new THREE.Vector3(-0.12, -0.3, 0), new THREE.Vector3(0.34, 0.1, 0)], 0.04, [0.3, 7.6]);
  pFootNear.stepped = true;
  part('pedalNear', 0.0, (M, g) => { nearFoot.pedal = makePedal(M, 1); g.add(nearFoot.pedal); }, [new THREE.Vector3(-0.1, 0, 0), new THREE.Vector3(0.3, 0, 0)], 0.04, [7.9, 9.0]);
  part('ankle', 0.02, (M, g) => { ankleArc = arcArrow(0.085, Math.PI * 1.15, Math.PI * 1.85, 'both'); g.add(ankleArc); }, SWEEP_LR);
  part('pedalFar', 0.03, (M, g) => { farFoot = { pedal: makePedal(M, -1) }; g.add(farFoot.pedal); }, [new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(0.4, 0, 0)]);
  const pFootFar = part('footFar', 0.05, (M, g) => { farFoot.shoe = makeFoot(M, -1).shoe; g.add(farFoot.shoe); }, [new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(0.4, 0, 0)]);

  // ===== crank, chainring, shins, knees, knee ring; knee path + pedal circle + knee arc
  let chainring, crankNear, crankFar, shinNear, shinFar, kneeBallNear, kneeBallFar, kneeRing, kneeArc;
  part('crank', 0.12, (M, g) => {
    chainring = gear(M, 50, 0.105, 0.01, 0.06); chainring.position.z = 0.05;
    const axle = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.1, 24).rotateX(Math.PI / 2), M.grey), M, 1.1);
    const crankGeo = new THREE.CapsuleGeometry(0.012, CRANK, 6, 14);
    crankNear = outlined(new THREE.Mesh(crankGeo, M.grey), M, 1.12); crankFar = outlined(new THREE.Mesh(crankGeo, M.grey), M, 1.12);
    shinNear = limb(M, new THREE.Vector3(), new THREE.Vector3(0, TIBIA, 0), SPECS.shin, 1, 1, [0.22, 0.55, 0.85]);
    shinFar = limb(M, new THREE.Vector3(), new THREE.Vector3(0, TIBIA, 0), SPECS.shin, -1, 1, [0.22, 0.55, 0.85]);
    kneeBallNear = ball(M, 0.047); kneeBallFar = ball(M, 0.047);
    for (const kb of [kneeBallNear, kneeBallFar]) { kb.scale.z = 0.88; const patella = ball(M, 0.026, M.card, 1.1); patella.position.set(0.04, -0.005, 0); patella.scale.set(0.8, 1, 0.9); kb.add(patella); }
    // ankle: the two malleoli, lateral lower than medial, and the Achilles behind
    for (const [shin, side] of [[shinNear, 1], [shinFar, -1]]) {
      const lat = ball(M, 0.014, M.card, 1.2); lat.position.set(-0.004, -TIBIA / 2 + 0.012, 0.03 * side); shin.add(lat);
      const med = ball(M, 0.015, M.card, 1.2); med.position.set(-0.002, -TIBIA / 2 + 0.026, -0.03 * side); shin.add(med);
      const ach = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.1, 6, 12), M.card), M, 1.2); ach.position.set(-0.026, -TIBIA / 2 + 0.07, 0); shin.add(ach);
      const crest = stroke(PALETTE.ink, 0.7, 1.1); setStroke(crest, [0.04, TIBIA * 0.34, 0.004, 0.028, -TIBIA * 0.42, 0.004]); shin.add(crest);
    }
    kneeRing = new THREE.Group();
    kneeRing.add(outlined(new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.008, 12, 72), M.gold), M, 1.18));
    for (let i = 0; i < 12; i++) { const b = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), M.gold), M, 1.25); const a = (i / 12) * Math.PI * 2; b.position.set(Math.cos(a) * 0.084, Math.sin(a) * 0.084, 0); kneeRing.add(b); }
    g.add(chainring, axle, crankNear, crankFar, shinNear, shinFar, kneeBallNear, kneeBallFar, kneeRing);
    const PATH_N = 240, pathPts = [], tmp = pose();
    for (let i = 0; i < PATH_N; i++) { solve((i / PATH_N) * Math.PI * 2, tmp); pathPts.push(tmp.knee.clone().setZ(0.085)); }
    const loopArr = [];
    for (let i = 0; i < PATH_N; i++) { const a = pathPts[i], b = pathPts[(i + 1) % PATH_N]; loopArr.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    const kneeLoop = stroke(PALETTE.blue, 0.6, 1.5, true, 0.03, 0.02); setStroke(kneeLoop, loopArr);
    const pedalArr = [];
    for (let i = 0; i < 120; i++) { const a0 = (i / 120) * Math.PI * 2, a1 = ((i + 1) / 120) * Math.PI * 2; pedalArr.push(Math.cos(a0) * CRANK, Math.sin(a0) * CRANK, 0.1, Math.cos(a1) * CRANK, Math.sin(a1) * CRANK, 0.1); }
    const pedalLoop = stroke(PALETTE.blue, 0.6, 1.5, true, 0.03, 0.02); setStroke(pedalLoop, pedalArr);
    kneeArc = arcArrow(0.14, -Math.PI * 0.35, Math.PI * 0.25, 'both');
    g.add(kneeLoop, pedalLoop, kneeArc);
  }, SWEEP_DOWN(0.85, -0.3));

  // ===== chain, cassette, thighs, hip; hip arc + chain chevrons
  let cog, chevrons = [], thighNear, thighFar, hipBall;
  part('chain', 0.28, (M, g) => {
    cog = gear(M, 25, 0.05, 0.01, 0.02); cog.position.copy(REAR); cog.position.z = 0.05;
    const chainTop = stroke(PALETTE.ink, 1, 3.2), chainBot = stroke(PALETTE.ink, 1, 3.2);
    setStroke(chainTop, [0, 0.105, 0.05, REAR.x, REAR.y + 0.05, 0.05]); setStroke(chainBot, [0, -0.105, 0.05, REAR.x, REAR.y - 0.05, 0.05]);
    thighNear = limb(M, new THREE.Vector3(), new THREE.Vector3(0, FEMUR, 0), SPECS.thigh, 1, 1, [0.2, 0.5, 0.82]);
    thighFar = limb(M, new THREE.Vector3(), new THREE.Vector3(0, FEMUR, 0), SPECS.thigh, -1, 1, [0.2, 0.5, 0.82]);
    hipBall = ball(M, 0.072); hipBall.position.copy(HIP);
    g.add(cog, chainTop, chainBot, thighNear, thighFar, hipBall);
    const headMat = new THREE.MeshBasicMaterial({ color: PALETTE.blue });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.032, 10), headMat); c.rotation.z = -Math.PI / 2; c.userData.head = true; g.add(c); chevrons.push(c); }
    const hipArc = arcArrow(0.19, Math.PI * 1.2, Math.PI * 1.7, 'both'); hipArc.position.copy(HIP); g.add(hipArc);
  }, SWEEP_DOWN(0.95, -0.2));

  // ===== wheels: rim, tyre, hub, spokes, construction axes; rotation arcs
  let rearWheel, frontWheel;
  part('wheels', 0.52, (M, g) => {
    function wheel(center) {
      const w = new THREE.Group(); w.position.copy(center);
      w.add(outlined(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.016, 12, 112), M.grey), M, 1.045));
      w.add(outlined(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.03, 0.006, 8, 112), M.grey), M, 1.25));
      w.add(outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 20).rotateX(Math.PI / 2), M.grey), M, 1.15));
      const sp = [];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; sp.push(0, 0, 0, Math.cos(a) * (WHEEL_R - 0.03), Math.sin(a) * (WHEEL_R - 0.03), 0); }
      const spokes = stroke(PALETTE.ink, 0.5, 1.0); setStroke(spokes, sp); w.add(spokes);
      const cross = stroke(PALETTE.ink, 0.9, 1.6); setStroke(cross, [-WHEEL_R, 0, 0.02, WHEEL_R, 0, 0.02, 0, -WHEEL_R, 0.02, 0, WHEEL_R, 0.02]); w.add(cross);
      const hub = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.002, 6, 48), M.line); hub.position.z = 0.045; w.add(hub);
      return w;
    }
    rearWheel = wheel(REAR); frontWheel = wheel(FRONT);
    g.add(rearWheel, frontWheel);
    for (const c of [REAR, FRONT]) { const a = arcArrow(WHEEL_R + 0.06, Math.PI * 0.72, Math.PI * 0.28, 'end'); a.position.copy(c); g.add(a); }
  }, SWEEP_LR);

  // ===== frame, saddle, pelvis, lower back; stability arrow
  part('frame', 0.58, (M, g) => {
    const seatCluster = new THREE.Vector3(-0.12, 0.52, 0), headTop = new THREE.Vector3(0.46, 0.55, 0), headBot = new THREE.Vector3(0.42, 0.42, 0), seatTop = new THREE.Vector3(-0.19, 0.69, 0);
    const o = new THREE.Vector3();
    for (const [a, b, r] of [[o, seatCluster, 0.016], [o, headBot, 0.017], [seatCluster, headTop, 0.015], [headTop, headBot, 0.02], [seatCluster, REAR, 0.011], [o, REAR, 0.011], [headBot, FRONT, 0.011], [seatCluster, seatTop, 0.012]]) g.add(tube(M, a, b, r));
    const saddle = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.2, 8, 16).rotateZ(Math.PI / 2), M.dark), M, 1.08); saddle.position.set(-0.21, 0.715, 0); saddle.scale.y = 0.55;
    g.add(saddle);
    g.add(straightArrow(new THREE.Vector3(HIP.x - 0.17, HIP.y + 0.02, 0.05), new THREE.Vector3(L3.x - 0.18, L3.y + 0.05, 0.05), 'both'));
  }, [new THREE.Vector3(-0.6, -0.1, 0), new THREE.Vector3(0.7, 0.9, 0)]);

  // ===== trunk: one continuous form from pelvis to shoulders along a rounded spine; drawn slowly from the saddle up
  part('trunk', 0.64, (M, g) => {
    const spine = new THREE.QuadraticBezierCurve3(HIP.clone(), new THREE.Vector3(-0.1, 1.0, 0), SHOULDER.clone());
    const r = radiusAt(SPECS.torso, 0.5);
    const circ = Math.PI * (r.a + r.p + r.lat + r.med) / 2, L = spine.getLength();
    const mat = M.fill(PALETTE.paper, 0.18, 1, [Math.round(circ / 0.016), Math.round(L / 0.016)], 1);
    const trunk = outlined(new THREE.Mesh(curvedLimbGeometry(spine, SPECS.torso, 1, -1), mat), M, 1.1);
    g.add(trunk);
    // construction on the spine: the guide curve, hip and shoulder circles, section ellipses, front and back contours
    const P = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Zv = new THREE.Vector3();
    const frame = (t) => { spine.getPointAt(t, P); spine.getTangentAt(t, T).normalize(); X.set(0, 0, 1).cross(T).multiplyScalar(-1).normalize(); Zv.crossVectors(X, T).normalize(); };
    g.add(polyline(pencil([0.0, 0.14]), spine.getPoints(20).map((v) => [v.x, v.y, v.z])));
    g.add(polyline(pencil([0.1, 0.24]), circlePts(HIP.x, HIP.y, 0.1, 0)));
    g.add(polyline(pencil([0.18, 0.32]), circlePts(SHOULDER.x, SHOULDER.y, 0.085, 0)));
    [0.12, 0.42, 0.68, 0.88].forEach((t, i) => {
      const rr = radiusAt(SPECS.torso, t); frame(t);
      const c = P.clone().addScaledVector(X, (rr.a - rr.p) / 2 + rr.off), pts = [];
      for (let k = 0; k <= 40; k++) { const th = (k / 40) * Math.PI * 2; const q = c.clone().addScaledVector(X, Math.cos(th) * (rr.a + rr.p) / 2).addScaledVector(Zv, Math.sin(th) * (rr.lat + rr.med) / 2); pts.push([q.x, q.y, q.z]); }
      g.add(polyline(pencil([0.28 + i * 0.08, 0.42 + i * 0.08]), pts));
    });
    const front = [], back = [];
    for (let k = 0; k <= 24; k++) { const t = k / 24, rr = radiusAt(SPECS.torso, t); frame(t); const cap = t < 0.08 ? Math.sqrt(Math.max(0, 1 - ((0.08 - t) / 0.08) ** 2)) : t > 0.92 ? Math.sqrt(Math.max(0, 1 - ((t - 0.92) / 0.08) ** 2)) : 1; const f = P.clone().addScaledVector(X, (rr.a + rr.off) * cap), b = P.clone().addScaledVector(X, (-rr.p + rr.off) * cap); front.push([f.x, f.y, f.z]); back.push([b.x, b.y, b.z]); }
    g.add(polyline(pencil([0.52, 0.68], 1.25), front), polyline(pencil([0.58, 0.74], 1.25), back));
  }, [new THREE.Vector3(HIP.x, HIP.y - 0.1, 0), new THREE.Vector3(SHOULDER.x, SHOULDER.y + 0.12, 0)], 0.16);

  // ===== bars, stem, neck, head, arms, hands; shoulder + elbow cues
  part('bars', 0.84, (M, g) => {
    const headTop = new THREE.Vector3(0.46, 0.55, 0), stemEnd = new THREE.Vector3(0.53, 0.61, 0);
    g.add(tube(M, headTop, stemEnd, 0.014));
    g.add(tube(M, new THREE.Vector3(0.53, 0.61, -0.2), new THREE.Vector3(0.53, 0.61, 0.2), 0.013, M.dark, 1.12, false));
    for (const s of [-1, 1]) g.add(tube(M, new THREE.Vector3(0.53, 0.61, 0.2 * s), new THREE.Vector3(0.60, 0.47, 0.2 * s), 0.012, M.dark, 1.12, false));
    g.add(limb(M, SHOULDER.clone().add(new THREE.Vector3(0.03, 0.0, 0)), HEAD.clone().add(new THREE.Vector3(-0.05, -0.07, 0)), SPECS.neck, 1, -1));
    // head: cranium with the Loomis construction, a jaw wedge, no helmet
    // head: the Loomis build as strokes: cranium circle, centre line, brow line, side-plane ellipse, then the jaw
    const head = ball(M, 0.1, M.card, 1.1, false); head.position.copy(HEAD);
    head.add(polyline(pencil([0.0, 0.16]), circlePts(0, 0, 0.1, 0)));
    head.add(polyline(pencil([0.14, 0.26]), circlePts(0, 0, 0.1, 0, 40, 0.3, 1)));                 // centre line, seen as a narrow ellipse
    head.add(polyline(pencil([0.24, 0.36]), (() => { const p = []; for (let k = 0; k <= 40; k++) { const th = (k / 40) * Math.PI * 2; p.push([Math.cos(th) * 0.1, 0.02 + Math.sin(th) * 0.03, 0]); } return p; })())); // brow line
    head.add(polyline(pencil([0.34, 0.48]), circlePts(0.0, 0.0, 0.07, 0.04, 40, 1, 1)));           // side plane
    head.add(polyline(pencil([0.46, 0.6]), (() => { const p = []; for (let k = 0; k <= 32; k++) { const th = (k / 32) * Math.PI * 2; p.push([0.012 + Math.cos(th) * 0.082, -0.03 + Math.sin(th) * 0.1, 0]); } return p; })())); // jaw egg
    // jaw: an ellipsoid mostly inside the cranium, so cranium + jaw read as one egg with the chin just breaking the circle
    const jaw = outlined(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), M.card), M, 1.1); jaw.scale.set(0.082, 0.1, 0.08); jaw.position.copy(HEAD).add(new THREE.Vector3(0.012, -0.03, 0)); jaw.rotation.z = -0.35;
    g.add(head, jaw);
    for (const s of [1, -1]) {
      const S = SHOULDER.clone().setZ(0.13 * s), E = ELBOW.clone().setZ(0.15 * s), Hd = HAND.clone().setZ(0.13 * s);
      g.add(limb(M, S, E, SPECS.upperArm, s, 1, [0.35, 0.7]), limb(M, E, Hd, SPECS.forearm, s, 1, [0.25, 0.65]));
      const deltoid = ball(M, 0.052); deltoid.position.copy(S); g.add(deltoid);
      const elbow = ball(M, 0.036); elbow.position.copy(E); g.add(elbow);
      const hand = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.05, 6, 14).rotateZ(Math.PI / 2), M.card), M, 1.06); hand.position.copy(Hd).add(new THREE.Vector3(0.012, -0.004, 0)); hand.rotation.z = -0.9; hand.scale.z = 1.5; g.add(hand);
      const wrist = jointCircle(M, 0.03, 0.02 * s); wrist.position.copy(Hd).add(new THREE.Vector3(-0.015, 0.02, 0)); g.add(wrist);
    }
    const shoulderArrow = straightArrow(new THREE.Vector3(SHOULDER.x, SHOULDER.y + 0.27, 0.14), new THREE.Vector3(SHOULDER.x, SHOULDER.y + 0.12, 0.14), 'end');
    const elbowArc = arcArrow(0.1, Math.PI * 0.35, Math.PI * 0.95, 'both'); elbowArc.position.copy(ELBOW).setZ(0.16);
    g.add(shoulderArrow, elbowArc);
  }, [new THREE.Vector3(-0.3, 0.75, 0), new THREE.Vector3(0.7, 1.25, 0)], 0.1);

  // ---------- anatomy drawn into the figure: curves on the limb surfaces, revealed during each area's dive
  // (t, phi) on a limb: t along the bone 0→1 proximal→distal, phi around it (0 anterior, +π/2 lateral, π posterior)
  function surfPt(spec, L, side, t, phi, lift = 1.035) {
    const r = radiusAt(spec, t), c = Math.cos(phi), sn = Math.sin(phi);
    const rx = THREE.MathUtils.lerp(r.p, r.a, THREE.MathUtils.smoothstep(c, -1, 1));
    const zPos = side > 0 ? r.lat : r.med, zNeg = side > 0 ? r.med : r.lat;
    const rz = THREE.MathUtils.lerp(zNeg, zPos, THREE.MathUtils.smoothstep(sn, -1, 1));
    return new THREE.Vector3((c * rx + r.off) * lift, (t - 0.5) * L, sn * rz * lift);
  }
  function surfCurve(spec, L, side, ctrl, n = 24) {
    const c = new THREE.CatmullRomCurve3(ctrl.map(([t, phi]) => new THREE.Vector3(t, phi, 0)));
    return c.getPoints(n).map((v) => surfPt(spec, L, side, v.x, v.y));
  }
  function anatStroke(color, width = 1.7, opacity = 0.95) {
    const m = stroke(color, opacity, width); m.material.depthTest = false; m.renderOrder = 8; m.userData.anat = true; m.userData.step = [0, 1];
    return m;
  }
  const anatomy = {};
  function addStructure(area, parent, pts, label, color = PALETTE.teal, width = 2.3, anchorIndex = null) {
    const m = anatStroke(color, width); polyline(m, pts.map((v) => v.toArray())); parent.add(m);
    const idx = anchorIndex ?? Math.floor(pts.length / 2);
    (anatomy[area] ??= []).push({ stroke: m, label, parent, local: pts[idx].clone(), world: new THREE.Vector3() });
    m.visible = false;
    return m;
  }
  const circleOn = (spec, L, side, t, phi, r, n = 20) => { const c = surfPt(spec, L, side, t, phi, 1.0); const pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pts.push(surfPt(spec, L, side, t + Math.cos(a) * r / L, phi + Math.sin(a) * r / 0.05)); } return pts; };
  // ankle: the lower leg's structures on the near shin
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.06, 2.7], [0.24, 2.05], [0.48, 2.5], [0.6, 2.9]]), 'Gastrocnemius, lateral head');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.08, 3.6], [0.3, 4.2], [0.55, 3.75], [0.62, 3.4]]), 'Gastrocnemius, medial head');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.34, 2.25], [0.6, 2.15], [0.82, 2.55]]), 'Soleus');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.62, 2.95], [0.8, 3.05], [0.98, 3.1]]), 'Achilles tendon');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.62, 3.35], [0.8, 3.25], [0.98, 3.2]]), '', PALETTE.teal, 2.3);
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.1, 0.45], [0.5, 0.6], [0.85, 0.32], [0.98, 0.1]]), 'Tibialis anterior');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.1, 1.55], [0.5, 1.7], [0.9, 1.85], [0.98, 2.05]]), 'Peroneus longus');
  addStructure('ankle', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.1, 0.0], [0.5, 0.02], [0.9, 0.0]]), 'Tibia', PALETTE.ink, 1.2);
  addStructure('ankle', shinNear, circleOn(SPECS.shin, TIBIA, 1, 0.95, 1.65, 0.012), 'Lateral malleolus', PALETTE.ink, 1.2, 0);
  // knee: lower thigh, the knee itself, upper shin
  addStructure('knee', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.3, 0.95], [0.6, 1.0], [0.85, 0.7], [0.96, 0.4]]), 'Vastus lateralis');
  addStructure('knee', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.55, -0.5], [0.8, -0.6], [0.96, -0.3]]), 'Vastus medialis');
  addStructure('knee', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.3, 0.0], [0.7, 0.0], [0.98, 0.0]]), 'Quadriceps tendon');
  addStructure('knee', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.2, 1.52], [0.6, 1.56], [0.97, 1.5]]), 'Iliotibial band');
  addStructure('knee', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.25, 2.35], [0.6, 2.25], [0.97, 1.95]]), 'Biceps femoris');
  addStructure('knee', kneeBallNear, (() => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; pts.push(new THREE.Vector3(0.044 + Math.cos(a) * 0.004, Math.sin(a) * 0.02, Math.cos(a) * 0.016)); } return pts; })(), 'Patella', PALETTE.ink, 1.3, 0);
  addStructure('knee', shinNear, surfCurve(SPECS.shin, TIBIA, 1, [[0.0, 0.0], [0.08, 0.02], [0.16, 0.0]]), 'Patellar tendon');
  addStructure('knee', shinNear, circleOn(SPECS.shin, TIBIA, 1, 0.1, 1.5, 0.01), 'Fibular head', PALETTE.ink, 1.2, 0);
  // hip: the glutes on the hip ball and the top of the thigh
  const hipArc = (a0, a1, rr, z, n = 20) => { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, z)); } return pts; };
  addStructure('hip', hipBall, hipArc(2.6, 1.0, 0.074, 0.03), 'Gluteus medius');
  addStructure('hip', hipBall, hipArc(2.9, 4.4, 0.074, 0.03), 'Gluteus maximus');
  addStructure('hip', hipBall, hipArc(3.2, 4.1, 0.056, 0.05), '', PALETTE.teal, 2.0);
  addStructure('hip', hipBall, hipArc(0.9, -0.3, 0.07, 0.03), 'Tensor fasciae latae');
  addStructure('hip', hipBall, hipArc(0, Math.PI * 2, 0.012, 0.072, 16), 'Greater trochanter', PALETTE.ink, 1.2, 0);
  addStructure('hip', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.02, -0.2], [0.2, -0.1], [0.4, 0.0]]), 'Hip flexors');
  addStructure('hip', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.08, 2.6], [0.5, 2.5], [0.9, 2.2]]), 'Hamstrings');
  addStructure('hip', thighNear, surfCurve(SPECS.thigh, FEMUR, 1, [[0.08, 3.6], [0.5, 3.7], [0.9, 3.9]]), '', PALETTE.teal, 2.0);
  // back: on the trunk surface, read from the spine curve
  {
    const spine = new THREE.QuadraticBezierCurve3(HIP.clone(), new THREE.Vector3(-0.1, 1.0, 0), SHOULDER.clone());
    const P = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Zv = new THREE.Vector3();
    const trunkPt = (t, phi, lift = 1.04) => { const rr = radiusAt(SPECS.torso, t); spine.getPointAt(t, P); spine.getTangentAt(t, T).normalize(); X.set(0, 0, 1).cross(T).multiplyScalar(-1).normalize(); Zv.crossVectors(X, T).normalize(); const c = Math.cos(phi), sn = Math.sin(phi); const rx = THREE.MathUtils.lerp(rr.p, rr.a, THREE.MathUtils.smoothstep(c, -1, 1)); const rz = THREE.MathUtils.lerp(rr.med, rr.lat, THREE.MathUtils.smoothstep(sn, -1, 1)); return P.clone().addScaledVector(X, (c * rx + rr.off) * lift).addScaledVector(Zv, sn * rz * lift); };
    const trunkCurve = (ctrl, n = 24) => { const c = new THREE.CatmullRomCurve3(ctrl.map(([t, phi]) => new THREE.Vector3(t, phi, 0))); return c.getPoints(n).map((v) => trunkPt(v.x, v.y)); };
    addStructure('back', root, trunkCurve([[0.06, 2.85], [0.4, 2.8], [0.72, 2.85]]), 'Erector spinae');
    addStructure('back', root, trunkCurve([[0.06, 3.45], [0.4, 3.5], [0.72, 3.45]]), '', PALETTE.teal, 2.3);
    addStructure('back', root, trunkCurve([[0.04, Math.PI], [0.5, Math.PI], [0.95, Math.PI]]), 'Lumbar spine', PALETTE.ink, 1.2);
    for (let k = 0; k < 4; k++) { const t0 = 0.1 + k * 0.1; addStructure('back', root, trunkCurve([[t0, 3.0], [t0 + 0.08, 3.3]], 4), k === 1 ? 'Multifidus' : '', PALETTE.teal, 1.8); addStructure('back', root, trunkCurve([[t0, 3.28], [t0 + 0.08, 2.98]], 4), '', PALETTE.teal, 1.8); }
    addStructure('back', root, trunkCurve([[0.05, 2.2], [0.3, 2.25], [0.5, 2.35]]), 'Quadratus lumborum');
    addStructure('back', root, trunkCurve([[0.02, 1.2], [0.03, 2.2], [0.04, 3.2]]), 'Iliac crest', PALETTE.ink, 1.2);
    addStructure('back', root, trunkCurve([[0.0, 2.9], [0.02, 3.1], [0.0, 3.3]], 8), 'Sacroiliac joint', PALETTE.ink, 1.2, 4);
  }
  // shoulder and neck: on the trunk's top, the deltoid ball and the forearm
  {
    const S = SHOULDER.clone().setZ(0.13);
    const arc = (cx, cy, cz, rr, a0, a1, n = 20) => { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(new THREE.Vector3(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz)); } return pts; };
    addStructure('shoulder', root, new THREE.CatmullRomCurve3([new THREE.Vector3(0.22, 1.1, 0.06), new THREE.Vector3(0.26, 1.08, 0.1), new THREE.Vector3(0.3, 1.0, 0.15), new THREE.Vector3(S.x + 0.04, S.y - 0.02, 0.17)]).getPoints(20), 'Upper trapezius');
    addStructure('shoulder', root, new THREE.CatmullRomCurve3([new THREE.Vector3(0.24, 1.09, 0.03), new THREE.Vector3(0.21, 1.03, 0.06), new THREE.Vector3(0.18, 0.98, 0.1)]).getPoints(12), 'Levator scapulae');
    addStructure('shoulder', root, arc(S.x, S.y, S.z + 0.045, 0.055, 2.6, -0.4), 'Deltoid');
    addStructure('shoulder', root, arc(S.x, S.y, S.z + 0.05, 0.04, 2.4, -0.2), '', PALETTE.teal, 2.0);
    addStructure('shoulder', root, new THREE.CatmullRomCurve3([new THREE.Vector3(0.28, 1.13, 0.02), new THREE.Vector3(0.3, 1.08, 0.02), new THREE.Vector3(0.25, 1.0, 0.03)]).getPoints(12), 'Cervical spine', PALETTE.ink, 1.2);
    addStructure('shoulder', root, new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.0, 0.06), new THREE.Vector3(0.12, 0.92, 0.1), new THREE.Vector3(0.18, 0.88, 0.14)]).getPoints(12), 'Scapula', PALETTE.ink, 1.2);
  }
  // the forearm nerve lives on the near forearm limb: find it by position after the arms exist
  let foreNear = null;
  root.traverse((o) => { if (o.userData && o.userData.spec === SPECS.forearm && o.position.z > 0 && !foreNear) foreNear = o; });
  if (foreNear) addStructure('shoulder', foreNear, surfCurve(SPECS.forearm, foreNear.userData.L, 1, [[0.1, 3.6], [0.5, 3.5], [0.98, 3.4]]), 'Ulnar nerve');

  // ---------- contact shadow
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d');
  const grd = cx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(34,40,46,0.22)'); grd.addColorStop(0.75, 'rgba(34,40,46,0.22)'); grd.addColorStop(0.78, 'rgba(34,40,46,0)'); grd.addColorStop(1, 'rgba(34,40,46,0)');
  cx.fillStyle = grd; cx.fillRect(0, 0, 256, 256);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0.1, -0.262, 0);
  root.add(shadow);

  const allLineMats = [];
  root.traverse((o) => { if (o.isLineSegments2) allLineMats.push(o.material); });
  function setResolution(w, h) { allLineMats.forEach((m) => m.resolution.set(w, h)); }

  const near = pose(), far = pose();
  const state = { theta: -0.55, kneeAngle: 0, time: 0, build: 0, intro: 0, introStart: performance.now(), dive: {} };
  const anchors = { ankle: new THREE.Vector3(), knee: new THREE.Vector3(), hip: new THREE.Vector3(), lowerBack: new THREE.Vector3(), shoulder: new THREE.Vector3() };
  let wheelAngle = 0;

  function poseLeg(P, shin, thigh, foot, crank, kneeBall, z, theta, lift) {
    reorient(thigh, HIP, P.knee); thigh.position.z = z;
    reorient(shin, P.knee, P.ankle); shin.position.z = z;
    kneeBall.position.copy(P.knee).setZ(z);
    foot.pedal.position.copy(P.pedal).setZ(z * 1.4);
    foot.shoe.position.copy(P.pedal).setZ(z * 1.4); foot.shoe.position.x -= 0.06; foot.shoe.position.y += lift; foot.shoe.rotation.z = -0.08 + 0.16 * Math.sin(theta) + lift * 2.5;
    placeBetween(crank, _p.set(0, 0, z), _q.copy(P.pedal).setZ(z));
  }

  function update(dt, cadenceRpm, build, gearRatio = 3) {
    state.build = build;
    state.intro = (performance.now() - state.introStart) / 1000;
    for (const p of parts) {
      let e = easeOut(THREE.MathUtils.clamp((build - p.at) / p.window, 0, 1));
      if (p.intro) e = Math.max(e, THREE.MathUtils.smoothstep(state.intro, p.intro[0], p.intro[1]));
      applyReveal(p, e, root.position.x); // every frame: the rider moves, so the pen axis must move with it
    }
    const omega = (cadenceRpm * Math.PI * 2) / 60;
    state.theta -= omega * dt;
    state.time += dt;
    wheelAngle -= omega * gearRatio * dt;
    const th = state.theta;
    solve(th, near); solve(th + Math.PI, far);
    state.kneeAngle = THREE.MathUtils.radToDeg(near.kneeAngle);
    const settleIntro = 1 - easeOut(THREE.MathUtils.clamp((state.intro - 9.0) / 0.9, 0, 1));
    const stepNear = Math.min(settleIntro, 1 - easeOut(THREE.MathUtils.clamp(build / 0.03, 0, 1)));
    const stepFar = 1 - Math.max(pFootFar.e, 0);
    poseLeg(near, shinNear, thighNear, nearFoot, crankNear, kneeBallNear, 0.08, th, 0.07 * stepNear);
    poseLeg(far, shinFar, thighFar, farFoot, crankFar, kneeBallFar, -0.08, th + Math.PI, 0.07 * stepFar);
    chainring.rotation.z = th; cog.rotation.z = wheelAngle;
    rearWheel.rotation.z = frontWheel.rotation.z = wheelAngle;
    kneeRing.position.copy(near.knee).setZ(0.08); kneeRing.rotation.z = near.kneeAngle * 1.2 + state.time * 0.15;
    ankleArc.position.copy(near.ankle).setZ(0.1);
    kneeArc.position.copy(near.knee).setZ(0.1);
    const chainLen = 0.43, speed = omega * 0.105;
    chevrons.forEach((c, i) => { const u = (((state.time * speed) / chainLen + i / 3) % 1 + 1) % 1; c.position.set(REAR.x + u * (0 - REAR.x), REAR.y + 0.05 + u * (0.105 - REAR.y - 0.05) + 0.03, 0.07); });
    for (const mat of allLineMats) if (mat.dashSize < 10 && !mat.userData.drawing) mat.dashOffset = -state.time * 0.05; // drift only on finished, patterned strokes
    // anatomy strokes draw by the dive amount main sets per area; motion marks and the knee ring step back meanwhile
    let diveMax = 0; for (const k in state.dive) diveMax = Math.max(diveMax, state.dive[k]);
    const quiet = 1 - diveMax;
    for (const p of parts) for (const st of p.strokes) if (st.userData.pattern && !st.userData.anat) st.material.opacity = st.userData.baseOp * quiet;
    for (const p of parts) for (const h of p.heads) h.visible = quiet > 0.35;
    kneeRing.scale.setScalar(Math.max(0.0001, 0.35 + 0.65 * quiet));
    root.updateMatrixWorld(true);
    for (const key in anatomy) {
      const d = state.dive[key] ?? 0;
      anatomy[key].forEach((st, i) => {
        const e = THREE.MathUtils.clamp(d * 2.2 - i * 0.12, 0, 1);
        st.stroke.visible = e > 0.001; drawStroke(st.stroke, e);
        st.world.copy(st.local).applyMatrix4(st.parent.matrixWorld);
      });
    }
    // world-space anchors for the callouts
    anchors.ankle.copy(near.ankle).setZ(0.1).applyMatrix4(root.matrixWorld);
    anchors.knee.copy(near.knee).setZ(0.1).applyMatrix4(root.matrixWorld);
    anchors.hip.copy(HIP).setZ(0.1).applyMatrix4(root.matrixWorld);
    anchors.lowerBack.copy(L3).add(new THREE.Vector3(-0.06, 0, 0.1)).applyMatrix4(root.matrixWorld);
    anchors.shoulder.copy(SHOULDER).setZ(0.15).applyMatrix4(root.matrixWorld);
  }
  function startIntro() { state.introStart = performance.now(); }
  return { group: root, update, state, setResolution, parts, startIntro, anchors, anatomy };
}
