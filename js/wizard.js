// =====================================================================
// Step by step: the guide for the first bake. A few plain questions – what,
// what it should be like, how much (the pan or the number), which flours,
// when – and the recipe at the end. It changes the very same settings as the
// full calculator ("Advanced"), so the recipe is there too, to weigh, bake or
// fine-tune.
// =====================================================================
import { L, h, icon } from './base.js';
import { FLOURS, FL, FOC_PANS, POT_FLOUR, TIN_FLOUR, flourTable, dur } from './dough.js';
import { PLAIN, TINS, TRAYS, rateOf, rateText } from './plain.js';

const DESC = {
  pizza: () => L('Loptice tijesta za okrugle pizze', 'Dough balls for round pizzas'),
  bread: () => L('Domaći kruh iz lonca, kalupa ili s lima', 'Home-made bread in a pot, a tin or on a tray'),
  focaccia: () => L('Mekana i rupičasta, s maslinovim uljem, iz pleha', 'Soft and airy, with olive oil, from a tray'),
  brioche: () => L('Mekana slatka peciva s mlijekom, jajima i maslacem', 'Soft sweet rolls with milk, eggs and butter'),
};
const grams = (v) => (v < 10 ? (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString(L('hr', 'en')));
// a number keeps its unit on its line
const nb = (t) => String(t).replace(/ (g|kg|cm|L)\b/g, '\u00a0$1').replace(/~ /g, '~');
const kg = (v) => (v >= 1000 ? `${(Math.round(v / 50) / 20).toLocaleString(L('hr', 'en'))} kg` : `${grams(Math.round(v / 10) * 10)} g`);

export function wizardView(api, { onAdvanced, plain = null }) {
  const root = h('section', { class: 'wz', 'aria-labelledby': 'wz-title' });
  let step = 0;
  let when = null; // the answer to "when", as chosen here (now, today, tomorrow, in 2 days)
  const RISE_STEPS = [
    [() => L('Koje tijesto radiš?', 'Which dough are you making?'), kindStep],
    [() => L('Kakvo tijesto želiš?', 'What should it be like?'), goalStep],
    [() => ({ pizza: L('Koliko pizza?', 'How many pizzas?'), bread: L('U čemu pečeš kruh?', 'What do you bake the bread in?'), focaccia: L('U čemu pečeš focacciu?', 'What do you bake the focaccia in?'), brioche: L('Koliko peciva?', 'How many rolls?') }[api.kind]), amountStep],
    [() => L('Koja brašna imaš kod kuće?', 'Which flours do you have at home?'), flourStep],
    [() => L('Kada treba biti gotovo?', 'When should it be ready?'), whenStep],
    [() => L('Tvoj recept', 'Your recipe'), recipeStep],
  ];
  // a dough that doesn't rise: its kind, how much, the flours, and the recipe – no "when"
  const PLAIN_STEPS = [
    [() => L('Koje tijesto radiš?', 'Which dough are you making?'), kindStep],
    [() => ({ pasta: L('Kakvu tjesteninu radiš?', 'What pasta are you making?'), short: L('Slatko ili slano?', 'Sweet or savoury?'), stretch: L('Štrudla ili štrukli?', 'Strudel or štrukli?') }[plain.active]), pVariantStep],
    [() => ({ pasta: L('Za koliko osoba?', 'For how many people?'), short: L('Koliki je kalup?', 'How big is the tin?'), stretch: L('Kolika je tepsija?', 'How big is the tray?') }[plain.active]), pAmountStep],
    [() => L('Koja brašna imaš kod kuće?', 'Which flours do you have at home?'), pFlourStep],
    [() => L('Tvoj recept', 'Your recipe'), pRecipeStep],
  ];
  const steps = () => (plain?.active ? PLAIN_STEPS : RISE_STEPS);

  // ---- small pieces
  const choice = (on, onclick, ...kids) => h('button', { type: 'button', class: 'wz-choice', role: 'radio', 'aria-checked': String(!!on), onclick }, ...kids);
  const text = (title, sub) => h('span', { class: 'wz-ktext' }, h('strong', {}, title), sub ? h('small', {}, sub) : '');
  // a row of tiles: a picture (or a big value), a name and a line under it
  const tiles = (label, items, cls = '') => h('div', { class: 'wz-field' }, label ? h('span', { class: 'wz-label' }, label) : '',
    h('div', { class: `wz-tiles ${cls}`, role: 'radiogroup', 'aria-label': label || '' }, ...items.map(([on, top, name, sub, fn]) => h('button', { type: 'button', class: 'wz-tile', role: 'radio', 'aria-checked': String(!!on), onclick: fn },
      top ? h('span', { class: 'wz-tpic' }, top) : '', name ? h('strong', {}, name) : '', sub ? h('small', {}, nb(sub)) : ''))));
  function counter(label, value, min, max, unit, set) {
    const go = (d) => { const v = Math.max(min, Math.min(max, value + d)); if (v !== value) set(v); };
    return h('div', { class: 'wz-field wz-counter' }, h('span', { class: 'wz-label' }, label),
      h('div', { class: 'wz-countrow' },
        h('button', { type: 'button', class: 'wz-round', 'aria-label': L('Manje', 'Fewer'), disabled: value <= min, onclick: () => go(-1) }, icon('minus')),
        h('output', { class: 'wz-count' }, String(value), h('small', {}, unit)),
        h('button', { type: 'button', class: 'wz-round', 'aria-label': L('Više', 'More'), disabled: value >= max, onclick: () => go(1) }, icon('plus'))));
  }
  // what comes out of it, in one card
  const result = (what) => { const n = api.numbers(); return h('div', { class: 'wz-result', 'aria-live': 'polite' },
    h('span', { class: 'wz-rbig' }, kg(n.total), h('small', {}, L(' tijesta', ' of dough'))), h('span', {}, nb(`${what ? `${what} · ` : ''}${L(`trebat će ti ${grams(n.flour)} g brašna`, `you'll need ${grams(n.flour)} g of flour`)}`))); };
  const set = (patch) => { api.set(patch); paint(); };
  // a circle the size of the pizza, a rectangle or a circle the shape of the tray
  const disc = (cm) => h('i', { class: 'wz-disc', style: `width:${Math.round(cm * 1.6)}px;height:${Math.round(cm * 1.6)}px` });
  const panPic = (p) => (p.d ? h('i', { class: 'wz-disc', style: `width:${p.d * 1.35}px;height:${p.d * 1.35}px` }) : h('i', { class: 'wz-rect', style: `width:${p.l * 1.1}px;height:${p.w * 1.1}px` }));
  const layer = (n) => h('span', { class: 'wz-layers' }, ...Array.from({ length: n }, () => h('i')));

  // ---- 1. the kind: a tap picks it and goes on
  function kindStep() {
    const pa = plain?.active ?? null;
    const rise = h('div', { class: 'wz-kinds', role: 'radiogroup', 'aria-label': L('Vrsta tijesta', 'Kind of dough') }, ...api.kinds().map((k) => choice(!pa && api.kind === k.id, () => { plain?.setActive(null); api.setKind(k.id); go(1); },
      h('span', { class: 'wz-kic' }, icon(k.ic)), text(k.name, DESC[k.id]?.() ?? ''))));
    if (!plain) return [rise];
    return [h('span', { class: 'wz-group' }, L('Diže se – kvasac ili kiselo tijesto', 'Rises – yeast or sourdough')), rise,
      h('span', { class: 'wz-group' }, L('Bez dizanja', 'No rising')),
      h('div', { class: 'wz-kinds wz-plainkinds', role: 'radiogroup', 'aria-label': L('Bez dizanja', 'No rising') }, ...Object.entries(PLAIN).map(([id, p]) => choice(pa === id, () => { plain.setActive(id); go(1); },
        h('span', { class: 'wz-kic' }, icon(p.ic)), text(p.name(), p.desc()))))];
  }

  // ---- the doughs that don't rise
  const pset = (patch) => { plain.set(patch); paint(); };
  function pVariantStep() {
    const def = PLAIN[plain.active]; const s = plain.s;
    return [h('div', { class: 'wz-whens', role: 'radiogroup', 'aria-label': def.name() }, ...Object.entries(def.variants).map(([k, v]) => choice(s.variant === k, () => { plain.set({ variant: k, main: null, extra: null }); go(1); }, text(v.name(), v.desc()))))];
  }
  const presult = (what) => { const n = plain.numbers(); return h('div', { class: 'wz-result', 'aria-live': 'polite' },
    h('span', { class: 'wz-rbig' }, kg(n.total), h('small', {}, L(' tijesta', ' of dough'))), h('span', {}, nb(`${what ? `${what} · ` : ''}${L(`trebat će ti ${grams(n.flour)} g brašna`, `you'll need ${grams(n.flour)} g of flour`)}`))); };
  function pAmountStep() {
    const kind = plain.active; const s = plain.s;
    if (kind === 'pasta') {
      const unit = L(s.people === 1 ? ' osoba' : s.people < 5 ? ' osobe' : ' osoba', s.people === 1 ? ' person' : ' people');
      return [counter(L('Broj osoba', 'Number of people'), s.people, 1, 12, unit, (v) => pset({ people: v })),
        tiles(L('Porcija', 'Portion'), [[100, L('Glavno jelo', 'Main course'), L('100 g brašna po osobi', '100 g flour each')], [70, L('Predjelo', 'Starter'), L('70 g brašna po osobi', '70 g flour each')]]
          .map(([g, t, sub]) => [s.portion === g, '', t, sub, () => pset({ portion: g })]), 'is-2'),
        presult()];
    }
    if (kind === 'short') return [tiles(L('Promjer kalupa za tart', 'Diameter of the tart tin'), Object.entries(TINS).map(([c, g]) => [s.tin === Number(c), disc(Number(c) * 0.9), `Ø ${c} cm`, `${g} g`, () => pset({ tin: Number(c) })]), 'is-3'),
      h('p', { class: 'wz-hint' }, L('Dno i nizak rub, debljine 3–4 mm.', 'The base and a low side, 3–4 mm thick.')), presult()];
    return [tiles(L('Tepsija (cm)', 'Tray (cm)'), Object.entries(TRAYS).map(([k, [w, l]]) => [s.tray === k, panPic({ w, l }), `${w} × ${l}`, '', () => pset({ tray: k })]), 'is-3'),
      h('p', { class: 'wz-hint' }, s.variant === 'strukli' ? L('Toliko štrukla stane u tepsiju u jednom sloju.', 'As many štrukli as fit the tray in one layer.') : L('Za dvije štrudle koje stanu jedna uz drugu.', 'For two strudels side by side.')), presult()];
  }
  function pFlourStep() {
    const have = plain.have; const s = plain.s; const R = rateOf(plain.active, s); const v = PLAIN[plain.active].variants[s.variant];
    const n = plain.numbers();
    const toggle = (id) => { const next = have.includes(id) ? have.filter((x) => x !== id) : [...have, id]; if (next.length) { plain.setHave(next); paint(); } };
    return [h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, v.hint())),
      h('div', { class: 'wz-flours' }, ...FLOURS.map((f) => { const [t, cls] = rateText(R[f.id]); return h('button', { type: 'button', class: 'dg-hchip pl-chip', 'aria-pressed': String(have.includes(f.id)), onclick: () => toggle(f.id) },
        h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name(), h('small', { class: `pl-rate is-${cls}` }, t)); })),
      h('div', { class: 'wz-mix' }, h('span', { class: 'wz-label' }, L('Tvoja mješavina', 'Your mix')),
        h('div', { class: 'wz-mixbar', 'aria-hidden': 'true' }, ...n.flours.map((b) => h('i', { style: `flex-grow:${b.pct};background:${FL[b.id].c}` }))),
        h('b', {}, n.flours.map((b) => `${FL[b.id].name()} ${Math.round(b.pct)} %`).join(' + '))),
      ...n.notes.map(([k, t]) => h('p', { class: `dg-warn is-${k}` }, icon(k === 'tip' ? 'idea' : 'alert'), h('span', {}, t))),
      h('p', { class: 'wz-hint' }, L('Udio drugog brašna podesiš u naprednom načinu. Ne znaš koje je koje? ', 'Set a share of another flour in Advanced. Not sure which is which? '), h('button', { type: 'button', class: 'dg-link', onclick: () => flourTable(have) }, L('Vodič kroz brašna', 'The flour guide')))];
  }
  function pRecipeStep() {
    const n = plain.numbers(); const def = PLAIN[plain.active]; const s = plain.s; const v = def.variants[s.variant];
    const row = (name, g, sub = '') => h('li', {}, h('span', {}, name, sub ? h('small', {}, sub) : ''), h('b', {}, `${grams(g)} g`));
    const total = n.steps.reduce((a, x) => a + x[2], 0);
    const what = plain.active === 'pasta' ? L(`${def.name()} za ${s.people} ${s.people === 1 ? 'osobu' : s.people < 5 ? 'osobe' : 'osoba'}`, `${def.name()} for ${s.people}`)
      : plain.active === 'short' ? L(`${def.name()} za kalup Ø ${s.tin} cm`, `${def.name()} for a ${s.tin} cm tin`) : L(`${def.name()} za tepsiju ${TRAYS[s.tray].join(' × ')} cm`, `${def.name()} for a ${TRAYS[s.tray].join(' × ')} cm tray`);
    return [
      h('div', { class: 'wz-sum' }, h('strong', {}, what), h('small', {}, [v.name(), L(`${grams(n.total)} g tijesta`, `${grams(n.total)} g of dough`), L(`ukupno ${dur(total)}`, `${dur(total)} in all`)].join(' · '))),
      h('h3', { class: 'wz-sub' }, L('Sastojci', 'Ingredients')),
      h('ul', { class: 'wz-ing' }, ...n.flours.map((f) => row(`${L('Brašno', 'Flour')} ${FL[f.id].name()}`, f.g)), ...n.items.map((x) => row(x.name, x.g, x.sub))),
      h('h3', { class: 'wz-sub' }, L('Postupak', 'Method')),
      h('ol', { class: 'wz-steps' }, ...n.steps.map(([, name, min], i) => h('li', {}, h('b', {}, `${i + 1}.`), h('span', {}, name, h('small', {}, dur(min)))))),
      h('div', { class: 'wz-final' },
        h('button', { type: 'button', class: 'if-btn is-primary wz-go', onclick: () => onAdvanced('bake') }, icon('timer'), h('span', {}, L('Kreni – postupak s timerima', 'Go – the method with timers'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('weigh') }, icon('scale'), h('span', {}, L('Vagaj i označavaj', 'Weigh and tick off'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('recipe') }, L('Fino podesi u naprednom načinu', 'Fine-tune in Advanced')),
        h('button', { type: 'button', class: 'dg-link wz-again', onclick: () => go(-step) }, L('Kreni ispočetka', 'Start over')))];
  }

  // ---- 2. what it should be like: that picks the flours, the water and the rise
  function goalStep() {
    const cur = api.s.goal ?? null;
    const pick = (id) => { api.setGoal(id); go(1); };
    return [h('p', { class: 'wz-hint' }, L('Prema tome biramo brašna, količinu vode i dizanje.', 'This picks the flours, the water and the rise.')),
      h('div', { class: 'wz-whens', role: 'radiogroup', 'aria-label': L('Kakvo tijesto', 'What it should be like') },
        ...api.goals().map((g) => choice(cur === g.id, () => pick(g.id), text(g.name(), g.desc()))),
        choice(!cur, () => pick(null), text(L('Svejedno – neka kalkulator odluči', 'Either way – let the calculator decide'), L('Provjeren recept za ovu vrstu tijesta', 'A tried recipe for this kind of dough'))))];
  }

  // ---- 3. how much: the number and size, or the pan it bakes in
  function amountStep() {
    const s = api.s; const kind = api.kind;
    if (kind === 'pizza') {
      const sizes = [[200, 26, L('Mala', 'Small')], [250, 30, L('Srednja', 'Medium')], [300, 33, L('Velika', 'Large')]];
      return [counter(L('Broj pizza', 'Number of pizzas'), s.balls, 1, 16, L(s.balls === 1 ? ' pizza' : s.balls < 5 ? ' pizze' : ' pizza', s.balls === 1 ? ' pizza' : ' pizzas'), (v) => set({ by: 'balls', balls: v })),
        tiles(L('Veličina', 'Size'), sizes.map(([g, cm, t]) => [s.ball === g, disc(cm), t, L(`Ø ${cm} cm · ${g} g`, `Ø ${cm} cm · ${g} g`), () => set({ by: 'balls', ball: g })]), 'is-3'),
        result(L(`${s.balls} × ${s.ball} g`, `${s.balls} × ${s.ball} g`))];
    }
    if (kind === 'brioche') {
      const sizes = [[40, 20, L('Mala', 'Small'), L('za doručak', 'for breakfast')], [60, 26, L('Srednja', 'Medium'), L('klasična', 'classic')], [85, 32, L('Velika', 'Large'), L('za burgere', 'for burgers')]];
      return [counter(L('Broj peciva', 'Number of rolls'), s.balls, 4, 30, L(' kom', ' rolls'), (v) => set({ balls: v })),
        tiles(L('Veličina', 'Size'), sizes.map(([g, px, t, sub]) => [s.ball === g, disc(px * 0.75), t, `${g} g · ${sub}`, () => set({ ball: g })]), 'is-3'),
        result(`${s.balls} × ${s.ball} g`)];
    }
    if (kind === 'focaccia') {
      const name = (p) => (p.d ? `Ø ${p.d}` : `${p.w} × ${p.l}`);
      return [tiles(L('Pleh ili kalup (cm)', 'Tray or tin (cm)'), FOC_PANS.filter((p) => p.id !== 'custom').map((p) => [s.fpan === p.id, panPic(p), name(p), '', () => set({ by: 'pan', fpan: p.id })]), 'is-pans'),
        tiles(L('Debljina', 'Thickness'), [['thin', 2, L('Tanka', 'Thin'), L('hrskava', 'crisp')], ['classic', 3, L('Klasična', 'Classic'), L('oko 2 cm', 'about 2 cm')], ['thick', 4, L('Visoka', 'Thick'), L('mekana, pahuljasta', 'soft, fluffy')]]
          .map(([k, n, t, sub]) => [s.thick === k, layer(n), t, sub, () => set({ by: 'pan', thick: k })]), 'is-3'),
        result()];
    }
    // bread: what it bakes in, then its size
    const pan = s.by === 'pan' ? s.pan : 'tray';
    const loaf = (g) => L(`štruca od ~${kg(g * 1.75)}`, `a loaf of ~${kg(g * 1.75)}`);
    const parts = [tiles('', [
      ['pot', 'pot', L('Lonac', 'Pot'), L('lijevano željezo, najljepša kora', 'cast iron, the best crust')],
      ['tin', 'tin', L('Kalup', 'Loaf tin'), L('pravilna štruca', 'an even loaf')],
      ['tray', 'tray', L('Lim', 'Tray'), L('štruca slobodnog oblika', 'a free-form loaf')]]
      .map(([k, ic, t, sub]) => [pan === k, icon(ic), t, sub, () => set(k === 'tray' ? { by: 'pan', pan: 'tray', flour: [300, 500, 750, 1000].includes(s.flour) ? s.flour : 500 } : { by: 'pan', pan: k })]), 'is-3 is-pantype')];
    if (pan === 'pot') parts.push(tiles(L('Veličina lonca', 'Size of the pot'), Object.entries(POT_FLOUR).map(([l, g]) => [s.potSize === Number(l), h('b', { class: 'wz-tval' }, `${l} L`), '', loaf(g), () => set({ potSize: Number(l) })]), 'is-sizes'));
    else if (pan === 'tin') parts.push(tiles(L('Duljina kalupa', 'Length of the tin'), Object.entries(TIN_FLOUR).map(([c, g]) => [s.tinSize === Number(c), h('b', { class: 'wz-tval' }, `${c} cm`), '', loaf(g), () => set({ tinSize: Number(c) })]), 'is-sizes'));
    else parts.push(tiles(L('Koliko kruha', 'How much bread'), [[300, L('Mala štruca', 'A small loaf')], [500, L('Srednja štruca', 'A medium loaf')], [750, L('Velika štruca', 'A large loaf')], [1000, L('Dvije štruce', 'Two loaves')]]
      .map(([g, t]) => [s.flour === g, h('b', { class: 'wz-tval' }, `${grams(g)} g`), '', t, () => set({ flour: g })]), 'is-sizes'));
    parts.push(result(pan === 'tray' ? '' : L('tijesto taman stane u posudu', 'the dough just fits the pan')));
    return parts;
  }

  // ---- 4. the flours in the house: the calculator makes the mix for the dough wanted
  function flourStep() {
    const have = api.have;
    const toggle = (id) => { const next = have.includes(id) ? have.filter((x) => x !== id) : [...have, id]; if (next.length) { api.setHave(next); paint(); } };
    const goal = api.goals().find((g) => g.id === api.s.goal);
    const add = api.betterWith();
    return [h('p', { class: 'wz-hint' }, L('Označi sva brašna koja imaš – od njih ćemo složiti najbolju mješavinu', 'Tick every flour you have – we’ll make the best mix of them'), goal ? L(` za tijesto „${goal.name().toLowerCase()}”.`, ` for "${goal.name().toLowerCase()}".`) : '.'),
      h('div', { class: 'wz-flours' }, ...FLOURS.map((f) => h('button', { type: 'button', class: 'dg-hchip', 'aria-pressed': String(have.includes(f.id)), onclick: () => toggle(f.id) },
        h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name()))),
      h('div', { class: 'wz-mix' }, h('span', { class: 'wz-label' }, L('Tvoja mješavina', 'Your mix')),
        h('div', { class: 'wz-mixbar', 'aria-hidden': 'true' }, ...api.s.blend.map((b) => h('i', { style: `flex-grow:${b.pct};background:${FL[b.id].c}` }))),
        h('b', {}, api.s.blend.map((b) => `${FL[b.id].name()} ${Math.round(b.pct)} %`).join(' + ')),
        h('small', {}, L(`${api.s.hyd} % vode u odnosu na brašno`, `${api.s.hyd} % water to the flour`))),
      add.length ? h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, L(`Savjet: s brašnom ${add.map((id) => FL[id].name()).join(' i ')} bi tijesto bilo još bolje – ako ga imaš, označi ga.`, `Tip: with ${add.map((id) => FL[id].name()).join(' and ')} the dough would be even better – tick it if you have it.`))) : '',
      h('p', { class: 'wz-hint' }, L('Ne znaš koje je koje? ', 'Not sure which is which? '), h('button', { type: 'button', class: 'dg-link', onclick: () => flourTable(have) }, L('Vodič kroz brašna', 'The flour guide'))),
      ...seedsPick()];
  }
  // seeds in the bread: none, some, lots – as a share of the flour, soaked first in as much water
  function seedsPick() {
    if (api.kind !== 'bread') return [];
    const cur = api.s.seeds ?? 0; const fl = api.numbers().flour;
    const opts = [[0, L('Bez sjemenki', 'No seeds'), L('klasičan kruh', 'a plain loaf')], [8, L('Malo', 'Some'), L(`${grams(fl * 0.08)} g · za okus`, `${grams(fl * 0.08)} g · for taste`)], [15, L('Puno', 'Lots'), L(`${grams(fl * 0.15)} g · hrskavo`, `${grams(fl * 0.15)} g · crunchy`)]];
    const near = opts.reduce((a, o) => (Math.abs(o[0] - cur) < Math.abs(a[0] - cur) ? o : a))[0];
    return [tiles(L('Sjemenke', 'Seeds'), opts.map(([v, t, sub]) => [near === v, '', t, sub, () => set({ seeds: v })]), 'is-3'),
      cur > 0 ? h('p', { class: 'wz-hint' }, L('Suncokret, bundeva, lan, sezam… Namoče se u jednako toliko vruće vode barem 30 minuta, pa idu u tijesto na kraju miješenja.', 'Sunflower, pumpkin, flax, sesame… They soak in as much hot water for at least 30 minutes and go into the dough at the end of kneading.')) : ''];
  }

  // ---- 5. when: now, or ready on a day at a time; the fridge comes with a later day
  function whenStep() {
    const p = api.plan; const s = api.s;
    when ??= p.mode === 'now' ? 'now' : api.dayOf(p.ready);
    const at = p.at || '19:00';
    const pick = (w, t = at) => { when = w; api.setPlan(w === 'now' ? { mode: 'now', fridge: false } : { mode: 'ready', day: w, at: t, fridge: w >= 1 }); paint(); };
    // a goal with its own long rise (two days in the fridge): the days it doesn't fit can't be picked
    const fixed = api.goals().find((g) => g.id === s.goal)?.set?.coldH;
    const need = api.schedule().total * 60_000;
    const readyOn = (day, t) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + day); const [hh, mm] = String(t).split(':').map(Number); return d.getTime() + ((hh || 0) * 60 + (mm || 0)) * 60_000; };
    const tooSoon = (w) => !!fixed && w !== 'now' && readyOn(w, at) - need < Date.now();
    const opts = [['now', L('Odmah počinjem', 'Starting now'), fixed ? L(`Tijesto ide u hladnjak – gotovo ${api.clock(Date.now() + need)}`, `The dough goes in the fridge – ready ${api.clock(Date.now() + need)}`) : L('Bez hladnjaka – gotovo za nekoliko sati', 'No fridge – ready in a few hours')],
      [0, L('Danas', 'Today'), L('U vrijeme koje odabereš', 'At the time you pick')],
      [1, L('Sutra', 'Tomorrow'), L('Tijesto prenoći u hladnjaku – više okusa', 'The dough spends the night in the fridge – more flavour')],
      [2, L('Prekosutra', 'In 2 days'), L('Dulje u hladnjaku – najviše okusa', 'Longer in the fridge – the most flavour')],
      ...(fixed ? [[3, L('Za tri dana', 'In 3 days'), L('U vrijeme koje odabereš', 'At the time you pick')]] : [])];
    const timeIn = h('input', { type: 'time', class: 'ed-input wz-time', value: at, 'aria-label': L('Gotovo do', 'Ready by') });
    timeIn.addEventListener('change', () => pick(when, timeIn.value || '19:00'));
    const sc = api.schedule(); const note = api.planNote();
    const parts = [h('div', { class: 'wz-whens', role: 'radiogroup', 'aria-label': L('Kada', 'When') }, ...opts.map(([w, t, d]) => { const b = choice(when === w, () => pick(w), text(t, tooSoon(w) ? L(`Prerano – ovo tijesto treba ${dur(need / 60_000)}`, `Too soon – this dough needs ${dur(need / 60_000)}`) : d)); b.disabled = tooSoon(w) && when !== w; return b; }))];
    if (when !== 'now') parts.push(h('label', { class: 'wz-field wz-timerow' }, h('span', { class: 'wz-label' }, L('Gotovo do', 'Ready by')), timeIn));
    if (api.kind !== 'brioche') parts.push(tiles(L('Tijesto diže', 'It rises with'), [['yeast', L('Kvasac', 'Yeast'), L('suhi ili svježi', 'dry or fresh')], ['sour', L('Kiselo tijesto', 'Sourdough'), L('aktivni starter', 'an active starter')]]
      .map(([k, t, sub]) => [(s.leaven === 'sour' ? 'sour' : 'yeast') === k, '', t, sub, () => { api.setPlan(when === 'now' ? { mode: 'now', fridge: false, leaven: k } : { mode: 'ready', day: when, at, fridge: when >= 1, leaven: k }); paint(); }]), 'is-2'));
    const rise = [L(`${dur(s.room * 60)} na sobnoj temperaturi`, `${dur(s.room * 60)} at room temperature`), s.cold ? L(`${dur(s.coldH * 60)} u hladnjaku`, `${dur(s.coldH * 60)} in the fridge`) : ''].filter(Boolean).join(' + ');
    parts.push(h('div', { class: 'wz-plan' },
      h('div', {}, h('small', {}, L('Počni', 'Start')), h('b', {}, api.clock(sc.start))),
      h('div', {}, h('small', {}, L('Gotovo', 'Ready')), h('b', {}, api.clock(sc.end))),
      h('p', {}, L('Dizanje: ', 'Rising: '), rise)));
    const startH = new Date(sc.start).getHours();
    if (sc.start < Date.now() - 5 * 60_000) parts.push(h('p', { class: 'dg-warn is-warn' }, icon('alert'), h('span', {}, L(`Ovo tijesto treba ${dur(sc.total)} – za to vrijeme je prekasno. Odaberi kasniji dan.`, `This dough needs ${dur(sc.total)} – too late for that time. Pick a later day.`))));
    else if (when !== 'now' && (startH >= 23 || startH < 6)) parts.push(h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, L(`Početak pada usred noći (${api.clock(sc.start)}). Odaberi drugo vrijeme ili dan.`, `The start falls in the middle of the night (${api.clock(sc.start)}). Pick another time or day.`))));
    if (note?.note === 'short') parts.push(h('p', { class: 'dg-warn is-warn' }, icon('alert'), h('span', {}, L(`Premalo je vremena za dobro dizanje – najranije može biti gotovo ${api.clock(Date.now() + note.earliest * 60_000)}. Odaberi kasnije vrijeme ili drugi dan.`, `Too little time for a good rise – the earliest it can be ready is ${api.clock(Date.now() + note.earliest * 60_000)}. Pick a later time or another day.`))));
    return parts;
  }

  // ---- 6. the recipe: what to weigh and the plan; then on to baking, weighing or fine-tuning
  function recipeStep() {
    const n = api.numbers(); const s = api.s; const rich = api.kind === 'brioche';
    const row = (name, g, sub = '') => h('li', {}, h('span', {}, name, sub ? h('small', {}, sub) : ''), h('b', {}, `${grams(g)} g`));
    const ing = [
      ...n.flours.filter((f) => f.g >= 1).map((f) => row(`${L('Brašno', 'Flour')} ${FL[f.id].name()}`, f.g)),
      row(rich ? L('Mlijeko', 'Milk') : L('Voda', 'Water'), n.water, L(`temperatura ${n.waterTemp} °C`, `at ${n.waterTemp} °C`)),
      n.eggs > 0 ? row(L('Jaja', 'Eggs'), n.eggs, L(`otprilike ${(Math.round(n.eggN * 10) / 10).toLocaleString('hr')} kom`, `about ${Math.round(n.eggN * 10) / 10} eggs`)) : '',
      n.butter > 0 ? row(L('Maslac', 'Butter'), n.butter, L('omekšan', 'softened')) : '',
      row(L('Sol', 'Salt'), n.salt),
      n.oil >= 1 ? row(L('Maslinovo ulje', 'Olive oil'), n.oil) : '',
      n.honey >= 0.5 ? row(rich ? L('Šećer', 'Sugar') : L('Med ili šećer', 'Honey or sugar'), n.honey) : '',
      n.seeds >= 1 ? row(L('Sjemenke', 'Seeds'), n.seeds, L(`namočene u ${grams(n.soak)} ml vruće vode`, `soaked in ${grams(n.soak)} ml hot water`)) : '',
      n.sour ? row(L('Kiselo tijesto (aktivni starter)', 'Sourdough (active starter)'), n.starter, L('nahranjeno 1 : 1', 'fed 1 : 1'))
        : row(L('Suhi kvasac', 'Dry yeast'), n.dry, L(`ili ${grams(n.fresh)} g svježeg`, `or ${grams(n.fresh)} g fresh`)),
    ].filter(Boolean);
    const sc = api.schedule();
    const goal = api.goals().find((g) => g.id === s.goal);
    const what = { pizza: L(`${s.balls} × pizza od ${grams(n.piece)} g`, `${s.balls} pizzas of ${grams(n.piece)} g`), brioche: L(`${s.balls} peciva od ${grams(n.piece)} g`, `${s.balls} rolls of ${grams(n.piece)} g`) }[api.kind]
      ?? L(`${kg(n.total)} tijesta`, `${kg(n.total)} of dough`);
    return [
      h('div', { class: 'wz-sum' }, h('strong', {}, what), h('small', {}, [goal ? goal.name() : '', L(`${s.hyd} % vode`, `${s.hyd} % water`), L(`počni ${api.clock(sc.start)}`, `start ${api.clock(sc.start)}`), L(`gotovo ${api.clock(sc.end)}`, `ready ${api.clock(sc.end)}`)].filter(Boolean).join(' · '))),
      h('h3', { class: 'wz-sub' }, L('Sastojci', 'Ingredients')), h('ul', { class: 'wz-ing' }, ...ing),
      h('h3', { class: 'wz-sub' }, L('Raspored', 'Timeline')),
      h('ol', { class: 'wz-steps' }, ...sc.steps.map(([id, name, min]) => h('li', {}, h('b', {}, api.clock(sc.at[id])), h('span', {}, name, h('small', {}, dur(min)))))),
      h('div', { class: 'wz-final' },
        h('button', { type: 'button', class: 'if-btn is-primary wz-go', onclick: () => onAdvanced('bake') }, icon('oven'), h('span', {}, L('Kreni s pečenjem – korak po korak', 'Start baking – step by step'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('weigh') }, icon('scale'), h('span', {}, L('Vagaj i označavaj', 'Weigh and tick off'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('recipe') }, L('Fino podesi u naprednom načinu', 'Fine-tune in Advanced')),
        h('button', { type: 'button', class: 'dg-link wz-again', onclick: () => { when = null; go(-step); } }, L('Kreni ispočetka', 'Start over')))];
  }

  // ---- the frame: progress, the question, the answers, back and next
  function go(d) { step = Math.max(0, Math.min(steps().length - 1, step + d)); paint(); scrollTo({ top: 0, behavior: 'instant' }); root.querySelector('h2')?.focus({ preventScroll: true }); }
  function paint() {
    const STEPS = steps();
    step = Math.min(step, STEPS.length - 1);
    const [title, body] = STEPS[step];
    const last = step === STEPS.length - 1;
    root.replaceChildren(
      h('div', { class: 'wz-top' }, h('span', { class: 'wz-stepno' }, L(`Korak ${step + 1} od ${STEPS.length}`, `Step ${step + 1} of ${STEPS.length}`)),
        h('div', { class: 'wz-progress', 'aria-hidden': 'true' }, ...STEPS.map((_, i) => h('i', { class: i <= step ? 'is-on' : '' })))),
      h('h2', { class: 'wz-title', id: 'wz-title', tabindex: '-1' }, title()),
      h('div', { class: 'wz-body' }, ...body()),
      h('div', { class: 'wz-nav' },
        step > 0 ? h('button', { type: 'button', class: 'if-btn wz-back', onclick: () => go(-1) }, L('Natrag', 'Back')) : h('span'),
        last ? h('span') : h('button', { type: 'button', class: 'if-btn is-primary wz-next', onclick: () => go(1) }, step === STEPS.length - 2 ? L('Pokaži recept', 'Show the recipe') : L('Dalje', 'Next'), h('span', { 'aria-hidden': 'true' }, ' →'))));
  }
  root.__show = () => { paint(); };
  paint();
  return root;
}
