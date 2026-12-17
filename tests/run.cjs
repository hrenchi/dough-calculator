// Tests: the calculator's numbers and the page in a headless browser.
// Run: node tests/run.cjs  (needs Playwright; serves this folder on a free port)
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let slowMs = 0; // the slow-network test makes the server this slow
const server = http.createServer(async (req, res) => {
  if (slowMs) await new Promise((ok) => setTimeout(ok, slowMs));
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u.endsWith('/') ? u + 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

// the numbers (dough, yeast, flours, checks)
async function numbers(dg) {
    var base = { by: 'balls', balls: 4, ball: 250, flour: 0, hyd: 65, salt: 2.8, oil: 2, honey: 0, mani: 15, room: 4, cold: true, coldH: 24, temp: 22 };
    var nP = dg.doughNumbers('pizza', base);
    if (Math.round(nP.total) !== 1000 || Math.abs(nP.water - nP.flour * 0.65) > 0.01) return 'pizza 4 × 250 g: ' + JSON.stringify(nP);
    if (Math.abs(nP.fresh - nP.dry * 3) > 0.001) return 'svježi kvasac = 3 × suhi';
    var quick = dg.yeastPct({ room: 2, temp: 24, cold: false, coldH: 0 }), slow = dg.yeastPct({ room: 2, temp: 24, cold: true, coldH: 48 });
    if (!(quick > 0.8 && quick < 1) || !(slow < quick / 3)) return 'kvasac iz vremena: ' + quick + ' / ' + slow;
    if (dg.dur(90) !== '1 h 30 min' || dg.dur(1500) !== '1 dan 1 h') return 'dur(): ' + dg.dur(90) + ' / ' + dg.dur(1500);
    var sb = JSON.stringify(dg.suggestBlend('pizza', ['tip00', 'manitoba'])) + JSON.stringify(dg.suggestBlend('bread', ['t550', 'whole'])) + JSON.stringify(dg.suggestBlend('bread', ['t550']));
    if (sb !== '[{"id":"tip00","pct":100}][{"id":"t550","pct":85},{"id":"whole","pct":15}][{"id":"t550","pct":100}]') return 'suggestBlend: ' + sb;
    // a long cold rise needs a stronger mix: some Manitoba; a wet focaccia needs flour that holds the water
    var p72 = dg.suggestBlend('pizza', ['tip00', 'manitoba'], { hyd: 65, room: 4, temp: 22, cold: true, coldH: 72, blend: [{ id: 'tip00', pct: 100 }] });
    var m72 = (p72.find(function (b) { return b.id === 'manitoba'; }) || { pct: 0 }).pct;
    if (m72 < 20 || m72 > 40) return 'pizza 72 h: ' + JSON.stringify(p72);
    var fo = dg.suggestBlend('focaccia', ['tip00', 'manitoba'], { hyd: 80, room: 3, temp: 23, cold: false, coldH: 0, blend: [{ id: 'tip00', pct: 50 }, { id: 'manitoba', pct: 50 }] });
    if (dg.blendInfo(fo).max < 80) return 'focaccia 80 % – brašno ne drži vodu: ' + JSON.stringify(fo);
    if (JSON.stringify(dg.suggestBlend('pizza', ['rye', 'tip00'])) !== '[{"id":"tip00","pct":100}]') return 'raž u pizzi';
    if (dg.blendInfo([{ id: 'tip00', pct: 50 }, { id: 'whole', pct: 50 }]).abs !== 5) return 'blendInfo: integralno upija više vode';
    // autolyse: by itself for lots of wholemeal or a wet dough, not for a cold pizza, by hand when set
    var bs = { hyd: 70, room: 2.5, temp: 23, cold: false, coldH: 0 };
    var al = function (kind, extra) { var o = {}; for (var k in bs) o[k] = bs[k]; for (var e in extra) o[e] = extra[e]; return dg.autolyse(kind, o); };
    if (!al('bread', { blend: [{ id: 't550', pct: 60 }, { id: 'whole', pct: 40 }] }).on) return 'autoliza za 40 % integralnog';
    if (!al('bread', { hyd: 78, blend: [{ id: 't550', pct: 100 }] }).on) return 'autoliza za 78 % vode';
    if (al('bread', { blend: [{ id: 't550', pct: 100 }] }).on) return 'autoliza bez potrebe';
    if (al('pizza', { hyd: 76, cold: true, coldH: 24, blend: [{ id: 'tip00', pct: 100 }] }).on) return 'autoliza za hladnu pizzu';
    if (!al('pizza', { auto: true, blend: [{ id: 'tip00', pct: 100 }] }).on) return 'ručno uključena autoliza';
    var st = dg.doughSteps('bread', Object.assign({}, bs, { hyd: 78, blend: [{ id: 't550', pct: 100 }] }));
    if (st[0][0] !== 'auto' || st[0][2] !== 30 || st[1][0] !== 'mix') return 'tijek s autolizom: ' + JSON.stringify(st.slice(0, 2));
    // the check: the defaults are good; an amount out of its range or flours that can't hold the water say so
    var dflt = { by: 'flour', flour: 400, hyd: 72, salt: 2, oil: 0, honey: 1, seeds: 0, room: 2.5, cold: false, coldH: 12, temp: 23, blend: [{ id: 'tip00', pct: 40 }, { id: 'manitoba', pct: 60 }] };
    if (dg.checkRecipe('bread', dflt).length) return 'zadani kruh ima upozorenja: ' + JSON.stringify(dg.checkRecipe('bread', dflt));
    var salty = dg.checkRecipe('bread', Object.assign({}, dflt, { salt: 3 }));
    if (salty.length !== 1 || salty[0].key !== 'salt' || !/1,8–2,2 %/.test(salty[0].text)) return 'previše soli: ' + JSON.stringify(salty);
    if (dg.outOf('focaccia', 'oil', 0) !== -1 || dg.outOf('pizza', 'hyd', 65) !== 0) return 'outOf()';
    var wet = dg.checkRecipe('bread', Object.assign({}, dflt, { hyd: 76, blend: [{ id: 't400', pct: 100 }] }));
    if (!wet.some(function (x) { return x.lvl === 'bad' && x.where === 'flour'; })) return 'T-400 sa 76 % vode bez upozorenja: ' + JSON.stringify(wet);
    // goals: soft and airy bread takes white flour and more water, hearty takes wholemeal and fibre
    var three = ['t550', 'whole', 'manitoba'];
    var gAiry = dg.GOALS.bread.find(function (g) { return g.id === 'airy'; }), gHeart = dg.GOALS.bread.find(function (g) { return g.id === 'hearty'; });
    var bA = dg.suggestBlend('bread', three, null, gAiry), bH = dg.suggestBlend('bread', three, null, gHeart);
    var wh = function (bl) { return bl.filter(function (b) { return b.id === 'whole'; }).reduce(function (x, b) { return x + b.pct; }, 0); };
    if (wh(bA) > 5 || !bA.some(function (b) { return b.id === 'manitoba'; })) return 'mekan i prozračan: ' + JSON.stringify(bA);
    if (wh(bH) < 40 || dg.blendInfo(bH).fib <= dg.blendInfo(bA).fib) return 'čvrst i hranjiv: ' + JSON.stringify(bH);
    if (dg.goalHyd('bread', gAiry, bA) < 72 || dg.goalHyd('bread', gAiry, bA) > 78) return 'voda za prozračan kruh: ' + dg.goalHyd('bread', gAiry, bA);
    if (!(dg.FL.whole.fib > dg.FL.tip00.fib && dg.FL.manitoba.prot > dg.FL.t400.prot)) return 'hranjive vrijednosti brašna';
    // brioche rolls: milk, eggs, butter and sugar in the weight; sugar and butter need more yeast; the defaults pass the check
    var bri = { by: 'balls', balls: 12, ball: 60, flour: 0, hyd: 40, salt: 1.8, oil: 0, honey: 12, eggs: 25, butter: 25, seeds: 0, room: 3, cold: true, coldH: 12, temp: 23, blend: [{ id: 'tip00', pct: 50 }, { id: 'manitoba', pct: 50 }] };
    var nB = dg.doughNumbers('brioche', bri);
    if (Math.round(nB.total) !== 720 || Math.abs(nB.eggs - nB.butter) > 0.01 || Math.abs(nB.eggs - nB.flour * 0.25) > 0.01 || Math.abs(nB.water - nB.flour * 0.4) > 0.01) return 'brioš 12 × 60 g: ' + JSON.stringify(nB);
    if (!(dg.yeastPct(bri) > dg.yeastPct(Object.assign({}, bri, { honey: 0, butter: 0 })) * 1.8)) return 'šećer i maslac trebaju više kvasca';
    if (dg.checkRecipe('brioche', bri).length) return 'zadani brioš ima upozorenja: ' + JSON.stringify(dg.checkRecipe('brioche', bri));
    if (dg.autolyse('brioche', Object.assign({}, bri, { hyd: 80 })).need) return 'brioš ne treba autolizu';
    var bSteps = dg.doughSteps('brioche', bri).map(function (x) { return x[0]; }).join();
    if (bSteps !== 'mix,bulk,cold,shape,proof,bake,cool') return 'koraci brioša: ' + bSteps;
    var buttery = dg.checkRecipe('brioche', Object.assign({}, bri, { butter: 60 }));
    if (!buttery.some(function (x) { return x.key === 'butter' && /Maslac 60 %/.test(x.text); })) return 'previše maslaca: ' + JSON.stringify(buttery);
    // seeds: soaked in as much water, both in the dough's weight; corn flour has no gluten (W 0)
    var nS = dg.doughNumbers('bread', Object.assign({}, bs, { by: 'flour', flour: 500, salt: 2, oil: 0, honey: 0, seeds: 10, blend: [{ id: 't550', pct: 100 }] }));
    var n0 = dg.doughNumbers('bread', Object.assign({}, bs, { by: 'flour', flour: 500, salt: 2, oil: 0, honey: 0, seeds: 0, blend: [{ id: 't550', pct: 100 }] }));
    if (Math.round(nS.seeds) !== 50 || Math.round(nS.soak) !== 50 || Math.round(nS.total - n0.total) !== 100) return 'sjemenke: ' + JSON.stringify(nS);
    if (!dg.FL.corn || dg.FL.corn.w !== 0 || !/400/.test(dg.FL.t400.name())) return 'kukuruzno / T-400 u popisu brašna';
    if (dg.blendScore('bread', Object.assign({}, bs, { blend: [{ id: 't550', pct: 100 }] }), [{ id: 'corn', pct: 100 }]) !== Infinity) return 'samo kukuruzno za kruh ne smije proći';
  return true;
}

let failed = 0; let passed = 0;
async function check(name, fn) {
  let r;
  try { r = await fn(); } catch (e) { r = 'error: ' + (e && e.stack || e); }
  if (r === true) { passed += 1; console.log('  ✓ ' + name); } else { failed += 1; console.log('  ✗ ' + name + ' – ' + r); }
}

(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'hr-HR' });
  const page = await ctx.newPage();
  const errors = []; const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) outside.push(r.url()); });
  await page.goto(base + '?nosw');
  await page.waitForSelector('.dg-hero');

  await check('brojevi: tijesto, kvasac, brašna, autoliza, provjera, brioš, sjemenke', () => page.evaluate(`(async () => { const dg = await import('./js/dough.js'); return (${numbers.toString()})(dg); })()`));

  await check('stranica: zadana pizza 4 × 250 g, 6 koraka tijeka', () => page.evaluate(() => {
    const hero = document.querySelector('.dg-hero').textContent;
    if (!/1\.000 g/.test(hero) || !/4 × 250 g/.test(hero)) return 'hero: ' + hero;
    const n = document.querySelectorAll('.dg-flow .dg-fs').length;
    return n === 6 || 'koraka: ' + n;
  }));

  await check('upis težine loptice: 280 g → 1.120 g, zapamćeno', async () => {
    await page.fill('.dg-gin', '280'); await page.press('.dg-gin', 'Tab'); await page.waitForTimeout(300);
    const hero = await page.textContent('.dg-hero');
    if (!/1\.120 g/.test(hero)) return 'hero: ' + hero;
    const kept = await page.evaluate(() => localStorage.getItem('dc_dough') || '');
    return /"ball":280/.test(kept) || 'nije zapamćeno: ' + kept;
  });

  await check('vrste: kruh, focaccia, brioš (jaja i maslac)', async () => {
    for (const [i, re] of [[1, /Kruh|Bread/], [2, /Focaccia/], [3, /Brioš|Brioche/]]) {
      await page.click(`.dg-kinds button >> nth=${i}`); await page.waitForTimeout(250);
      const sel = await page.textContent('.dg-kinds [aria-checked="true"]');
      if (!re.test(sel || '')) return 'odabrano: ' + sel;
    }
    const weigh = await page.evaluate(() => [...document.querySelectorAll('.dg-ing > *')].filter((c) => !c.hidden).map((c) => c.textContent).join(' | '));
    if (!/Jaja/.test(weigh) || !/Maslac/.test(weigh)) return 'brioš vaga: ' + weigh;
    await page.click('.dg-kinds button >> nth=0'); await page.waitForTimeout(200);
    return true;
  });

  await check('kartice: Recept · Vaganje · Pečenje, otvorena se pamti', async () => {
    const shown = () => page.evaluate(() => [...document.querySelectorAll('.dg-body > [data-tab]')].filter((e) => e.offsetParent).map((e) => e.dataset.tab));
    const a = await shown();
    if (!a.length || a.some((t) => t !== 'recipe')) return 'recept: ' + a;
    await page.click('.dg-tab[data-to="bake"]'); await page.waitForTimeout(150);
    const b = await shown();
    if (!b.length || b.some((t) => t !== 'bake')) return 'pečenje: ' + b;
    if (!/1\.120 g/.test(await page.textContent('.dg-hero'))) return 'iznos ne stoji iznad kartica';
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-next[data-tab="recipe"]'); await page.waitForTimeout(150);
    const sel = await page.getAttribute('.dg-tab[aria-selected="true"]', 'data-to');
    const kept = await page.evaluate(() => localStorage.getItem('dc_tab'));
    return (sel === 'weigh' && kept === '"weigh"') || `odabrano ${sel}, zapamćeno ${kept}`;
  });

  await check('kartice: strelice na tipkovnici, ploča zna svoju karticu', async () => {
    await page.focus('.dg-tab[aria-selected="true"]');
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
    const sel = await page.getAttribute('.dg-tab[aria-selected="true"]', 'data-to');
    const focused = await page.evaluate(() => document.activeElement?.dataset.to);
    const panel = await page.getAttribute('#dg-panel', 'aria-labelledby');
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100);
    return (sel === 'bake' && focused === 'bake' && panel === 'dg-tab-bake') || `odabrano ${sel}, fokus ${focused}, ploča ${panel}`;
  });

  await check('ispis: vrsta, iznos, vaganje i postupak vidljivi; bez klizača', async () => {
    await page.emulateMedia({ media: 'print' });
    try {
      return await page.evaluate(() => {
        const vis = (el) => el && getComputedStyle(el).display !== 'none' && Number(getComputedStyle(el).opacity) > 0.99;
        if (!vis(document.querySelector('.dg-kind[aria-checked="true"]'))) return 'vrsta se ne ispisuje';
        const cells = [...document.querySelectorAll('.dg-weighcard .dg-ing')].filter((c) => !c.hidden);
        if (!cells.length || !cells.every(vis)) return 'vaganje prazno ili prozirno';
        // the amounts printed are the ones in the method (not a number caught halfway)
        const flour = cells[0].querySelector('strong').textContent.trim();
        if (!document.querySelector('.dg-methodcard').textContent.includes(flour)) return `vaganje ${flour} ≠ postupak`;
        if (!vis(document.querySelector('.dg-methodcard')) || !vis(document.querySelector('.dg-msec'))) return 'postupak se ne ispisuje';
        const sliders = [...document.querySelectorAll('.dg-range')].filter((r) => r.offsetParent);
        return !sliders.length || `${sliders.length} klizača u ispisu`;
      });
    } finally { await page.emulateMedia({ media: 'screen' }); }
  });

  await check('kruh u kalupu ili na limu: koraci, pećnica i granica veličine', async () => {
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-kinds button >> nth=1'); await page.waitForTimeout(200);
    await page.click('.dg-pan [data-pan="tin"]'); await page.waitForTimeout(200);
    const flow = await page.textContent('.dg-flow');
    if (!/U kalupu/.test(flow) || !/Pečenje u kalupu/.test(flow)) return 'tijek: ' + flow.slice(0, 200);
    const method = await page.textContent('.dg-methodcard');
    if (!/kalup/.test(method) || /lijevani lonac/.test(method)) return 'postupak još spominje lonac';
    const hint = await page.textContent('.dg-qty');
    if (!/kalup za kruh/.test(hint)) return 'savjet: ' + hint;
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('dc_dough')).bread.pan);
    await page.click('.dg-pan [data-pan="pot"]'); await page.click('.dg-kinds button >> nth=0'); await page.waitForTimeout(200);
    return kept === 'tin' || 'nije zapamćeno: ' + kept;
  });

  await check('moji recepti: spremi, promijeni, učitaj natrag', async () => {
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-savedbtn'); await page.waitForSelector('.dg-svdlg');
    await page.fill('.dg-svname', 'Petak'); await page.click('.dg-svbtn'); await page.waitForTimeout(150);
    const rows = await page.$$eval('.dg-svrow strong', (x) => x.map((e) => e.textContent));
    await page.keyboard.press('Escape');
    if (rows.join() !== 'Petak') return 'popis: ' + rows;
    const before = await page.textContent('.dg-hero');
    await page.click('.dg-stepbtns button >> nth=1'); await page.waitForTimeout(600); // one pizza more
    if ((await page.textContent('.dg-hero')) === before) return 'promjena se ne vidi';
    await page.click('.dg-savedbtn'); await page.click('.dg-svload'); await page.waitForTimeout(600);
    const after = await page.textContent('.dg-hero');
    const btn = await page.textContent('.dg-savedbtn');
    return (after === before && /\(1\)/.test(btn)) || `nakon učitavanja: ${after} (prije ${before}), gumb ${btn}`;
  });

  await check('provjera recepta: zadano je dobro', async () => {
    const t = await page.textContent('.dg-checkcard');
    return /Recept je dobar/.test(t) || t;
  });

  await check('kopiraj recept: naslov, sastojci, postupak', async () => {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base.replace(/\/$/, '') });
    await page.click('.dg-tab[data-to="weigh"]');
    await page.click('.dg-acts .is-primary'); await page.waitForTimeout(300);
    const txt = await page.evaluate(() => navigator.clipboard.readText());
    if (!/Tijesto za pizzu \(4 × 280 g/.test(txt) || !/Sastojci:/.test(txt) || !/• \d+ g brašna Tip 00/.test(txt) || !/Postupak:/.test(txt) || !/Pećnica: .*275 °C/.test(txt)) return txt.slice(0, 400);
    return true;
  });

  await check('timer iz tijeka: dodan, gumb u zaglavlju odbrojava', async () => {
    await page.click('.dg-tab[data-to="bake"]'); await page.waitForTimeout(150);
    const btn = await page.$('.dg-flow .dg-fs button, .dg-flow button.dg-tbtn');
    if (!btn) return 'nema gumba timera u tijeku';
    await btn.click(); await page.waitForTimeout(1300);
    await page.keyboard.press('Escape');
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('dc_timers') || '[]').length);
    if (kept < 1) return 'timer nije spremljen';
    const lbl = await page.textContent('.dc-tmlabel');
    return /\d+:\d\d/.test(lbl) || 'zaglavlje: ' + lbl;
  });

  await check('tema i jezik: tamna ↔ svijetla, EN', async () => {
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    const btns = await page.$$('.dc-head .dc-hbtn');
    await btns[btns.length - 1].click();
    const th = await page.evaluate(() => document.documentElement.dataset.theme);
    if (th !== 'dark') return 'tema: ' + th;
    await btns[btns.length - 2].click(); await page.waitForSelector('.dg-hero');
    const h1 = await page.textContent('h1');
    return /Dough calculator/.test(h1) || 'h1: ' + h1;
  });

  await check('bez vodoravnog pomicanja na mobitelu', () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth || document.documentElement.scrollWidth));

  await check('offline: service worker sprema stranicu', async () => {
    const p2 = await ctx.newPage();
    await p2.goto(base); await p2.evaluate(() => navigator.serviceWorker.ready);
    await p2.reload(); await p2.waitForSelector('.dg-hero');
    await ctx.setOffline(true);
    try { await p2.reload(); await p2.waitForSelector('.dg-hero', { timeout: 5000 }); } finally { await ctx.setOffline(false); }
    await p2.close();
    return true;
  });

  await check('spora mreža: nakon 2,5 s spremljena kopija', async () => {
    const p2 = await ctx.newPage();
    await p2.goto(base); await p2.evaluate(() => navigator.serviceWorker.ready);
    await p2.reload(); await p2.waitForSelector('.dg-hero');
    slowMs = 8000;
    const t0 = Date.now();
    try { await p2.reload({ timeout: 15000 }); await p2.waitForSelector('.dg-hero', { timeout: 15000 }); } finally { slowMs = 0; }
    const took = Date.now() - t0;
    await p2.close();
    return took < 5000 || `otvaranje je trajalo ${took} ms`;
  });

  await check('bez grešaka i bez zahtjeva prema vani', () => (errors.length || outside.length ? JSON.stringify({ errors, outside }) : true));

  await browser.close(); server.close();
  console.log(failed ? `${failed} pao, ${passed} prošlo` : `Sve prošlo (${passed})`);
  process.exit(failed ? 1 : 0);
})();
