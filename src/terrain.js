import * as THREE from 'three';
import { STAGES } from './stages.js';

export const SIZE = 230;                 // world units for the 12 km square
export const SCALE = SIZE / 12000;       // world units per metre
const N = 512;

const WEIGHTS = /* glsl */ `
vec4 weights(float p) {
  vec4 w;
  for (int k = 0; k < 4; k++) w[k] = clamp(1.0 - abs(p - float(k)), 0.0, 1.0);
  return w;
}`;

// Shared height model: metres above each stage's minimum, stepped into contour bands.
const HEIGHT = /* glsl */ `
uniform sampler2D uH;        // RGBA16F: normalised height per stage
uniform vec4 uRange;         // max - min, metres
uniform vec4 uCentre;        // rider height above min (lifted), metres
uniform vec4 uWater;         // water threshold above min (metres), < 0 = none
uniform vec4 uStep;          // contour step per stage, metres
uniform vec4 uApron;         // flat radius around the rider per stage
uniform float uScale;
uniform float uSize;
vec4 metres(vec2 uv) { return texture2D(uH, uv) * uRange; }
float apronAt(vec2 uv, float inner) { return smoothstep(inner, inner * 2.0 + 23.0, length((uv - 0.5) * uSize)); }
float apronAt(vec2 uv) { return apronAt(uv, 2.5); }
// stepped height in metres (cards), flattened toward the rider
vec4 stepped(vec2 uv) {
  vec4 hm = metres(uv);
  vec4 isW = step(hm, uWater);
  vec4 h = mix(hm, uWater, isW);
  vec4 band = floor(h / uStep + 0.5) * uStep;
  vec4 a = vec4(apronAt(uv, uApron.x), apronAt(uv, uApron.y), apronAt(uv, uApron.z), apronAt(uv, uApron.w));
  vec4 c = floor(uCentre / uStep + 0.5) * uStep;
  return mix(c, band, a);
}
float worldHeight(vec2 uv, vec4 w) {
  vec4 rel = (stepped(uv) - floor(uCentre / uStep + 0.5) * uStep) * uScale;
  return dot(w, rel);
}`;

