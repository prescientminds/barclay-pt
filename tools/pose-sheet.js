import { readFileSync, writeFileSync } from 'node:fs';
import { pose, strip } from './poses.js';
const lib = JSON.parse(readFileSync(new URL('../content/poses-library.json', import.meta.url), 'utf8'));
const seen = new Set(); let out = '';
for (const [k, frames] of Object.entries(lib)) {
  const sig = JSON.stringify(frames); if (seen.has(sig)) continue; seen.add(sig);
  out += `<section><h3>${k}</h3>${strip(frames.map((f) => ({ ...f, pose: pose(f.base, f.over || {}) })))}</section>`;
}
writeFileSync(new URL('../public/pose-sheet.html', import.meta.url), `<!DOCTYPE html><meta charset="utf-8"><style>body{background:#f3ecdc;font-family:sans-serif;padding:20px;columns:2;column-gap:30px}section{break-inside:avoid;margin:0 0 14px}h3{font:500 12px sans-serif;letter-spacing:.1em;text-transform:uppercase;margin:0 0 4px;color:#555}svg{height:140px;width:auto;display:block}</style>${out}`);
console.log('pose sheet written');
