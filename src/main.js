import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRider, setSketchLight } from './rider.js';
import { createTerrain } from './terrain.js';
import { createSky } from './sky.js';
import { createPost } from './post.js';
import { createFlowers } from './flowers.js';
import { STAGES } from './stages.js';
import { AREAS } from './areas.js';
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

// ---- anatomy dives: the muscles draw onto the limb, names and concerns appear (camera stays on the ride)
const DIVES = {
  ankle: { win: [0.2, 0.275] },
  knee: { win: [0.36, 0.435] },
  hip: { win: [0.44, 0.515] },
  back: { win: [0.8, 0.875] },
  shoulder: { win: [0.92, 0.995] },
};
const anatLayer = document.querySelector('.callouts');
const diveUI = AREAS.map((a) => {
  const el = document.createElement('div'); el.className = 'dive';
  el.innerHTML = `<svg class="leads" width="1" height="1"></svg><div class="labels"></div>
    <div class="concerns"><h5>${a.name}</h5><ul>${a.issues.map((t) => `<li>${t}</li>`).join('')}</ul>
      <p class="links">${(a.pages || []).map(([t, slug]) => `<a href="./issues/${slug}.html">${t}</a>`).join('')}</p></div>`;
  anatLayer.appendChild(el);
  return { a, el, leads: el.querySelector('.leads'), labels: el.querySelector('.labels'), concerns: el.querySelector('.concerns'), items: null, d: 0 };
});
const panel = document.querySelector('.panel');
function openPanel(a) {
  panel.querySelector('[data-panel-structures]').textContent = a.structures;
  panel.querySelector('[data-panel-name]').textContent = a.name;
  panel.querySelector('[data-panel-issues]').innerHTML = a.issues.map((t) => `<li>${t}</li>`).join('');
  panel.querySelector('[data-panel-exercises]').innerHTML = (a.pages || []).map(([t, slug]) => `<li><a href="./issues/${slug}.html">${t}</a></li>`).join('');
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add('open'));
}
function closePanel() { panel.classList.remove('open'); }
panel.querySelector('.panel-close').addEventListener('click', closePanel);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });
const bell = (x, a, b) => { const w = (b - a) * 0.3; return THREE.MathUtils.smoothstep(x, a, a + w) * (1 - THREE.MathUtils.smoothstep(x, b - w, b)); };
const _sp = new THREE.Vector3(), _ctr = new THREE.Vector3();
function diveAmounts(assembly) {
  const out = {};
  for (const k in DIVES) out[k] = bell(assembly, DIVES[k].win[0], DIVES[k].win[1]);
  return out;
}
function placeDives() {
  for (const ui of diveUI) {
    const d = rider.state.dive[ui.a.key] ?? 0;
    const structs = rider.anatomy[ui.a.key] || [];
    if (!ui.items) {
      ui.items = structs.filter((st) => st.label).map((st, i) => {
        const lab = document.createElement('span'); lab.className = 'alabel'; lab.textContent = st.label; lab.style.setProperty('--i', i); ui.labels.appendChild(lab);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.style.setProperty('--i', i); ui.leads.appendChild(path);
        return { st, lab, path };
      });
    }
    const on = d > 0.02;
    if (on !== ui.d > 0.02) { ui.el.classList.toggle('on', on); document.body.classList.toggle('diving', diveUI.some((u) => (u === ui ? on : u.d > 0.02))); }
    ui.d = d;
    ui.el.style.opacity = Math.min(1, d * 1.6).toFixed(3);
    if (!on) continue;
    // screen centre of the area: the joint
    _ctr.copy(rider.anchors[ui.a.anchor]).project(camera);
    const cx = (_ctr.x + 1) / 2 * innerWidth, cy = (1 - _ctr.y) / 2 * innerHeight;
    // the drawing's footprint on screen; no text may sit inside it
    const bb = riderScreenBox();
    const margin = 28, edge = 24;
    const roomL = bb.minX - edge, roomR = innerWidth - edge - bb.maxX;
    const labelW = 190;
    const canL = roomL >= labelW + margin, canR = roomR >= labelW + margin;
    const pts = ui.items.map((it) => { _sp.copy(it.st.world).project(camera); return { it, x: (_sp.x + 1) / 2 * innerWidth, y: (1 - _sp.y) / 2 * innerHeight }; });
    // split by side of the joint when both margins have room; otherwise everything goes to the side that has it
    let left, right;
    if (canL && canR) { left = pts.filter((p) => p.x <= cx); right = pts.filter((p) => p.x > cx); }
    else if (canL || (!canR && roomL >= roomR)) { left = pts; right = []; }
    else { left = []; right = pts; }
    // stage cards on screen are obstacles too
    // obstacles besides the drawing: any stage card, and the issues box in its slot
    const boxR = ui.concerns.getBoundingClientRect();
    const cards = [...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < innerHeight && r.width > 0);
    if (boxR.width) cards.push({ left: boxR.left - 16, right: boxR.right + 16, top: boxR.top - 16, bottom: boxR.bottom + 16 });
    const hits = (r, obs) => obs.some((o) => r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top);
    const drawing = { left: bb.minX, right: bb.maxX, top: bb.minY, bottom: bb.maxY };
    const columns = [];
    const place = (arr, side) => {
      if (!arr.length) return;
      arr.sort((p, q) => p.y - q.y);
      const lx = side > 0 ? Math.min(bb.maxX + margin, innerWidth - edge - labelW) : Math.max(bb.minX - margin, edge + labelW);
      const n = arr.length, span = (n - 1) * 24;
      let top = Math.max(72, Math.min(cy - span / 2, innerHeight - 72 - span));
      const colRect = (t) => ({ left: side > 0 ? lx : lx - labelW, right: side > 0 ? lx + labelW : lx, top: t - 12, bottom: t + span + 12 });
      // slide the column off any card it would sit on
      for (let k = 0; k < 6 && hits(colRect(top), cards); k++) {
        const c = cards.find((o) => hits(colRect(top), [o]));
        const up = c.top - span - 36, down = c.bottom + 24;
        top = (up >= 72 && (cy - up) <= (down - cy)) ? up : Math.min(down, innerHeight - 72 - span);
        if (top === down && hits(colRect(top), cards)) break;
      }
      columns.push(colRect(top));
      let lastY = -1e9;
      arr.forEach((p, i) => {
        const ly = Math.max(top + i * 24, lastY + 24); lastY = ly;
        p.it.lab.style.transform = `translate(${lx}px, ${ly}px) translate(${side > 0 ? '0' : '-100%'}, -50%)`;
        const kx = side > 0 ? Math.max(p.x + 14, lx - 40) : Math.min(p.x - 14, lx + 40);
        p.it.path.setAttribute('d', `M${p.x} ${p.y} L${kx} ${ly} L${lx - side * 6} ${ly}`);
      });
    };
    place(left, -1); place(right, 1);
    // the issues box sits bottom left and narrows so it never reaches the drawing;
    // when the bike fills the left of the frame (end of the ride) it moves to the right slot instead
    // and if the drawing still crowds it, it slides outward toward the screen edge rather than narrowing past 290
    const boxInset = innerWidth * 0.08, edgeMin = 24;
    const runL = bb.minX - margin, runR = innerWidth - bb.maxX - margin; // free run from the screen edge
    const onRight = runL - boxInset < 290 && runR > runL;
    const room = onRight ? runR : runL;
    const w = Math.round(Math.max(290, Math.min(420, room - boxInset)));
    const inset = Math.round(Math.min(boxInset, Math.max(edgeMin, room - w)));
    ui.concerns.classList.toggle('right', onRight);
    ui.concerns.style.width = `${w}px`;
    ui.concerns.style.left = onRight ? 'auto' : `${inset}px`;
    ui.concerns.style.right = onRight ? `${inset}px` : 'auto';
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
window.__dbg = { post, scene, terrain, sky, renderer, state, rider, camera, riderScreenBox: () => riderScreenBox() };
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
// site map: jump to the middle of a dive window; the ride's scroll range is `main`
const mainEl = document.querySelector('main');
const jumpTo = (key) => { const [a, b] = DIVES[key].win; const build = ((a + b) / 2) * 0.8; const y = build * (mainEl.offsetHeight - innerHeight); window.scrollTo({ top: y, behavior: 'smooth' }); };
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
  rider.state.dive = diveAmounts(assembly);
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
  placeDives();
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
