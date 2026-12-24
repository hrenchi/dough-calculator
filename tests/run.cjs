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
  // the first-time tour would cover the page, and someone new starts step by step: the other checks start in the whole calculator, the tour seen
  const plainContext = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await plainContext(o); await c.addInitScript(() => { try { if (!localStorage.getItem('dc_tour')) localStorage.setItem('dc_tour', '1'); if (!localStorage.getItem('dc_tour_wz')) localStorage.setItem('dc_tour_wz', '1'); if (!localStorage.getItem('dc_mode')) localStorage.setItem('dc_mode', 'advanced'); } catch { /* none */ } }); return c; };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'hr-HR' });
  const page = await ctx.newPage();
  const errors = []; const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) outside.push(r.url()); });
  await page.goto(base + '?nosw');
  await page.waitForSelector('.dg-hero');

  await check('brojevi: tijesto, kvasac, brašna, autoliza, provjera, brioš, sjemenke', () => page.evaluate(`(async () => { const dg = await import('./js/dough.js'); return (${numbers.toString()})(dg); })()`));

  await check('stranica: zadana pizza 4 × 250 g, priprema + 5 koraka + gotovo', () => page.evaluate(() => {
    const hero = document.querySelector('.dg-hero').textContent;
    if (!/1\.000 g/.test(hero) || !/4 × 250 g/.test(hero)) return 'hero: ' + hero;
    const n = document.querySelectorAll('.dg-methodcard .dg-msec:not(.dg-mend)').length;
    const end = document.querySelector('.dg-methodcard .dg-mend')?.textContent || '';
    return (n === 6 && /Dobar tek!/.test(end)) || `koraka: ${n}, kraj: ${end}`;
  }));

  await check('plan dizanja: najbolje, kraće kad nema vremena, bez hladnjaka kad ne stane', () => page.evaluate(async () => {
    const dg = await import('./js/dough.js');
    const s = { by: 'balls', balls: 4, ball: 250, hyd: 65, salt: 2.8, oil: 2, honey: 0, seeds: 0, blend: [{ id: 'tip00', pct: 100 }], temp: 22, cold: true, coldH: 24, room: 4 };
    const fixed = dg.fixedMinutes('pizza', s);
    if (fixed !== 30) return 'pizza bez dizanja: ' + fixed;
    let r = dg.planRise('pizza', s, null, true);
    if (r.room !== 3 || !r.cold || r.coldH !== 24 || r.note) return 'sada, hladnjak: ' + JSON.stringify(r);
    r = dg.planRise('pizza', s, 48 * 60, true); // two days: still the best day in the fridge, the start is later
    if (r.coldH !== 24 || r.note) return '48 h: ' + JSON.stringify(r);
    // a start in the middle of the night moves to the evening before, with a little longer in the fridge
    var nNow = new Date(2026, 11, 18, 18, 15).getTime(), nReady = new Date(2026, 11, 19, 19, 0).getTime();
    var bs3 = dg.soundSettings('bread', {});
    var rN = dg.planRise('bread', bs3, (nReady - nNow) / 60000, true, nNow);
    var nTot = dg.doughSteps('bread', Object.assign({}, bs3, { room: rN.room, cold: true, coldH: rN.coldH })).reduce(function (a, x) { return a + x[2]; }, 0);
    var nStart = new Date(nReady - nTot * 60000);
    if (nStart.getDate() !== 18 || nStart.getHours() < 19 || nStart.getHours() > 22 || rN.coldH > 20) return 'noćni početak se nije pomaknuo na večer: ' + nStart + ' ' + JSON.stringify(rN);
    r = dg.planRise('pizza', s, 21 * 60, true); // 21 h: 17 h in the fridge
    if (r.coldH !== 17 || !r.cold) return '21 h: ' + JSON.stringify(r);
    r = dg.planRise('pizza', s, 10 * 60, true); // no room for the fridge: 6 h at room temperature
    if (r.cold || r.room !== 6 || r.note !== 'nofridge') return '10 h: ' + JSON.stringify(r);
    r = dg.planRise('pizza', s, 3.5 * 60, false); // 3 h of rising
    if (r.room !== 3 || r.note) return '3,5 h: ' + JSON.stringify(r);
    r = dg.planRise('pizza', s, 60, false); // too little time
    if (r.note !== 'short' || r.room !== 2 || r.earliest !== 150) return '1 h: ' + JSON.stringify(r);
    return true;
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
    const flow = await page.textContent('.dg-methodcard');
    if (!/Pečenje u kalupu/.test(flow)) return 'postupak: ' + flow.slice(0, 200);
    const method = await page.textContent('.dg-methodcard');
    if (!/kalup/.test(method) || /lijevanog željeza/.test(method)) return 'postupak još spominje lonac';
    const hint = await page.textContent('.dg-qty');
    if (!/Duljina kalupa/.test(hint) || !/Stane 500 g brašna/.test(hint)) return 'kalup: ' + hint;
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

  await check('napomene: zadani recept bez upozorenja, prilagodba zatvorena', async () => {
    await page.click('.dg-tab[data-to="recipe"]'); await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const warns = [...document.querySelectorAll('.dg-warn:not(.is-tip)')].filter((e) => e.offsetParent).map((e) => e.textContent);
      if (warns.length) return 'upozorenja: ' + warns.join(' | ');
      if (document.querySelector('.dg-moreout')) return 'sažetak javlja vrijednost izvan preporuke';
      const hyd = [...document.querySelectorAll('.dg-range')].find((x) => /Hidratacija/.test(x.getAttribute('aria-label')));
      if (hyd.offsetParent) return 'hidratacija se vidi, a prilagodba je zatvorena';
      return /voda 65 %/.test(document.querySelector('.dg-moresum').textContent) || 'sažetak: ' + document.querySelector('.dg-moresum').textContent;
    });
    if (r !== true) return r;
    await page.click('.dg-morebtn'); await page.waitForTimeout(100);
    const open = await page.evaluate(() => !![...document.querySelectorAll('.dg-range')].find((x) => /Hidratacija/.test(x.getAttribute('aria-label')))?.offsetParent && localStorage.getItem('dc_more') === 'true');
    await page.click('.dg-morebtn');
    return open || 'prilagodba se ne otvara ili se ne pamti';
  });

  await check('brašna: označena brašna biraju mješavinu, ručno se pamti', async () => {
    const mix = () => page.textContent('.dg-mixline');
    await page.click('.dg-hchip[aria-pressed="true"] >> text=Manitoba'); await page.waitForTimeout(150);
    if (!/Tip 00 100 %/.test(await mix())) return 'samo Tip 00: ' + await mix();
    await page.click('.dg-allfl'); await page.click('.dg-hchip >> text=Manitoba'); await page.waitForTimeout(150);
    const back = await mix();
    const ticked = await page.evaluate(() => [...document.querySelectorAll('.dg-hchip[aria-pressed="true"]')].map((b) => b.textContent).join());
    if (!/Manitoba/.test(ticked) || !/odabrana/.test(back)) return `natrag s Manitobom: ${ticked} / ${back}`;
    await page.click('.dg-mixbtn');
    await page.selectOption('.dg-addsel', { index: 1 }); await page.waitForTimeout(150); // a flour added to the mix by hand
    const hand = await mix();
    await page.click('.dg-mixline .dg-link'); await page.waitForTimeout(150); // back to automatic
    await page.click('.dg-mixbtn');
    return (/ručno/.test(hand) && /odabrana/.test(await mix())) || `ručno: ${hand} / natrag: ${await mix()}`;
  });

  await check('kada: gotovo prekosutra, bez hladnjaka; dizanje ručno', async () => {
    await page.click('.dg-plan [data-plan="ready"]');
    await page.selectOption('.dg-day', '2'); await page.fill('.dg-at', '19:00'); await page.press('.dg-at', 'Tab'); await page.waitForTimeout(200);
    const sum = await page.textContent('.dg-whensum');
    if (!/u hladnjaku/.test(sum) || !/gotovo: prekosutra 19:00/.test(sum)) return 'sažetak: ' + sum;
    const end = await page.textContent('.dg-methodcard .dg-mend');
    if (!/prekosutra 19:00/.test(end)) return 'kraj postupka: ' + end;
    await page.click('.dg-whencard .dg-toggle'); await page.waitForTimeout(150); // no fridge
    const sum2 = await page.textContent('.dg-whensum');
    if (/hladnjaku/.test(sum2) || !/6 h na sobnoj/.test(sum2)) return 'bez hladnjaka: ' + sum2;
    await page.click('.dg-whencard .dg-toggle'); await page.waitForTimeout(100);
    await page.click('.dg-morebtn');
    await page.evaluate(() => { const r = [...document.querySelectorAll('.dg-range')].find((x) => /Dizanje na sobnoj/.test(x.getAttribute('aria-label'))); r.value = 5; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(150);
    const hand = await page.textContent('.dg-whensum');
    await page.click('.dg-whensum .dg-link'); await page.click('.dg-morebtn'); await page.waitForTimeout(150);
    return (/ručno/.test(hand) && !/ručno/.test(await page.textContent('.dg-whensum'))) || 'ručno: ' + hand;
  });

  await check('samo jedno brašno (npr. samo Manitoba): mješavina od onoga što ima', () => page.evaluate(async () => {
    const dg = await import('./js/dough.js'); const bad = [];
    for (const kind of ['pizza', 'bread', 'focaccia', 'brioche']) for (const f of dg.FLOURS) {
      try {
        const m = dg.suggestBlend(kind, [f.id]);
        if (!m.length || m.some((b) => b.id !== f.id) || Math.round(m.reduce((a, b) => a + b.pct, 0)) !== 100) bad.push(`${kind}/${f.id}: ${JSON.stringify(m)}`);
      } catch (e) { bad.push(`${kind}/${f.id}: ${e.message}`); }
    }
    return !bad.length || bad.slice(0, 4).join(' | ');
  }));

  await check('počinjem sada: koraci broje od pritiska, ne od otvaranja', async () => {
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-plan [data-plan="now"]'); await page.waitForTimeout(150);
    const ago = Date.now() - 3 * 3_600_000;
    await page.evaluate((t) => { const d = JSON.parse(localStorage.getItem('dc_dough')); d.start = t; localStorage.setItem('dc_dough', JSON.stringify(d)); }, ago);
    await page.reload(); await page.waitForSelector('.dg-hero');
    const hhmm = new Date(ago).toLocaleTimeString('hr', { hour: '2-digit', minute: '2-digit' });
    const sum = await page.textContent('.dg-whensum');
    if (!sum.includes(`Počni: ${hhmm}`) && !sum.includes(`Počni: jučer ${hhmm}`)) return `početak nije ${hhmm}: ${sum}`;
    await page.click('.dg-restart'); await page.waitForTimeout(150);
    const now = new Date().toLocaleTimeString('hr', { hour: '2-digit', minute: '2-digit' });
    const sum2 = await page.textContent('.dg-whensum');
    await page.click('.dg-plan [data-plan="ready"]'); await page.waitForTimeout(100);
    return sum2.includes(`Počni: ${now}`) || 'nakon „ponovno od sada”: ' + sum2;
  });

  await check('brašno iz posude: lonac, kalup, lim ili okrugli kalup za focacciju', () => page.evaluate(async () => {
    const dg = await import('./js/dough.js');
    const b = { by: 'pan', pan: 'pot', potSize: 3, tinSize: 30, flour: 999 };
    const f = { by: 'pan', fpan: 'r3040', thick: 'classic', fw: 30, fl: 40, flour: 999 };
    const got = {
      pot3: dg.panFlour('bread', b), pot5: dg.panFlour('bread', { ...b, potSize: 5 }), tin25: dg.panFlour('bread', { ...b, pan: 'tin', tinSize: 25 }),
      tray: dg.fromPan('bread', { ...b, pan: 'tray' }), r3040: dg.panFlour('focaccia', f), o26thin: dg.panFlour('focaccia', { ...f, fpan: 'o26', thick: 'thin' }),
      custom: dg.panFlour('focaccia', { ...f, fpan: 'custom', fw: 20, fl: 20, thick: 'thick' }), wild: dg.panFlour('focaccia', { ...f, fpan: 'custom', fw: 999, fl: -5 }),
    };
    const want = { pot3: 500, pot5: 830, tin25: 350, tray: false, r3040: 500, o26thin: 170, custom: 210, wild: 250 };
    const bad = Object.keys(want).filter((k) => got[k] !== want[k]);
    if (bad.length) return bad.map((k) => `${k}: ${got[k]} (≠ ${want[k]})`).join(', ');
    const n = dg.doughNumbers('bread', { ...b, potSize: 5, hyd: 72, salt: 2, oil: 0, honey: 1, seeds: 0, blend: [{ id: 'tip00', pct: 100 }], room: 3, temp: 23 });
    return n.flour === 830 || 'tijesto iz lonca od 5 L: ' + n.flour;
  }));

  await check('posuda u stranici: lonac od 5 L, pa „Brašnu” zadrži iznos; focaccia u okruglom kalupu', async () => {
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-kinds button >> nth=1'); await page.waitForTimeout(150);
    await page.click('.dg-pan [data-pan="pot"]'); await page.waitForTimeout(100);
    await page.selectOption('.dg-potsize', '5'); await page.waitForTimeout(200);
    const hero = await page.textContent('.dg-hero'); const fl = await page.textContent('.dg-panflour');
    if (!/lonac od lijevanog željeza 5 L/.test(hero) || !/830 g/.test(fl)) return `lonac 5 L: ${hero} / ${fl}`;
    await page.click('.dg-byseg [data-by="flour"]'); await page.waitForTimeout(150);
    const val = await page.textContent('.dg-qty .dg-val');
    await page.click('.dg-byseg [data-by="pan"]'); await page.selectOption('.dg-potsize', '3'); await page.waitForTimeout(100);
    if (!/830 g/.test(val)) return 'ručno brašno nije preuzelo 830 g: ' + val;
    await page.click('.dg-kinds button >> nth=2'); await page.waitForTimeout(150);
    await page.selectOption('.dg-focpan', 'o26'); await page.waitForTimeout(200);
    const foc = await page.textContent('.dg-panflour');
    await page.selectOption('.dg-focpan', 'r3040'); await page.click('.dg-kinds button >> nth=0'); await page.waitForTimeout(150);
    return /220 g/.test(foc) || 'focaccia Ø 26: ' + foc;
  });

  await check('kiselo tijesto: brašno i voda startera ulaze u tijesto, duže dizanje', () => page.evaluate(async () => {
    const dg = await import('./js/dough.js');
    const s = { by: 'flour', flour: 500, balls: 1, ball: 900, hyd: 72, salt: 2, oil: 0, honey: 0, seeds: 0, blend: [{ id: 't550', pct: 100 }], temp: 23, cold: false, coldH: 12, room: 6, leaven: 'sour' };
    const n = dg.doughNumbers('bread', s);
    if (!n.sour || n.dry !== 0) return 'kvasac uz kiselo: ' + n.dry;
    if (n.starterPct < 5 || n.starterPct > 35) return 'kiselo %: ' + n.starterPct;
    const fl = n.flours.reduce((a, f) => a + f.g, 0) + n.starter / 2;
    const wa = n.water + n.starter / 2;
    if (Math.abs(fl - 500) > 0.01 || Math.abs(wa - 360) > 0.01) return `brašno ${fl}, voda ${wa}`;
    const yeast = dg.doughNumbers('bread', { ...s, leaven: 'yeast' });
    if (Math.abs(yeast.total - n.total) > yeast.dry + 0.01) return `ukupno ${n.total} / ${yeast.total}`;
    if (dg.planRise('bread', s, null, false).room <= dg.planRise('bread', { ...s, leaven: 'yeast' }, null, false).room) return 'kiselo se ne diže duže';
    if (dg.doughNumbers('brioche', { ...s, eggs: 20, butter: 20, leaven: 'sour' }).sour) return 'brioš s kiselim';
    const wet = { ...s, hyd: 80 }; // a wet dough: autolyse is on
    const mixStep = dg.doughSteps('bread', wet).find((x) => x[0] === 'mix')[4];
    if (!dg.autolyse('bread', wet).on || /kvasac|yeast/.test(mixStep)) return 'autoliza s kiselim: ' + mixStep;
    if (dg.riseOf('bread', s).coldRoom + dg.riseOf('bread', s).cold[0] !== 14) return 'hladnjak za kiselo: ' + JSON.stringify(dg.riseOf('bread', s));
    return true;
  }));

  await check('kiselo tijesto u kruhu: vaga, hranjenje, miješanje', async () => {
    await page.click('.dg-tab[data-to="recipe"]');
    await page.click('.dg-kinds button >> nth=1'); await page.waitForTimeout(150);
    await page.click('[data-leaven="sour"]'); await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const cell = (k) => [...document.querySelectorAll('.dg-weighcard .dg-ing')].find((c) => c.textContent.includes(k));
      if (!cell('kiselo') || cell('kiselo').hidden) return 'nema startera na vagi';
      if (!cell('Suhi kvasac').hidden) return 'suhi kvasac se još vidi';
      const m = document.querySelector('.dg-methodcard').textContent;
      if (!/Nahrani kiselo tijesto/.test(m) || !/aktivno kiselo tijesto \(\d+ g\)/.test(m)) return 'postupak: ' + m.slice(0, 160);
      return /Kiselo tijesto se računa/.test(document.querySelector('.dg-yeast').textContent) || 'savjet o kvascu';
    });
    await page.click('[data-leaven="yeast"]'); await page.click('.dg-kinds button >> nth=0'); await page.waitForTimeout(150);
    return r;
  });

  await check('pizza iz brašna koje imam: broj loptica slijedi brašno', async () => {
    await page.click('[data-by="flour"]'); await page.waitForTimeout(150);
    await page.fill('.dg-qty .dg-gin >> nth=0', '1000'); await page.press('.dg-qty .dg-gin >> nth=0', 'Tab'); await page.waitForTimeout(500);
    const hero = await page.textContent('.dg-hero');
    const m = hero.match(/(\d+) × ([\d.]+) g/);
    const method = await page.textContent('.dg-methodcard');
    await page.click('[data-by="balls"]'); await page.waitForTimeout(150);
    for (let i = 0; i < 6 && !/4 × /.test(await page.textContent('.dg-hero')); i++) { await page.click('.dg-stepbtns button >> nth=0'); await page.waitForTimeout(80); } // back to 4 pizzas
    if (!m) return 'hero: ' + hero;
    if (!/1\.0\d\d g brašna|1\.000 g/.test(method) && !method.includes(`na ${m[1]} dijela`)) return 'postupak ne dijeli na ' + m[1];
    return (Number(m[1]) >= 5 && Number(m[1]) <= 7) || 'loptica: ' + m[1];
  });

  await check('pećnica: ventilator −20 °C, najviša temperatura i vrijeme pizze', async () => {
    await page.click('.dg-tab[data-to="bake"]');
    await page.selectOption('.dg-ovenmax', '300'); await page.waitForTimeout(150);
    const hot = await page.textContent('.dg-methodcard');
    await page.click('[data-fan="true"]'); await page.waitForTimeout(150);
    const fan = await page.textContent('.dg-methodcard');
    await page.click('[data-fan="false"]'); await page.selectOption('.dg-ovenmax', '250'); await page.waitForTimeout(150);
    const back = await page.textContent('.dg-methodcard');
    if (!/300 °C/.test(hot) || !/4–5 minuta/.test(hot)) return '300 °C: ' + hot.slice(0, 120);
    if (!/280 °C/.test(fan)) return 'ventilator nije 280 °C';
    return (/250 °C/.test(back) && /8–10 minuta/.test(back)) || 'natrag na 250 °C';
  });

  await check('kvačice pripadaju jednom pečenju; bez kartice „Sada”', async () => {
    if (await page.$('.dg-nowcard')) return 'kartica „Sada” je još tu';
    await page.click('.dg-mline >> nth=0'); await page.waitForTimeout(150);
    if ((await page.getAttribute('.dg-mline >> nth=0', 'aria-checked')) !== 'true') return 'kvačica se ne stavlja';
    await page.reload(); await page.waitForSelector('.dg-hero');
    if ((await page.getAttribute('.dg-mline >> nth=0', 'aria-checked')) !== 'true') return 'kvačica se ne pamti';
    await page.click('.dg-tab[data-to="recipe"]'); await page.selectOption('.dg-day', '3'); await page.waitForTimeout(150);
    const after = await page.getAttribute('.dg-mline >> nth=0', 'aria-checked');
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('dc_dough_done')); d.pizza = { keys: ['weigh:0'], end: Date.now() - 5 * 3_600_000 }; localStorage.setItem('dc_dough_done', JSON.stringify(d)); });
    await page.reload(); await page.waitForSelector('.dg-hero');
    const old = await page.getAttribute('.dg-mline >> nth=0', 'aria-checked');
    return (after === 'false' && old === 'false') || `novi plan: ${after}, staro pečenje: ${old}`;
  });

  await check('dnevnik: ocjena i bilješka, „prošli put” na receptu', async () => {
    await page.click('.dg-tab[data-to="bake"]');
    await page.click('.dg-star >> nth=3'); await page.fill('.dg-dnote', 'malo plosnato'); await page.click('.dg-dsave'); await page.waitForTimeout(150);
    const row = await page.textContent('.dg-drow');
    if (!/★★★★☆/.test(row) || !/malo plosnato/.test(row)) return 'zapis: ' + row;
    await page.click('.dg-tab[data-to="recipe"]');
    const last = await page.textContent('.dg-lastbake');
    return (/Prošli put/.test(last) && /★★★★☆/.test(last) && /malo plosnato/.test(last)) || 'prošli put: ' + last;
  });

  await check('podijeli → kopiraj recept: naslov, sastojci, postupak', async () => {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base.replace(/\/$/, '') });
    await page.click('.dg-tab[data-to="weigh"]');
    await page.click('.dg-sharebtn'); await page.click('.dg-sharedlg .dg-copy'); await page.waitForTimeout(300);
    const txt = await page.evaluate(() => navigator.clipboard.readText());
    if (!/Tijesto za pizzu \(4 × 280 g/.test(txt) || !/Sastojci:/.test(txt) || !/• \d+ g brašna Tip 00/.test(txt) || !/Postupak:/.test(txt) || !/Pećnica: .*250 °C/.test(txt)) return txt.slice(0, 400);
    return true;
  });

  await check('timer iz koraka: dodan, gumb u zaglavlju odbrojava', async () => {
    await page.click('.dg-tab[data-to="bake"]'); await page.waitForTimeout(150);
    const btn = await page.$('.dg-methodcard .dg-timer');
    if (!btn) return 'nema gumba timera u postupku';
    await btn.click(); await page.waitForTimeout(1300);
    await page.keyboard.press('Escape');
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('dc_timers') || '[]').length);
    if (kept < 1) return 'timer nije spremljen';
    const lbl = await page.textContent('.dc-tmlabel');
    return /\d+:\d\d/.test(lbl) || 'zaglavlje: ' + lbl;
  });

  await check('boje prate uređaj, jezik EN', async () => {
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.emulateMedia({ colorScheme: 'light' }); const light = await bg();
    await page.emulateMedia({ colorScheme: 'dark' }); const dark = await bg();
    await page.emulateMedia({ colorScheme: 'light' });
    if (light === dark) return 'ista boja: ' + light;
    const btns = await page.$$('.dc-head .dc-hbtn');
    if (btns.length !== 3) return 'gumba u zaglavlju: ' + btns.length;
    await page.click('.dc-head .dc-hbtn[lang]'); await page.waitForSelector('.dg-hero');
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

  await check('nova verzija: kopija javlja svoju verziju, stranica nudi ponovno učitavanje', async () => {
    const p2 = await ctx.newPage();
    await p2.goto(base); await p2.evaluate(() => navigator.serviceWorker.ready);
    await p2.reload(); await p2.waitForSelector('.dg-hero');
    const v = await p2.evaluate(() => new Promise((ok) => {
      navigator.serviceWorker.addEventListener('message', (e) => ok(e.data?.version), { once: true });
      navigator.serviceWorker.controller.postMessage('version');
    }));
    const app = await p2.evaluate(async () => (await import('./js/app.js')).VERSION);
    if (v !== `dough-v${app}`) return `kopija ${v}, stranica ${app}`;
    // an older copy (the page is already newer): nothing; a newer one: a reload is offered
    await p2.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { version: 'dough-v0.0.1' } })));
    const none = await p2.evaluate(() => document.querySelector('.toasts')?.textContent || '');
    if (/Nova verzija|new version/.test(none)) { await p2.close(); return 'obavijest za stariju kopiju'; }
    await p2.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { version: 'dough-v99.0.0' } })));
    const t = await p2.textContent('.toasts').catch(() => '');
    await p2.close();
    return /Nova verzija je spremna|A new version is ready/.test(t) || 'nema obavijesti: ' + t;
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

  await check('pokvareni ili stari spremljeni podaci: stranica se ipak otvori', async () => {
    const bad = {
      dc_dough: JSON.stringify({ kind: 'pizza', have: [null, 'tip00'], pizza: { blend: [null, { id: 'nope', pct: 50 }], balls: 'many', hyd: null }, bread: { mani: 60 }, focaccia: null }),
      dc_saved: '{}', dc_diary: JSON.stringify([null, { kind: 'pizza', at: 'x' }]), dc_timers: '{"a":1}', dc_oven: '[1,2]', dc_tab: '7', dc_dough_done: '"x"',
    };
    const c2 = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const p3 = await c2.newPage(); const errs = [];
    p3.on('pageerror', (e) => errs.push(e.message));
    await p3.addInitScript((d) => { if (!sessionStorage.x) { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.x = 1; } }, bad);
    await p3.goto(base + '?nosw');
    const up = await p3.waitForSelector('.dg-hero', { timeout: 5000 }).then(() => true, () => false);
    const hero = up ? await p3.textContent('.dg-hero') : '';
    await c2.close();
    if (!up || errs.length) return 'nije se otvorila: ' + errs.join(' | ');
    if (!/4 × 250 g/.test(hero)) return 'pizza nije zadana: ' + hero;
    return true;
  });

  await check('podnožje: poveznica za prijavu greške', () => page.evaluate(() => {
    const a = document.querySelector('.dc-foot a.dc-bug');
    if (!a) return 'nema poveznice';
    return (a.href === 'https://github.com/hrenchi/dough-calculator/issues/new/choose' && a.target === '_blank' && /noopener/.test(a.rel)) || `${a.href} ${a.target} ${a.rel}`;
  }));

  await check('timeri na uskom mobitelu (320 px): ništa se ne reže ni ne preklapa', async () => {
    const c2 = await browser.newContext({ viewport: { width: 320, height: 760 } });
    const p3 = await c2.newPage();
    await p3.addInitScript(() => { if (!sessionStorage.x) { const now = Date.now(); localStorage.setItem('dc_timers', JSON.stringify([
      { id: 'a', name: 'Kruh: Oblikovanje i drugo dizanje', total: 26 * 3600e3, end: now + 25.5 * 3600e3, done: false },
      { id: 'b', name: 'Focaccia: Dizanje i preklapanje', total: 5400e3, end: null, left: 4000e3, done: false },
    ])); sessionStorage.x = 1; } });
    await p3.goto(base + '?nosw'); await p3.waitForSelector('.dg-hero');
    await p3.click('.dc-tmbtn'); await p3.waitForTimeout(500);
    const r = await p3.evaluate(() => [...document.querySelectorAll('.tm-row')].map((row) => {
      const a = row.getBoundingClientRect(); const out = [];
      for (const e of row.querySelectorAll('*')) { const x = e.getBoundingClientRect(); if (x.width && (x.right > a.right + 1 || x.left < a.left - 1)) out.push('izlazi: ' + e.className); }
      const left = row.querySelector('.tm-left'); if (left.scrollWidth > left.clientWidth + 1) out.push('vrijeme odrezano');
      const acts = row.querySelector('.tm-acts').getBoundingClientRect(); const info = row.querySelector('.tm-info').getBoundingClientRect();
      if (acts.top < info.bottom - 1) out.push('gumbi preko vremena');
      return out.join(', ');
    }).filter(Boolean));
    const day = await p3.textContent('.tm-row[data-id="a"] .tm-left');
    await c2.close();
    if (r.length) return r.join(' | ');
    return /^1 d \d+:\d\d:\d\d$/.test(day.trim()) || 'više od dana: ' + day;
  });

  await check('razmaci na mobitelu (360 px): ništa se ne dodiruje, traka je puna, gumbi ≥ 40 px', async () => {
    const c2 = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const p3 = await c2.newPage();
    await p3.addInitScript(() => { if (!sessionStorage.x) { localStorage.setItem('dc_more', 'true'); sessionStorage.x = 1; } });
    await p3.goto(base + '?nosw'); await p3.waitForSelector('.dg-hero');
    const look = () => p3.evaluate(() => {
      const out = []; const vis = (e) => e.offsetParent && !e.closest('[hidden]');
      for (const box of document.querySelectorAll('.dg-qty, .dg-card, .dg-morebody, .dg-ovenbox, .dg-diary')) {
        if (!vis(box)) continue;
        const kids = [...box.children].filter((k) => vis(k) && k.getBoundingClientRect().height > 0 && getComputedStyle(k).display !== 'inline');
        for (let i = 1; i < kids.length; i++) { const g = kids[i].getBoundingClientRect().top - kids[i - 1].getBoundingClientRect().bottom; if (g < 6 && !kids[i].matches('small')) out.push(`${Math.round(g)} px: ${kids[i - 1].className} → ${kids[i].className}`); }
      }
      for (const e of document.querySelectorAll('.dg-body button, .dg-body select')) if (vis(e) && e.getBoundingClientRect().height < 36 && !e.matches('.dg-link, .dg-val')) out.push('malen gumb: ' + e.className);
      const bar = document.querySelector('.dg-bar'); const fill = [...bar.children].filter(vis).reduce((a, x) => a + x.getBoundingClientRect().width, 0) / bar.getBoundingClientRect().width;
      if (fill < 0.9) out.push(`traka ${Math.round(fill * 100)} %`);
      if (getComputedStyle(bar.children[0]).backgroundColor === 'rgba(0, 0, 0, 0)') out.push('brašno u traci nema boju');
      return [...new Set(out)];
    });
    const bad = [];
    for (const k of [1, 2, 0]) {
      await p3.click(`.dg-kinds button >> nth=${k}`); await p3.waitForTimeout(250);
      for (const t of ['recipe', 'bake']) { await p3.click(`.dg-tab[data-to="${t}"]`); await p3.waitForTimeout(150); bad.push(...(await look()).map((x) => `vrsta ${k}, ${t}: ${x}`)); }
      await p3.click('.dg-tab[data-to="recipe"]');
    }
    await c2.close();
    return !bad.length || bad.slice(0, 5).join(' | ');
  });

  await check('udio brašna: upisuje se jedan, pomiče drugi – bez greške', async () => {
    await page.click('.dg-tab[data-to="recipe"]'); await page.click('.dg-kinds button >> nth=1'); await page.waitForTimeout(150);
    await page.click('.dg-mixbtn'); await page.waitForTimeout(100);
    const before = errors.length;
    await page.click('.dg-mixbox .dg-fl >> nth=0 >> .dg-val'); await page.waitForTimeout(100); // the first share opens as a field
    await page.evaluate(() => { const r = document.querySelectorAll('.dg-mixbox input[type=range]')[1]; r.value = 70; r.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(150);
    const moved = await page.textContent('.dg-mixbox .dg-fl >> nth=1 >> .dg-val');
    await page.keyboard.press('Escape'); await page.click('.dg-mixline .dg-link').catch(() => {}); await page.click('.dg-mixbtn'); await page.click('.dg-kinds button >> nth=0');
    if (errors.length > before) return 'greška: ' + errors.slice(before).join(' | ');
    return /70 %/.test(moved) || 'pomaknuti udio pokazuje ' + moved; // the field being typed in keeps what is typed
  });

  await check('počinjem sada: dizanje je u kartici „Kada”, s preporukom; „Gotovo u…” ga vraća u prilagodbu', async () => {
    await page.click('.dg-tab[data-to="recipe"]'); await page.click('.dg-kinds button >> nth=0'); await page.waitForTimeout(150);
    await page.click('.dg-plan [data-plan="now"]'); await page.waitForTimeout(200);
    const inWhen = await page.evaluate(() => { const r = [...document.querySelectorAll('.dg-whencard .dg-range')].map((x) => x.getAttribute('aria-label')); return r.join('|'); });
    const hint = await page.evaluate(() => [...document.querySelectorAll('.dg-whencard .dg-sl')].map((x) => x.textContent).join(' '));
    await page.click('.dg-plan [data-plan="ready"]'); await page.waitForTimeout(200);
    const inWhen2 = await page.evaluate(() => [...document.querySelectorAll('.dg-whencard .dg-range')].map((x) => x.getAttribute('aria-label')).join('|'));
    const inMore = await page.evaluate(() => !!document.querySelector('.dg-morebody .dg-byhand'));
    if (!/Dizanje na sobnoj|Rising at room/.test(inWhen) || !/U hladnjaku|In the fridge/.test(inWhen)) return 'u „Kada” uz „Počinjem sada”: ' + inWhen;
    if (!/(Preporuka|Recommended): 3 h (prije i poslije hladnjaka|before and after the fridge)/.test(hint) || !/(preporuka|recommended) 16–24 h/.test(hint)) return 'preporuka: ' + hint.slice(0, 200);
    return (!/Dizanje na sobnoj|Rising at room/.test(inWhen2) && inMore) || `uz „Gotovo u…”: ${inWhen2} / u prilagodbi: ${inMore}`;
  });

  await check('klizači ne skaču pod prstom (svaki klizač, 360 i 412 px, oba jezika)', async () => {
    const bad = [];
    for (const [w, lang] of [[360, 'hr'], [412, 'en'], [412, 'hr']]) {
      const c2 = await browser.newContext({ viewport: { width: w, height: 900 } });
      const p3 = await c2.newPage();
      await p3.addInitScript((l) => { if (!sessionStorage.x) { localStorage.setItem('dc_lang', l); localStorage.setItem('dc_more', 'true'); sessionStorage.x = 1; } }, lang);
      await p3.goto(base + '?nosw'); await p3.waitForSelector('.dg-hero');
      for (const k of [0, 1, 3]) {
        await p3.click(`.dg-kinds button >> nth=${k}`); await p3.click('.dg-plan [data-plan="now"]'); await p3.waitForTimeout(200);
        bad.push(...await p3.evaluate(async () => {
          const out = [];
          for (const range of [...document.querySelectorAll('.dg-range')].filter((x) => x.offsetParent && !x.closest('.dg-mixbox'))) {
            const row = range.closest('.dg-sl'); const ys = new Set();
            const n = Math.min(60, Math.round((range.max - range.min) / range.step));
            for (let i = 0; i <= n; i++) {
              range.value = Number(range.min) + ((range.max - range.min) * i) / n; range.dispatchEvent(new Event('input', { bubbles: true }));
              await new Promise((ok) => requestAnimationFrame(ok));
              ys.add(Math.round(range.getBoundingClientRect().top - row.getBoundingClientRect().top));
            }
            range.dispatchEvent(new Event('change', { bubbles: true }));
            if (ys.size > 1) out.push(`${range.getAttribute('aria-label')} (${[...ys].join('/')})`);
          }
          return out;
        }).then((x) => x.map((y) => `${w} ${lang}: ${y}`)));
      }
      await c2.close();
    }
    return !bad.length || [...new Set(bad)].slice(0, 5).join(' | ');
  });

  await check('promjena vrste uvijek otvara Recept', async () => {
    const seen = [];
    for (const [from, k] of [['weigh', 1], ['bake', 2], ['bake', 0]]) {
      await page.click(`.dg-tab[data-to="${from}"]`); await page.waitForTimeout(100);
      await page.click(`.dg-kinds button >> nth=${k}`); await page.waitForTimeout(150);
      seen.push(await page.getAttribute('.dg-tab[aria-selected="true"]', 'data-to'));
    }
    return seen.every((t) => t === 'recipe') || 'otvoreno: ' + seen.join(', ');
  });

  await check('brojevi za 1.500 nasumičnih postavki: zbroj = ukupno, ništa negativno, plan stane u vrijeme', () => page.evaluate(async () => {
    const dg = await import('./js/dough.js');
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pick = (a) => a[Math.floor(rnd() * a.length)]; const between = (lo, hi, st = 1) => lo + Math.round((rnd() * (hi - lo)) / st) * st;
    const ids = dg.FLOURS.map((f) => f.id);
    for (let i = 0; i < 1500; i++) {
      const kind = pick(['pizza', 'bread', 'focaccia', 'brioche']); const rich = kind === 'brioche';
      const a = pick(ids); const b = pick(ids); const blend = a === b ? [{ id: a, pct: 100 }] : [{ id: a, pct: 60 }, { id: b, pct: 40 }];
      const s = { by: kind === 'pizza' ? pick(['balls', 'flour']) : rich ? 'balls' : pick(['pan', 'flour']), balls: between(1, 30), ball: between(30, 600, 10), flour: between(150, 3000, 10),
        hyd: rich ? between(15, 70) : between(50, 90), salt: between(1, 3.5, 0.1), oil: between(0, 8, 0.5), honey: between(0, 20, 0.5), seeds: rich ? 0 : between(0, 25),
        eggs: rich ? between(0, 60) : 0, butter: rich ? between(0, 60) : 0, blend, temp: between(16, 30), room: between(1, 24, 0.5), cold: rnd() < 0.5, coldH: between(8, 72),
        leaven: pick(['yeast', 'sour']), pan: pick(['pot', 'tin', 'tray']), potSize: pick([2, 3, 4, 5, 6]), tinSize: pick([20, 25, 30, 35]), fpan: pick(dg.FOC_PANS.map((x) => x.id)), thick: pick(['thin', 'classic', 'thick']), fw: between(5, 70), fl: between(5, 90) };
      const n = dg.doughNumbers(kind, s);
      const parts = [...n.flours.map((f) => f.g), n.water, n.starter, n.salt, n.oil, n.honey, n.seeds, n.eggs, n.butter, n.dry];
      if (parts.some((v) => !Number.isFinite(v) || v < 0)) return `${kind}: ${JSON.stringify(parts)} – ${JSON.stringify(s).slice(0, 200)}`;
      const sum = parts.reduce((x, v) => x + v, 0) + n.seeds; // the seeds' soak water is in the dough too
      if (Math.abs(sum - n.total) > 0.01) return `${kind}: ${sum} ≠ ${n.total} – ${JSON.stringify(s).slice(0, 200)}`;
      const mins = between(30, 5000); const pr = dg.planRise(kind, s, mins, s.cold);
      if (!pr.note && dg.doughSteps(kind, { ...s, ...pr }).reduce((x, q) => x + q[2], 0) > mins + 1) return `${kind}: plan longer than ${mins} min`;
    }
    return true;
  }));

  await check('velika focaccia „po brašnu”: klizač pokazuje isto što i iznos', async () => {
    await page.click('.dg-tab[data-to="recipe"]'); await page.click('.dg-kinds button >> nth=2'); await page.waitForTimeout(150);
    await page.click('.dg-byseg [data-by="pan"]').catch(() => {}); await page.selectOption('.dg-focpan', 'custom');
    await page.fill('.dg-dim >> nth=0', '60'); await page.press('.dg-dim >> nth=0', 'Tab'); await page.fill('.dg-dim >> nth=1', '80'); await page.press('.dg-dim >> nth=1', 'Tab');
    await page.click('[data-thick="thick"]'); await page.click('.dg-byseg [data-by="flour"]'); await page.waitForTimeout(200);
    const r = await page.evaluate(() => { const x = document.querySelector('.dg-qty .dg-range'); return { v: Number(x.value), max: Number(x.max) }; });
    await page.click('.dg-byseg [data-by="pan"]'); await page.selectOption('.dg-focpan', 'r3040'); await page.click('[data-thick="classic"]'); await page.click('.dg-kinds button >> nth=0');
    return (r.v === 2500 && r.max >= 2500) || `klizač ${r.v} (do ${r.max}), a iznos 2500`;
  });

  await check('mješavina: vodič kroz brašna (sve vrste, kartice čitljive na mobitelu), „Kakvo tijesto želiš?” i „Udjeli ručno” odvojeno', async () => {
    await page.click('.dg-tab[data-to="recipe"]'); await page.click('.dg-kinds button >> nth=1'); await page.waitForTimeout(150);
    await page.click('.dg-tbllink'); await page.waitForSelector('.dg-tdlg');
    const rows = await page.$$eval('.dg-tdlg .dg-fcard h3', (x) => x.map((e) => e.textContent).join('|'));
    // the rows must really show, not be squeezed to nothing by the sheet's column
    // every card fits the screen's width (no sideways scrolling), the first ones show, and "Mine" lists only the ticked flours
    const shown = await page.evaluate(() => { const b = document.querySelector('.dg-tdlg .sheet-body'); const cards = [...document.querySelectorAll('.dg-tdlg .dg-fcard')];
      return cards.length === 18 && b.scrollWidth <= b.clientWidth + 1 && cards.every((c) => c.getBoundingClientRect().right <= innerWidth) && cards[0].getBoundingClientRect().height > 100 && cards[0].getBoundingClientRect().top < innerHeight; });
    const mineBtn = await page.$('.dg-fseg button:nth-child(2)'); let mine = -1;
    if (mineBtn) { await mineBtn.click(); mine = await page.$$eval('.dg-tdlg .dg-fcard', (x) => x.filter((c) => !c.classList.contains('is-have')).length); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    if (!shown) return 'vodič kroz brašna: kartice se ne vide ili su šire od ekrana';
    if (mine !== 0) return '„Moja” prikazuje i druga brašna: ' + mine;
    for (const name of ['T-500', 'Tip 1', 'Tip 2', 'Raženo integralno|Wholemeal rye', 'Heljdino|Buckwheat']) if (!new RegExp(name).test(rows)) return 'tablica bez: ' + name;
    await page.click('.dg-goalbtn'); await page.waitForTimeout(150);
    const goalOpen = await page.evaluate(() => !document.querySelector('.dg-suggbox').hidden && document.querySelector('.dg-mixbox').hidden && document.querySelectorAll('.dg-goal').length >= 3);
    await page.click('.dg-mixbtn'); await page.waitForTimeout(150);
    const handOpen = await page.evaluate(() => document.querySelector('.dg-suggbox').hidden && !document.querySelector('.dg-mixbox').hidden && !!document.querySelector('.dg-mixbox .dg-addsel, .dg-mixbox .dg-hint'));
    await page.click('.dg-mixbtn'); await page.click('.dg-kinds button >> nth=0');
    return (goalOpen && handOpen) || `cilj otvoren: ${goalOpen}, ručno otvoreno: ${handOpen}`;
  });

  await check('obilazak: sam prvi put u „Napredno”, svi koraci na ekranu, „?” ga ponovi, Esc zatvara', async () => {
    const c2 = await plainContext({ viewport: { width: 360, height: 700 } });
    const p3 = await c2.newPage(); const errs = []; p3.on('pageerror', (e) => errs.push(e.message));
    await p3.addInitScript(() => { if (!sessionStorage.x) { localStorage.setItem('dc_lang', 'hr'); localStorage.setItem('dc_mode', 'advanced'); sessionStorage.x = 1; } });
    await p3.goto(base + '?nosw');
    try { await p3.waitForSelector('dialog.tour[open]', { timeout: 3000 }); } catch { await c2.close(); return 'obilazak se nije otvorio prvi put'; }
    const bad = [];
    for (let n = 0; n < 15 && await p3.$('dialog.tour[open]'); n++) {
      const r = await p3.evaluate(() => { const c = document.querySelector('.tour-card').getBoundingClientRect(); const hl = document.querySelector('.tour-hole');
        const lit = hl.classList.contains('is-none') || hl.getBoundingClientRect().height > 20;
        return { t: document.querySelector('.tour-title').textContent, ok: c.top >= 0 && c.bottom <= innerHeight && lit, last: /Gotovo/.test(document.querySelector('.tour-btn.is-main').textContent) }; });
      if (!r.ok) bad.push(r.t);
      await p3.click('.tour-btn.is-main');
      if (r.last) break;
    }
    await p3.waitForTimeout(200);
    const closed = !(await p3.$('dialog.tour')); const seen = await p3.evaluate(() => localStorage.getItem('dc_tour'));
    const tab = await p3.evaluate(() => document.querySelector('.dg-tab[aria-selected="true"]').dataset.to);
    await p3.reload(); await p3.waitForTimeout(900);
    const again = !!(await p3.$('dialog.tour'));
    await p3.click('.dc-help'); await p3.waitForTimeout(150);
    const help = !!(await p3.$('dialog.tour[open]'));
    await p3.keyboard.press('Escape'); await p3.waitForTimeout(150);
    const esc = !(await p3.$('dialog.tour'));
    await c2.close();
    if (bad.length) return 'korak izvan ekrana ili bez isticanja: ' + bad.join(', ');
    return (closed && seen === '1' && tab === 'recipe' && !again && help && esc && !errs.length) || JSON.stringify({ closed, seen, tab, again, help, esc, errs });
  });

  await check('korak po korak: novi korisnik → svoj obilazak, vrsta, kakvo tijesto, posuda, brašna, kada → recept; isti recept u „Napredno”', async () => {
    const c2 = await plainContext({ viewport: { width: 360, height: 740 } });
    const p3 = await c2.newPage(); const errs = []; p3.on('pageerror', (e) => errs.push(e.message));
    await p3.addInitScript(() => { if (!sessionStorage.x) { localStorage.setItem('dc_lang', 'hr'); sessionStorage.x = 1; } });
    await p3.goto(base + '?nosw'); await p3.waitForTimeout(700);
    const first = await p3.evaluate(() => !document.querySelector('.wz').hidden && document.querySelector('.dg').hidden);
    if (!first) { await c2.close(); return 'novi korisnik ne počinje korak po korak'; }
    // its own tour opens once, stays in "Step by step", every step on the screen
    try { await p3.waitForSelector('dialog.tour[open]', { timeout: 3000 }); } catch { await c2.close(); return 'obilazak čarobnjaka se nije otvorio'; }
    const tourBad = [];
    for (let n = 0; n < 12 && await p3.$('dialog.tour[open]'); n++) {
      const t = await p3.evaluate(() => { const c = document.querySelector('.tour-card').getBoundingClientRect(); return { t: document.querySelector('.tour-title').textContent, ok: c.top >= 0 && c.bottom <= innerHeight && document.querySelector('.dg').hidden, last: /Gotovo/.test(document.querySelector('.tour-btn.is-main').textContent) }; });
      if (!t.ok) tourBad.push(t.t);
      await p3.click('.tour-btn.is-main'); if (t.last) break;
    }
    await p3.waitForTimeout(200);
    const tourDone = await p3.evaluate(() => !document.querySelector('dialog.tour') && localStorage.getItem('dc_tour_wz') === '1' && !localStorage.getItem('dc_tour') && document.querySelector('.dg').hidden);
    if (tourBad.length || !tourDone) { await c2.close(); return 'obilazak čarobnjaka: ' + JSON.stringify({ tourBad, tourDone }); }
    await p3.click('.dc-help'); await p3.waitForTimeout(200);
    const helpWz = await p3.evaluate(() => !!document.querySelector('dialog.tour[open]') && document.querySelector('.dg').hidden && /Dobro/.test(document.querySelector('.tour-title').textContent));
    await p3.keyboard.press('Escape'); await p3.waitForTimeout(200);
    if (!helpWz) { await c2.close(); return '„?” u čarobnjaku ne pokazuje obilazak čarobnjaka'; }
    await p3.click('.wz-kinds .wz-choice >> nth=1'); // bread → straight on to what it should be like
    const onGoal = await p3.textContent('.wz-title');
    await p3.click('.wz-whens .wz-choice:has-text("Klasičan domaći")'); // → straight on to how much
    const onAmount = await p3.textContent('.wz-title');
    await p3.click('.wz-tile:has-text("Kalup")'); await p3.click('.wz-tile:has-text("25 cm")');
    const flour = await p3.textContent('.wz-result');
    await p3.click('.wz-next');
    await p3.click('.wz-flours .dg-hchip:has-text("T-500")');
    const mix = await p3.textContent('.wz-mix');
    await p3.click('.wz-tile:has-text("Puno")'); // lots of seeds
    await p3.click('.wz-next');
    await p3.click('.wz-whens .wz-choice >> nth=0');
    await p3.click('.wz-next');
    const r = await p3.evaluate(() => ({ title: document.querySelector('.wz-title').textContent, ing: [...document.querySelectorAll('.wz-ing li')].map((x) => x.textContent).join('|'), steps: document.querySelectorAll('.wz-steps li').length, wide: document.documentElement.scrollWidth > innerWidth }));
    await p3.click('.wz-go'); await p3.waitForTimeout(700);
    const adv = await p3.evaluate(() => ({ shown: !document.querySelector('.dg').hidden && document.querySelector('.wz').hidden, tab: document.querySelector('.dg-tab[aria-selected="true"]').dataset.to,
      kind: document.querySelector('.dg-kind[aria-checked="true"]').textContent, tour: !!document.querySelector('dialog.tour'), d: JSON.parse(localStorage.getItem('dc_dough')), mode: localStorage.getItem('dc_mode') }));
    await p3.reload(); await p3.waitForTimeout(400);
    const kept = await p3.evaluate(() => document.querySelector('.wz').hidden);
    await c2.close();
    if (errs.length) return 'greške: ' + errs.join('; ');
    if (onGoal !== 'Kakvo tijesto želiš?' || onAmount !== 'U čemu pečeš kruh?' || !/350\s?g/.test(flour)) return `cilj / koliko: ${onGoal} / ${onAmount} / ${flour}`;
    if (!/T-500/.test(mix) && !/T-500/.test(r.ing)) return 'T-500 nije u mješavini ni receptu: ' + mix;
    if (r.title !== 'Tvoj recept' || !/Sjemenke.*namočene/.test(r.ing) || !/Voda/.test(r.ing) || !/kvasac/i.test(r.ing) || r.steps < 4 || r.wide) return 'recept: ' + JSON.stringify(r);
    if (!adv.shown || adv.tab !== 'bake' || !/Kruh/.test(adv.kind) || adv.tour || adv.d.kind !== 'bread' || adv.d.bread.pan !== 'tin' || adv.d.bread.tinSize !== 25 || adv.d.bread.goal !== 'classic' || adv.d.bread.seeds !== 15 || adv.d.mode !== 'now' || !adv.d.have.includes('t500') || adv.mode !== 'advanced') return 'napredno: ' + JSON.stringify({ ...adv, d: undefined, dk: adv.d.kind, pan: adv.d.bread.pan });
    return kept || 'nakon ponovnog učitavanja nije ostalo „Napredno”';
  });

  await check('bez dizanja: tjestenina, prhko i vučeno – količine, brašna za svako tijesto, pokvareni podaci', async () => page.evaluate(async () => {
    const pl = await import('./js/plain.js');
    const S = (k, o) => Object.assign(pl.soundPlain({})[k], o);
    const egg = pl.plainNumbers('pasta', S('pasta', { variant: 'egg', people: 4, portion: 100 }), ['tip00']);
    const eggs = egg.items.find((x) => x.key === 'eggs');
    if (egg.flour !== 400 || Math.round(eggs.g) !== 220 || egg.flours[0].id !== 'tip00') return 'tjestenina s jajima: ' + JSON.stringify(egg);
    const sem = pl.plainNumbers('pasta', S('pasta', { variant: 'semola' }), ['durum', 'tip00']);
    if (sem.flours[0].id !== 'durum' || Math.round(sem.items[0].g) !== 200) return 'semola: ' + JSON.stringify(sem.flours) + JSON.stringify(sem.items);
    const piz = pl.plainNumbers('pasta', S('pasta', { variant: 'pizzoccheri' }), ['tip00']);
    if (piz.flours[0].id !== 'buckwheat' || piz.flours[0].pct !== 75 || !piz.notes.some((n) => n[0] === 'warn')) return 'pizzoccheri bez heljde: ' + JSON.stringify(piz);
    const sw = pl.plainNumbers('short', S('short', { variant: 'sweet', tin: 26 }), ['t400', 'manitoba']);
    const bt = sw.items.find((x) => x.key === 'butter'); const sg = sw.items.find((x) => x.key === 'sugar');
    if (sw.flour !== 250 || sw.flours[0].id !== 't400' || Math.round(bt.g / sg.g) !== 2) return 'prhko slatko: ' + JSON.stringify(sw);
    const strong = pl.plainNumbers('short', S('short', { variant: 'savory' }), ['manitoba']);
    if (strong.flours[0].id === 'manitoba' || !strong.notes.some((n) => n[0] === 'warn')) return 'prhko samo s Manitobom: ' + JSON.stringify(strong);
    const st = pl.plainNumbers('stretch', S('stretch', { variant: 'strudel', tray: 'r3040' }), ['t550']);
    if (st.flour !== 300 || st.flours[0].id !== 't550' || !st.steps.some((x) => x[0] === 'stretch')) return 'štrudla: ' + JSON.stringify(st);
    const wh = pl.plainNumbers('stretch', S('stretch', { variant: 'strukli', extra: 'whole', extraPct: 30 }), ['t550', 'whole']);
    if (wh.flours.some((f) => f.id === 'whole')) return 'integralno u vučenom tijestu';
    const mix = pl.plainNumbers('short', S('short', { extra: 'whole', extraPct: 50 }), ['t400', 'whole']);
    const w = mix.flours.find((f) => f.id === 'whole');
    if (!w || w.pct !== 30) return 'udio integralnog u prhkom (najviše 30 %): ' + JSON.stringify(mix.flours);
    const bad = pl.soundPlain({ active: 'x', pasta: { people: 99, variant: 'nope', main: 'ne-postoji' }, short: { tin: 7 } });
    if (bad.active !== null || bad.pasta.people !== 12 || bad.pasta.variant !== 'egg' || 'main' in bad.pasta || bad.short.tin !== 26) return 'pokvareni podaci: ' + JSON.stringify(bad);
    return true;
  }));

  await check('bez dizanja u oba načina: korak po korak do recepta, pa u „Napredno” s timerima; natrag na kruh', async () => {
    const c2 = await plainContext({ viewport: { width: 360, height: 740 } });
    const p3 = await c2.newPage(); const errs = []; p3.on('pageerror', (e) => errs.push(e.message));
    await p3.addInitScript(() => { if (!sessionStorage.x) { localStorage.setItem('dc_lang', 'hr'); localStorage.setItem('dc_tour', '1'); localStorage.setItem('dc_tour_wz', '1'); sessionStorage.x = 1; } });
    await p3.goto(base + '?nosw'); await p3.waitForTimeout(400);
    await p3.click('.wz-plainkinds .wz-choice:has-text("Vučeno")');
    const t1 = await p3.textContent('.wz-title');
    await p3.click('.wz-whens .wz-choice:has-text("Štrudla")');
    await p3.click('.wz-tile:has-text("25 × 35")');
    const res = await p3.textContent('.wz-result');
    await p3.click('.wz-next');
    const rate = await p3.textContent('.wz-flours .dg-hchip:has-text("Integralno pšenično")');
    await p3.click('.wz-next');
    const rec = await p3.evaluate(() => ({ t: document.querySelector('.wz-title').textContent, ing: [...document.querySelectorAll('.wz-ing li')].map((x) => x.textContent).join('|'), wide: document.documentElement.scrollWidth > innerWidth }));
    await p3.click('.wz-go'); await p3.waitForTimeout(400);
    const adv = await p3.evaluate(() => ({ pl: !!document.querySelector('.pl')?.offsetParent, body: !!document.querySelector('.dg-body').offsetParent, tabs: !!document.querySelector('.dg-tabs').offsetParent,
      k2: document.querySelector('.dg-kind2[aria-checked="true"]')?.textContent, steps: document.querySelectorAll('.pl-step').length, timers: document.querySelectorAll('.pl-timer').length }));
    await p3.click('.pl-timer >> nth=0'); await p3.waitForTimeout(200);
    const timer = await p3.evaluate(() => JSON.parse(localStorage.getItem('dc_timers') || '[]').length);
    await p3.click('.pl-ing input >> nth=0');
    const ticked = await p3.evaluate(() => JSON.parse(localStorage.getItem('dc_plain')).done.stretch.length);
    await p3.click('.dg-kind:has-text("Kruh")'); await p3.waitForTimeout(200);
    const back = await p3.evaluate(() => ({ pl: !!document.querySelector('.pl')?.offsetParent, body: !!document.querySelector('.dg-body').offsetParent, kind: document.querySelector('.dg-kind[aria-checked="true"]')?.textContent, active: JSON.parse(localStorage.getItem('dc_plain')).active }));
    await c2.close();
    if (errs.length) return 'greške: ' + errs.join('; ');
    if (t1 !== 'Štrudla ili štrukli?' || !/220\s?g brašna/.test(res) || !/Ne uzimamo/.test(rate)) return 'čarobnjak: ' + JSON.stringify({ t1, res, rate });
    if (rec.t !== 'Tvoj recept' || !/Mlaka voda/.test(rec.ing) || !/Ocat/.test(rec.ing) || rec.wide) return 'recept: ' + JSON.stringify(rec);
    if (!adv.pl || adv.body || adv.tabs || !/Vučeno/.test(adv.k2) || adv.steps !== 5 || adv.timers < 4) return 'napredno: ' + JSON.stringify(adv);
    if (timer !== 1 || ticked !== 1) return `timer ${timer}, kvačice ${ticked}`;
    return (!back.pl && back.body && /Kruh/.test(back.kind) && back.active === null) || 'natrag na kruh: ' + JSON.stringify(back);
  });

  await check('hidratacija ovisi samo o mješavini: isti put drugim redom = ista voda, nikad više nego što brašna drže', async () => {
    const pure = await page.evaluate(async () => {
      const dg = await import('./js/dough.js');
      const bl = [{ id: 'corn', pct: 20 }, { id: 't400', pct: 80 }];
      const a = dg.mixHyd(69.6, bl); const b = dg.mixHyd(dg.hydBaseOf({ hyd: 72, blend: [{ id: 'tip00', pct: 40 }, { id: 'manitoba', pct: 60 }] }), bl);
      return { a, b, cap: Math.floor(dg.blendInfo(bl).max + 2) };
    });
    if (pure.a !== pure.b || pure.a > pure.cap) return 'mixHyd: ' + JSON.stringify(pure);
    const run = async (order, start = { kind: 'bread' }) => {
      const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p3 = await c2.newPage();
      await p3.addInitScript((st) => { if (!sessionStorage.x) { localStorage.setItem('dc_lang', 'hr'); localStorage.setItem('dc_dough', JSON.stringify(st)); sessionStorage.x = 1; } }, start);
      await p3.goto(base + '?nosw'); await p3.waitForSelector('.dg-hero');
      await p3.click('.dg-allfl');
      for (const name of order) { await p3.click(`.dg-havechips .dg-hchip:has-text("${name}")`); await p3.waitForTimeout(60); }
      const r = await p3.evaluate(() => { const d = JSON.parse(localStorage.getItem('dc_dough')).bread; return { hyd: d.hyd, blend: JSON.stringify(d.blend), bad: /teško drže/.test(document.querySelector('.dg-flourcard').textContent) }; });
      await c2.close();
      return r;
    };
    const A = await run(['T-400', 'Kukuruzno', 'Tip 00', 'Manitoba']);
    const B = await run(['Kukuruzno', 'T-400', 'Manitoba', 'Tip 00']);
    if (A.blend !== B.blend) return 'ista brašna, druga mješavina: ' + JSON.stringify({ A, B });
    // a wet dough onto a weak flour: the water comes down to what it holds, with no warning
    const C = await run(['T-400', 'Tip 00'], { kind: 'bread', have: ['tip00'], bread: { hyd: 75, blend: [{ id: 'tip00', pct: 100 }] } });
    if (C.hyd > 67 || C.bad) return 'T-400 sa 75 % vode: ' + JSON.stringify(C);
    return (A.hyd === B.hyd && !A.bad && !B.bad) || JSON.stringify({ A, B });
  });

  await check('bez grešaka i bez zahtjeva prema vani', () => (errors.length || outside.length ? JSON.stringify({ errors, outside }) : true));

  await browser.close(); server.close();
  console.log(failed ? `${failed} pao, ${passed} prošlo` : `Sve prošlo (${passed})`);
  process.exit(failed ? 1 : 0);
})();
