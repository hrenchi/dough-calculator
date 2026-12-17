# Kalkulator tijesta · Dough calculator

Pizza, kruh, focaccia i brioš peciva iz nekoliko klizača – brašna koja imaš, hidratacija, sol, ulje, med, temperatura prostorije i sati dizanja. Kvasac se računa iz vremena i temperature, temperatura vode iz prostorije, a koraci se slažu u tijek (kreni sad ili „gotovo u…”) s timerom na svakom čekanju.

Pizza, bread, focaccia and brioche rolls from a few sliders – the flours you have, hydration, salt, oil, honey, the room's temperature and the hours of rising. The yeast is worked out from the time and temperature, the water's temperature from the room, and the steps are laid out as a timeline (start now, or ready at a time) with a timer on each wait.

- Mješavina brašna prema cilju (mekano i prozračno, hrskavo, hranjivo…), tablica brašna s proteinima, vlaknima i pepelom · Flour mix by goal, a flour table with protein, fibre and ash
- Raspon za svaki sastojak, kratko objašnjenje ispod klizača, „Provjera recepta” · A range per ingredient, a short note under each slider, a recipe check
- Autoliza kad treba, namakanje sjemenki, postupak koji se odkvačuje · Autolyse when it helps, soaked seeds, a method you tick off
- Tri kartice: **Recept** (podešavanje), **Vaganje** (količine i provjera), **Pečenje** (tijek i postupak) · Three tabs: Recipe, Weigh, Bake
- Kruh u lijevanom loncu, kalupu ili na limu; **Moji recepti** – postavke spremljene pod imenom · Bread in a pot, a loaf tin or on a tray; My recipes – settings saved under a name
- Kuhinjski timeri, kopiraj / podijeli / ispiši recept · Kitchen timers; copy, share or print the recipe
- Hrvatski i engleski, tamna i svijetla tema · Croatian and English, dark and light theme

**Privatnost · Privacy:** sve se računa u pregledniku; ništa se ne šalje nikamo, nema kolačića ni analitike. Postavke i timeri ostaju na uređaju (localStorage). CSP dopušta samo vlastite datoteke. · Everything runs in the browser; nothing is sent anywhere, no cookies, no analytics. Settings and timers stay on the device. The CSP allows only the app's own files.

## Pokretanje · Running

Čiste datoteke, bez build koraka · Plain files, no build step:

```
python3 -m http.server 8080
```

then open http://localhost:8080/. (Opened straight from the disk as `file://` the browser refuses the modules – serve it.)

## Hosting

Copy the folder (everything except `tests/`, `.github/`, `package.json`, `package-lock.json`) to any static host:

- **Home Assistant:** to `/config/www/dough/`, open `https://<your-ha>/local/dough/index.html`.
- **GitHub Pages:** the `pages` workflow publishes the app after the tests pass on `main`. Once: Settings → Pages → Source: **GitHub Actions**. (For a private repository Pages needs a paid GitHub plan.)
- Netlify, Cloudflare Pages, any web server.

It has to be served over **https** (or localhost) for the offline copy and "Add to home screen" to work.

## Na početni zaslon · Install

Otvori stranicu na mobitelu → izbornik preglednika → **Dodaj na početni zaslon** (iPhone: Podijeli → Dodaj na početni zaslon). Nakon prvog otvaranja radi i bez interneta.

Open the page on the phone → browser menu → **Add to Home screen** (iPhone: Share → Add to Home Screen). After the first visit it works offline.

## Testovi · Tests

```
npm install && npx playwright install chromium
npm test
```

`tests/run.cjs` serves the folder, checks the numbers (dough, yeast, flours, autolyse, recipe check, brioche, seeds) and the page in headless Chromium: typing, kinds, copy recipe, timers, theme and language, no horizontal scroll, offline, and that no request leaves the app. CI runs the same on every push and PR.

## Datoteke · Files

| | |
|---|---|
| `index.html` | the page, CSP |
| `js/app.js` | header (timers, language, theme), mounts the calculator, registers the service worker |
| `js/dough.js` | the calculator: numbers, flours, goals, checks, timeline, method |
| `js/timers.js` | kitchen timers (sound made in the browser, vibration) |
| `js/base.js` | small helpers: `L(hr, en)`, `h()`, icons, toasts, storage, copy |
| `styles.css` | the look |
| `sw.js` | offline copy (network first) |
| `manifest.webmanifest`, `icons/` | install as an app |

## Greške · Bugs

Nađeš grešku? Otvori [issue](../../issues/new/choose) → **Greška · Bug report**: što se dogodilo, koraci, verzija (dno stranice) i uređaj. Hrvatski ili engleski, bez osobnih podataka.

Found a bug? Open an [issue](../../issues/new/choose) → **Greška · Bug report**: what happened, the steps, the version (bottom of the page) and the device. Croatian or English, no personal data.

## Licenca · Licence

[MIT](LICENSE)
