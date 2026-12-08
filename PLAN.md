# Barclay PT site — plan and history

The current architecture and working rules are in `CLAUDE.md`. Open work and priorities are tracked outside the repo. This file keeps the record of how the site got here and the reference material that is still true.

## Current shape (2026-12-07)
- One scrolling ride: the rider draws on (lines first, then paper), assembles, rides through Spin / Roll / Climb / Summit and rolls away.
- Three stops ride alongside in the box slot (`src/stops.js`): About Barclay Physical Therapy → Common issues (the eight pages) → Optimize performance with the Book button. Nav = About · Issues · Book, each jumping to its stop.
- Five photo sets of two or three, square, still, in the column across from the box.
- Below the ride: the issues list and the About section (headshot, placeholders for Will, Instagram, Project Echelon Racing copy, race and place photos).
- Eight issue pages generated from JSON with drawn step strips.

## The eight (survey of 17 sources, 2026-11-29, in frequency order)
1. Anterior knee pain (patellofemoral) — `anterior-knee-pain`
2. Low back pain — `low-back-pain`
3. Neck pain, with shoulder — `neck-pain`
4. Hand numbness (ulnar and median nerve) — `hand-numbness`
5. Lateral knee pain (IT band) — `it-band-pain`
6. Saddle-region problems (sores, perineal numbness) — `saddle-region`
7. Foot numbness and hot foot, with Achilles as a note — `foot-numbness`
8. Hip pain (flexor tightness, glutes and piriformis, impingement) — `hip-pain`

Achilles and calf, shoulder and plantar fasciitis fold into 7, 3 and 7. Source mix: 8 clinic, 5 academic, 4 commercial media (physio-authored), 0 vendor.

## Provenance
- Logo source: `~/Downloads/Barclay PT logo.png` → `public/brand/` crops; favicons cut from the gear mark.
- Photos: Instagram exports (`~/Downloads/igexport-*`) → `public/photos/`, renamed by subject, 1600px max, q82, white padding trimmed. `will-treating` and `treatment-hands` were cropped from composites; the mechanic in those composites is not Will. `silver-city-mural.jpg` and `podium.mp4` are unplaced.
- Project Echelon Racing copy: projectechelon.org press release (Elphingstone crit title, 2026-06-19), Cyclingnews 2026 roster piece, Cycling Weekly/Hayes (Continental since 2023). "Will has served as team PT" is Michael's statement, unverified online.
- Publish: Michael ran `gh repo create prescientminds/barclay-pt --public --source=. --remote=origin --push && npx gh-pages -d dist && gh api -X POST repos/prescientminds/barclay-pt/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'` on 2026-11-29.

## History
- 2026-11-29 — Concerns text beside the drawing. Research agents → `content/research/`. Content bank, 8 JSON files. Pose renderer and library, drawn figures (`tools/figure.js`). Issue pages generated and linked. Logo, favicon-less first cut, site map with a Treatment dropdown into five body-part dives. Instagram photos placed in About. Draw-on retimed so lines come first. Stage copy cards removed; the dive's issues box took that slot. Git initialised and published to GitHub Pages.
- 2026-11-30 — Favicon set. Labels verified clear of the box.
- 2026-12-07 — Camera lean-in removed. Then the body-part dives themselves retired: muscle labels, lead lines, anatomy panel and `src/areas.js` gone; three content stops and photo sets replace them. Photos reworked from tilted drifting cards to square still sets after Michael saw them rocking.

## Retired (so old notes do not mislead)
- Five anatomy dives (ankle, knee, hip, back, shoulder) with camera lean-in, muscle draw-on and dynamic labels. The anatomy strokes still exist in `rider.js` but nothing drives them.
- The Treatment dropdown in the header.
- Floating tilted photos that drifted with scroll.
- Stage copy cards (Spin / Roll / Climb / Summit text).
