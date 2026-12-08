# Barclay PT site — content and pages plan

## Stages
1. **UI now**: concerns text sits beside the drawing, bullet dots, sleeker list. DONE 2026-11-29.
2. **Research (agents, parallel)**: survey cycling physical-therapy sites and clinics; pick the 8 most common cycling injuries or issues; for each, the 5 most common stretches and PT exercises with direct step instructions. Sources recorded with type (clinic, commercial, independent, academic). Output: `content/research/`. DONE 2026-11-29 (issues.md, exercises-lower.md, exercises-upper-foot.md, exercises-saddle.md).
3. **Content bank**: one JSON per issue in `content/issues/<slug>.json` — name, what it is (two sentences), bike-fit causes, signs, five exercises (name, steps, dose), sources. Copy direct and brief. Will replaces anything clinical. DONE 2026-11-29: 8 files, 5 exercises each; `fit` lists on hand and foot; saddle page = five fit-and-habit measures.
4. **Exercise drawings**: a pose renderer (`tools/poses.js`) draws a side-view line figure from joint angles; each exercise is 3 to 4 poses with one-line captions. Thumbnails and step strips are generated SVG, same pencil-and-teal language as the rider. DONE: `tools/poses.js` (figure + bike glyph), `content/poses-library.json` (59 sequences; exercises reference a key via `poses`), `tools/pose-sheet.js` → `public/pose-sheet.html` contact sheet.
5. **Issue pages**: `issues/<slug>.html` generated from the JSON by `tools/build-pages.js`: the area, the muscles involved (short), the five exercises with step strips. No eyebrows, no boxes, Fraunces + Switzer, hairlines. DONE: `node tools/build-pages.js` regenerates `issues/*.html` + `issues/index.html`; vite builds them as extra inputs.
6. **Hook-up**: DONE: dive concerns block links to its pages (`pages` in `src/areas.js`); header nav Issues/About; `#issues` list and `#about` below the ride in `index.html`.
7. **About**: placeholders in `#about` on index.html, bracketed. Needs Will's answers (`QUESTIONS-FOR-WILL.md`).

## Regenerate
`node tools/build-pages.js && node tools/pose-sheet.js && npm run build`

## The eight (confirmed by the survey of 17 sources, 2026-11-29, in frequency order)
1. Anterior knee pain (patellofemoral) — `anterior-knee-pain`
2. Low back pain — `low-back-pain`
3. Neck pain, with shoulder — `neck-pain`
4. Hand numbness (ulnar and median nerve) — `hand-numbness`
5. Lateral knee pain (IT band) — `it-band-pain`
6. Saddle-region problems (sores, perineal numbness) — `saddle-region`
7. Foot numbness and hot foot, with Achilles as a note — `foot-numbness`
8. Hip pain (flexor tightness, glutes and piriformis, impingement) — `hip-pain`

Achilles and calf, shoulder and plantar fasciitis fold into 7, 3 and 7. Source mix for the survey: 8 clinic, 5 academic, 4 commercial media (physio-authored), 0 vendor.

## Dive → pages
ankle → foot-numbness · knee → anterior-knee-pain, it-band-pain · hip → hip-pain, saddle-region · back → low-back-pain · shoulder → neck-pain, hand-numbness

## Rules for copy
- Steps are instructions: what to do, in order, brief. No commentary, no colour, no encouragement.
- Never overwrite a source's instruction with an invented one; if sources disagree, use the most common form and note it in the JSON `notes`.
- Doses only when sources give them.

