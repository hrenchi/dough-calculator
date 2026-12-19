# Kalkulator tijesta · Dough calculator

Pizza, kruh, focaccia i brioš peciva: reci koliko, označi brašna koja imaš i kad želiš jesti – mješavina, voda, dizanje i kvasac se izračunaju, a koraci se slože s vremenom i timerom na svakom čekanju.

Pizza, bread, focaccia and brioche rolls: say how much, tick the flours you have and when you want to eat – the mix, the water, the rise and the yeast are worked out, and the steps are laid out with their times and a timer on each wait.

- **Korak po korak** (za početnike): vrsta tijesta → kakvo tijesto želiš → koliko ili posuda → brašna koja imaš → kada → recept; **Napredno** je cijeli kalkulator – oba mijenjaju isti recept · Step by step (for beginners): kind → what it should be like → how much or the pan → your flours → when → the recipe; Advanced is the whole calculator – both change the same recipe
- **Bez dizanja:** tjestenina (s jajima, od semole, heljdina), prhko tijesto (slatko i slano) i vučeno tijesto (štrudla i štrukli) – po broju osoba, kalupu ili tepsiji, s brašnima koja odgovaraju baš tom tijestu, postupkom i timerima · No rising: pasta (egg, semola, buckwheat), shortcrust (sweet and savoury) and stretched dough (strudel and štrukli) – by people, tin or tray, with the flours that suit that dough, the method and timers
- Tri kartice: **Recept** (koliko, brašna, kada), **Vaganje** (količine), **Pečenje** (koraci s vremenom, timerom i kvačicama) · Three tabs: Recipe (how much, flours, when), Weigh (the amounts), Bake (the steps with times, timers and ticks)
- „Gotovo u…” s hladnjakom ili bez – dizanje se izračuna samo · "Ready at…", with the fridge or without – the rise is worked out for you
- Označena brašna biraju mješavinu (18 vrsta, s vodičem kroz brašna); promijeni je prema cilju („Kakvo tijesto želiš?”) ili ručno („Udjeli ručno”) · The flours you tick pick the mix (18 kinds, with a flour guide); change it by goal ("What should it be like?") or by hand ("Shares by hand")
- „Prilagodi tijesto” (zatvoreno dok ne zatreba): voda, sol, ulje, med, sjemenke, autoliza, dizanje ručno – s rasponom i objašnjenjem za svaki · "Adjust the dough" (closed until wanted): each amount with its range and a note
- Kvasac ili kiselo tijesto (starter): brašno i voda startera ulaze u recept, dizanje je duže · Yeast or a sourdough starter: its flour and water count in the recipe, the rise is longer
- Pizza po broju ili iz brašna koje imaš; pećnica s ventilatorom ili bez i njezina najviša temperatura · Pizza by the number or from the flour you have; a fan oven or not, and how hot it goes
- Kartica Pečenje: zaslon ostaje upaljen, kvačice za jedno pečenje, dnevnik s ocjenom i bilješkom · Bake tab: the screen stays on, ticks for one bake, a diary with a rating and a note
- Brašno iz posude koju imaš: lonac od lijevanog željeza (L) ili kalup (cm) za kruh, lim ili okrugli kalup i debljina za focacciju · The flour from the pan you have: a cast-iron pot (L) or a loaf tin (cm) for bread, a tray or a round tin and the thickness for focaccia
- Kruh u loncu od lijevanog željeza, kalupu ili na limu; **Moji recepti** – postavke spremljene pod imenom · Bread in a cast-iron pot, a loaf tin or on a tray; My recipes – settings saved under a name
- Podijeli recept: kopiraj, pošalji ili ispiši (vaganje i postupak) · Share the recipe: copy, send or print (weighing and method)
- Kratki obilazak za svaki način (korak po korak i napredno) pri prvom otvaranju, ponovo na „?” u zaglavlju · A short tour for each way (step by step and advanced) the first time, again from the "?" in the header
- Hrvatski i engleski; boje prate svijetlu ili tamnu temu uređaja · Croatian and English; the colours follow the device's light or dark setting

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

`tests/run.cjs` serves the folder, checks the numbers (dough, yeast, flours, autolyse, recipe check, the rise plan, brioche, seeds) and the page in headless Chromium: typing, kinds, tabs, flours, "ready at", copy and print, timers, colours and language, saved recipes, no horizontal scroll, offline and a slow network, and that no request leaves the app. CI runs the same on every push and PR.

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
