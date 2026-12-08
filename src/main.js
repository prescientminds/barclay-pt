import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRider, setSketchLight } from './rider.js';
import { createTerrain } from './terrain.js';
import { createSky } from './sky.js';
import { createPost } from './post.js';
import { createFlowers } from './flowers.js';
import { STAGES } from './stages.js';
import { STOPS, PHOTO_SETS } from './stops.js';
import './style.css';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 70, 230);
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 400);

const rider = createRider();
rider.setResolution(innerWidth, innerHeight);
scene.add(rider.group);

const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
sun.position.set(2.5, 4, 3);
const hemi = new THREE.HemisphereLight(0xe8eef4, 0x6a5a48, 1.2);
scene.add(sun, hemi);

const [terrain, sky] = await Promise.all([createTerrain(), createSky()]);
scene.add(terrain);
const flowers = createFlowers();
scene.add(flowers.group);
const skyScene = new THREE.Scene();
skyScene.add(sky.dome);
document.body.classList.add('ready');
rider.startIntro(); // the foot begins drawing once the page is actually visible

const post = createPost(renderer, scene, camera, skyScene);

// ---- text choreography: lines slide up out of a mask, bars sweep in behind them
function splitLines(el) {
  const lines = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = lines.map((t, i) => `<span class="line"><span class="txt">${t.trim()}</span>${i === lines.length - 1 ? '<span class="rule"></span>' : ''}</span>`).join('');
  return [...el.querySelectorAll('.line')];
}
function reveal(root, { delay = 0 } = {}) {
  const heads = [...root.querySelectorAll('h1, h2')].flatMap(splitLines);
  const tl = gsap.timeline({ delay, defaults: { ease: 'power3.out' } });
  tl.from(heads.map((l) => l.querySelector('.txt')), { yPercent: 110, duration: 0.9, stagger: 0.12 }, 0)
    .fromTo(heads.map((l) => l.querySelector('.rule')).filter(Boolean), { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, 0.55)
    .from(root.querySelectorAll('.lede, .card p, .cta'), { y: 14, opacity: 0, duration: 0.7, stagger: 0.1 }, 0.5);
  return tl;
}
reveal(document.querySelector('.hero'), { delay: 0.3 });
document.querySelectorAll('.card').forEach((card) => {
  const tl = reveal(card).pause();
  ScrollTrigger.create({ trigger: card, start: 'top 80%', onEnter: () => tl.play(), onLeaveBack: () => tl.pause(0) });
});

// ---- the ride's stops: three boxes in the slot beside the drawing, and photos floating through the free margin.
// Nothing may rest on the drawing; its screen footprint comes from riderScreenBox() each frame.
const overlay = document.querySelector('.callouts');
const stopUI = STOPS.map((st) => {
  const el = document.createElement('div'); el.className = 'stop';
  const body = st.pages
    ? `<ul class="pages">${st.pages.map(([t, slug]) => `<li><a href="./issues/${slug}.html">${t}</a></li>`).join('')}</ul>`
    : `<ul>${st.lines.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  const links = st.links ? `<p class="links">${st.links.map(([t, h]) => `<a href="${h}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`).join('')}</p>` : '';
  const cta = st.cta ? `<a class="book" href="${st.cta[1]}">${st.cta[0]}</a>` : '';
  el.innerHTML = `<div class="concerns"><h5>${st.title}</h5>${body}${links}${cta}</div>`;
  overlay.appendChild(el);
  return { st, el, box: el.querySelector('.concerns'), d: 0, rising: true };
});
const setUI = PHOTO_SETS.map((set) => {
  const photos = set.photos.map(([src, alt]) => {
    const el = document.createElement('figure'); el.className = 'photo float';
    el.innerHTML = `<img src="./photos/${src}.jpg" alt="${alt}" loading="lazy">`;
    overlay.appendChild(el);
    const img = el.querySelector('img');
    const u = { el, img, aspect: 1, x: 0, y: 0, w: 0, h: 0 };
    const setAspect = () => { if (img.naturalWidth) u.aspect = img.naturalWidth / img.naturalHeight; };
    img.addEventListener('load', setAspect); setAspect();
    return u;
  });
  return { set, photos, d: 0, rising: true, right: true, rect: null, fit: 1, clash: 1 };
});
// lay a set out on a grid in the free column: one or two columns, rows sized so the whole set fits between header and HUD
function layoutSet(ui, bb, right, boxInset, margin) {
  const gap = 16, top = 96, bottom = innerHeight - 184;
  const col = right ? innerWidth - boxInset - (bb.maxX + margin) : bb.minX - margin - boxInset;
  const n = ui.photos.length;
  const twoCols = n > 1 && col >= 2 * 170 + gap;
  const cols = twoCols ? 2 : 1, rows = Math.ceil(n / cols);
  const cellW = Math.min(300, (col - (cols - 1) * gap) / cols);
  const rowH = Math.min(260, (bottom - top - (rows - 1) * gap) / rows);
  const outer = right ? innerWidth - boxInset : boxInset; // the edge the grid is flush to, matching the box's inset
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
  ui.photos.forEach((u, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    u.w = Math.round(Math.max(90, Math.min(cellW, rowH * u.aspect)));
    u.h = Math.round(u.w / u.aspect);
    u.x = right ? Math.round(outer - (c + 1) * cellW - c * gap + (cellW - u.w)) : Math.round(outer + c * (cellW + gap));
    u.y = Math.round(top + r * (rowH + gap));
    minX = Math.min(minX, u.x); maxX = Math.max(maxX, u.x + u.w); maxY = Math.max(maxY, u.y + u.h);
  });
  ui.rect = { minX, maxX, minY: top, maxY };
  ui.fit = col >= 150 ? 1 : 0;
}
const bell = (x, a, b) => { const w = (b - a) * 0.3; return THREE.MathUtils.smoothstep(x, a, a + w) * (1 - THREE.MathUtils.smoothstep(x, b - w, b)); };
function placeOverlay(build) {
  const bb = riderScreenBox();
  const margin = 28, edge = 24, boxInset = innerWidth * 0.08;
  const runL = bb.minX - margin, runR = innerWidth - bb.maxX - margin; // free run from each screen edge to the drawing
  // the box: bottom left by default, narrowing to stay off the drawing; when the bike fills the left of the frame it
  // takes the right slot instead, and if still crowded it slides outward toward the screen edge rather than narrowing past 290
  const boxRight = runL - boxInset < 290 && runR > runL;
  let boxOn = false, boxSideRight = false;
  for (const ui of stopUI) {
    const d = bell(build, ui.st.win[0], ui.st.win[1]);
    const on = d > 0.02;
    if (on !== ui.d > 0.02) ui.el.classList.toggle('on', on);
    // the side settles while the box is still faint, then holds while it is up, unless that side stops fitting and the other would
    const fitsL = runL - boxInset >= 290, fitsR = runR - boxInset >= 290;
    if (d !== ui.d) ui.rising = d > ui.d;
    if (ui.right === undefined || (d < 0.35 && ui.rising) || (ui.right ? !fitsR && fitsL : !fitsL && fitsR)) ui.right = boxRight;
    ui.d = d;
    ui.el.style.opacity = Math.min(1, d * 1.6).toFixed(3);
    if (!on) continue;
    boxOn = true; boxSideRight = ui.right;
    const room = ui.right ? runR : runL;
    const w = Math.round(Math.max(290, Math.min(420, room - boxInset)));
    const inset = Math.round(Math.min(boxInset, Math.max(edge, room - w)));
    ui.box.classList.toggle('right', ui.right);
    ui.box.style.width = `${w}px`;
    ui.box.style.left = ui.right ? 'auto' : `${inset}px`;
    ui.box.style.right = ui.right ? `${inset}px` : 'auto';
  }
  // photo sets take the column across from the box (or the freer side when no box is up). A set is laid out while it is
  // still faint and then holds still; it slides in from its side and fades if the drawing moves onto it
  const photoRight = boxOn ? !boxSideRight : runR >= runL;
  for (const ui of setUI) {
    const [a, b] = ui.set.win;
    const d = bell(build, a, b);
    if (d !== ui.d) ui.rising = d > ui.d;
    ui.d = d;
    if (d < 0.01) { for (const u of ui.photos) { u.el.style.opacity = '0'; u.el.style.visibility = 'hidden'; } ui.rect = null; continue; }
    // lay out while faint and rising; also whenever the held layout has stopped working (too narrow a column, or the drawing on it)
    if (!ui.rect || (d < 0.35 && ui.rising) || ui.fit === 0 || ui.clash < 1) { ui.right = photoRight; layoutSet(ui, bb, ui.right, boxInset, margin); }
    const r = ui.rect;
    const ox = Math.max(0, Math.min(r.maxX, bb.maxX) - Math.max(r.minX, bb.minX)), oy = Math.max(0, Math.min(r.maxY, bb.maxY) - Math.max(r.minY, bb.minY));
    const clash = ox > 0 && oy > 0 ? THREE.MathUtils.clamp(1 - Math.min(ox, oy) / 40, 0, 1) : 1;
    ui.clash = clash;
    const op = d * ui.fit * clash;
    const slide = (1 - THREE.MathUtils.smoothstep(d, 0, 1)) * 48 * (ui.right ? 1 : -1);
    for (const u of ui.photos) {
      u.el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
      u.el.style.opacity = op.toFixed(3);
      u.el.style.width = `${u.w}px`;
      u.el.style.transform = `translate(${u.x + slide}px, ${u.y}px)`;
    }
  }
}

// screen-space bounding box of everything visible in the rider, from each mesh's local box.
// corners that fall behind the camera push the box to the screen edge on their side.
const _box = new THREE.Box3(), _corner = new THREE.Vector3();
let _bbCache = null, _bbFrame = 0;
function riderScreenBox() {
  if (_bbCache && (++_bbFrame % 2)) return _bbCache;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  rider.group.traverse((o) => {
    if (!o.visible || !o.isMesh || !o.geometry) return;
    let vis = true; o.traverseAncestors((a) => { if (!a.visible) vis = false; }); if (!vis) return;
    const pos = o.geometry.getAttribute('position'); if (!pos || pos.count <= 8 || o.userData.head) return; // skip arrowheads and the shadow plane
    // project the vertices themselves: a box around a limb this close to the camera overshoots the silhouette
    const stride = pos.count > 1200 ? 3 : 1;
    for (let i = 0; i < pos.count; i += stride) {
      _corner.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (_corner.z > -camera.near) continue; // clipped by the near plane: not on screen
      _corner.applyMatrix4(camera.projectionMatrix);
      const x = (_corner.x + 1) / 2 * innerWidth, y = (1 - _corner.y) / 2 * innerHeight;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  });
  _bbCache = !isFinite(minX) ? { minX: innerWidth / 2, maxX: innerWidth / 2, minY: innerHeight / 2, maxY: innerHeight / 2 }
    : { minX: Math.max(0, minX), maxX: Math.min(innerWidth, maxX), minY: Math.max(0, minY), maxY: Math.min(innerHeight, maxY) };
  return _bbCache;
}

// ---- scroll → progress (0..3 across the four stage sections)
const state = { progress: 0, build: 0 };
window.__dbg = { post, scene, terrain, sky, renderer, state, rider, camera, riderScreenBox: () => riderScreenBox(), stopUI, setUI };
ScrollTrigger.create({
  trigger: '#stages', start: 'top top', end: 'bottom bottom', scrub: 0.8,
  onUpdate: (self) => { state.progress = self.progress * 3; },
});
// the rider and bike assemble over the whole page; scroll speed drives the pedalling
let scrollVel = 0;
const buildTrigger = ScrollTrigger.create({
  trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: 0.8,
  onUpdate: (self) => { state.build = self.progress; },
});
let cadenceNow = 0;
// site map: jump to the middle of a stop's window; the ride's scroll range is `main`
const mainEl = document.querySelector('main');
const jumpTo = (key) => { const [a, b] = STOPS.find((s) => s.key === key).win; const y = ((a + b) / 2) * (mainEl.offsetHeight - innerHeight); window.scrollTo({ top: y, behavior: 'smooth' }); };
document.querySelectorAll('.sitemap a[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); jumpTo(a.dataset.jump); }));


const cA = new THREE.Color(), cB = new THREE.Color();
const lerp = THREE.MathUtils.lerp;
function stageMix(progress) {
  const i = Math.min(2, Math.floor(progress));
  const f = THREE.MathUtils.clamp(progress - i, 0, 1);
  return { a: STAGES[i], b: STAGES[i + 1], f, i, nearest: Math.round(progress) };
}

const hud = {
  knee: document.querySelector('[data-knee]'),
  cadence: document.querySelector('[data-cadence]'),
  gear: document.querySelector('[data-gear]'),
  stage: document.querySelector('[data-stage]'),
  place: document.querySelector('[data-place]'),
  cogs: [...document.querySelectorAll('.cassette li')],
};

// camera: close on the legs at the start, eases back and up toward the summit
// camera over the whole page: close on the foot and pedal, pulls out as the bike assembles,
// orbits behind, then draws back down the road until the rider is a small figure heading away
const camPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.85, 0.12, 1.3), new THREE.Vector3(1.2, 0.32, 1.7), new THREE.Vector3(1.8, 0.7, 2.7),
  new THREE.Vector3(2.1, 0.9, 3.0), new THREE.Vector3(-2.2, 1.0, 1.9), new THREE.Vector3(-8.5, 0.8, 0.25),
], false, 'centripetal');
const lookPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.22, -0.02, 0), new THREE.Vector3(-0.15, 0.25, 0), new THREE.Vector3(0.0, 0.45, 0),
  new THREE.Vector3(0.1, 0.55, 0), new THREE.Vector3(0.6, 0.55, -0.1), new THREE.Vector3(4.0, 0.3, 0.0),
], false, 'centripetal');
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), sunDir = new THREE.Vector3(), sunDirB = new THREE.Vector3();
const _viewDir = new THREE.Vector3(), _invQ = new THREE.Quaternion();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const p = state.progress;
  const { a, b, f, nearest } = stageMix(p);

  // pedalling follows the scroll: near-still when you stop, quicker as you move,
  // and once the bike is whole at the bottom it rides on by itself
  scrollVel = THREE.MathUtils.lerp(scrollVel, Math.min(Math.abs(buildTrigger.getVelocity()) / 1800, 1), 1 - Math.exp(-dt * 6));
  const idle = lerp(0, lerp(a.cadence, b.cadence, f), THREE.MathUtils.smoothstep(state.build, 0.72, 0.95));
  const target = Math.max(idle, scrollVel < 0.02 ? 0 : lerp(6, 92, scrollVel));
  cadenceNow = lerp(cadenceNow, target, 1 - Math.exp(-dt * (target > cadenceNow ? 4 : 1.2)));
  const cadence = cadenceNow;
  const assembly = THREE.MathUtils.clamp(state.build / 0.8, 0, 1);
  rider.update(dt, cadence, assembly, (a.chainring / a.cog) * (1 - f) + (b.chainring / b.cog) * f);

  const tu = terrain.material.uniforms;
  tu.uProgress.value = p;
  sky.uniforms.uProgress.value = p;
  cA.set(a.horizon).lerp(cB.set(b.horizon), f);
  scene.fog.color.copy(cA);
  sunDir.fromArray(a.sunDir).lerp(sunDirB.fromArray(b.sunDir), f).normalize();
  tu.uSunDir.value.copy(sunDir);
  sun.position.copy(sunDir).multiplyScalar(6);
  setSketchLight(_viewDir.set(-0.35, 0.5, 0.79).normalize(), renderer.getPixelRatio()); // a drawing light: upper left, in front, like the sketch
  document.documentElement.style.setProperty('--accent', STAGES[nearest].accent);
  document.documentElement.style.setProperty('--paper', STAGES[nearest].paper);

  const t = state.build;
  camPath.getPoint(t, camPos);
  lookPath.getPoint(t, look);
  rider.group.position.x = Math.max(0, t - 0.82) * 8.0; // rolls forward once the bike is whole
  look.x += rider.group.position.x * 0.85; camPos.x += rider.group.position.x * 0.6; // keep the rider framed as it rolls
  // dives no longer move the camera: the ride stays wide and the muscles, labels and issues draw on in place
  camera.position.copy(camPos);
  camera.lookAt(look);
  sky.dome.position.copy(camera.position);

  hud.knee.textContent = rider.state.kneeAngle.toFixed(0).padStart(3, ' ') + '°';
  hud.cadence.textContent = cadence.toFixed(0) + ' rpm';
  const g = STAGES[nearest];
  hud.gear.textContent = `${g.chainring} × ${g.cog}`;
  hud.stage.textContent = g.name;
  hud.place.textContent = g.place;
  hud.cogs.forEach((li, i) => li.classList.toggle('on', i === nearest));

  flowers.update(now * 0.001, THREE.MathUtils.clamp(p - 2, 0, 1));
  document.body.classList.toggle('scrolled', scrollY > 60);
  placeOverlay(state.build);
  const veil = 1 - THREE.MathUtils.smoothstep(state.build, 0.01, 0.16);
  tu.uVeil.value = veil; sky.uniforms.uVeil.value = veil;
  tu.uRes.value.set(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()); sky.uniforms.uRes.value.copy(tu.uRes.value);
  post.grain.uniforms.uTime.value = now * 0.001;
  post.composer.render();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  rider.setResolution(innerWidth, innerHeight);
  post.resize(innerWidth, innerHeight);
});
