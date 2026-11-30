import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Paper = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 px = 1.0 / uRes;
      // one-pixel ink misregistration: red and blue plates sit slightly off
      float r = texture2D(tDiffuse, vUv + vec2(px.x * 0.9, 0.0)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - vec2(px.x * 0.9, px.y * 0.5)).b;
      vec3 c = vec3(r, g, b);
      // paper fibre
      vec2 p = vUv * uRes;
      float fibre = noise(p * vec2(0.9, 0.25)) * 0.6 + noise(p * 0.5) * 0.4;
      float grain = hash(p) ;
      c *= 0.94 + 0.08 * fibre + 0.03 * (grain - 0.5);
      // gentle vignette like an aged print
      float d = distance(vUv, vec2(0.5));
      c *= 1.0 - smoothstep(0.5, 1.0, d) * 0.18;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, skyScene) {
  const size = renderer.getSize(new THREE.Vector2()).multiplyScalar(renderer.getPixelRatio());
  const composer = new EffectComposer(renderer);
  // sky first in its own scene, then the main scene over it
  composer.addPass(new RenderPass(skyScene, camera));
  const main = new RenderPass(scene, camera);
  main.clear = false; main.clearDepth = true;
  composer.addPass(main);
  const grain = new ShaderPass(Paper);
  grain.uniforms.uRes.value.copy(size);
  composer.addPass(grain);
  composer.addPass(new SMAAPass(size.x, size.y));
  composer.addPass(new OutputPass());
  function resize(w, h) {
    const pr = renderer.getPixelRatio();
    composer.setSize(w, h);
    grain.uniforms.uRes.value.set(w * pr, h * pr);
  }
  return { composer, grain, resize };
}
