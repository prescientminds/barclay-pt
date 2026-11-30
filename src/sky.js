import * as THREE from 'three';
import { STAGES } from './stages.js';

// Poster sky: two flat bands blended up the dome, a sun disc with two halo rings.
const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}`;
const frag = /* glsl */ `
uniform vec3 uHorizon[4]; uniform vec3 uZenith[4]; uniform vec3 uSun[4]; uniform vec3 uSunDir[4]; uniform float uSunSize[4];
uniform float uProgress;
uniform float uVeil; uniform vec2 uRes; uniform vec3 uPaper;
varying vec3 vDir;
void main() {
  vec4 w;
  for (int k = 0; k < 4; k++) w[k] = clamp(1.0 - abs(uProgress - float(k)), 0.0, 1.0);
  vec3 d = normalize(vDir);
  float up = smoothstep(-0.02, 0.55, d.y);
  // stepped gradient: five bands of paper
  float bands = floor(up * 5.0) / 5.0;
  vec3 c = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec3 sky = mix(uHorizon[k], uZenith[k], bands);
    float cosA = dot(d, normalize(uSunDir[k]));
    float sz = uSunSize[k];
    float disc = step(sz, cosA);
    float h1 = sz - (1.0 - sz) * 1.6, h2 = sz - (1.0 - sz) * 4.5;
    float halo1 = step(h1, cosA) * (1.0 - disc);
    float halo2 = step(h2, cosA) * (1.0 - step(h1, cosA));
    sky = mix(sky, uSun[k], disc);
    sky = mix(sky, mix(sky, uSun[k], 0.45), halo1);
    sky = mix(sky, mix(sky, uSun[k], 0.2), halo2);
    c += w[k] * sky;
  }
  float vy = gl_FragCoord.y / uRes.y;
  c = mix(c, uPaper, uVeil * mix(0.7, 0.95, vy));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export async function createSky() {
  const col = (h) => new THREE.Color(h);
  const uniforms = {
    uHorizon: { value: STAGES.map((s) => col(s.horizon)) },
    uZenith: { value: STAGES.map((s) => col(s.zenith)) },
    uSun: { value: STAGES.map((s) => col(s.sun)) },
    uSunDir: { value: STAGES.map((s) => new THREE.Vector3(...s.sunDir)) },
    uSunSize: { value: STAGES.map((s) => s.sunSize) },
    uProgress: { value: 0 },
    uVeil: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uPaper: { value: col('#f3ecdc') },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return { dome, uniforms };
}
