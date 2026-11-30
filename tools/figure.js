// Drawn figure for the exercise strips: construction pencil under paper-filled limbs with a weighted
// ink contour, cross-contour hatching and a teal muscle line on the working segment. Same language
// as the rider: three steps of the same drawing, construction → ink → fill.
const INK = '#22282e', TEAL = '#1f5f6b', PENCIL = '#8d877c', PAPER = '#f6f0e2', FAR = '#6f757a';
let uid = 0;

// deterministic hand jitter
const hash = (x, y, k) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const jit = (p, k, amp = 0.55) => [p[0] + (hash(p[0], p[1], k) - 0.5) * amp * 2, p[1] + (hash(p[1], p[0], k + 1) - 0.5) * amp * 2];

// closed Catmull-Rom → cubic path
function closedPath(pts) {
  const n = pts.length; let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}
function openPath(pts) {
  const n = pts.length; let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// segment specs: proximal radius, distal radius, anterior bulge, posterior bulge, bulge peak (0..1), anterior = which normal
const SPEC = {
  torso: { r0: 10.5, r1: 9.5, ba: 0.10, bp: 0.04, peak: 0.45, ant: 'left' },
  neck:  { r0: 3.6, r1: 3.4, ba: 0, bp: 0, peak: 0.5, ant: 'left' },
  thigh: { r0: 9, r1: 5.8, ba: 0.22, bp: 0.14, peak: 0.42, ant: 'right' },
  shin:  { r0: 5.6, r1: 3.6, ba: 0.04, bp: 0.34, peak: 0.3, ant: 'right' },
  upper: { r0: 5, r1: 3.8, ba: 0.14, bp: 0.08, peak: 0.45, ant: 'right' },
  fore:  { r0: 4.4, r1: 2.8, ba: 0.16, bp: 0.12, peak: 0.25, ant: 'right' },
};
const JOINT = { hip: 10, knee: 6.2, ankle: 4, shoulder: 7, elbow: 4.2, wrist: 3 };

function limbOutline(A, B, spec, k) {
  const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, d = [dx / len, dy / len];
  const right = [d[1], -d[0]], left = [-d[1], d[0]];
  const antN = spec.ant === 'right' ? right : left, postN = spec.ant === 'right' ? left : right;
  const prof = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(spec.peak))), 1.1);
  const N = 9, ant = [], post = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, base = spec.r0 + (spec.r1 - spec.r0) * t, c = [A[0] + dx * t, A[1] + dy * t];
    const ra = base * (1 + spec.ba * prof(t)), rp = base * (1 + spec.bp * prof(t));
    ant.push([c[0] + antN[0] * ra, c[1] + antN[1] * ra]);
    post.push([c[0] + postN[0] * rp, c[1] + postN[1] * rp]);
  }
  // caps
  const cap = (C, from, to, r, steps = 4) => { const out = []; const a0 = Math.atan2(from[1], from[0]), a1raw = Math.atan2(to[1], to[0]); let a1 = a1raw; while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a0 - a1 > Math.PI) a1 += 2 * Math.PI; for (let i = 1; i < steps; i++) { const a = a0 + (a1 - a0) * (i / steps); out.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); } return out; };
  const distal = cap(B, antN, postN, spec.r1 * 0.95), proximal = cap(A, postN, antN, spec.r0 * 0.95);
  const pts = [...ant, ...distal, ...post.slice().reverse(), ...proximal].map((p, i) => jit(p, k + i));
  return { pts, d, antN, postN, len, ant, post };
}

