// Side-view line figure for exercise drawings. A pose is a set of absolute segment directions in degrees
// (0 = right, 90 = up) plus the hip position; segments hang off the hip. Rendered as SVG strokes in the
// site's pencil-and-teal language. Props: floor, wall, box, band (between two joints or to a point).
const L = { torso: 50, neck: 8, head: 9, thigh: 46, shin: 44, foot: 18, upper: 32, fore: 29, hand: 7 };
const FRAME = { w: 200, h: 186, ground: 170 };
const INK = '#22282e', TEAL = '#1f5f6b', PENCIL = '#8d877c';
import { drawLimb, drawHead, drawFoot, drawHand, construction } from './figure.js';
const rad = (d) => (d * Math.PI) / 180;
const step = (p, deg, len) => [p[0] + Math.cos(rad(deg)) * len, p[1] - Math.sin(rad(deg)) * len];

// standard poses, each a plain object; exercises adjust from these
export const POSES = {
  stand:      { hip: [100, 90], torso: 90, thigh: -90, shin: -90, foot: 0, upper: -85, fore: -80, head: 92 },
  supine:     { hip: [92, 150], torso: 180, thigh: 0, shin: 0, foot: -90, upper: 180, fore: 180, head: 180, groundBy: 'hip' },
  prone:      { hip: [92, 150], torso: 180, thigh: 0, shin: 0, foot: -30, upper: 180, fore: 180, head: 180, groundBy: 'hip' },
  side:       { hip: [92, 150], torso: 180, thigh: 0, shin: 0, foot: -60, upper: 160, fore: 120, head: 180, groundBy: 'hip' },
  quadruped:  { hip: [120, 100], torso: 180, thigh: -90, shin: 0, foot: 0, upper: -90, fore: -90, head: 180 },
  sit:        { hip: [100, 110], torso: 90, thigh: 0, shin: -90, foot: 0, upper: -70, fore: -20, head: 92, seat: true },
};
export function pose(base, over = {}) { return { ...POSES[base], ...over }; }

// returns joint positions for a pose
export function solve(p) {
  const hip = p.hip;
  const shoulder = step(hip, p.torso, L.torso);
  const neck = step(shoulder, p.head ?? p.torso, L.neck);
  const head = step(neck, p.head ?? p.torso, L.head + 2);
  const knee = step(hip, p.thigh, L.thigh);
  const ankle = step(knee, p.shin, L.shin);
  const toe = step(ankle, p.foot, L.foot);
  const elbow = step(shoulder, p.upper, L.upper);
  const wrist = step(elbow, p.fore, L.fore);
  const hand = step(wrist, p.fore, L.hand);
  // optional second leg / arm, drawn fainter behind
  const knee2 = p.thigh2 != null ? step(hip, p.thigh2, L.thigh) : null;
  const ankle2 = knee2 ? step(knee2, p.shin2 ?? p.shin, L.shin) : null;
  const toe2 = ankle2 ? step(ankle2, p.foot2 ?? p.foot, L.foot) : null;
  const elbow2 = p.upper2 != null ? step(shoulder, p.upper2, L.upper) : null;
  const wrist2 = elbow2 ? step(elbow2, p.fore2 ?? p.fore, L.fore) : null;
  const J = { hip, shoulder, neck, head, knee, ankle, toe, elbow, wrist, hand, knee2, ankle2, toe2, elbow2, wrist2 };
  // ground: the lowest point of the main leg (or the hip for lying poses) sits on p.ground
  const ground = p.ground ?? FRAME.ground;
  const base = p.groundBy === 'hip' ? hip[1] + 8 : p.groundBy === 'leg2' && ankle2 ? Math.max(ankle2[1], toe2[1]) : Math.max(ankle[1], toe[1]);
  const dy = ground - base;
  for (const k in J) if (J[k]) J[k] = [J[k][0], J[k][1] + dy];
  return J;
}

