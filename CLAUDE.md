# Dough calculator – contributor notes

A standalone static web app: no build step, plain ES modules, an offline service worker.

- Bilingual UI: every user-visible string goes through `L(hr, en)` (Croatian first, then English). Keep both languages in step.
- Nothing leaves the device: no third-party requests, no analytics, no CDN. The CSP in `index.html` allows only 'self'.
- Storage keys start with `dc_` (localStorage).
- Keep the method text generic (stand mixer or by hand), with no brand names.
- Keep it simple: the Recipe tab asks how much, which flours and when; expert settings live under "Adjust the dough" and "Change the mix". The rise comes from the plan (`planRise`) unless set by hand.

## Every change
1. Bump `VERSION` in `js/app.js`, the `CACHE` name in `sw.js` and `version` in `package.json` / `package-lock.json` (same `major.minor.patch`; CI fails if they differ). A new file also goes into `FILES` in `sw.js` (the Pages build fails if one is not published).
2. Syntax: `for f in js/*.js sw.js; do node --input-type=module --check < $f; done`
3. Tests: `node tests/run.cjs` → must end "Sve prošlo (N)". CI runs the same.
