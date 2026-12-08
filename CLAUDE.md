# Barclay Physical Therapy — codebase guide

Scroll-driven site for Will Barclay's cycling-specific physical therapy practice. One page: a line-drawn rider assembles and rides through four painted landscapes as you scroll, three content stops ride alongside, and eight generated issue pages sit behind it. Vanilla Three.js + GSAP ScrollTrigger, built with Vite. No framework, no backend.

Work state and priorities live outside the repo (Michael's memory file). `PLAN.md` is history. `QUESTIONS-FOR-WILL.md` is the list of things only Will can answer.

## Commands

```
npm run dev                      # http://localhost:5179/ (port is fixed in vite.config.js)
node tools/build-pages.js        # content/issues/*.json → issues/*.html + issues/index.html
node tools/pose-sheet.js         # content/poses-library.json → public/pose-sheet.html (contact sheet of every pose sequence)
npm run build                    # dist/, with every issues/*.html as an extra Vite input
npx gh-pages -d dist             # publish dist/ to the gh-pages branch → https://prescientminds.github.io/barclay-pt/
```

Source goes to `main` with a plain `git push`. The live site only changes on `gh-pages -d dist`, so rebuild and republish after every change you want seen.

## Map

**The ride** (`index.html`, `src/`)
- `main.js` — scene, camera paths, scroll bindings, HUD, the overlay (`placeOverlay`) and `riderScreenBox()`. Scroll over `main` drives `state.build` 0..1; the four stage sections drive `state.progress` 0..3.
- `rider.js` — the drawn rider and bike. `applyReveal` is the draw-on: construction strokes by `userData.step`, then brush contours, then paper fill, then the ink hull. `anatomy.js` supplies limb specs and geometry. The anatomy strokes and `anchors` are still built but nothing drives them since the body-part dives were retired.
- `stops.js` — content for the overlay: `STOPS` (three boxes with scroll windows) and `PHOTO_SETS` (five sets of two or three photos with windows).
- `stages.js` — the four landscapes (inks, sun, gearing, place names). `terrain.js`, `sky.js`, `flowers.js`, `noise.js`, `post.js` — poster terrain, sky dome, roadside flowers, noise, paper post-process.
- `style.css` — site styles. `pages.css` — issue-page styles (fonts resolved via `../fonts/`).

**Issue pages** (`content/`, `tools/`, `issues/`)
- `content/research/*.md` — the survey behind the eight issues (agent output, with source types).
- `content/issues/<slug>.json` — one file per issue: summary, structures, signs, causes, five exercises (`poses` key into the library, steps, dose), `fit` lists, sources. Sources stay in the JSON and are never rendered.
- `content/poses-library.json` — 59 pose sequences; each frame is `{base, over, emph, props, arrow, caption}` or a `{bike: …}` frame.
- `tools/poses.js` solves joints, props and the step strip; `tools/figure.js` draws the figure (construction pencil, paper-filled limbs, weighted ink, teal hatching); `tools/build-pages.js` writes the HTML; `tools/pose-sheet.js` writes the contact sheet.
- `issues/*.html` are generated. Edit the JSON or the tools, then regenerate. They are committed because Vite reads them as inputs.

**Assets** (`public/`)
- `photos/` — Instagram exports, renamed by subject, 1600px max. `brand/` — logo crops and favicons. `fonts/` — Fraunces and Switzer. `tex/` — paper and ground textures. `terrain/` — heightfields.
- `unused/` (gitignored) holds the HDRI set that is no longer loaded.

## Rules that are not obvious from the code

- **Nothing rests on the drawing.** Every overlay element is placed against `riderScreenBox()`, which projects the rider's visible mesh vertices to screen each frame (it skips meshes of eight vertices or fewer, the head helper and vertices behind the near plane; a Box3 overshoots the silhouette when a limb is near the camera). Verify placement in a browser sweep across the whole scroll range, not by eye at one point.
- **Lines before paper.** The draw-on must show construction lines first and the white fill late. `applyReveal` gates paper at 0.78 of a part's window and the ink hull trails the paper by 0.09. If the hull leads the paper the limb reads as a black band. Default part window is 0.14 (trunk 0.16, bars 0.10).
- **The camera never leans in.** The dives that zoomed to a joint were removed on request. Keep the camera on its ride path.
- **The box** (`.concerns`) sits bottom-left and narrows to stay off the drawing. When the bike fills the left of the frame it takes the right slot, and if still crowded slides toward the screen edge rather than narrowing past 290px. It chooses a side while fading in (tracked with a sticky `rising` flag so a settled scroll does not re-pick) and holds it, yielding only if that side stops fitting while the other fits.
- **Photos are still and square.** No tilt, no drift. A set is laid out once as it fades in, on a one- or two-column grid flush to the box's inset, slides in from its side and holds. It re-lays itself out only when its column has become too narrow or the drawing has moved onto it. Two or three photos per set.
- **Copy.** Short and direct, no commentary, no eyebrows above headings, bullets rather than hyphens. Exercise steps are instructions in order; never replace a source's instruction with an invented one. Doses only where sources give them. Sources and disagreement notes are kept in the JSON and never shown on a page.
- **Will's words win.** About copy, the three stop boxes, the team line and anything clinical are drafts until Will confirms them. Bracketed text on the page is a placeholder on purpose.

## Gotchas

- The dev server and the build resolve `/tex/...` differently; `.photo::after` uses the texture as a relative `../tex/` path for that reason.
- The site is served from a subpath, so `base: './'` in Vite and relative hrefs everywhere. Favicon links are per page.
- GitHub Pages serves from the `gh-pages` branch, not `main`. A green push to `main` changes nothing live.
- `shots/` and `.playwright-mcp/` are gitignored scratch for screenshots.