const vert = /* glsl */ `
uniform float uProgress;
varying vec2 vUv;
varying vec3 vWorld;
#include <fog_pars_vertex>
${WEIGHTS}
${HEIGHT}
void main() {
  vUv = uv;
  vec4 w = weights(uProgress);
  vec3 p = position;
  p.y += worldHeight(uv, w);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
uniform float uProgress;
uniform vec3 uInk[20];       // 4 stages x 5 inks, low → high
uniform vec3 uWaterInk[4];
uniform vec3 uRoadInk;
uniform vec3 uPaper;
uniform vec3 uSunDir;
uniform float uVeil; uniform vec2 uRes;
varying vec2 vUv;
varying vec3 vWorld;
#include <fog_pars_fragment>
${WEIGHTS}
${HEIGHT}
// ink index per stage for a stepped height
vec4 inkIndex(vec4 h) {
  vec4 n = max(floor(uRange / uStep), 1.0);           // bands per stage
  return clamp(floor(h / uStep / n * 4.999), 0.0, 4.0);
}
void main() {
  vec4 w = weights(uProgress);
  vec4 hm = metres(vUv);
  vec4 h = stepped(vUv);
  vec4 idx = inkIndex(h);
  vec4 isW = step(hm, uWater) * step(0.5, apronAt(vUv) + 0.5); // water only where it exists
  // paint each stage with its flat inks, then crossfade
  vec3 c = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec3 ck = vec3(0.0);
    for (int i = 0; i < 5; i++) ck += uInk[k * 5 + i] * step(abs(idx[k] - float(i)), 0.5);
    ck = mix(ck, uWaterInk[k], isW[k] * step(hm[k], uWater[k]));
    c += w[k] * ck;
  }
  // card edges: where the band changes, draw a thin ink shadow (the lip of the paper)
  float e = 1.5 / 512.0;
  vec4 hx = stepped(vUv + vec2(e, 0.0)), hz = stepped(vUv + vec2(0.0, e));
  vec4 hx2 = stepped(vUv - vec2(e, 0.0)), hz2 = stepped(vUv - vec2(0.0, e));
  float edge = 0.0;
  for (int k = 0; k < 4; k++) {
    float d = step(0.5, abs(hx[k] - h[k]) / uStep[k]) + step(0.5, abs(hz[k] - h[k]) / uStep[k])
            + step(0.5, abs(hx2[k] - h[k]) / uStep[k]) + step(0.5, abs(hz2[k] - h[k]) / uStep[k]);
    edge += w[k] * clamp(d, 0.0, 1.0);
  }
  // shadow of the card above, cast away from the sun
  vec2 toSun = normalize(uSunDir.xz) * (4.0 / 512.0);
  vec4 hs = stepped(vUv + vec2(toSun.x, -toSun.y));
  float shade = 0.0;
  for (int k = 0; k < 4; k++) shade += w[k] * step(0.5, (hs[k] - h[k]) / uStep[k]);
  c *= 1.0 - 0.22 * shade;
  c = mix(c, c * 0.55, edge * 0.8);
  // the road: a flat ink band with paper dashes and paper edges
  float road = (1.0 - smoothstep(1.05, 1.12, abs(vWorld.z))) * (1.0 - smoothstep(50.0, 110.0, abs(vWorld.x)));
  float dash = (1.0 - smoothstep(0.03, 0.045, abs(vWorld.z))) * step(0.5, fract(vWorld.x * 0.35));
  float edgeLine = smoothstep(0.93, 0.97, abs(vWorld.z)) * (1.0 - smoothstep(1.0, 1.04, abs(vWorld.z)));
  vec3 asphalt = mix(uRoadInk, uPaper, max(dash, edgeLine * 0.85));
  float onWater = 0.0;
  for (int k = 0; k < 4; k++) onWater += w[k] * step(hm[k], uWater[k]);
  c = mix(c, asphalt, road * (1.0 - onWater));
  // two-tone light from the stepped surface slope
  float wm;
  float h0 = worldHeight(vUv, w), hxw = worldHeight(vUv + vec2(e, 0.0), w), hzw = worldHeight(vUv + vec2(0.0, e), w);
  float d = e * uSize;
  vec3 n = normalize(vec3(-(hxw - h0) / d, 1.0, (hzw - h0) / d));
  float diff = max(dot(n, normalize(uSunDir)), 0.0);
  c *= 0.9 + 0.1 * step(0.4, diff);
  // paper veil over the landscape at the opening: strongest at the top of the frame, lifts as you scroll
  float vy = gl_FragCoord.y / uRes.y;
  c = mix(c, uPaper, uVeil * mix(0.62, 0.92, vy));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

async function loadHeights() {
  const data = new Uint16Array(N * N * 4);
  const canvas = new OffscreenCanvas(N, N);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  for (let s = 0; s < 4; s++) {
    const blob = await (await fetch(`./terrain/${STAGES[s].key}_h.png`)).blob();
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    ctx.drawImage(bmp, 0, 0);
    const px = ctx.getImageData(0, 0, N, N).data;
    for (let y = 0; y < N; y++) {
      const row = N - 1 - y;
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        data[(row * N + x) * 4 + s] = THREE.DataUtils.toHalfFloat((px[i] * 256 + px[i + 1]) / 65535);
      }
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const col = (hex) => new THREE.Color(hex);

export async function createTerrain() {
  const [meta, heights] = await Promise.all([fetch('./terrain/terrain.json').then((r) => r.json()), loadHeights()]);
  const m = STAGES.map((s) => meta[s.key]);
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 480, 480);
  geo.rotateX(-Math.PI / 2);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uProgress: { value: 0 },
    uH: { value: null },
    uRange: { value: new THREE.Vector4(...m.map((x) => x.max - x.min)) },
    uCentre: { value: new THREE.Vector4(...m.map((x, i) => x.centre - x.min + STAGES[i].rise)) },
    uWater: { value: new THREE.Vector4(...STAGES.map((s) => s.waterLevel)) },
    uStep: { value: new THREE.Vector4(...STAGES.map((s) => s.step)) },
    uApron: { value: new THREE.Vector4(...STAGES.map((s) => s.apron)) },
    uScale: { value: SCALE },
    uSize: { value: SIZE },
    uInk: { value: STAGES.flatMap((s) => s.inks.map(col)) },
    uWaterInk: { value: STAGES.map((s) => col(s.water)) },
    uRoadInk: { value: col('#2b3036') },
    uPaper: { value: col('#f3ecdc') },
    uSunDir: { value: new THREE.Vector3(...STAGES[0].sunDir) },
    uVeil: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
  }]);
  uniforms.uH.value = heights;
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, fog: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -0.27, 0);
  mesh.frustumCulled = false;
  return mesh;
}