const seg = (a, b, color = INK, w = 2.2, dash = '') => `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="${color}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
const poly = (pts, color = INK, w = 2.2) => `<path d="M${pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L')}" stroke="${color}" stroke-width="${w}"/>`;

// a side-view bicycle glyph for fit frames: { bike: { tilt, emph: 'saddle'|'bars'|'seatpost'|'cleat', level, plumb } }
function bikeFrame(opts) {
  const b = opts.bike, g = FRAME.ground, R = 26, rx = 48, fx = 148;
  const col = (k) => (b.emph === k ? TEAL : INK), w = (k) => (b.emph === k ? 2.8 : 2);
  let out = seg([10, g], [190, g], PENCIL, 1);
  out += `<circle cx="${rx}" cy="${g - R}" r="${R}" fill="none" stroke="${PENCIL}" stroke-width="1.4"/><circle cx="${fx}" cy="${g - R}" r="${R}" fill="none" stroke="${PENCIL}" stroke-width="1.4"/>`;
  const bb = [96, g - 20], st = [82, g - 72], ht = [132, g - 80];
  out += poly([[rx, g - R], st, ht, [fx, g - R]], INK, 2) + poly([bb, st], INK, 2) + poly([bb, ht], INK, 2) + poly([[rx, g - R], bb], INK, 2) + poly([bb, [fx, g - R]], INK, 2);
  const sp = [st[0] - 4, st[1] - 16];
  out += seg(st, sp, col('seatpost'), w('seatpost'));
  const t = rad(b.tilt || 0);
  const sa = [sp[0] - 18 * Math.cos(t), sp[1] - 18 * Math.sin(t)], sb = [sp[0] + 18 * Math.cos(t), sp[1] + 18 * Math.sin(t)];
  out += seg(sa, sb, col('saddle'), w('saddle') + 0.8);
  out += seg(ht, [ht[0] + 10, ht[1] - 14], col('bars'), w('bars')) + seg([ht[0] + 10, ht[1] - 14], [ht[0] + 22, ht[1] - 12], col('bars'), w('bars'));
  out += seg(bb, [bb[0] + 12, bb[1] + 8], INK, 1.6) + seg([bb[0] + 8, bb[1] + 8], [bb[0] + 16, bb[1] + 8], col('cleat'), w('cleat'));
  if (opts.arrow) { const [A, B] = opts.arrow; out += seg(A, B, TEAL, 1.2, '3 2'); const d = Math.atan2(B[1] - A[1], B[0] - A[0]); const tip = (ang) => [B[0] - Math.cos(d + ang) * 6, B[1] - Math.sin(d + ang) * 6]; out += poly([tip(0.5), B, tip(-0.5)], TEAL, 1.2); }
  if (b.level) out += seg([sp[0] - 22, sp[1]], [sp[0] + 22, sp[1]], PENCIL, 0.8, '2 2');
  if (b.plumb) out += seg([bb[0] + 12, bb[1] - 60], [bb[0] + 12, bb[1] + 8], PENCIL, 0.8, '2 2');
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${out}</g>`;
}
// one frame
export function frame(p, opts = {}) {
  if (opts.bike) return bikeFrame(opts);
  const j = solve(p);
  const emph = new Set(opts.emph || []);
  const col = (name) => (emph.has(name) ? TEAL : INK);
  const w = (name) => (emph.has(name) ? 2.8 : 2.2);
  let out = '';
  // props first
  for (const pr of opts.props || []) {
    if (pr === 'floor') out += seg([10, FRAME.ground], [190, FRAME.ground], PENCIL, 1);
    if (pr === 'wall') out += seg([176, 12], [176, FRAME.ground], PENCIL, 1);
    if (pr.box) out += `<rect x="${pr.box[0]}" y="${pr.box[1]}" width="${pr.box[2]}" height="${pr.box[3]}" fill="none" stroke="${PENCIL}" stroke-width="1"/>`;
    if (pr.band) { const a = typeof pr.band[0] === 'string' ? j[pr.band[0]] : pr.band[0], b = typeof pr.band[1] === 'string' ? j[pr.band[1]] : pr.band[1]; out += seg(a, b, TEAL, 1.6, '3 3'); }
    if (pr.roller) out += `<circle cx="${pr.roller[0]}" cy="${pr.roller[1]}" r="9" fill="none" stroke="${PENCIL}" stroke-width="1"/>`;
  }
  if (p.seat) { const h = j.hip; out += seg([h[0] - 20, h[1] + 7], [h[0] + 8, h[1] + 7], PENCIL, 1) + seg([h[0] - 16, h[1] + 7], [h[0] - 16, FRAME.ground], PENCIL, 1); }
  const parts = [];
  const k = Math.round(j.hip[0] * 7 + j.hip[1] * 13 + (j.knee[0] + j.elbow[0]) * 3);
  // 1. construction pencil under everything
  construction(parts, j);
  // 2. far limbs, paper-filled, light line, no construction
  if (j.knee2) { drawLimb(parts, j.hip, j.knee2, 'thigh', { far: true, k: k + 1 }); drawLimb(parts, j.knee2, j.ankle2, 'shin', { far: true, k: k + 2 }); drawFoot(parts, j.ankle2, j.toe2, { far: true, k: k + 3 }); }
  if (j.elbow2) { drawLimb(parts, j.shoulder, j.elbow2, 'upper', { far: true, k: k + 4 }); drawLimb(parts, j.elbow2, j.wrist2, 'fore', { far: true, k: k + 5 }); }
  // 3. torso, head, near leg, near arm
  drawLimb(parts, j.hip, j.shoulder, 'torso', { emph: emph.has('torso'), k: k + 6 });
  const hd = [j.head[0] - j.neck[0], j.head[1] - j.neck[1]], hl = Math.hypot(hd[0], hd[1]) || 1;
  drawHead(parts, j.neck, j.head, [hd[0] / hl, hd[1] / hl]);
  drawLimb(parts, j.hip, j.knee, 'thigh', { emph: emph.has('thigh'), k: k + 7 });
  drawLimb(parts, j.knee, j.ankle, 'shin', { emph: emph.has('shin'), k: k + 8 });
  drawFoot(parts, j.ankle, j.toe, { emph: emph.has('foot'), k: k + 9 });
  drawLimb(parts, j.shoulder, j.elbow, 'upper', { emph: emph.has('upper'), k: k + 10 });
  drawLimb(parts, j.elbow, j.wrist, 'fore', { emph: emph.has('fore'), k: k + 11 });
  drawHand(parts, j.wrist, j.hand, { k: k + 12 });
  out += parts.join('');
  // motion arrow
  if (opts.arrow) { const [a, b] = opts.arrow; const A = typeof a === 'string' ? j[a] : a, B = typeof b === 'string' ? j[b] : b; out += seg(A, B, TEAL, 1.2, '3 2'); const d = Math.atan2(B[1] - A[1], B[0] - A[0]); const tip = (ang) => [B[0] - Math.cos(d + ang) * 6, B[1] - Math.sin(d + ang) * 6]; out += poly([tip(0.5), B, tip(-0.5)], TEAL, 1.2); }
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${out}</g>`;
}

// a strip of frames with captions; each frame {pose, emph, props, arrow, caption}
export function strip(frames, { width = 200, height = 186, gap = 10 } = {}) {
  const W = frames.length * width + (frames.length - 1) * gap;
  const parts = frames.map((f, i) => {
    const x = i * (width + gap);
    return `<g transform="translate(${x} 0)">${frame(f.pose, f)}<text x="${width / 2}" y="${height + 16}" text-anchor="middle" font-family="Switzer, sans-serif" font-size="10.5" letter-spacing=".04em" fill="${INK}">${wrap(`${i + 1}. ${f.caption || ''}`, width / 2)}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height + 40}" width="${W}" height="${height + 40}">${parts.join('')}</svg>`;
}
export function thumb(f, size = 120) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 186" width="${size}" height="${Math.round(size * 0.93)}">${frame(f.pose, f)}</svg>`;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function wrap(text, x, max = 30) {
  const words = text.split(' '), lines = [''];
  for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).trim().length > max) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); }
  return lines.map((l, i) => `<tspan x="${x}" dy="${i ? 13 : 0}">${esc(l)}</tspan>`).join('');
}
