// =====================================================================
// Doughs that don't rise: fresh pasta (with eggs, of semola, or buckwheat
// pizzoccheri), shortcrust (sweet or savoury) and stretched dough (strudel
// or štrukli). No yeast and no plan: an amount (people, a tart tin, a tray),
// the flours in the house – each dough wants other ones – the ingredients as
// a share of the flour, and a short method with rests and timers.
// Kept in dc_plain; the flours in the house are the calculator's own (dc_dough).
// =====================================================================
import { L, h, icon, readJson, writeJson, toast, copyText } from './base.js';
import { FL, FLOURS, blendInfo, dur, ovenText, flourTable } from './dough.js';
import { addTimer, openTimers } from './timers.js';

const KEY = 'dc_plain';
const OK = 'best';
const gr = (v) => (v < 10 ? (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString(L('hr', 'en')));
const half = (v) => (Math.round(v * 2) / 2).toLocaleString(L('hr', 'en'));

// which flours each dough takes: OK = on its own, a number = at most that share (%), missing = not at all
const RATE = {
  stretch: { t550: OK, tip0: OK, t500: OK, tip00: OK, tip1: OK, manitoba: 50, t400: 50, spelt: 50, t850: 30, tip2: 30 },
  egg: { tip00: OK, tip0: OK, t400: OK, t500: OK, t550: OK, spelt: OK, tip1: OK, durum: 50, tip2: 50, t850: 50, manitoba: 30, whole: 30, spelt_whole: 30, buckwheat: 30, t1100: 30, rye: 20 },
  semola: { durum: OK, tip00: 50, tip0: 50, t400: 50, t500: 50, t550: 50, tip1: 50, spelt: 50, whole: 30, spelt_whole: 30, manitoba: 30, tip2: 30, buckwheat: 20 },
  pizzoccheri: { t550: OK, tip00: OK, tip0: OK, t400: OK, t500: OK, tip1: OK, spelt: OK, durum: OK, manitoba: OK },
  short: { t400: OK, tip00: OK, t500: OK, spelt: OK, tip0: OK, t550: 50, tip1: 50, spelt_whole: 30, whole: 30, t850: 30, tip2: 30, corn: 25, buckwheat: 20, durum: 20, t1100: 20, rye: 20 },
};

// the three doughs and their kinds. ing: [key, % of the flour]; water-based ones follow the flours' water (abs)
export const PLAIN = {
  pasta: {
    name: () => L('Tjestenina', 'Pasta'), ic: 'pasta',
    desc: () => L('Svježa, s jajima ili od semole – kuha se, ne peče', 'Fresh, with eggs or of semola – boiled, not baked'),
    by: 'people',
    variants: {
      egg: { name: () => L('S jajima', 'With eggs'), desc: () => L('Fino bijelo brašno, 1 jaje na 100 g – tagliatelle, lazanje, ravioli', 'Fine white flour, 1 egg per 100 g – tagliatelle, lasagne, ravioli'),
        rate: 'egg', hint: () => L('Za tjesteninu s jajima: fino bijelo brašno; durum, integralno ili heljda samo kao dio.', 'For egg pasta: a fine white flour; durum, wholemeal or buckwheat only as a part.'),
        ing: [['eggs', 55]], extraWater: true },
      semola: { name: () => L('Od semole, s vodom', 'Of semola, with water'), desc: () => L('Durum brašno – čvrsta, za orecchiette i cavatelle', 'Durum flour – firm, for orecchiette and cavatelle'),
        rate: 'semola', hint: () => L('Osnova je durum (semola rimacinata); bijelo brašno samo kao dio – tjestenina je onda mekša.', 'Durum (semola rimacinata) is the base; white flour only as a part – the pasta is softer then.'),
        ing: [['warm', 46]] },
      pizzoccheri: { name: () => L('Heljdina (pizzoccheri)', 'Buckwheat (pizzoccheri)'), desc: () => L('Tri četvrtine heljde, ostalo pšenično – orašasta, tamnija', 'Three quarters buckwheat, the rest wheat – nutty and darker'),
        rate: 'pizzoccheri', lead: { id: 'buckwheat', pct: 75 }, hint: () => L('Heljdino brašno je osnova (3/4); ostalo je pšenično, koje drži tijesto na okupu.', 'Buckwheat is the base (3/4); the rest is wheat, which holds the dough together.'),
        ing: [['warm', 51], ['salt', 1]] },
    },
  },
  short: {
    name: () => L('Prhko tijesto', 'Shortcrust'), ic: 'tart',
    desc: () => L('Za tart, kolače i quiche – slatko ili slano', 'For tarts, cakes and quiche – sweet or savoury'),
    by: 'tin',
    variants: {
      sweet: { name: () => L('Slatko', 'Sweet'), desc: () => L('3 : 2 : 1 – brašno, maslac, šećer, uz žumanjke – za tart i kolače', '3 : 2 : 1 – flour, butter, sugar, with yolks – for tarts and cakes'),
        rate: 'short', hint: () => L('Prhko traži slabo brašno – jako brašno daje žilavo i tvrdo tijesto.', 'Shortcrust wants a weak flour – a strong one makes it tough and hard.'),
        ing: [['butter', 66.7], ['sugar', 33.3], ['yolks', 12], ['salt', 0.3]] },
      savory: { name: () => L('Slano', 'Savoury'), desc: () => L('Maslac, hladna voda i sol – za quiche i slane pite', 'Butter, cold water and salt – for quiche and savoury pies'),
        rate: 'short', hint: () => L('Prhko traži slabo brašno – jako brašno daje žilavo i tvrdo tijesto.', 'Shortcrust wants a weak flour – a strong one makes it tough and hard.'),
        ing: [['butter', 50], ['cold', 22], ['salt', 2]] },
    },
  },
  stretch: {
    name: () => L('Vučeno tijesto', 'Stretched dough'), ic: 'strudel',
    desc: () => L('Za štrudle i štrukle – tanko kao papir', 'For strudel and štrukli – as thin as paper'),
    by: 'tray',
    variants: {
      strudel: { name: () => L('Štrudla', 'Strudel'), desc: () => L('S jabukama, sirom, makom… savija se i peče', 'With apples, cheese, poppy seeds… rolled and baked'),
        rate: 'stretch', gcm: 0.25, hint: () => L('Vučeno traži jak gluten da se razvuče bez trganja – integralno i brašna bez glutena se trgaju.', 'Stretched dough wants strong gluten to stretch without tearing – wholemeal and gluten-free flours tear.'),
        ing: [['warm', 58], ['oil', 10], ['salt', 1.5], ['vinegar', 1.25]] },
      strukli: { name: () => L('Štrukli', 'Štrukli'), desc: () => L('Zagorski, sa sirom i vrhnjem – pečeni ili kuhani', 'From Zagorje, with cheese and cream – baked or boiled'),
        rate: 'stretch', gcm: 0.33, hint: () => L('Vučeno traži jak gluten da se razvuče bez trganja – integralno i brašna bez glutena se trgaju.', 'Stretched dough wants strong gluten to stretch without tearing – wholemeal and gluten-free flours tear.'),
        ing: [['warm', 46], ['eggs', 12], ['oil', 6], ['salt', 1.2], ['vinegar', 2]] },
    },
  },
};
export const TINS = { 20: 150, 22: 180, 24: 210, 26: 250, 28: 290, 30: 330 }; // Ø cm → g of flour (the base and a low side)
export const TRAYS = { r3040: [30, 40], r2535: [25, 35], r2030: [20, 30] };
const DEF = {
  pasta: { variant: 'egg', people: 4, portion: 100 },
  short: { variant: 'sweet', tin: 26 },
  stretch: { variant: 'strudel', tray: 'r3040' },
};

// what is kept, made sound: an unknown kind or value falls back to its default
export function soundPlain(stored) {
  const v = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  const out = { active: PLAIN[v.active] ? v.active : null, done: v.done && typeof v.done === 'object' ? v.done : {} };
  for (const [k, d] of Object.entries(DEF)) {
    const s = { ...d, ...(v[k] && typeof v[k] === 'object' ? v[k] : {}) };
    if (!PLAIN[k].variants[s.variant]) s.variant = d.variant;
    if (k === 'pasta') { s.people = Number.isFinite(s.people) ? Math.max(1, Math.min(12, Math.round(s.people))) : d.people; s.portion = s.portion === 70 ? 70 : 100; }
    if (k === 'short' && !TINS[s.tin]) s.tin = d.tin;
    if (k === 'stretch' && !TRAYS[s.tray]) s.tray = d.tray;
    if (s.main != null && !FL[s.main]) delete s.main;
    if (s.extra != null && !FL[s.extra]) delete s.extra;
    s.extraPct = Number.isFinite(s.extraPct) ? Math.max(0, Math.min(50, s.extraPct)) : 20;
    out[k] = s;
  }
  return out;
}

export const rateOf = (kind, s) => RATE[PLAIN[kind].variants[s.variant].rate];
// a flour for this dough, in words: on its own, up to a share, or not
export function rateText(r) {
  if (r === OK) return [L('Odlično', 'Great'), 'ok'];
  if (r >= 50) return [L(`Do ${r} %`, `Up to ${r} %`), 'part'];
  if (r > 0) return [L(`Do ${r} % – za okus`, `Up to ${r} % – for taste`), 'part'];
  return [L('Ne uzimamo', 'Not for this'), 'no'];
}

// the mix: the leading flour (pizzoccheri), the main one from the house (the first that fits on its own),
// and one more as a share, if chosen – with notes when the house has nothing that fits
export function plainMix(kind, s, have) {
  const v = PLAIN[kind].variants[s.variant];
  const R = RATE[v.rate];
  const notes = [];
  const lead = v.lead ? { ...v.lead } : null;
  if (lead && !have.includes(lead.id)) notes.push(['warn', L(`Za ovu tjesteninu treba ${FL[lead.id].gen} – označi ga ako ga imaš.`, `This pasta needs ${FL[lead.id].name()} flour – tick it if you have it.`)]);
  const own = Object.keys(R).filter((id) => R[id] === OK);
  let main = s.main && have.includes(s.main) && R[s.main] ? s.main : own.find((id) => have.includes(id));
  if (!main) {
    // nothing that fits on its own: the best share there is, or the first that would
    const part = Object.keys(R).filter((id) => have.includes(id) && R[id] >= 50).sort((a, b) => R[b] - R[a])[0];
    main = part ?? own[0];
    notes.push(part ? ['tip', L(`${FL[part].name()} nije idealno za ovo tijesto – s brašnom ${FL[own[0]].name()} bi bilo bolje.`, `${FL[part].name()} isn't ideal for this dough – ${FL[own[0]].name()} would be better.`)]
      : ['warn', L(`Nemaš prikladno brašno – najbolje je ${FL[own[0]].name()}.`, `You have no flour that fits – ${FL[own[0]].name()} is best.`)]);
  }
  const rest = 100 - (lead?.pct ?? 0);
  const parts = [];
  if (lead) parts.push(lead);
  const ex = s.extra && s.extra !== main && s.extra !== lead?.id && have.includes(s.extra) && R[s.extra] ? s.extra : null;
  if (ex) {
    const cap = R[ex] === OK ? 50 : R[ex];
    const p = Math.min(cap, s.extraPct, rest - 10);
    parts.push({ id: main, pct: rest - p }, { id: ex, pct: p });
  } else parts.push({ id: main, pct: rest });
  return { blend: parts.filter((b) => b.pct > 0), notes, main, extra: ex };
}

// the flour for the amount: people × a portion, a tart tin, a tray
export function plainFlour(kind, s) {
  if (kind === 'pasta') return s.people * s.portion;
  if (kind === 'short') return TINS[s.tin] ?? 250;
  const [w, l] = TRAYS[s.tray] ?? TRAYS.r3040;
  return Math.round((w * l * PLAIN.stretch.variants[s.variant].gcm) / 10) * 10;
}

const NAMES = {
  eggs: () => [L('Jaja', 'Eggs'), (g) => L(`otprilike ${half(g / 55)} kom`, `about ${half(g / 55)} eggs`)],
  warm: () => [L('Mlaka voda', 'Lukewarm water'), () => L('oko 30 °C', 'about 30 °C')],
  cold: () => [L('Ledena voda', 'Ice-cold water'), () => L('iz hladnjaka', 'from the fridge')],
  salt: () => [L('Sol', 'Salt'), () => ''],
  oil: () => [L('Ulje', 'Oil'), () => L('+ malo za premazivanje', '+ a little to brush on')],
  vinegar: () => [L('Ocat', 'Vinegar'), () => L('tijesto je rastezljivije', 'makes it stretchier')],
  butter: () => [L('Maslac', 'Butter'), () => L('hladan, na kockice', 'cold, in cubes')],
  sugar: () => [L('Šećer u prahu', 'Icing sugar'), () => ''],
  yolks: () => [L('Žumanjci', 'Egg yolks'), (g) => L(`otprilike ${half(g / 18)} kom`, `about ${half(g / 18)} yolks`)],
};

export function plainNumbers(kind, s, have) {
  const v = PLAIN[kind].variants[s.variant];
  const flour = plainFlour(kind, s);
  const { blend, notes, main, extra } = plainMix(kind, s, have);
  const abs = blendInfo(blend).abs;
  const items = v.ing.map(([k, p]) => {
    const pct = k === 'warm' || k === 'cold' ? p + (k === 'warm' ? abs : 0) : p;
    const g = (flour * pct) / 100;
    const [name, sub] = NAMES[k]();
    return { key: k, name, g, sub: sub(g), pct };
  });
  // egg pasta: a flour that drinks more takes a spoon or two of water
  if (v.extraWater && abs >= 1) items.push({ key: 'water', name: L('Voda po potrebi', 'Water if needed'), g: (flour * abs) / 100, sub: L('žlicu po žlicu', 'a spoon at a time'), pct: abs });
  const flours = blend.map((b) => ({ id: b.id, pct: b.pct, g: (flour * b.pct) / 100 }));
  const total = flour + items.reduce((a, x) => a + x.g, 0);
  return { flour, flours, items, total, notes, main, extra, steps: plainSteps(kind, s) };
}

// the method: [id, name, minutes, what to do]
export function plainSteps(kind, s) {
  const st = (id, name, min, text) => [id, name, min, text];
  if (kind === 'pasta' && s.variant === 'egg') return [
    st('mix', L('Miješenje', 'Kneading'), 10, L('Brašno stavi u hrpicu, u sredinu razbij jaja i vilicom ih polako miješaj s brašnom. Mijesi 8–10 minuta dok tijesto ne bude glatko i čvrsto – ako se mrvi, dodaj žlicu vode.', 'Heap the flour, break the eggs into the middle and slowly stir them into the flour with a fork. Knead 8–10 minutes until smooth and firm – if it crumbles, add a spoon of water.')),
    st('rest', L('Odmaranje', 'Resting'), 30, L('Zamotaj u foliju i ostavi 30 minuta na sobnoj temperaturi – gluten se opusti i lakše se valja.', 'Wrap it in film and leave 30 minutes at room temperature – the gluten relaxes and it rolls out more easily.')),
    st('roll', L('Valjanje i rezanje', 'Rolling and cutting'), 20, L('Razvaljaj tanko (1–2 mm) valjkom ili strojem, pospi brašnom ili semolom i nareži.', 'Roll out thin (1–2 mm) with a pin or a machine, dust with flour or semola and cut.')),
    st('cook', L('Kuhanje', 'Cooking'), 3, L('Kuhaj u puno posoljene vode (10 g soli na litru) 2–4 minute – svježa je brzo gotova.', 'Boil in plenty of salted water (10 g of salt a litre) 2–4 minutes – fresh pasta is done quickly.'))];
  if (kind === 'pasta' && s.variant === 'semola') return [
    st('mix', L('Miješenje', 'Kneading'), 10, L('Semolu pomiješaj s mlakom vodom i mijesi 10 minuta – tijesto je čvrsto i glatko.', 'Mix the semola with the lukewarm water and knead 10 minutes – the dough is firm and smooth.')),
    st('rest', L('Odmaranje', 'Resting'), 30, L('Zamotaj u foliju i ostavi 30 minuta.', 'Wrap it in film and leave 30 minutes.')),
    st('shape', L('Oblikovanje', 'Shaping'), 30, L('Razvaljaj u štapiće debljine prsta, nareži na komadiće i nožem ili palcem oblikuj orecchiette ili cavatelle.', 'Roll into finger-thick ropes, cut into pieces and shape orecchiette or cavatelle with a knife or your thumb.')),
    st('cook', L('Kuhanje', 'Cooking'), 5, L('Kuhaj u posoljenoj vodi 4–6 minuta, dok ne isplivaju i ne omekšaju.', 'Boil in salted water 4–6 minutes, until they float and are tender.'))];
  if (kind === 'pasta') return [
    st('mix', L('Miješenje', 'Kneading'), 8, L('Heljdino i pšenično brašno pomiješaj, dodaj mlaku vodu i sol i mijesi dok se ne poveže – tijesto je kratko, ne mora biti elastično.', 'Mix the buckwheat and wheat flour, add the lukewarm water and salt and knead until it comes together – it is short and needn’t be elastic.')),
    st('rest', L('Odmaranje', 'Resting'), 15, L('Pokrij i ostavi 15 minuta.', 'Cover and leave 15 minutes.')),
    st('roll', L('Valjanje i rezanje', 'Rolling and cutting'), 15, L('Razvaljaj na 2–3 mm i nareži trake širine 1 cm i duljine 7 cm.', 'Roll out to 2–3 mm and cut strips 1 cm wide and 7 cm long.')),
    st('cook', L('Kuhanje', 'Cooking'), 10, L('Kuhaj 10 minuta zajedno s krumpirom i kupusom, pa slaži sa sirom i maslacem sa češnjakom.', 'Boil 10 minutes with potatoes and cabbage, then layer with cheese and garlic butter.'))];
  if (kind === 'short') return [
    st('mix', L('Miješenje', 'Mixing'), 5, s.variant === 'sweet'
      ? L('Brašno, šećer i sol pomiješaj, utrljaj hladan maslac prstima dok ne nastanu mrvice, dodaj žumanjke i brzo zamijesi – ne mijesi dugo, maslac se ne smije otopiti.', 'Mix the flour, sugar and salt, rub in the cold butter with your fingertips to crumbs, add the yolks and bring it together quickly – don’t knead long, the butter mustn’t melt.')
      : L('Brašno i sol pomiješaj, utrljaj hladan maslac prstima dok ne nastanu mrvice, dodaj ledenu vodu i brzo zamijesi – samo dok se ne poveže.', 'Mix the flour and salt, rub in the cold butter with your fingertips to crumbs, add the ice-cold water and bring it together quickly – only until it holds.')),
    st('chill', L('Hlađenje', 'Chilling'), 60, L('Spljošti u disk, zamotaj u foliju i stavi u hladnjak barem 1 sat.', 'Flatten into a disc, wrap in film and chill at least 1 hour.')),
    st('roll', L('Valjanje', 'Rolling out'), 15, L(`Razvaljaj na 3–4 mm, obloži kalup Ø ${s.tin} cm, izbodi dno vilicom i vrati u hladnjak na 15 minuta.`, `Roll out to 3–4 mm, line the ${s.tin} cm tin, prick the base with a fork and chill for 15 minutes.`)),
    st('bake', L('Pečenje', 'Baking'), 20, ovenText(s.variant === 'sweet'
      ? L('Peci na slijepo (papir i grah ili kuglice) na 180 °C 15 minuta, makni teret i peci još 5 minuta – pa nadjev prema receptu.', 'Blind-bake (paper and beans or weights) at 180 °C for 15 minutes, take off the weights and bake 5 minutes more – then the filling, as the recipe says.')
      : L('Peci na slijepo na 200 °C 15 minuta, makni teret i peci još 5 minuta – pa nadjev za quiche i pečenje prema receptu.', 'Blind-bake at 200 °C for 15 minutes, take off the weights and bake 5 minutes more – then the quiche filling and baking, as the recipe says.')))];
  return [
    st('mix', L('Miješenje', 'Kneading'), 10, s.variant === 'strukli'
      ? L('Brašno, sol, jaje, ulje, ocat i mlaku vodu zamijesi 10 minuta, dok tijesto ne bude glatko, sjajno i ne lijepi se.', 'Knead the flour, salt, egg, oil, vinegar and lukewarm water 10 minutes, until smooth, glossy and no longer sticky.')
      : L('Brašno, sol, ulje, ocat i mlaku vodu zamijesi 10 minuta, dok tijesto ne bude glatko, sjajno i elastično.', 'Knead the flour, salt, oil, vinegar and lukewarm water 10 minutes, until smooth, glossy and elastic.')),
    st('rest', L('Odmaranje', 'Resting'), 60, L('Premaži uljem, pokrij zdjelom i ostavi 1 sat na toplom – što se dulje odmara, lakše se vuče.', 'Brush with oil, cover with a bowl and leave 1 hour somewhere warm – the longer it rests, the easier it stretches.')),
    st('stretch', L('Razvlačenje', 'Stretching'), 20, L('Na pobrašnjenom stolnjaku razvaljaj, pa nadlanicama razvlači od sredine prema rubovima dok tijesto ne bude prozirno. Debele rubove odreži.', 'On a floured cloth roll it out, then stretch it with the backs of your hands from the middle outwards until you can see through it. Cut off the thick edges.')),
    st('fill', L('Nadjev i savijanje', 'Filling and rolling'), 15, s.variant === 'strukli'
      ? L('Pokapaj otopljenim maslacem, rasporedi sir izmiješan s jajima i vrhnjem, savij stolnjakom i rubom tanjura odreži komade.', 'Drizzle with melted butter, spread the cheese mixed with eggs and cream, roll up with the cloth and cut pieces with the edge of a plate.')
      : L('Pokapaj otopljenim maslacem, rasporedi nadjev, savij stolnjakom i stavi u namašćenu tepsiju.', 'Drizzle with melted butter, spread the filling, roll up with the cloth and lay in a greased tray.')),
    st('bake', s.variant === 'strukli' ? L('Pečenje ili kuhanje', 'Baking or boiling') : L('Pečenje', 'Baking'), 40, ovenText(s.variant === 'strukli'
      ? L('Prelij vrhnjem i peci na 200 °C 35–40 minuta, dok ne porumene – ili kuhaj 15 minuta u posoljenoj vodi.', 'Pour cream over and bake at 200 °C 35–40 minutes, until golden – or boil 15 minutes in salted water.')
      : L('Peci na 200 °C 35–40 minuta, premazuj maslacem dok ne porumeni.', 'Bake at 200 °C 35–40 minutes, brushing with butter, until golden.')))];
}

// the recipe as text, to send
export function plainText(kind, s, have) {
  const n = plainNumbers(kind, s, have);
  const v = PLAIN[kind].variants[s.variant];
  return [`${PLAIN[kind].name()} – ${v.name()}`, '',
    ...n.flours.map((f) => L(`${gr(f.g)} g ${FL[f.id].gen}`, `${gr(f.g)} g ${FL[f.id].name()}`)),
    ...n.items.map((x) => `${gr(x.g)} g ${x.name.toLowerCase()}${x.sub ? ` (${x.sub})` : ''}`), '',
    ...n.steps.map(([, name, min, text], i) => `${i + 1}. ${name} (${dur(min)}): ${text}`), '',
    L('Iz kalkulatora tijesta', 'From the dough calculator')].join('\n');
}

// ---------------------------------------------------------------------
// the state, shared by the panel and the step-by-step guide
// ---------------------------------------------------------------------
export function plainStore(api) {
  let st = soundPlain(readJson(KEY));
  const subs = new Set();
  const save = () => writeJson(KEY, st);
  const changed = () => { save(); subs.forEach((f) => f()); };
  return {
    get active() { return st.active; },
    setActive(k) { st.active = PLAIN[k] ? k : null; changed(); },
    get kind() { return st.active; },
    get s() { return st[st.active]; },
    set(patch) { if (!st.active) return; Object.assign(st[st.active], patch); st.done[st.active] = []; changed(); },
    get have() { return api.have; },
    setHave(list) { api.setHave(list); changed(); },
    numbers() { return plainNumbers(st.active, st[st.active], api.have); },
    done(k = st.active) { return Array.isArray(st.done[k]) ? st.done[k] : []; },
    tick(key) { const d = new Set(this.done()); if (d.has(key)) d.delete(key); else d.add(key); st.done[st.active] = [...d]; changed(); },
    clearTicks() { st.done[st.active] = []; changed(); },
    on(f) { subs.add(f); return () => subs.delete(f); },
  };
}

// ---------------------------------------------------------------------
// the panel in "Advanced": one page – kind, how much, flours, ingredients, method
// ---------------------------------------------------------------------
export function plainPanel(store) {
  const root = h('div', { class: 'pl', hidden: true });
  let allFlours = false;
  const seg = (label, items) => h('div', { class: 'dg-step pl-row' }, h('span', {}, label),
    h('div', { class: 'pd-seg', role: 'radiogroup', 'aria-label': label }, ...items.map(([on, t, fn]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(!!on), onclick: fn }, t))));
  function paint() {
    const kind = store.active;
    root.hidden = !kind;
    if (!kind) return;
    const s = store.s; const def = PLAIN[kind]; const v = def.variants[s.variant];
    const n = store.numbers(); const R = rateOf(kind, s); const have = store.have;
    const done = new Set(store.done());
    // how much
    const qty = [];
    if (kind === 'pasta') {
      qty.push(h('div', { class: 'dg-step' }, h('span', {}, L('Osoba', 'People')), h('span', { class: 'dg-stepbtns' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Manje', 'Fewer'), disabled: s.people <= 1, onclick: () => store.set({ people: s.people - 1 }) }, icon('minus')),
        h('strong', { class: 'dg-n' }, String(s.people)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Više', 'More'), disabled: s.people >= 12, onclick: () => store.set({ people: s.people + 1 }) }, icon('plus')))));
      qty.push(seg(L('Porcija', 'Portion'), [[s.portion === 100, L('Glavno jelo · 100 g', 'Main · 100 g'), () => store.set({ portion: 100 })], [s.portion === 70, L('Predjelo · 70 g', 'Starter · 70 g'), () => store.set({ portion: 70 })]]));
    } else if (kind === 'short') {
      qty.push(seg(L('Kalup za tart (Ø cm)', 'Tart tin (Ø cm)'), Object.keys(TINS).map(Number).map((c) => [s.tin === c, `${c}`, () => store.set({ tin: c })])));
    } else {
      qty.push(seg(L('Tepsija (cm)', 'Tray (cm)'), Object.entries(TRAYS).map(([k, [w, l]]) => [s.tray === k, `${w} × ${l}`, () => store.set({ tray: k })])));
    }
    // the flours: the house's, each with what it is good for here; the mix: the main one and one more as a share
    const chips = FLOURS.filter((f) => allFlours || have.includes(f.id)).map((f) => {
      const [t, cls] = rateText(R[f.id]);
      return h('button', { type: 'button', class: 'dg-hchip pl-chip', 'aria-pressed': String(have.includes(f.id)), onclick: () => {
        const next = have.includes(f.id) ? have.filter((x) => x !== f.id) : [...have, f.id];
        if (!next.length) { toast(L('Barem jedno brašno', 'At least one flour'), 'error'); return; }
        store.setHave(next);
      } }, h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name(), h('small', { class: `pl-rate is-${cls}` }, t));
    });
    const mains = have.filter((id) => R[id] === OK || R[id] >= 50);
    const extras = have.filter((id) => R[id] && id !== n.main && id !== v.lead?.id);
    const mainSel = h('select', { class: 'ed-input pl-main', 'aria-label': L('Glavno brašno', 'Main flour') }, ...mains.map((id) => h('option', { value: id, selected: id === n.main }, FL[id].name())));
    mainSel.addEventListener('change', () => store.set({ main: mainSel.value }));
    const exSel = h('select', { class: 'ed-input pl-extra', 'aria-label': L('Dodatno brašno', 'One more flour') }, h('option', { value: '' }, L('— bez —', '— none —')),
      ...extras.map((id) => h('option', { value: id, selected: id === n.extra }, `${FL[id].name()} (${rateText(R[id])[0].toLowerCase()})`)));
    exSel.addEventListener('change', () => store.set({ extra: exSel.value || null }));
    const exB = n.flours.find((b) => b.id === n.extra);
    const exCap = exB ? (R[exB.id] === OK ? 50 : R[exB.id]) : 50;
    const share = exB ? h('label', { class: 'dg-step' }, h('span', {}, L(`Udio: ${FL[exB.id].name()}`, `Share: ${FL[exB.id].name()}`)), (() => {
      const r = h('input', { type: 'range', class: 'dg-range pl-share', min: 5, max: exCap, step: 5, value: exB.pct, 'aria-label': L('Udio dodatnog brašna', 'Share of the extra flour') });
      r.style.setProperty('--p', `${((exB.pct - 5) / Math.max(1, exCap - 5)) * 100}%`);
      r.addEventListener('change', () => store.set({ extraPct: Number(r.value) }));
      return r;
    })(), h('strong', {}, `${Math.round(exB.pct)} %`)) : '';
    const mixLine = h('div', { class: 'wz-mix' },
      h('div', { class: 'wz-mixbar', 'aria-hidden': 'true' }, ...n.flours.map((b) => h('i', { style: `flex-grow:${b.pct};background:${FL[b.id].c}` }))),
      h('b', {}, n.flours.map((b) => `${FL[b.id].name()} ${Math.round(b.pct)} %`).join(' + ')));
    const note = (k, t) => h('p', { class: `dg-warn is-${k}` }, icon(k === 'tip' ? 'idea' : 'alert'), h('span', {}, t));
    // ingredients, ticked off as they go in
    const row = (key, name, g, sub) => h('label', { class: `pl-ing${done.has(key) ? ' is-done' : ''}` },
      h('input', { type: 'checkbox', checked: done.has(key), onchange: () => store.tick(key) }),
      h('span', { class: 'dg-ingn' }, h('span', {}, name), sub ? h('small', {}, sub) : ''), h('b', {}, `${gr(g)} g`));
    const total = n.steps.reduce((a, x) => a + x[2], 0);
    root.replaceChildren(
      h('div', { class: 'dg-hero' }, h('div', { class: 'dg-sum' }, h('strong', { class: 'dg-total' }, `${gr(n.total)} g`),
        h('small', {}, L(`tijesta · ${gr(n.flour)} g brašna · ${def.name().toLowerCase()}, ${v.name().toLowerCase()}`, `of dough · ${gr(n.flour)} g flour · ${def.name().toLowerCase()}, ${v.name().toLowerCase()}`)))),
      h('section', { class: 'dg-card' }, h('h4', {}, L('Vrsta', 'Kind')),
        h('div', { class: 'pl-vars', role: 'radiogroup', 'aria-label': L('Vrsta', 'Kind') }, ...Object.entries(def.variants).map(([k, x]) => h('button', { type: 'button', role: 'radio', class: 'wz-choice', 'aria-checked': String(s.variant === k), onclick: () => store.set({ variant: k, main: null, extra: null }) },
          h('span', { class: 'wz-ktext' }, h('strong', {}, x.name()), h('small', {}, x.desc())))))),
      h('section', { class: 'dg-card' }, h('h4', {}, L('Koliko', 'How much')), ...qty,
        h('p', { class: 'dg-panflour' }, L('Trebat će ti ', 'You need '), h('b', {}, `${gr(n.flour)} g`), L(' brašna – ostalo se računa iz toga.', ' of flour – everything else follows from that.'))),
      h('section', { class: 'dg-card pl-flourcard' }, h('h4', {}, L('Brašna', 'Flours')),
        h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, v.hint())),
        h('div', { class: 'dg-havechips' }, ...chips, h('button', { type: 'button', class: 'dg-hchip dg-allfl', 'aria-expanded': String(allFlours), onclick: () => { allFlours = !allFlours; paint(); } },
          allFlours ? L('Manje', 'Fewer') : L(`+ Druga brašna (${FLOURS.length - have.length})`, `+ Other flours (${FLOURS.length - have.length})`))),
        mixLine, ...n.notes.map(([k, t]) => note(k, t)),
        mains.length > 1 ? h('label', { class: 'dg-step' }, h('span', {}, L('Glavno brašno', 'Main flour')), mainSel) : '',
        extras.length ? h('label', { class: 'dg-step' }, h('span', {}, L('Još jedno brašno', 'One more flour')), exSel) : '',
        share,
        h('p', { class: 'dg-hint' }, L('Ne znaš koje je koje? ', 'Not sure which is which? '), h('button', { type: 'button', class: 'dg-link', onclick: () => flourTable(have) }, L('Vodič kroz brašna', 'The flour guide')))),
      h('section', { class: 'dg-card pl-ingcard' }, h('div', { class: 'dg-flowhead' }, h('h4', {}, L('Sastojci', 'Ingredients')),
        done.size ? h('button', { type: 'button', class: 'dg-link', onclick: () => store.clearTicks() }, L('Poništi kvačice', 'Clear the ticks')) : ''),
        ...n.flours.map((f) => row(`f:${f.id}`, `${L('Brašno', 'Flour')} ${FL[f.id].name()}`, f.g, `${Math.round(f.pct)} %`)),
        ...n.items.map((x) => row(x.key, x.name, x.g, x.sub))),
      h('section', { class: 'dg-card pl-method' }, h('div', { class: 'dg-flowhead' }, h('h4', {}, L('Postupak', 'Method')), h('small', { class: 'dg-hint' }, L(`ukupno ${dur(total)}`, `${dur(total)} in all`))),
        ...n.steps.map(([id, name, min, text], i) => h('div', { class: `pl-step${done.has(`s:${id}`) ? ' is-done' : ''}` },
          h('div', { class: 'pl-stephead' }, h('label', { class: 'pl-stepchk' }, h('input', { type: 'checkbox', checked: done.has(`s:${id}`), onchange: () => store.tick(`s:${id}`) }),
            h('strong', {}, `${i + 1}. ${name}`), h('small', {}, dur(min))),
          min >= 5 ? h('button', { type: 'button', class: 'dg-tbtn pl-timer', 'aria-label': L(`Timer ${dur(min)}: ${name}`, `Timer ${dur(min)}: ${name}`), onclick: () => { addTimer(`${def.name()}: ${name}`, min * 60_000); toast(L(`Timer ${dur(min)}: ${name}`, `Timer ${dur(min)}: ${name}`), 'info', { action: L('Timeri', 'Timers'), onAction: () => openTimers() }); } }, icon('timer'), h('span', {}, dur(min))) : ''),
          h('p', {}, text)))),
      h('div', { class: 'dg-acts' }, h('button', { type: 'button', class: 'if-btn is-primary pl-share-btn', onclick: () => copyText(plainText(kind, s, have)) }, icon('share'), h('span', {}, L('Kopiraj recept', 'Copy the recipe')))));
  }
  store.on(paint);
  root.__paint = paint;
  paint();
  return root;
}