## 2026-11-29 later
- Figures redrawn: `tools/figure.js` (construction pencil → paper-filled limbs with weighted ink → teal cross-contour hatching and muscle line on the working segment). `tools/poses.js` only solves joints and props now.
- Sources hidden on pages (kept in JSON for Will); parenthetical attributions stripped from doses; disagreement notes not rendered.
- Logo: `public/brand/logo.png` (full), `logo-word.png` (BARCLAY line, header), `logo-mark.png` (gear crop). Source `~/Downloads/Barclay PT logo.png`.
- Site map in the header: Foot & ankle / Knee / Hip / Back / Neck & hands jump into the dive windows (`data-jump` → `jumpTo` in main.js); Issues / About anchor below the ride.
- Text never on the drawing: `riderScreenBox()` projects visible mesh vertices (skips arrowheads/shadow plane and near-plane-clipped verts); labels go in the free margin, concerns block beyond them; no gradient, paper text-shadow only.
- Instagram linked (header + About). Photos: awaiting Michael's call on originals-from-Will vs. web-size pulls for mockups.
- 2026-11-29: 15 Instagram exports in `public/photos/` (renamed by subject; 1600px max, q82) + `podium.mp4` (unused). About = portrait (`will-cap`, assumed to be Will) + text, team band (`team-nationals`), race strip ×6, places grid ×4. Treatment in `.photo` (saturate .78, paper multiply .32, asphalt grain soft-light .35). Source files stay in ~/Downloads as `igexport-*`.
- Menu: Treatment (hover: Foot & ankle / Knee / Hip / Back / Neck & hands) · Issues · About. Instagram link lives in About only.
- Will photos: `will-headshot.jpg` (portrait slot), `will-treating.jpg` + `treatment-hands.jpg` (cropped from the IG composites; the mechanic in those composites is NOT Will). `will-cap.jpg` unplaced.
- Project Echelon copy written from projectechelon.org press release (Elphingstone crit title 2026-06-19), Cyclingnews 2026 roster piece, Cycling Weekly/Hayes (Continental since 2023). 'Will has served as team PT' = Michael's statement, unverified online.
- Draw-on retimed: part windows 0.08→0.14 (trunk 0.16, bars 0.10); paper from e=0.78 (was 0.68), ink hull trails paper by 0.09 (must, or it reads as a black band); loose strokes span e*1.35. Back dive moved to [0.8, 0.875].
- Dive placement avoids stage cards (label column slides off, concerns block scans for a free spot); `body.diving` fades the stage card to .18 while any dive is on.
- 2026-11-29 (late): stage copy cards removed; the dive's issues box sits in that slot (bottom-left, `.concerns`, width narrows to stay off the drawing); muscles stay as dynamic labels. Git initialised (first commit). `public/hdri` moved to `unused/` (21 MB, unused).
- PUBLISHED 2026-11-29 by Michael (repo prescientminds/barclay-pt, Pages from gh-pages). Command used: GitHub Pages via `gh repo create prescientminds/barclay-pt --public --source=. --remote=origin --push && npx gh-pages -d dist && gh api -X POST repos/prescientminds/barclay-pt/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'` → https://prescientminds.github.io/barclay-pt/ . Rebuild+redeploy later = `npm run build && npx gh-pages -d dist`.
- LIVE: https://prescientminds.github.io/barclay-pt/ (verified: index, issue pages, photos, fonts, terrain all 200; rider renders; only 404 is the root favicon). Redeploy = `npm run build && npx gh-pages -d dist`; source = `git push`.
- 2026-11-30: favicon set from the gear mark (`public/brand/favicon-32/64.png`, `apple-touch-icon.png`, `icon-512.png`), linked on index and issue pages; live. Labels verified clear of the issues box on the live hip dive.

## 2026-12-07 — stops replace the anatomy dives
Michael's call: the ride no longer focuses on body parts. Three stops in the box slot (`src/stops.js`): About Barclay Physical Therapy, Common issues (the eight pages), Optimize performance with the Book button. Photos arrive in five sets of two or three (`PHOTO_SETS` in the same file), laid out square on a one- or two-column grid flush to the box's inset, sliding in from their side and holding still until they leave; a set re-lays itself out only if its column has become too narrow or the drawing has moved onto it. Nothing rests on the drawing: `placeOverlay()` in `src/main.js` reads `riderScreenBox()` each frame; the box picks its side while fading in and holds it, yielding only if that side stops fitting while the other does. Nav is now About · Issues · Book, jumping to the stops. Muscle labels, lead lines, the anatomy panel and `src/areas.js` are gone. Stop copy is draft for Will to approve.

## Open
- About copy: Will's answers (`QUESTIONS-FOR-WILL.md`) for Who / What he does / Other clients; confirm he served as Project Echelon Racing's PT; confirm the headshot choice.
- Book link: `.cta` points to `#`; needs a booking URL or email.
- Mobile pass (sitemap hidden under 900px; no touch nav to the dives yet).
- Pose sequences: hand-tune any Michael flags on /pose-sheet.html.
