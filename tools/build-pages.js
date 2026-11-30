// Generates issues/<slug>.html from content/issues/*.json. Exercises carry `frames` (poses) drawn by tools/poses.js.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pose, strip, thumb } from './poses.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// strip parenthetical attributions such as (Oh) or (Medicine of Cycling Bike Fit Task Force) and tidy
const plain = (s) => String(s).replace(/\s*\([^)]*\)/g, '').replace(/\s*;\s*$/, '').replace(/\s{2,}/g, ' ').trim();
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const LIB = JSON.parse(readFileSync(join(root, 'content/poses-library.json'), 'utf8'));
const files = readdirSync(join(root, 'content/issues')).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
const missing = [];
mkdirSync(join(root, 'issues'), { recursive: true });
const index = [];
for (const f of files) {
  const d = JSON.parse(readFileSync(join(root, 'content/issues', f), 'utf8'));
  const frames = (ex) => {
    const src = ex.frames || (ex.poses && LIB[ex.poses]);
    if (!src) { missing.push(`${d.slug}: ${ex.name}`); return []; }
    return src.map((fr) => ({ ...fr, pose: fr.bike ? null : pose(fr.base, fr.over || {}) }));
  };
  const exercises = (d.exercises || []).map((ex, i) => {
    const fr = frames(ex);
    return `
    <section class="exercise" id="ex-${i + 1}">
      <div class="ex-head">
        <div class="ex-thumb">${fr.length ? thumb(fr[Math.min(1, fr.length - 1)], 150) : ''}</div>
        <div>
          <p class="ex-n">${i + 1} of ${d.exercises.length}</p>
          <h3>${esc(ex.name)}</h3>
          <p class="ex-purpose">${esc(ex.purpose)}</p>
          ${ex.equipment ? `<p class="ex-meta">${esc(ex.equipment)}</p>` : ''}
        </div>
      </div>
      ${fr.length ? `<div class="ex-strip">${strip(fr)}</div>` : ''}
      <ol class="steps">${(ex.steps || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      ${ex.dose ? `<p class="dose">${esc(plain(ex.dose))}</p>` : ''}
    </section>`;
  }).join('');
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(d.name)} · Barclay Physical Therapy</title>
<link rel="icon" type="image/png" sizes="32x32" href="../brand/favicon-32.png"><link rel="apple-touch-icon" href="../brand/apple-touch-icon.png">
<link rel="stylesheet" href="../src/pages.css"></head>
<body>
<header class="top"><a class="brand" href="../index.html"><img src="../brand/logo-word.png" alt="Barclay Physical Therapy"></a><a class="back" href="./index.html">All issues</a></header>
<main class="issue">
  <h1>${esc(d.name)}</h1>
  <p class="lede">${esc(d.summary)}</p>
  <div class="cols">
    <div><h2>What is involved</h2><p>${esc(d.structures)}</p></div>
    <div><h2>What riders notice</h2><ul>${(d.signs || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
    <div><h2>On the bike</h2><ul>${(d.causes || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
  </div>
  ${d.fit ? `<h2 class="h-ex">On the bike first</h2><ul class="fit">${d.fit.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
  <h2 class="h-ex">${esc(d.exercisesHeading || 'Five exercises')}</h2>
  <nav class="ex-nav">${(d.exercises || []).map((ex, i) => `<a href="#ex-${i + 1}">${esc(ex.name)}</a>`).join('')}</nav>
  ${exercises}
  <footer class="foot"><p class="note">Nothing here replaces an assessment.</p></footer>
</main></body></html>`;
  writeFileSync(join(root, 'issues', `${d.slug}.html`), html);
  index.push(d);
}
const idx = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Issues · Barclay Physical Therapy</title><link rel="icon" type="image/png" sizes="32x32" href="../brand/favicon-32.png"><link rel="apple-touch-icon" href="../brand/apple-touch-icon.png">
<link rel="stylesheet" href="../src/pages.css"></head>
<body><header class="top"><a class="brand" href="../index.html"><img src="../brand/logo-word.png" alt="Barclay Physical Therapy"></a></header>
<main class="issue"><h1>Common issues</h1><p class="lede">Eight things that bring cyclists in, what is going on, and five exercises for each.</p>
<ul class="issue-list">${index.map((d) => `<li><a href="./${d.slug}.html"><span class="t">${esc(d.name)}</span><span class="s">${esc(d.area)}</span></a></li>`).join('')}</ul></main></body></html>`;
writeFileSync(join(root, 'issues', 'index.html'), idx);
console.log('built', files.length, 'pages');
if (missing.length) console.log('no drawing yet for:\n  ' + missing.join('\n  '));