export function drawLimb(out, A, B, kind, { emph = false, far = false, k = 0 } = {}) {
  const spec = SPEC[kind], o = limbOutline(A, B, spec, k);
  const path = closedPath(o.pts);
  if (far) { out.push(`<path d="${path}" fill="${PAPER}" stroke="${FAR}" stroke-width="1" opacity=".75"/>`); return o; }
  const stroke = emph ? TEAL : INK;
  out.push(`<path d="${path}" fill="${PAPER}" stroke="${stroke}" stroke-width="1.35"/>`);
  // weighted line on the posterior (shadow) side
  out.push(`<path d="${openPath(o.post.slice(1, -1))}" fill="none" stroke="${stroke}" stroke-width="2.3" opacity=".85"/>`);
  if (emph) {
    // cross-contour hatching inside the limb, following the section
    const id = `c${++uid}`;
    out.push(`<clipPath id="${id}"><path d="${path}"/></clipPath>`);
    let h = '';
    for (let i = 1; i < 8; i++) {
      const t = i / 8, c = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      const r = (spec.r0 + (spec.r1 - spec.r0) * t) * 1.3, bow = 2.2;
      const a = [c[0] + o.antN[0] * r, c[1] + o.antN[1] * r], b = [c[0] + o.postN[0] * r, c[1] + o.postN[1] * r];
      const m = [c[0] + o.d[0] * bow, c[1] + o.d[1] * bow];
      h += `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    out.push(`<path d="${h}" fill="none" stroke="${TEAL}" stroke-width=".8" opacity=".5" clip-path="url(#${id})"/>`);
    // muscle belly line, offset toward the bulging side
    const side = spec.bp > spec.ba ? o.postN : o.antN, bul = Math.max(spec.ba, spec.bp);
    const belly = [];
    for (let i = 0; i <= 6; i++) { const t = 0.1 + 0.8 * (i / 6), base = spec.r0 + (spec.r1 - spec.r0) * t; const r = base * (0.35 + 0.5 * bul * Math.sin(Math.PI * t)); belly.push([A[0] + (B[0] - A[0]) * t + side[0] * r, A[1] + (B[1] - A[1]) * t + side[1] * r]); }
    out.push(`<path d="${openPath(belly)}" fill="none" stroke="${TEAL}" stroke-width="1.1" opacity=".9"/>`);
  }
  return o;
}

export function construction(out, j) {
  const c = (P, r) => `<circle cx="${P[0].toFixed(1)}" cy="${P[1].toFixed(1)}" r="${r}" fill="none" stroke="${PENCIL}" stroke-width=".7" opacity=".55"/>`;
  const l = (a, b) => `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="${PENCIL}" stroke-width=".7" opacity=".5"/>`;
  out.push(l(j.hip, j.shoulder), l(j.hip, j.knee), l(j.knee, j.ankle), l(j.ankle, j.toe), l(j.shoulder, j.elbow), l(j.elbow, j.wrist));
  out.push(c(j.hip, JOINT.hip), c(j.knee, JOINT.knee), c(j.ankle, JOINT.ankle), c(j.shoulder, JOINT.shoulder), c(j.elbow, JOINT.elbow));
  // head oval guide and a centre line
  out.push(c(j.head, 10.5));
}

export function drawHead(out, neck, head, dir) {
  // egg: wider at the cranium (away from the neck), narrower at the chin
  const d = dir, n = [d[1], -d[0]], pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, along = Math.cos(a), across = Math.sin(a);
    const rl = 10.5 * (along > 0 ? 1 : 0.86), rc = 8.6 * (1 - 0.18 * Math.max(0, -along));
    const p = [head[0] + d[0] * along * rl + n[0] * across * rc, head[1] + d[1] * along * rl + n[1] * across * rc];
    pts.push(jit(p, 90 + i, 0.35));
  }
  out.push(`<path d="${closedPath(pts)}" fill="${PAPER}" stroke="${INK}" stroke-width="1.35"/>`);
  // neck
  const a = [neck[0] - d[0] * 2, neck[1] - d[1] * 2];
  out.push(`<path d="M${(a[0] + n[0] * 3.4).toFixed(1)} ${(a[1] + n[1] * 3.4).toFixed(1)} L${(head[0] - d[0] * 8 + n[0] * 3.6).toFixed(1)} ${(head[1] - d[1] * 8 + n[1] * 3.6).toFixed(1)} M${(a[0] - n[0] * 3.4).toFixed(1)} ${(a[1] - n[1] * 3.4).toFixed(1)} L${(head[0] - d[0] * 8 - n[0] * 3.6).toFixed(1)} ${(head[1] - d[1] * 8 - n[1] * 3.6).toFixed(1)}" stroke="${INK}" stroke-width="1.2" fill="none"/>`);
}

export function drawFoot(out, ankle, toe, { emph = false, far = false, k = 0 } = {}) {
  const dx = toe[0] - ankle[0], dy = toe[1] - ankle[1], len = Math.hypot(dx, dy) || 1, d = [dx / len, dy / len], u = [d[1], -d[0]];
  const P = (x, y) => [ankle[0] + d[0] * x + u[0] * y, ankle[1] + d[1] * x + u[1] * y];
  const local = [[-3.5, 5.5], [-6, 1], [-5.5, -3.5], [-2, -5], [len - 3, -5.2], [len + 1.5, -3.5], [len, -0.5], [len * 0.55, 2.2], [3.5, 5.2]];
  const pts = local.map((q, i) => jit(P(q[0], q[1]), k + 50 + i, 0.35));
  const stroke = far ? FAR : emph ? TEAL : INK;
  out.push(`<path d="${closedPath(pts)}" fill="${PAPER}" stroke="${stroke}" stroke-width="${far ? 1 : 1.35}" ${far ? 'opacity=".75"' : ''}/>`);
  if (!far) out.push(`<path d="${openPath([P(-5, -3.8), P(len * 0.4, -5.3), P(len, -3.8)])}" fill="none" stroke="${stroke}" stroke-width="2" opacity=".85"/>`);
}

export function drawHand(out, wrist, hand, { far = false, k = 0 } = {}) {
  const dx = hand[0] - wrist[0], dy = hand[1] - wrist[1], len = Math.hypot(dx, dy) || 1, d = [dx / len, dy / len], u = [d[1], -d[0]];
  const c = [wrist[0] + d[0] * 5, wrist[1] + d[1] * 5], pts = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; pts.push(jit([c[0] + d[0] * Math.cos(a) * 5.5 + u[0] * Math.sin(a) * 3.2, c[1] + d[1] * Math.cos(a) * 5.5 + u[1] * Math.sin(a) * 3.2], k + 70 + i, 0.3)); }
  out.push(`<path d="${closedPath(pts)}" fill="${PAPER}" stroke="${far ? FAR : INK}" stroke-width="${far ? 1 : 1.2}" ${far ? 'opacity=".75"' : ''}/>`);
}

export const COLORS = { INK, TEAL, PENCIL, PAPER };
