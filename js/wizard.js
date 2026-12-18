// =====================================================================
// Step by step: the guide for the first bake. A few plain questions – what,
// how much (the pan or the number), which flours, when – and the recipe at
// the end. It changes the very same settings as the full calculator
// ("Advanced"), so the recipe is there too, to weigh, bake or fine-tune.
// =====================================================================
import { L, h, icon } from './base.js';
import { FLOURS, FL, FOC_PANS, POT_FLOUR, TIN_FLOUR, flourTable, dur } from './dough.js';

const DESC = {
  pizza: () => L('Loptice tijesta za okrugle pizze', 'Dough balls for round pizzas'),
  bread: () => L('Domaći kruh u loncu, kalupu ili na limu', 'Home-made bread in a pot, a tin or on a tray'),
  focaccia: () => L('Mekana i rupičasta, s maslinovim uljem, u plehu', 'Soft and airy, with olive oil, in a tray'),
  brioche: () => L('Mekana slatka peciva s mlijekom, jajima i maslacem', 'Soft sweet rolls with milk, eggs and butter'),
};
const grams = (v) => (v < 10 ? (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString(L('hr', 'en')));

export function wizardView(api, { onAdvanced }) {
  const root = h('section', { class: 'wz', 'aria-labelledby': 'wz-title' });
  let step = 0;
  let when = null; // the answer to "when", as chosen here (now, today, tomorrow, in 2 days)
  const STEPS = [
    [L('Što pečeš?', 'What are you baking?'), kindStep],
    [L('Koliko?', 'How much?'), amountStep],
    [L('Koja brašna imaš?', 'Which flours do you have?'), flourStep],
    [L('Kada želiš da bude gotovo?', 'When should it be ready?'), whenStep],
    [L('Tvoj recept', 'Your recipe'), recipeStep],
  ];

  // ---- small pieces
  const choice = (on, onclick, ...kids) => h('button', { type: 'button', class: 'wz-choice', role: 'radio', 'aria-checked': String(!!on), onclick }, ...kids);
  const chips = (label, items) => h('div', { class: 'wz-field' }, label ? h('span', { class: 'wz-label' }, label) : '',
    h('div', { class: 'pd-seg wz-chips', role: 'radiogroup', 'aria-label': label || '' }, ...items.map(([on, text, fn]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(!!on), onclick: fn }, text))));
  function counter(label, value, min, max, set) {
    const out = h('output', { class: 'wz-count' }, String(value));
    const go = (d) => { const v = Math.max(min, Math.min(max, value + d)); if (v !== value) set(v); };
    return h('div', { class: 'wz-field wz-counter' }, h('span', { class: 'wz-label' }, label),
      h('div', { class: 'wz-countrow' },
        h('button', { type: 'button', class: 'wz-round', 'aria-label': L('Manje', 'Fewer'), disabled: value <= min, onclick: () => go(-1) }, icon('minus')), out,
        h('button', { type: 'button', class: 'wz-round', 'aria-label': L('Više', 'More'), disabled: value >= max, onclick: () => go(1) }, icon('plus'))));
  }
  const result = () => { const n = api.numbers(); return h('p', { class: 'wz-result', 'aria-live': 'polite' }, L('Treba ', 'It takes '), h('b', {}, `${grams(n.flour)} g`), L(' brašna · ukupno ', ' of flour · '), h('b', {}, `${grams(n.total)} g`), L(' tijesta', ' of dough in all')); };
  const set = (patch) => { api.set(patch); paint(); };

  // ---- 1. the kind: a tap picks it and goes on
  function kindStep() {
    return [h('div', { class: 'wz-kinds', role: 'radiogroup', 'aria-label': L('Vrsta tijesta', 'Kind of dough') }, ...api.kinds().map((k) => choice(api.kind === k.id, () => { api.setKind(k.id); go(1); },
      h('span', { class: 'wz-kic' }, icon(k.ic)), h('span', { class: 'wz-ktext' }, h('strong', {}, k.name), h('small', {}, DESC[k.id]?.() ?? '')))))];
  }

  // ---- 2. how much: the number and size, or the pan it bakes in
  function amountStep() {
    const s = api.s; const kind = api.kind;
    if (kind === 'pizza') {
      const sizes = [[200, L('Mala · ~26 cm', 'Small · ~26 cm')], [250, L('Klasična · ~30 cm', 'Classic · ~30 cm')], [300, L('Velika · ~33 cm', 'Big · ~33 cm')]];
      return [counter(L('Broj pizza', 'Number of pizzas'), s.balls, 1, 16, (v) => set({ by: 'balls', balls: v })),
        chips(L('Veličina', 'Size'), sizes.map(([g, t]) => [s.ball === g, t, () => set({ by: 'balls', ball: g })])),
        h('p', { class: 'wz-hint' }, L(`Loptica od ${s.ball} g.`, `A ${s.ball} g ball each.`)), result()];
    }
    if (kind === 'brioche') {
      const sizes = [[40, L('Mala · 40 g', 'Small · 40 g')], [60, L('Klasična · 60 g', 'Classic · 60 g')], [85, L('Velika · 85 g', 'Big · 85 g')]];
      return [counter(L('Broj peciva', 'Number of rolls'), s.balls, 4, 30, (v) => set({ balls: v })),
        chips(L('Veličina', 'Size'), sizes.map(([g, t]) => [s.ball === g, t, () => set({ ball: g })])), result()];
    }
    if (kind === 'focaccia') {
      const name = (p) => (p.d ? L(`Okrugli Ø ${p.d} cm`, `Round Ø ${p.d} cm`) : `${p.w} × ${p.l} cm`);
      return [chips(L('Pleh ili kalup', 'Tray or tin'), FOC_PANS.filter((p) => p.id !== 'custom').map((p) => [s.fpan === p.id, name(p), () => set({ by: 'pan', fpan: p.id })])),
        chips(L('Debljina', 'Thickness'), [['thin', L('Tanka', 'Thin')], ['classic', L('Klasična', 'Classic')], ['thick', L('Visoka', 'Thick')]].map(([k, t]) => [s.thick === k, t, () => set({ by: 'pan', thick: k })])),
        h('p', { class: 'wz-hint' }, L('Brašno se izračuna prema veličini pleha i debljini.', 'The flour is worked out from the tray’s size and the thickness.')), result()];
    }
    // bread: what it bakes in
    const pan = s.by === 'pan' ? s.pan : 'tray';
    const parts = [chips(L('U čemu pečeš?', 'What do you bake it in?'), [['pot', L('Lonac od lijevanog željeza', 'Cast-iron pot')], ['tin', L('Kalup', 'Loaf tin')], ['tray', L('Na limu', 'On a tray')]]
      .map(([k, t]) => [pan === k, t, () => set(k === 'tray' ? { by: 'pan', pan: 'tray', flour: [300, 500, 750, 1000].includes(s.flour) ? s.flour : 500 } : { by: 'pan', pan: k })]))];
    if (pan === 'pot') parts.push(chips(L('Veličina lonca', 'Size of the pot'), Object.keys(POT_FLOUR).map(Number).map((l) => [s.potSize === l, `${l} L`, () => set({ potSize: l })])));
    else if (pan === 'tin') parts.push(chips(L('Duljina kalupa', 'Length of the tin'), Object.keys(TIN_FLOUR).map(Number).map((c) => [s.tinSize === c, `${c} cm`, () => set({ tinSize: c })])));
    else parts.push(chips(L('Koliko brašna', 'How much flour'), [300, 500, 750, 1000].map((g) => [s.flour === g, `${grams(g)} g`, () => set({ flour: g })])));
    parts.push(h('p', { class: 'wz-hint' }, pan === 'tray' ? L('500 g brašna je jedna srednja štruca.', '500 g of flour makes one medium loaf.') : L('Brašno se izračuna prema posudi – tijesto taman stane.', 'The flour is worked out from the pan – the dough just fits.')), result());
    return parts;
  }

  // ---- 3. the flours in the house: the calculator makes the mix
  function flourStep() {
    const have = api.have;
    const toggle = (id) => { const next = have.includes(id) ? have.filter((x) => x !== id) : [...have, id]; if (next.length) { api.setHave(next); paint(); } };
    return [h('p', { class: 'wz-hint' }, L('Označi sva brašna koja imaš doma. Kalkulator sam složi najbolju mješavinu za ovo tijesto.', 'Tick every flour you have at home. The calculator makes the best mix for this dough by itself.')),
      h('div', { class: 'wz-flours' }, ...FLOURS.map((f) => h('button', { type: 'button', class: 'dg-hchip', 'aria-pressed': String(have.includes(f.id)), onclick: () => toggle(f.id) },
        h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name()))),
      h('div', { class: 'wz-mix' }, h('span', { class: 'wz-label' }, L('Mješavina za tvoje tijesto', 'The mix for your dough')),
        h('b', {}, api.s.blend.map((b) => `${FL[b.id].name()} ${Math.round(b.pct)} %`).join(' + '))),
      h('p', { class: 'wz-hint' }, L('Ne znaš koje je koje? ', 'Not sure which is which? '), h('button', { type: 'button', class: 'dg-link', onclick: () => flourTable(have) }, L('Vodič kroz brašna', 'The flour guide')))];
  }

  // ---- 4. when: now, or ready on a day at a time; the fridge comes with a later day
  function whenStep() {
    const p = api.plan; const s = api.s;
    when ??= p.mode === 'now' ? 'now' : api.dayOf(p.ready);
    const at = p.at || '19:00';
    const pick = (w, t = at) => { when = w; api.setPlan(w === 'now' ? { mode: 'now', fridge: false } : { mode: 'ready', day: w, at: t, fridge: w >= 1 }); paint(); };
    const opts = [['now', L('Počinjem sada', 'Starting now'), L('Što prije – bez hladnjaka', 'As soon as it can be – no fridge')],
      [0, L('Danas', 'Today'), L('U vrijeme koje odabereš', 'At the time you pick')],
      [1, L('Sutra', 'Tomorrow'), L('Noć u hladnjaku – više okusa', 'A night in the fridge – more flavour')],
      [2, L('Prekosutra', 'In 2 days'), L('Duže u hladnjaku – najviše okusa', 'Longer in the fridge – the most flavour')]];
    const timeIn = h('input', { type: 'time', class: 'ed-input wz-time', value: at, 'aria-label': L('Gotovo u', 'Ready at') });
    timeIn.addEventListener('change', () => pick(when, timeIn.value || '19:00'));
    const sc = api.schedule(); const note = api.planNote();
    const parts = [h('div', { class: 'wz-whens', role: 'radiogroup', 'aria-label': L('Kada', 'When') }, ...opts.map(([w, t, d]) => choice(when === w, () => pick(w), h('span', { class: 'wz-ktext' }, h('strong', {}, t), h('small', {}, d)))))];
    if (when !== 'now') parts.push(h('label', { class: 'wz-field wz-timerow' }, h('span', { class: 'wz-label' }, L('Gotovo u', 'Ready at')), timeIn));
    if (api.kind !== 'brioche') parts.push(chips(L('Diže se s', 'Rises with'), [['yeast', L('Kvascem', 'Yeast')], ['sour', L('Kiselim tijestom', 'Sourdough')]].map(([k, t]) => [(s.leaven === 'sour' ? 'sour' : 'yeast') === k, t, () => { api.setPlan(when === 'now' ? { mode: 'now', fridge: false, leaven: k } : { mode: 'ready', day: when, at, fridge: when >= 1, leaven: k }); paint(); }])));
    const rise = [L(`${dur(s.room * 60)} na sobnoj temperaturi`, `${dur(s.room * 60)} at room temperature`), s.cold ? L(`${dur(s.coldH * 60)} u hladnjaku`, `${dur(s.coldH * 60)} in the fridge`) : ''].filter(Boolean).join(' + ');
    parts.push(h('div', { class: 'wz-plan' },
      h('p', {}, L('Počni: ', 'Start: '), h('b', {}, api.clock(sc.start)), ' · ', L('gotovo: ', 'ready: '), h('b', {}, api.clock(sc.end))),
      h('p', {}, L('Dizanje: ', 'Rising: '), h('b', {}, rise))));
    const startH = new Date(sc.start).getHours();
    if (when !== 'now' && (startH >= 23 || startH < 6)) parts.push(h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, L(`Početak pada u noć (${api.clock(sc.start)}). Odaberi drugo vrijeme ili dan – ili počni ranije, tijesto može duže u hladnjak.`, `The start falls in the night (${api.clock(sc.start)}). Pick another time or day – or start earlier, the dough can stay longer in the fridge.`))));
    if (note?.note === 'short') parts.push(h('p', { class: 'dg-warn is-warn' }, icon('alert'), h('span', {}, L(`Premalo vremena za dobro dizanje – najranije može biti gotovo ${api.clock(Date.now() + note.earliest * 60_000)}. Odaberi kasnije vrijeme ili drugi dan.`, `Too little time for a good rise – the earliest it can be ready is ${api.clock(Date.now() + note.earliest * 60_000)}. Pick a later time or another day.`))));
    return parts;
  }

  // ---- 5. the recipe: what to weigh and the plan; then on to weighing and baking
  function recipeStep() {
    const n = api.numbers(); const s = api.s; const rich = api.kind === 'brioche';
    const row = (name, g, sub = '') => h('li', {}, h('span', {}, name, sub ? h('small', {}, sub) : ''), h('b', {}, `${grams(g)} g`));
    const ing = [
      ...n.flours.filter((f) => f.g >= 1).map((f) => row(`${L('Brašno', 'Flour')} ${FL[f.id].name()}`, f.g)),
      row(rich ? L('Mlijeko', 'Milk') : L('Voda', 'Water'), n.water, `${n.waterTemp} °C`),
      n.eggs > 0 ? row(L('Jaja', 'Eggs'), n.eggs, L(`≈ ${Math.round(n.eggN * 10) / 10} kom`, `≈ ${Math.round(n.eggN * 10) / 10} eggs`)) : '',
      n.butter > 0 ? row(L('Maslac', 'Butter'), n.butter, L('mekan', 'soft')) : '',
      row(L('Sol', 'Salt'), n.salt),
      n.oil >= 1 ? row(L('Maslinovo ulje', 'Olive oil'), n.oil) : '',
      n.honey >= 0.5 ? row(rich ? L('Šećer', 'Sugar') : L('Med ili šećer', 'Honey or sugar'), n.honey) : '',
      n.seeds >= 1 ? row(L('Sjemenke', 'Seeds'), n.seeds) : '',
      n.sour ? row(L('Aktivno kiselo tijesto', 'Active starter'), n.starter, L('nahranjeno 1:1', 'fed 1:1'))
        : row(L('Suhi kvasac', 'Dry yeast'), n.dry, L(`ili ${grams(n.fresh)} g svježeg`, `or ${grams(n.fresh)} g fresh`)),
    ].filter(Boolean);
    const sc = api.schedule();
    const what = { pizza: L(`${s.balls} × pizza od ${grams(n.piece)} g`, `${s.balls} pizzas of ${grams(n.piece)} g`), brioche: L(`${s.balls} peciva od ${grams(n.piece)} g`, `${s.balls} rolls of ${grams(n.piece)} g`) }[api.kind]
      ?? L(`${grams(n.total)} g tijesta`, `${grams(n.total)} g of dough`);
    return [
      h('div', { class: 'wz-sum' }, h('strong', {}, what), h('small', {}, L(`hidratacija ${s.hyd} % · počni ${api.clock(sc.start)} · gotovo ${api.clock(sc.end)}`, `hydration ${s.hyd} % · start ${api.clock(sc.start)} · ready ${api.clock(sc.end)}`))),
      h('h3', { class: 'wz-sub' }, L('Izvaži', 'Weigh')), h('ul', { class: 'wz-ing' }, ...ing),
      h('h3', { class: 'wz-sub' }, L('Plan', 'The plan')),
      h('ol', { class: 'wz-steps' }, ...sc.steps.map(([id, name, min]) => h('li', {}, h('b', {}, api.clock(sc.at[id])), h('span', {}, name, h('small', {}, dur(min)))))),
      h('div', { class: 'wz-final' },
        h('button', { type: 'button', class: 'if-btn is-primary wz-go', onclick: () => onAdvanced('bake') }, icon('oven'), h('span', {}, L('Kreni – postupak korak po korak', 'Go – the method step by step'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('weigh') }, icon('scale'), h('span', {}, L('Vaganje s kvačicama', 'Weigh with ticks'))),
        h('button', { type: 'button', class: 'if-btn', onclick: () => onAdvanced('recipe') }, L('Prilagodi detalje (napredno)', 'Fine-tune (advanced)')),
        h('button', { type: 'button', class: 'dg-link wz-again', onclick: () => { when = null; go(-step); } }, L('Ispočetka', 'Start over')))];
  }

  // ---- the frame: progress, the question, the answers, back and next
  function go(d) { step = Math.max(0, Math.min(STEPS.length - 1, step + d)); paint(); scrollTo({ top: 0, behavior: 'instant' }); root.querySelector('h2')?.focus(); }
  function paint() {
    const [title, body] = STEPS[step];
    const last = step === STEPS.length - 1;
    root.replaceChildren(
      h('div', { class: 'wz-top' }, h('span', { class: 'wz-stepno' }, L(`Korak ${step + 1} od ${STEPS.length}`, `Step ${step + 1} of ${STEPS.length}`)),
        h('div', { class: 'wz-progress', 'aria-hidden': 'true' }, ...STEPS.map((_, i) => h('i', { class: i <= step ? 'is-on' : '' })))),
      h('h2', { class: 'wz-title', id: 'wz-title', tabindex: '-1' }, title),
      h('div', { class: 'wz-body' }, ...body()),
      last ? '' : h('div', { class: 'wz-nav' },
        step > 0 ? h('button', { type: 'button', class: 'if-btn wz-back', onclick: () => go(-1) }, L('Natrag', 'Back')) : h('span'),
        h('button', { type: 'button', class: 'if-btn is-primary wz-next', onclick: () => go(1) }, step === STEPS.length - 2 ? L('Pokaži recept', 'Show the recipe') : L('Dalje', 'Next'), h('span', { 'aria-hidden': 'true' }, ' →'))),
      last ? h('div', { class: 'wz-nav' }, h('button', { type: 'button', class: 'if-btn wz-back', onclick: () => go(-1) }, L('Natrag', 'Back')), h('span')) : '');
  }
  root.__show = () => { paint(); };
  paint();
  return root;
}
