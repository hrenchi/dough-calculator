// =====================================================================
// Dough calculator: pizza, bread, focaccia or brioche rolls from a few
// sliders – flour (or balls × weight), hydration, salt, oil, honey, the
// flours in the house and their mix, the room's temperature, the hours of
// rising and the fridge. The mix comes from the flours you have
// (`suggestBlend`) and the hydration follows it: each flour takes its own
// amount of water. The yeast is worked out from the rising time and
// temperature, the water's temperature from the room, and the steps are laid
// out as a timeline (start now, or ready at a time) with a timer on each wait.
// Everything is computed here – nothing is looked up, nothing leaves the device.
// =====================================================================
import { L, h, icon, readJson, writeJson, toast, copyText } from './base.js';
import { addTimer, openTimers } from './timers.js';


const KEY = 'dc_dough';

// the kinds and what each starts with (percentages of the flour = baker's percentages)
const KINDS = {
  pizza: {
    name: () => L('Pizza', 'Pizza'), ic: 'pizza',
    d: { by: 'balls', balls: 4, ball: 250, flour: 600, hyd: 65, salt: 2.8, oil: 2, honey: 0, seeds: 0, blend: [{ id: 'tip00', pct: 85 }, { id: 'manitoba', pct: 15 }], room: 4, cold: true, coldH: 24, temp: 22 },
  },
  bread: {
    name: () => L('Kruh', 'Bread'), ic: 'bread',
    d: { by: 'pan', balls: 1, ball: 650, flour: 500, hyd: 72, salt: 2, oil: 0, honey: 1, seeds: 0, blend: [{ id: 'tip00', pct: 40 }, { id: 'manitoba', pct: 60 }], room: 2.5, cold: false, coldH: 12, temp: 23, pan: 'pot', potSize: 3, tinSize: 30 },
  },
  focaccia: {
    name: () => L('Focaccia', 'Focaccia'), ic: 'focaccia',
    d: { by: 'pan', balls: 1, ball: 900, flour: 500, hyd: 80, salt: 2.5, oil: 4, honey: 0, seeds: 0, blend: [{ id: 'tip00', pct: 50 }, { id: 'manitoba', pct: 50 }], room: 3, cold: false, coldH: 12, temp: 23, fpan: 'r3040', thick: 'classic', fw: 30, fl: 40 },
  },
  // brioche rolls: an enriched dough – milk (hyd), eggs, butter and sugar (honey) instead of water and oil
  brioche: {
    name: () => L('Brioš', 'Brioche'), ic: 'brioche',
    d: { by: 'balls', balls: 12, ball: 60, flour: 500, hyd: 40, salt: 1.8, oil: 0, honey: 12, eggs: 25, butter: 25, seeds: 0, blend: [{ id: 'tip00', pct: 50 }, { id: 'manitoba', pct: 50 }], room: 3, cold: true, coldH: 12, temp: 23 },
  },
};
// a kind's settings as stored (this version's, an older one's, or broken): anything missing or of the
// wrong sort is taken from the kind's defaults, flours that don't exist are left out
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export function soundSettings(kind, stored) {
  const d = KINDS[kind].d;
  const v = { ...d, ...(isObj(stored) ? stored : {}) };
  for (const [k, def] of Object.entries(d)) {
    if (typeof def === 'number' && !Number.isFinite(v[k])) v[k] = def;
    if (typeof def === 'boolean' && typeof v[k] !== 'boolean') v[k] = def;
    if (typeof def === 'string' && typeof v[k] !== 'string') v[k] = def;
  }
  for (const k of ['eggs', 'butter', 'autoMin', 'hydBase']) if (k in v && !Number.isFinite(v[k])) delete v[k];
  // kept before the flours could be chosen: Tip 00 + a share of Manitoba
  if (!Array.isArray(stored?.blend) && Number.isFinite(stored?.mani)) v.blend = [{ id: 'tip00', pct: 100 - stored.mani }, { id: 'manitoba', pct: stored.mani }].filter((b) => b.pct > 0);
  delete v.mani;
  v.blend = (Array.isArray(v.blend) ? v.blend : []).filter((b) => isObj(b) && FL[b.id] && Number.isFinite(b.pct) && b.pct > 0).map((b) => ({ id: b.id, pct: b.pct }));
  if (!v.blend.length) v.blend = d.blend.map((b) => ({ ...b }));
  return v;
}

// for brioche the dough's water is milk and the sweet is sugar
const isRich = (kind) => kind === 'brioche';
// what the bread bakes in: a cast-iron pot with a lid (the default), a loaf tin, or free-form on a tray
export const PANS = {
  pot: { name: () => L('Lonac od lijevanog željeza', 'Cast-iron pot'), most: 600, oven: 230,
    hint: (v) => (v <= 500 ? L('jedna štruca za lonac od lijevanog željeza od 3 L s poklopcem – kruh se peče u njemu', 'one loaf for a 3 L cast-iron pot with a lid – the bread bakes in it')
      : v <= 600 ? L('najviše što stane u lonac od 3 L – s loncem od 4–5 L je lakše', 'the most a 3 L pot takes – a 4–5 L pot is easier')
        : L('prevelika štruca za lonac od 3 L: uzmi lonac od 5 L ili napravi dvije štruce', 'too big a loaf for a 3 L pot: use a 5 L pot or make two loaves')),
    big: () => L('Više od 600 g brašna je prevelika štruca za lonac od lijevanog željeza od 3 L (u kojem se kruh peče) – uzmi lonac od 5 L ili napravi dvije štruce.', 'Over 600 g of flour makes too big a loaf for a 3 L cast-iron pot (the bread bakes in it) – use a 5 L pot or make two loaves.') },
  tin: { name: () => L('Kalup', 'Loaf tin'), most: 550, oven: 220,
    hint: (v) => (v <= 350 ? L('mali kalup za kruh, ~25 cm', 'a small loaf tin, ~25 cm') : v <= 550 ? L('obični kalup za kruh, ~30 cm', 'a standard loaf tin, ~30 cm')
      : L('previše za jedan kalup: dva kalupa', 'too much for one tin: use two tins')),
    big: () => L('Više od 550 g brašna ne stane u jedan kalup od 30 cm – podijeli tijesto u dva kalupa.', 'Over 550 g of flour doesn’t fit one 30 cm tin – divide the dough between two tins.') },
  tray: { name: () => L('Lim', 'Tray'), most: 1000, oven: 240,
    hint: (v) => (v <= 600 ? L('jedna slobodno oblikovana štruca na limu', 'one free-form loaf on a tray') : L('dvije štruce na limu ili jedna velika', 'two loaves on a tray, or one big one')),
    big: () => L('Više od 1 kg brašna je teško oblikovati u jednu štrucu – napravi dvije.', 'Over 1 kg of flour is hard to shape into one loaf – make two.') },
};
const panOf = (s) => PANS[s.pan] ?? PANS.pot;

// ---------------------------------------------------------------------
// the flour from the pan you have: a cast-iron pot (litres) or a loaf tin (length) for bread;
// a tray or a round tin (its area × how thick) for focaccia. A bread on a tray has no limit.
// ---------------------------------------------------------------------
export const POT_FLOUR = { 2: 330, 3: 500, 4: 670, 5: 830, 6: 1000 };    // L → g of flour (~167 g a litre: 3 L = 500 g, one loaf with room to rise)
export const TIN_FLOUR = { 20: 250, 25: 350, 30: 500, 35: 650 };         // cm → g (30 cm ≈ a 1 kg loaf)
export const FOC_PANS = [
  { id: 'r3040', w: 30, l: 40 }, { id: 'r2535', w: 25, l: 35 }, { id: 'r2030', w: 20, l: 30 },
  { id: 'o24', d: 24 }, { id: 'o26', d: 26 }, { id: 'o28', d: 28 }, { id: 'o32', d: 32 }, { id: 'custom' },
];
export const THICK = { thin: 0.32, classic: 0.42, thick: 0.52 };          // g of flour per cm²
const clampN = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
export function focPan(s) {
  const p = FOC_PANS.find((x) => x.id === s.fpan) ?? FOC_PANS[0];
  return p.id === 'custom' ? { id: 'custom', w: clampN(s.fw, 10, 60, 30), l: clampN(s.fl, 10, 80, 40) } : p;
}
export const focArea = (s) => { const p = focPan(s); return p.d ? Math.PI * (p.d / 2) ** 2 : p.w * p.l; };
// does this dough get its flour from the pan? (bread on a tray: no)
export const fromPan = (kind, s) => s.by === 'pan' && (kind === 'focaccia' || (kind === 'bread' && (s.pan in PANS ? s.pan : 'pot') !== 'tray'));
export function panFlour(kind, s) {
  if (kind === 'focaccia') return Math.round((focArea(s) * (THICK[s.thick] ?? THICK.classic)) / 10) * 10;
  if (kind === 'bread') return (s.pan === 'tin' ? TIN_FLOUR[s.tinSize] ?? 500 : POT_FLOUR[s.potSize] ?? 400);
  return s.flour;
}
// the pan in words
export function panName(kind, s) {
  if (kind === 'focaccia') {
    const p = focPan(s);
    return p.d ? L(`okrugli kalup Ø ${p.d} cm`, `round tin Ø ${p.d} cm`) : L(`lim ${p.w} × ${p.l} cm`, `tray ${p.w} × ${p.l} cm`);
  }
  if (s.pan === 'tin') return L(`kalup za kruh ${TIN_FLOUR[s.tinSize] ? s.tinSize : 30} cm`, `${TIN_FLOUR[s.tinSize] ? s.tinSize : 30} cm loaf tin`);
  return L(`lonac od lijevanog željeza ${POT_FLOUR[s.potSize] ? s.potSize : 3} L`, `${POT_FLOUR[s.potSize] ? s.potSize : 3} L cast-iron pot`);
}

// ---------------------------------------------------------------------
// the oven: top and bottom heat or a fan (20 °C less), and the most it goes to.
// Every temperature in the steps is written for top and bottom heat and goes through ovenText.
// ---------------------------------------------------------------------
export const OVEN_MAXES = [220, 230, 240, 250, 260, 275, 300];
let OVEN = { fan: false, max: 250 };
export function setOven(o) { OVEN = { fan: !!o?.fan, max: OVEN_MAXES.includes(o?.max) ? o.max : 250 }; }
export const oven = () => ({ ...OVEN });
// a temperature for top and bottom heat → this oven's
export const ovenTemp = (c) => Math.min(OVEN.max, c) - (OVEN.fan ? 20 : 0);
export const ovenText = (t) => String(t ?? '').replace(/(\d{3}) °C/g, (_, c) => `${ovenTemp(Number(c))} °C`);
export const ovenMode = () => (OVEN.fan ? L('ventilator', 'fan') : L('gornji i donji grijač', 'top and bottom heat'));
// a pizza bakes quicker the hotter the oven goes
export const pizzaMinutes = () => (OVEN.max >= 290 ? '4–5' : OVEN.max >= 270 ? '6–8' : OVEN.max >= 250 ? '8–10' : '10–13');

// ---------------------------------------------------------------------
// sourdough instead of yeast: an active starter fed 1:1 (as much water as flour), as a share of
// the whole flour – its flour and water count in the dough's. Not for brioche (an enriched dough).
// ---------------------------------------------------------------------
export const isSour = (kind, s) => s.leaven === 'sour' && !isRich(kind);

// ---------------------------------------------------------------------
// the flours: how strong (W), how much water each takes against Tip 00 (abs, % points),
// the most water it holds (max, %) and how long it holds up (tol: hours of rising at 24 °C)
// ---------------------------------------------------------------------
export const FLOURS = [
  { id: 'tip00', name: () => 'Tip 00', gen: 'brašna Tip 00', w: 260, abs: 0, max: 72, tol: 14, c: '#F3E3BA' },
  { id: 'tip0', name: () => 'Tip 0', gen: 'brašna Tip 0', w: 280, abs: 1, max: 74, tol: 16, c: '#EBD7A6' },
  { id: 'manitoba', name: () => 'Manitoba', gen: 'Manitoba brašna', w: 360, abs: 4, max: 85, tol: 30, c: '#DDB76E' },
  { id: 'tip1', name: () => 'Tip 1', gen: 'brašna Tip 1', w: 300, abs: 2, max: 76, tol: 18, c: '#E6CD96' },
  { id: 'tip2', name: () => 'Tip 2', gen: 'brašna Tip 2', w: 260, abs: 5, max: 80, tol: 12, c: '#CFAE73' },
  { id: 't400', name: () => L('T-400 / Tip 400 (glatko)', 'T-400 / Type 400 (fine white)'), gen: 'brašna T-400', w: 160, abs: -3, max: 65, tol: 6, c: '#FAF1D8' },
  { id: 't500', name: () => L('T-500 (bijelo)', 'T-500 (white)'), gen: 'brašna T-500', w: 190, abs: -2, max: 67, tol: 7, c: '#F6E8C4' },
  { id: 't550', name: () => L('T-550 (oštro)', 'T-550 (white bread)'), gen: 'brašna T-550', w: 220, abs: -1, max: 70, tol: 9, c: '#EFDDB0' },
  { id: 't850', name: () => L('T-850 (polubijelo)', 'T-850 (light)'), gen: 'brašna T-850', w: 230, abs: 2, max: 74, tol: 10, c: '#DFC38B' },
  { id: 't1100', name: () => L('T-1100 (crno)', 'T-1100 (dark)'), gen: 'brašna T-1100', w: 220, abs: 4, max: 76, tol: 8, c: '#C29C5F' },
  { id: 'whole', name: () => L('Integralno pšenično', 'Wholemeal wheat'), gen: 'integralnog pšeničnog brašna', w: 220, abs: 10, max: 85, tol: 8, c: '#A87F47' },
  { id: 'rye', name: () => L('Raženo', 'Rye'), gen: 'raženog brašna', w: 120, abs: 10, max: 85, tol: 6, c: '#86633F' },
  { id: 'rye_whole', name: () => L('Raženo integralno', 'Wholemeal rye'), gen: 'integralnog raženog brašna', w: 100, abs: 14, max: 90, tol: 5, c: '#6F5233' },
  { id: 'spelt', name: () => L('Pirovo bijelo', 'White spelt'), gen: 'bijelog pirovog brašna', w: 170, abs: -4, max: 70, tol: 6, c: '#E8D3A0' },
  { id: 'spelt_whole', name: () => L('Pirovo integralno', 'Wholemeal spelt'), gen: 'integralnog pirovog brašna', w: 170, abs: 4, max: 78, tol: 6, c: '#A3855A' },
  { id: 'durum', name: () => L('Durum (semola)', 'Durum (semola)'), gen: 'durum brašna (semola rimacinata)', w: 230, abs: 4, max: 78, tol: 10, c: '#EFC95E' },
  // no gluten at all: it only weakens the mix (W 0), so only a share of it – for taste, colour and crunch
  { id: 'corn', name: () => L('Kukuruzno', 'Corn'), gen: 'kukuruznog brašna', w: 0, abs: -2, max: 65, tol: 4, c: '#F4B63F' },
  { id: 'buckwheat', name: () => L('Heljdino', 'Buckwheat'), gen: 'heljdinog brašna', w: 0, abs: 6, max: 75, tol: 4, c: '#9C8A78' },
];
// per 100 g, roughly (each mill differs): protein g, fibre g, minerals (ash) g
const NUTR = {
  tip00: [11.5, 2.2, 0.5], tip0: [12, 2.9, 0.65], manitoba: [13.5, 2.5, 0.6], t400: [10, 2.5, 0.4], t500: [10.5, 2.7, 0.5], t550: [11, 3, 0.55], t850: [11.5, 4.5, 0.85],
  t1100: [12, 6, 1.1], whole: [13, 10.5, 1.6], rye: [9, 11, 1.2], spelt: [12.5, 4, 0.6], spelt_whole: [14, 9, 1.6], durum: [12.5, 3.5, 0.9], corn: [7, 7, 1.2],
  tip1: [12.5, 4, 0.75], tip2: [12.5, 6.5, 0.92], rye_whole: [10, 15, 1.8], buckwheat: [12, 7, 1.6],
};
for (const f of FLOURS) [f.prot, f.fib, f.ash] = NUTR[f.id];
export const FL = Object.fromEntries(FLOURS.map((f) => [f.id, f]));
const HAVE_DEFAULT = ['tip00', 'manitoba'];

// a mix's strength, water, most water and how long it holds up (weighted by its shares)
// the hydration of a mix: the dough's own water as it would be for Tip 00 (its base) + what the mix takes more
// or less – never past what the flours hold. One mix, one hydration, however it was reached.
export const hydBaseOf = (s) => (Number.isFinite(s.hydBase) ? s.hydBase : s.hyd - blendInfo(s.blend).abs);
export function mixHyd(base, blend, lo = 50, hi = 90) {
  const info = blendInfo(blend);
  return Math.max(lo, Math.min(hi, Math.round(base + info.abs), Math.floor(info.max + 2)));
}
export function blendInfo(blend) {
  const out = { w: 0, abs: 0, max: 0, tol: 0, prot: 0, fib: 0, ash: 0 };
  for (const b of blend ?? []) {
    const f = FL[b.id]; if (!f) continue;
    for (const k of Object.keys(out)) out[k] += (f[k] * b.pct) / 100;
  }
  return out;
}
// The mix for a dough from the flours in the house. Every mix of one to three of them (in 5 %
// steps) is scored, the lowest score wins:
//   – it must hold up for the rise (tol ≥ the hours of rising at 24 °C, with a margin),
//   – it must hold the water (max ≥ the hydration, which follows the mix's water),
//   – its strength W near what the dough wants (pizza ~270, bread and focaccia ~300),
//   – flours that suit the dough (pref; some only up to a share, rye never in pizza),
//   – a little wholemeal in bread is good for taste; fewer flours are simpler.
const SUIT = {
  pizza: { w: 270, pref: { tip1: 0.85, tip2: 0.55, buckwheat: 0.1, tip00: 1, tip0: 0.95, t550: 0.8, manitoba: 0.6, t850: 0.6, t400: 0.55, t500: 0.65, durum: 0.75, spelt: 0.4, whole: 0.5, spelt_whole: 0.35, t1100: 0.4, corn: 0.2 },
    most: { durum: 30, whole: 20, spelt_whole: 20, t1100: 20, spelt: 50, manitoba: 50, corn: 10, tip2: 40, buckwheat: 10 } },
  bread: { w: 300, pref: { tip1: 0.9, tip2: 0.85, rye_whole: 0.5, buckwheat: 0.3, t550: 1, tip0: 0.9, t850: 0.9, manitoba: 0.8, t1100: 0.8, whole: 0.8, tip00: 0.6, spelt: 0.7, spelt_whole: 0.7, durum: 0.7, rye: 0.6, t400: 0.4, t500: 0.6, corn: 0.45 },
    most: { rye: 40, whole: 50, spelt_whole: 50, durum: 30, manitoba: 70, corn: 25, tip2: 60, rye_whole: 30, buckwheat: 20 }, whole: true },
  focaccia: { w: 300, pref: { tip1: 0.9, tip2: 0.6, buckwheat: 0.15, tip00: 1, tip0: 1, manitoba: 0.75, t550: 0.85, durum: 0.8, t850: 0.7, t400: 0.6, t500: 0.7, whole: 0.55, spelt: 0.5, spelt_whole: 0.4, t1100: 0.5, corn: 0.35 },
    most: { durum: 30, whole: 20, spelt_whole: 20, t1100: 20, manitoba: 80, corn: 20, tip2: 40, buckwheat: 10 } },
};
SUIT.brioche = { w: 300, pref: { tip1: 0.7, tip2: 0.25, tip0: 1, tip00: 0.9, manitoba: 0.9, t550: 0.8, t400: 0.5, t500: 0.65, spelt: 0.5, durum: 0.3, whole: 0.3, spelt_whole: 0.3, t850: 0.4 },
  most: { whole: 15, spelt_whole: 15, durum: 20, t850: 30, tip2: 15 } };
const WHOLE = ['whole', 'spelt_whole', 'rye', 'rye_whole', 't1100'];
const NO_GLUTEN = ['corn', 'buckwheat'];
// What the dough should be like – picked in the suggestion: each goal has the strength it wants, a share of
// wholemeal, the water for Tip 00 (the mix's own absorption is added), flours it likes and settings it changes.
export const GOALS = {
  pizza: [
    { id: 'napoli', name: () => L('Mekana, prozračan rub', 'Soft, an airy rim'), desc: () => L('napuljska: fino bijelo brašno, 65 % vode', 'Neapolitan: fine white flour, 65 % water'), w: 270, wh: [0, 0], hyd: 65 },
    { id: 'crisp', name: () => L('Tanka i hrskava', 'Thin and crisp'), desc: () => L('manje vode i malo ulja – hrska, ne napuhne se', 'less water and a little oil – crisp, it doesn’t puff up'), w: 250, wh: [0, 10], hyd: 58, like: { durum: 0.5 }, set: { oil: 3 } },
    { id: 'cold', name: () => L('Dva dana u hladnjaku', 'Two days in the fridge'), desc: () => L('najviše okusa i lakše probavljiva – treba jače brašno', 'the most flavour and easier to digest – needs a stronger flour'), w: 320, wh: [0, 0], hyd: 66, set: { cold: true, coldH: 48 } },
    { id: 'hearty', name: () => L('Hranjivija', 'More nourishing'), desc: () => L('dio integralnog ili pira – više vlakana i okusa', 'some wholemeal or spelt – more fibre and flavour'), w: 260, wh: [15, 20], hyd: 64, fib: 0.6 },
  ],
  bread: [
    { id: 'airy', name: () => L('Mekan i prozračan', 'Soft and airy'), desc: () => L('jako bijelo brašno i više vode – velike rupe, tanka kora', 'strong white flour and more water – big holes, a thin crust'), w: 330, wh: [0, 5], hyd: 74, like: { manitoba: 0.6 } },
    { id: 'classic', name: () => L('Klasičan domaći', 'Classic home bread'), desc: () => L('bijeli s malo integralnog – za svaki dan', 'white with a little wholemeal – for every day'), w: 290, wh: [10, 20], hyd: 69 },
    { id: 'hearty', name: () => L('Čvrst i hranjiv', 'Hearty and nourishing'), desc: () => L('puno integralnog i vlakana – gušća sredina, dulje si sit', 'lots of wholemeal and fibre – a denser crumb, keeps you full longer'), w: 250, wh: [40, 50], hyd: 68, fib: 0.5 },
    { id: 'flavour', name: () => L('Puno okusa', 'Lots of flavour'), desc: () => L('malo raži ili tamnog brašna i noć u hladnjaku', 'a little rye or dark flour and a night in the fridge'), w: 270, wh: [15, 30], hyd: 70, like: { rye: 0.6, t1100: 0.5, spelt_whole: 0.4 }, set: { cold: true, coldH: 16 } },
  ],
  brioche: [
    { id: 'soft', name: () => L('Mekana i pahuljasta', 'Soft and fluffy'), desc: () => L('klasična: puno jaja i maslaca, jako brašno', 'classic: plenty of eggs and butter, a strong flour'), w: 310, wh: [0, 0], hyd: 40, set: { eggs: 25, butter: 25, honey: 12 } },
    { id: 'light', name: () => L('Lakša, manje masna', 'Lighter, less rich'), desc: () => L('više mlijeka, upola manje maslaca', 'more milk, half the butter'), w: 290, wh: [0, 0], hyd: 50, set: { eggs: 15, butter: 12, honey: 10 } },
    { id: 'rich', name: () => L('Bogata, francuska', 'Rich, French'), desc: () => L('puno maslaca i jaja, noć u hladnjaku', 'lots of butter and eggs, a night in the fridge'), w: 340, wh: [0, 0], hyd: 25, like: { manitoba: 0.6 }, set: { eggs: 40, butter: 50, honey: 12, cold: true, coldH: 14 } },
  ],
  focaccia: [
    { id: 'airy', name: () => L('Mekana i prozračna', 'Soft and airy'), desc: () => L('puno vode i ulja – velike rupe', 'lots of water and oil – big holes'), w: 310, wh: [0, 0], hyd: 80, like: { tip00: 0.3, tip0: 0.3 }, set: { oil: 4 } },
    { id: 'crisp', name: () => L('Hrskava kora', 'A crisp crust'), desc: () => L('malo durum brašna i više ulja', 'a little durum flour and more oil'), w: 290, wh: [0, 0], hyd: 76, like: { durum: 0.7 }, set: { oil: 5 } },
    { id: 'hearty', name: () => L('Hranjivija', 'More nourishing'), desc: () => L('dio integralnog – više vlakana', 'some wholemeal – more fibre'), w: 280, wh: [15, 20], hyd: 76, fib: 0.5 },
  ],
};
// the hydration a goal gives a mix: its water for Tip 00 + what the mix takes more, in the kind's range and what the flours hold
export function goalHyd(kind, goal, blend) {
  const info = blendInfo(blend); const r = RANGE[kind].hyd;
  return Math.max(r[0], Math.min(r[1], Math.floor(info.max + 2), Math.round(goal.hyd + info.abs)));
}
// caps: false lets a flour go over its most for the dough (when the house has nothing else)
export function blendScore(kind, s, blend, goal = null, caps = true) {
  const k = SUIT[kind] ?? SUIT.pizza;
  const info = blendInfo(blend);
  const hyd = goal ? goal.hyd + info.abs : s.hyd + info.abs - blendInfo(s.blend).abs; // the hydration this mix would get
  let c = 0;
  for (const b of blend) {
    const pref = k.pref[b.id] ?? 0;
    if (pref <= 0 || (caps && b.pct > (k.most[b.id] ?? 100))) return Infinity;
    c += (b.pct / 100) * (1 - pref) * 10;
  }
  c += Math.max(0, effHours(s) * 1.1 - info.tol) * 4;
  c += Math.max(0, hyd - info.max) * 3;
  const tw = goal?.w ?? k.w;
  c += Math.abs(info.w - tw) / 20 + Math.max(0, Math.abs(info.w - tw) - 40) / 10; // near the strength it wants
  c += (blend.length - 1) * 1;
  const wh = blend.filter((b) => WHOLE.includes(b.id)).reduce((x, b) => x + b.pct, 0);
  if (goal) {
    // the wholemeal the goal wants, the flours it likes, fibre for the nourishing ones
    c += wh < goal.wh[0] ? (goal.wh[0] - wh) / 4 : wh > goal.wh[1] ? (wh - goal.wh[1]) / 4 : -2;
    for (const b of blend) c -= (b.pct / 100) * (goal.like?.[b.id] ?? 0) * 4;
    if (goal.fib) c -= info.fib * goal.fib;
  } else if (k.whole) c -= wh >= 15 && wh <= 25 ? 2.5 : wh >= 10 && wh <= 30 ? 1.5 : 0;
  return c;
}
export function suggestBlend(kind, have, s = null, goal = null) {
  s = s ?? { ...KINDS[kind].d };
  if (goal?.set) s = { ...s, ...goal.set }; // e.g. two days in the fridge: the flour must hold up for it
  const ids = have.filter((id) => FL[id] && (SUIT[kind]?.pref[id] ?? 0) > 0);
  if (!ids.length) return [{ id: have.find((id) => FL[id]) ?? 'tip00', pct: 100 }]; // nothing that suits: what there is
  let best = null; let bestC = Infinity;
  const search = (caps) => {
    const tryMix = (blend) => { const c = blendScore(kind, s, blend, goal, caps); if (c < bestC - 1e-9) { bestC = c; best = blend; } };
    for (let i = 0; i < ids.length; i++) {
      tryMix([{ id: ids[i], pct: 100 }]);
      for (let j = i + 1; j < ids.length; j++) {
        for (let a = 5; a <= 95; a += 5) tryMix([{ id: ids[i], pct: a }, { id: ids[j], pct: 100 - a }]);
        for (let m = j + 1; m < ids.length; m++) {
          for (let a = 5; a <= 90; a += 5) for (let b = 5; a + b <= 95; b += 5) tryMix([{ id: ids[i], pct: a }, { id: ids[j], pct: b }, { id: ids[m], pct: 100 - a - b }]);
        }
      }
    }
  };
  search(true);
  // e.g. only Manitoba or only wholemeal for a pizza: no mix keeps every flour under its most – use what there is
  if (!best) search(false);
  return best.sort((x, y) => y.pct - x.pct);
}

// Autolyse: flour and water alone for a while before the yeast and salt – the flour takes up the
// water and the gluten starts by itself. Wanted for lots of wholemeal, a wet dough (≥ 75 %) and
// a bread strong in Manitoba (slow to take up water); not for a long cold pizza (no need).
// s.auto: undefined = by these rules, true / false = chosen by hand.
export function autolyse(kind, s) {
  const share = (...ids) => (s.blend ?? []).filter((b) => ids.includes(b.id)).reduce((x, b) => x + b.pct, 0);
  const why = share('whole', 'spelt_whole', 't1100', 'rye', 'rye_whole') >= 30 ? L('puno integralnog brašna', 'lots of wholemeal flour')
    : s.hyd >= 75 ? L(`visoka hidratacija (${s.hyd} %)`, `high hydration (${s.hyd} %)`)
      : kind === 'bread' && share('manitoba') >= 50 && s.hyd >= 70 ? L('puno Manitobe, sporo upija vodu', 'lots of Manitoba, slow to take up water')
        : '';
  const need = !!why && !isRich(kind) && !(kind === 'pizza' && s.cold && !share('whole', 'spelt_whole', 't1100', 'rye', 'rye_whole'));
  const on = s.auto == null ? need : !!s.auto;
  return { need, on, why: need ? why : '', min: s.autoMin ?? 30, manual: s.auto != null };
}

// hours of rising as if at 24 °C
export const effHours = (s) => s.room * speed(s.temp) + (s.cold ? s.coldH * FRIDGE : 0);

// ---------------------------------------------------------------------
// the numbers
// ---------------------------------------------------------------------
// how fast yeast works at a temperature, against 24 °C (about twice as fast every 8 °C)
function speed(t) { return 2 ** ((t - 24) / 8); }
const FRIDGE = 2 ** ((4 - 24) / 8);

// dry yeast (% of the flour) for so many hours of rising: ~1 % for 2 h at 24 °C, ~0.2 % for a
// night, ~0.1 % for a day; fresh yeast is three times as much
// the starter (% of the flour) for so many hours of rising: ~20 % for 5 h at 24 °C, ~10 % for a night with the fridge
export function starterPct(s) {
  return Math.max(5, Math.min(35, Math.round(100 / Math.max(effHours(s), 1))));
}
export function yeastPct(s) {
  const eff = effHours(s);
  // a sweet, rich dough is slow: sugar over ~3 % draws water from the yeast, butter coats it
  const slow = 1 + Math.max(0, (s.honey ?? 0) - 3) / 10 + (s.butter ?? 0) / 100;
  return Math.max(0.03, Math.min(2.5, (1.8 * slow) / Math.max(eff, 0.5)));
}

// ---------------------------------------------------------------------
// what works: each amount's range for each kind (outside it, a warning at its slider, its weigh cell and in the check)
// and what it does to the dough – shown under its slider
// ---------------------------------------------------------------------
export const RANGE = {
  pizza: { hyd: [58, 70], salt: [2.4, 3], oil: [0, 3], honey: [0, 1], temp: [18, 27], coldH: [16, 72], autoMin: [20, 45] },
  bread: { hyd: [64, 78], salt: [1.8, 2.2], oil: [0, 4], honey: [0, 2], seeds: [0, 20], temp: [18, 27], coldH: [8, 48], autoMin: [20, 60] },
  focaccia: { hyd: [70, 85], salt: [2, 2.8], oil: [2, 6], honey: [0, 2], seeds: [0, 15], temp: [18, 27], coldH: [8, 48], autoMin: [20, 60] },
  brioche: { hyd: [25, 55], salt: [1.5, 2.2], honey: [6, 18], eggs: [10, 50], butter: [10, 50], temp: [20, 27], coldH: [8, 24] },
};
// -1 below the range, 1 above it, 0 inside (or no range)
export function outOf(kind, key, v) {
  const r = RANGE[kind]?.[key];
  if (!r || !Number.isFinite(v)) return 0;
  return v < r[0] - 1e-9 ? -1 : v > r[1] + 1e-9 ? 1 : 0;
}
const INFO = {
  hyd: { what: () => L('Voda: više = mekša, prozračnija sredina i ljepljivije tijesto; manje = čvršće i gušće.', 'Water: more = a softer, airier crumb and a stickier dough; less = firmer and denser.'),
    low: () => L('Premalo vode: tijesto je tvrdo, a sredina gusta i suha.', 'Too little water: the dough is stiff, the crumb dense and dry.'),
    high: () => L('Previše vode: tijesto se razlijeva i teško oblikuje.', 'Too much water: the dough spreads and is hard to shape.') },
  salt: { what: () => L('Sol daje okus, jača gluten i usporava kvasac.', 'Salt gives taste, strengthens the gluten and slows the yeast.'),
    low: () => L('Premalo soli: bljutavo, ljepljivo tijesto koje prebrzo diže.', 'Too little salt: bland, a sticky dough that rises too fast.'),
    high: () => L('Previše soli: preslano, a kvasac jedva radi.', 'Too much salt: too salty, and the yeast hardly works.') },
  oil: { what: () => L('Ulje: mekša sredina i kora, tijesto se lakše razvlači; malo usporava gluten.', 'Oil: a softer crumb and crust, the dough stretches more easily; it slows the gluten a little.'),
    low: () => L('Focacci treba ulja – bez njega je suha i tvrda.', 'Focaccia needs oil – without it, it is dry and hard.'),
    high: () => L('Previše ulja: tijesto je masno i slabije naraste.', 'Too much oil: the dough is greasy and rises less.') },
  honey: { what: () => L('Med ili šećer hrani kvasac i daje tamniju, slađu koru.', 'Honey or sugar feeds the yeast and gives a darker, sweeter crust.'),
    low: () => '',
    high: () => L('Previše slatkog: kora brzo zagori, a tijesto je slatko.', 'Too much sugar: the crust burns quickly and the dough is sweet.') },
  seeds: { what: () => L('Sjemenke daju okus i hrskavost; upiju vode koliko su teške, zato se namaču.', 'Seeds give taste and crunch; they take up their own weight in water, so they are soaked.'),
    low: () => '',
    high: () => L('Puno sjemenki: kruh je težak, nizak i lako se mrvi.', 'Lots of seeds: the loaf is heavy, low and crumbles easily.') },
  temp: { what: () => L('Toplije = kvasac radi brže (svakih +8 °C dvostruko), pa ga treba manje.', 'Warmer = the yeast works faster (twice as fast every +8 °C), so less is needed.'),
    low: () => L('Hladno: dizanje je jako sporo – nađi toplije mjesto (pećnica sa svjetlom).', 'Cold: the rise is very slow – find a warmer spot (the oven with the light on).'),
    high: () => L('Toplo: tijesto se lako predigne – prati ga i skrati dizanje.', 'Warm: the dough over-rises easily – watch it and shorten the rise.') },
  room: { what: () => L('Dulje dizanje = manje kvasca i više okusa.', 'A longer rise = less yeast and more flavour.') },
  coldH: { what: () => L('Hladnjak usporava kvasac ~6 puta: više okusa i lakše planiranje.', 'The fridge slows the yeast ~6 times: more flavour and easier planning.'),
    low: () => L('Kratko u hladnjaku: okus jedva dobije – tada radije bez hladnog dizanja.', 'A short time in the fridge hardly adds flavour – rather skip the cold rise.'),
    high: () => L('Predugo u hladnjaku: tijesto se umori i postane kiselo.', 'Too long in the fridge: the dough tires and turns sour.') },
  autoMin: { what: () => L('Autoliza: brašno upija vodu i gluten se razvija sam – manje miješenja.', 'Autolyse: the flour takes up the water and the gluten forms by itself – less kneading.'),
    low: () => L('Kraće od 20 minuta jedva ima učinka.', 'Under 20 minutes it hardly does anything.'),
    high: () => L('Dulje od toga ne pomaže, a tijesto se može početi kiseliti.', 'Longer does not help, and the dough can start to sour.') },
  flour: { what: () => L('Kreni od brašna: voda, sol, ulje i kvasac računaju se kao postotak njegove težine (pekarski postotci) – više brašna znači više svega, a tijesto ostaje isto.',
    'Start with the flour: the water, salt, oil and yeast are worked out as a share of its weight (baker’s percentages) – more flour means more of everything, and the dough stays the same.') },
};
// brioche: the same keys mean milk and sugar, and it has eggs and butter
const INFO_RICH = {
  hyd: { what: () => L('Mlijeko: više = mekše, ljepljivije tijesto; jaja i maslac također daju tekućinu.', 'Milk: more = a softer, stickier dough; the eggs and butter add liquid too.'),
    low: () => L('Premalo tekućine: tijesto je tvrdo, a peciva suha.', 'Too little liquid: the dough is stiff and the rolls dry.'),
    high: () => L('Previše mlijeka: tijesto je ljepljivo i peciva se razliju.', 'Too much milk: the dough is sticky and the rolls spread.') },
  honey: { what: () => L('Šećer: slađe, mekše i tamnija kora; puno šećera usporava kvasac (zato ga ima više).', 'Sugar: sweeter, softer and a darker crust; lots of sugar slows the yeast (so there is more of it).'),
    low: () => L('Malo šećera: peciva su manje slatka i blijeđa.', 'Little sugar: the rolls are less sweet and paler.'),
    high: () => L('Previše šećera: kvasac jedva radi, a kora brzo potamni.', 'Too much sugar: the yeast hardly works and the crust darkens fast.') },
  eggs: { what: () => L('Jaja: boja, okus i mekoća – bjelanjak učvršćuje, žumanjak omekša.', 'Eggs: colour, taste and softness – the white sets, the yolk softens.'),
    low: () => L('Malo jaja: više mliječni kruh nego brioš.', 'Few eggs: more a milk bread than brioche.'),
    high: () => L('Puno jaja: tijesto je mekano i ljepljivo – teže se oblikuje.', 'Lots of eggs: the dough is soft and sticky – harder to shape.') },
  butter: { what: () => L('Maslac: mekoća i bogat okus; ide na kraju, kad je gluten već razvijen.', 'Butter: softness and a rich taste; it goes in last, once the gluten has formed.'),
    low: () => L('Malo maslaca: peciva su suša, više mliječni kruh.', 'Little butter: drier rolls, more a milk bread.'),
    high: () => L('Puno maslaca: teško tijesto – treba jako brašno i hladnjak za oblikovanje.', 'Lots of butter: a heavy dough – it needs a strong flour and the fridge to shape it.') },
};
const infoOf = (kind, key) => (isRich(kind) ? INFO_RICH[key] : null) ?? INFO[key];
const nameOf = (kind, key) => (isRich(kind) ? { hyd: () => L('Mlijeko', 'Milk'), honey: () => L('Šećer', 'Sugar'), eggs: () => L('Jaja', 'Eggs'), butter: () => L('Maslac', 'Butter') }[key] : null)?.() ?? NAMES[key]?.() ?? key;
const NAMES = { hyd: () => L('Hidratacija', 'Hydration'), salt: () => L('Sol', 'Salt'), oil: () => L('Ulje', 'Oil'), honey: () => L('Med ili šećer', 'Honey or sugar'), seeds: () => L('Sjemenke', 'Seeds'),
  temp: () => L('Temperatura prostorije', 'Room temperature'), coldH: () => L('Hladnjak', 'Fridge'), autoMin: () => L('Autoliza', 'Autolyse') };
const UNIT = { hyd: '%', salt: '%', oil: '%', honey: '%', seeds: '%', eggs: '%', butter: '%', temp: '°C', coldH: 'h', autoMin: 'min' };
const num2 = (v) => (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 });
const rangeText = (kind, key) => { const r = RANGE[kind]?.[key]; return r ? `${num2(r[0])}–${num2(r[1])} ${UNIT[key] ?? ''}`.trim() : ''; };

// The whole recipe checked: amounts out of their range, flours that can't hold the water or the rise, the yeast.
// [{ lvl: 'bad' | 'warn', where: 'amount' | 'flour' | 'yeast' | 'size', key?, text }] – empty when it is all good.
export function checkRecipe(kind, s, have = []) {
  const out = [];
  for (const key of Object.keys(RANGE[kind] ?? {})) {
    if (key === 'coldH' && !s.cold) continue;
    if (key === 'autoMin' && !autolyse(kind, s).on) continue;
    const v = key === 'autoMin' ? autolyse(kind, s).min : s[key] ?? 0; const o = outOf(kind, key, v);
    if (!o) continue;
    const info = infoOf(kind, key); const say = (o < 0 ? info.low : info.high)?.() || '';
    out.push({ lvl: 'warn', where: 'amount', key, text: L(`${nameOf(kind, key)} ${num2(v)} ${UNIT[key]} – preporuka ${rangeText(kind, key)}. ${say}`, `${nameOf(kind, key)} ${num2(v)} ${UNIT[key]} – best ${rangeText(kind, key)}. ${say}`).trim() });
  }
  const info = blendInfo(s.blend);
  const pctOf = (...ids) => (s.blend ?? []).filter((b) => ids.includes(b.id)).reduce((x, b) => x + b.pct, 0);
  if (s.hyd > info.max + 2) out.push({ lvl: 'bad', where: 'flour', text: L(`Ova brašna teško drže ${s.hyd} % vode – najviše oko ${Math.round(info.max)} %, inače se tijesto razlije.`, `These flours hardly hold ${s.hyd} % water – about ${Math.round(info.max)} % at most, or the dough spreads.`) });
  if (effHours(s) > info.tol * 1.15) out.push({ lvl: 'bad', where: 'flour', text: L(`Dizanje je predugo za ovu mješavinu (slabije brašno se umori) – skrati ga${have.includes('manitoba') && pctOf('manitoba') < 50 ? ' ili dodaj Manitobu' : ''}.`, `The rise is too long for this mix (weaker flour tires) – shorten it${have.includes('manitoba') && pctOf('manitoba') < 50 ? ' or add Manitoba' : ''}.`) });
  if (kind === 'pizza' && info.w < 220) out.push({ lvl: 'warn', where: 'flour', text: L('Za pizzu je ova mješavina slaba – teže se razvlači i puca; manje vode i kraće dizanje.', 'This mix is weak for pizza – it stretches less and tears; less water and a shorter rise.') });
  if (isRich(kind) && info.w < 240) out.push({ lvl: 'warn', where: 'flour', text: L('Za brioš treba jače brašno (W 280+): maslac i šećer slabe gluten, pa slabo brašno daje niska, zbijena peciva.', 'Brioche needs a stronger flour (W 280+): butter and sugar weaken the gluten, so a weak flour gives low, dense rolls.') });
  if (pctOf(...NO_GLUTEN) > 30) out.push({ lvl: 'warn', where: 'flour', text: L('Kukuruzno i heljdino nemaju gluten: više od 30 % i kruh je mrvičast i nizak – drži ih na 15–25 %.', 'Corn and buckwheat have no gluten: over 30 % and the loaf is crumbly and low – keep them at 15–25 %.') });
  // the yeast from the time: very short rises need a lot, very long ones hardly any (a starter has its own times)
  const eff = isSour(kind, s) ? 4 : effHours(s);
  if (1.8 / Math.max(eff, 0.5) > 1.5) out.push({ lvl: 'warn', where: 'yeast', text: L('Prekratko dizanje: treba puno kvasca, tijesto miriše na kvasac i ima malo okusa – produlji dizanje.', 'A very short rise: it needs a lot of yeast, the dough tastes of yeast and has little flavour – rise it longer.') });
  if (1.8 / eff < 0.04) out.push({ lvl: 'warn', where: 'yeast', text: L('Jako dugo dizanje: kvasca je tako malo da ga je teško izvagati i lako se predigne – skrati ga ili hladnije.', 'A very long rise: so little yeast that it is hard to weigh and over-rises easily – shorten it or go colder.') });
  if (kind === 'bread' && s.by === 'flour' && s.flour > panOf(s).most) out.push({ lvl: 'warn', where: 'size', text: panOf(s).big() });
  return out;
}

// the flours side by side, for the table: what each is for
const USE = {
  tip00: () => L('Pizza, focaccia, fino tijesto – mekano, lako se razvlači', 'Pizza, focaccia, fine dough – soft, stretches easily'),
  tip0: () => L('Pizza i kruh – malo jače od Tip 00', 'Pizza and bread – a bit stronger than Tip 00'),
  manitoba: () => L('Jako brašno: duga hladna dizanja, mokra tijesta; jača mješavinu', 'Strong flour: long cold rises, wet doughs; strengthens a mix'),
  t400: () => L('Kolači i meko tijesto – slabo za kruh i pizzu', 'Cakes and soft dough – weak for bread and pizza'),
  t500: () => L('Bijeli kruh, peciva i dizana tijesta – između glatkog i oštrog', 'White bread, rolls and sweet doughs – between fine and bread flour'),
  t550: () => L('Svakodnevni bijeli kruh i peciva', 'Everyday white bread and rolls'),
  t850: () => L('Polubijeli kruh – više okusa', 'Light brown bread – more flavour'),
  t1100: () => L('Tamni kruh, puno okusa – slabiji gluten', 'Dark bread, lots of flavour – weaker gluten'),
  whole: () => L('Integralni kruh – upija puno vode, autoliza pomaže', 'Wholemeal bread – takes a lot of water, autolyse helps'),
  rye: () => L('Raženi kruh – skoro bez glutena, ljepljivo, kalup pomaže', 'Rye bread – hardly any gluten, sticky, a tin helps'),
  spelt: () => L('Pirov kruh – nježan gluten, kraće miješenje', 'Spelt bread – delicate gluten, knead less'),
  spelt_whole: () => L('Integralni pir – orašast okus', 'Wholemeal spelt – a nutty taste'),
  durum: () => L('Zlatna, hrskava kora – do 30 % u pizzi, focacci, kruhu', 'A golden, crisp crust – up to 30 % in pizza, focaccia, bread'),
  tip1: () => L('Talijansko polubijelo: pizza, kruh, focaccia – jače od Tip 0, više okusa', 'Italian light: pizza, bread, focaccia – stronger than Tip 0, more flavour'),
  tip2: () => L('Talijansko gotovo integralno: kruh i rustikalna pizza – puno okusa, upija više vode', 'Italian nearly wholemeal: bread and rustic pizza – lots of flavour, takes more water'),
  rye_whole: () => L('Tamni raženi kruh – skoro bez glutena, do 30 % uz pšenično', 'Dark rye bread – hardly any gluten, up to 30 % with wheat'),
  buckwheat: () => L('Orašast okus i tamna boja – bez glutena, do 20 %', 'A nutty taste and a dark colour – no gluten, up to 20 %'),
  corn: () => L('Okus, žuta boja i hrskavost – bez glutena, do 25 %', 'Taste, a yellow colour and crunch – no gluten, up to 25 %'),
};
export function flourTable(have = []) {
  const n1 = (v) => v.toLocaleString(L('hr', 'en'), { maximumFractionDigits: 2 });
  // proteins and gluten, in a few words
  const ABOUT = [
    [L('Bjelančevine i gluten', 'Protein and gluten'), L('Brašno ima 7–14 % bjelančevina. U pšenici i piru dvije od njih – glutenin i glijadin – s vodom i miješenjem postaju gluten: elastična mreža koja zadržava plinove kvasca, pa tijesto naraste. Glutenin daje snagu i elastičnost (tijesto se vraća), glijadin rastezljivost (tijesto se razvlači).',
      'Flour has 7–14 % protein. In wheat and spelt two of them – glutenin and gliadin – become gluten with water and kneading: an elastic net that holds the yeast’s gas, so the dough rises. Glutenin gives strength and spring (the dough pulls back), gliadin gives stretch (the dough extends).')],
    [L('Više bjelančevina = jače brašno', 'More protein = stronger flour'), L('Jače brašno upija više vode, podnese dulje dizanje i daje veće rupe, ali treba dulje miješenje. Manitoba ~13–14 %, Tip 00 za pizzu ~11–12 %, glatko T-400 ~10 %.',
      'A stronger flour takes more water, holds a longer rise and gives bigger holes, but needs longer kneading. Manitoba ~13–14 %, pizza Tip 00 ~11–12 %, fine T-400 ~10 %.')],
    [L('Što je W', 'What W is'), L('W (alveograf) mjeri koliko je gluten jak, ne koliko ga ima: 150–200 slabo (kolači), 220–280 srednje (kruh, pizza do jednog dana), 300–380 jako (duga hladna dizanja, mokra tijesta).',
      'W (alveograph) measures how strong the gluten is, not how much there is: 150–200 weak (cakes), 220–280 medium (bread, pizza up to a day), 300–380 strong (long cold rises, wet doughs).')],
    [L('Integralno, raž, kukuruz', 'Wholemeal, rye, corn'), L('Integralno ima čak i više bjelančevina, ali mekinje režu glutensku mrežu i upijaju vodu – kruh je gušći; više vode i autoliza pomažu. Raž ima bjelančevine, ali ne gradi pravi gluten (drže je ljepljivi pentozani). Kukuruzno nema gluten – zato se oboje miješa s pšeničnim.',
      'Wholemeal has even more protein, but the bran cuts the gluten net and takes up water – the loaf is denser; more water and an autolyse help. Rye has protein but builds no real gluten (sticky pentosans hold it). Corn has no gluten – so both are mixed with wheat.')],
    [L('Vlakna i minerali', 'Fibre and minerals'), L('Vlakna su uglavnom iz mekinja: duže si sit i bolja je probava – bijelo ~2–3 g, integralno 9–11 g na 100 g. Minerali (pepeo) govore koliko je zrna ostalo u brašnu; po tome se zove i oznaka: T-550 = 0,55 % pepela.',
      'Fibre comes mostly from the bran: you stay full longer and digest better – white ~2–3 g, wholemeal 9–11 g per 100 g. Minerals (ash) tell how much of the grain is left in the flour; the label is named after it: T-550 = 0.55 % ash.')],
    [L('Bez glutena', 'Gluten-free'), L('Za celijakiju nijedna mješavina s pšenicom, pirom, ražom ili ječmom nije sigurna – ni kad je kukuruznog puno.', 'For coeliac disease no mix with wheat, spelt, rye or barley is safe – not even with lots of corn.')],
  ];
  const GROUPS = [
    [L('Talijanska (Tip)', 'Italian (Tipo)'), ['tip00', 'tip0', 'tip1', 'tip2', 'manitoba']],
    [L('Domaće oznake (T-)', 'Croatian labels (T-)'), ['t400', 't500', 't550', 't850', 't1100']],
    [L('Integralno i raž', 'Wholemeal and rye'), ['whole', 'rye', 'rye_whole']],
    [L('Pir i durum', 'Spelt and durum'), ['spelt', 'spelt_whole', 'durum']],
    [L('Bez glutena – samo kao dodatak', 'No gluten – only as an extra'), ['corn', 'buckwheat']],
  ];
  const listed = new Set(GROUPS.flatMap((g) => g[1]));
  const rest = FLOURS.filter((f) => !listed.has(f.id)).map((f) => f.id);
  if (rest.length) GROUPS.push([L('Ostalo', 'Other'), rest]);
  const water = (f) => (f.abs > 0 ? `+${f.abs} %` : f.abs < 0 ? `−${-f.abs} %` : L('isto', 'same'));
  const stat = (label, value) => h('div', { class: 'dg-fstat' }, h('small', {}, label), h('b', {}, value));
  const card = (f) => h('article', { class: `dg-fcard${have.includes(f.id) ? ' is-have' : ''}`, 'data-id': f.id },
    h('div', { class: 'dg-fhead' }, h('i', { class: 'dg-fdot', style: `background:${f.c}` }), h('h3', {}, f.name()),
      have.includes(f.id) ? h('span', { class: 'dg-fhave' }, L('imaš', 'you have')) : ''),
    h('p', { class: 'dg-fuse' }, USE[f.id]?.() ?? ''),
    // the strength as a bar: 0–400
    h('div', { class: 'dg-fw' }, h('span', {}, L('Snaga W', 'Strength W')),
      h('span', { class: 'dg-fwbar' }, h('i', { style: `width:${Math.min(100, (f.w / 400) * 100)}%` })),
      h('b', {}, f.w ? String(f.w) : L('0 · bez glutena', '0 · no gluten'))),
    h('div', { class: 'dg-fstats' },
      stat(L('Bjelančevine', 'Protein'), `${n1(f.prot)} %`),
      stat(L('Vlakna', 'Fibre'), `${n1(f.fib)} g`),
      stat(L('Minerali', 'Minerals'), `${n1(f.ash)} %`),
      stat(L('Voda vs Tip 00', 'Water vs Tip 00'), water(f)),
      stat(L('Najviše vode', 'Most water'), `${f.max} %`),
      stat(L('Izdrži dizanje', 'Holds a rise'), `~${f.tol} h`)));
  const list = h('div', { class: 'dg-flist' });
  let mine = false;
  const paintList = () => {
    list.replaceChildren(...GROUPS.map(([t, ids]) => {
      const fs = ids.map((id) => FL[id]).filter((f) => f && (!mine || have.includes(f.id)));
      return fs.length ? h('section', { class: 'dg-fgroup' }, h('h3', { class: 'dg-fgtitle' }, t), h('div', { class: 'dg-fgrid' }, ...fs.map(card))) : '';
    }));
    [...seg.children].forEach((x, k) => x.setAttribute('aria-checked', String(k === (mine ? 1 : 0))));
  };
  const seg = h('div', { class: 'pd-seg dg-fseg', role: 'radiogroup', 'aria-label': L('Prikaži', 'Show') },
    h('button', { type: 'button', role: 'radio', onclick: () => { mine = false; paintList(); } }, L(`Sva (${FLOURS.length})`, `All (${FLOURS.length})`)),
    have.length ? h('button', { type: 'button', role: 'radio', onclick: () => { mine = true; paintList(); } }, L(`Moja (${have.length})`, `Mine (${have.length})`)) : '');
  paintList();
  const dlg = h('dialog', { class: 'sheet kh-dlg dg-tdlg', 'aria-label': L('Vodič kroz brašna', 'Flour guide') },
    h('div', { class: 'sheet-head' }, h('h2', {}, L('Vodič kroz brašna', 'Flour guide')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': L('Zatvori', 'Close'), onclick: () => dlg.close() }, icon('close'))),
    h('div', { class: 'sheet-body' },
      seg,
      h('details', { class: 'dg-fexplain' }, h('summary', {}, L('Što znače brojevi?', 'What do the numbers mean?')),
        h('p', { class: 'dg-hint' }, L('W je snaga glutena: oko 160 meko brašno, 260 za pizzu, 360 jako. „Izdrži dizanje” = koliko sati dizanja pri 24 °C podnese prije nego se umori (hladnjak se računa ~6× sporije). „Voda vs Tip 00” = koliko više ili manje vode upija. Bjelančevine, vlakna i minerali su približni, na 100 g – točno piše na pakiranju.',
          'W is the gluten’s strength: about 160 soft, 260 for pizza, 360 strong. "Holds a rise" = how many hours of rising at 24 °C it takes before it tires (the fridge counts ~6× slower). "Water vs Tip 00" = how much more or less water it takes. Protein, fibre and minerals are approximate, per 100 g – the packet has the exact values.')),
        h('div', { class: 'dg-about' }, ...ABOUT.map(([t, x]) => h('section', {}, h('h3', {}, t), h('p', {}, x))))),
      list));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

// grams of everything
export function doughNumbers(kind, s) {
  const sour = isSour(kind, s);
  const y = sour ? 0 : yeastPct(s);
  const seeds = s.seeds ?? 0;
  const eggs = s.eggs ?? 0; const butter = s.butter ?? 0;
  const pct = 1 + (s.hyd + s.salt + s.oil + s.honey + y + seeds * 2 + eggs + butter) / 100;
  const flour = s.by === 'balls' ? (s.balls * s.ball) / pct : fromPan(kind, s) ? panFlour(kind, s) : s.flour;
  const g = (p) => (flour * p) / 100;
  const total = flour * pct;
  // a starter: its flour and water are part of the dough's, so less of them is added
  const st = sour ? starterPct(s) : 0;
  const stF = g(st) / 2; const stW = g(st) / 2;
  // pizza from the flour there is: as many balls of the weight as it makes
  const pieces = s.by === 'balls' ? s.balls : kind === 'pizza' ? Math.max(1, Math.round(total / (s.ball || 250))) : 1;
  // water warm enough for a dough at ~24 °C (22 °C when it goes into the fridge):
  // 3 × the dough's temperature − the room − the flour − the mixer's warmth (a stand mixer ≈ 6 °C; by hand the warm hands do about the same)
  const want = s.cold ? 22 : 25;
  const water = Math.round(Math.max(4, Math.min(38, want * 3 - s.temp * 2 - 6)));
  return {
    flour, total, yeastPct: y, sour,
    // what to weigh: the flours and the water still to add (without the starter's)
    flours: (s.blend ?? []).map((b) => ({ id: b.id, pct: b.pct, g: ((flour - stF) * b.pct) / 100 })),
    water: g(s.hyd) - stW, salt: g(s.salt), oil: g(s.oil), honey: g(s.honey),
    starter: g(st), starterPct: st,
    // seeds soaked in as much water first (they would take it from the dough), the soak goes in with them
    seeds: g(seeds), soak: g(seeds),
    // brioche: eggs (≈ 50 g each without the shell) and soft butter
    eggs: g(eggs), eggN: Math.max(1, Math.round(g(eggs) / 25) / 2), butter: g(butter),
    dry: g(y), fresh: g(y) * 3,
    pieces, piece: total / pieces,
    waterTemp: water,
  };
}

// the steps, in minutes: [id, name, minutes, a wait (gets a timer), what to do] – the temperatures for this oven
export function doughSteps(kind, s) {
  return stepsFor(kind, s).map(([id, name, min, wait, what]) => [id, name, min, wait, ovenText(what)]);
}
function stepsFor(kind, s) {
  const r = s.room * 60;
  const al = autolyse(kind, s);
  const out = al.on
    ? [['auto', L('Autoliza', 'Autolyse'), al.min, true, L('Samo brašno i voda, pokriveno', 'Just the flour and water, covered')],
      ['mix', L('Miješenje', 'Mixing'), 12, false, isSour(kind, s) ? L('Dodaj kiselo tijesto pa sol, kuka na brzini 1 pa 2', 'Add the starter then the salt, hook on speed 1 then 2')
        : L('Dodaj kvasac pa sol, kuka na brzini 1 pa 2', 'Add the yeast then the salt, hook on speed 1 then 2')]]
    : isRich(kind) ? [['mix', L('Miješenje', 'Mixing'), 25, false, L('Bez maslaca 8 min, pa maslac u dijelovima još 10', 'Without the butter 8 min, then the butter in parts for 10 more')]]
      : [['mix', L('Miješenje', 'Mixing'), 15, false, L('Mikser s kukom, brzina 1 pa 2 – ili rukom', 'Stand mixer with the dough hook, speed 1 then 2 – or by hand')]];
  if (kind === 'pizza') {
    const before = s.cold ? 60 : Math.round(r * 0.6);
    out.push(['bulk', L('Prvo dizanje', 'First rise'), before, true, L('Zatvorena posuda, sobna temperatura', 'Covered bowl, room temperature')]);
    if (s.cold) out.push(['cold', L('U hladnjaku', 'In the fridge'), s.coldH * 60, true, L('Polako dobiva okus', 'Slowly gets its flavour')]);
    out.push(['balls', L('Loptice i dizanje', 'Balls and rising'), Math.max(30, r - before), true, L(`${s.balls} loptica, pokrivene`, `${s.balls} balls, covered`)]);
    out.push(['bake', L('Razvlačenje i pečenje', 'Stretching and baking'), 15, false, L(`Pećnica na ${OVEN.max} °C, ${pizzaMinutes()} min po pizzi`, `Oven at ${OVEN.max} °C, ${pizzaMinutes()} min a pizza`)]);
  } else if (kind === 'brioche') {
    const bulk = s.cold ? 60 : Math.round(r * 0.5);
    out.push(['bulk', L('Prvo dizanje', 'First rise'), bulk, true, L('Pokriveno, sobna temperatura', 'Covered, room temperature')]);
    if (s.cold) out.push(['cold', L('U hladnjaku', 'In the fridge'), s.coldH * 60, true, L('Hladno tijesto s maslacem lakše se oblikuje', 'A cold butter dough is easier to shape')]);
    out.push(['shape', L('Oblikovanje peciva', 'Shaping the rolls'), 15, false, L(`${s.balls} peciva na limu`, `${s.balls} rolls on a tray`)]);
    out.push(['proof', L('Drugo dizanje', 'Second rise'), Math.max(45, r - bulk), true, L('Dok se gotovo ne udvostruče; zadnjih 20 min pećnica na 180 °C', 'Until almost doubled; oven at 180 °C for the last 20 min')]);
    out.push(['bake', L('Pečenje', 'Baking'), 17, true, L('Premazana jajem, 180 °C, 15–18 min', 'Brushed with egg, 180 °C, 15–18 min')]);
    out.push(['cool', L('Hlađenje', 'Cooling'), 20, true, L('Na rešetki', 'On a rack')]);
  } else if (kind === 'bread') {
    const bulk = Math.round(r * 0.65);
    out.push(['bulk', L('Dizanje i preklapanje', 'Rising and folding'), bulk, true, L('Preklopi nakon 30 min', 'Fold after 30 min')]);
    if (s.cold) out.push(['cold', L('U hladnjaku', 'In the fridge'), s.coldH * 60, true, L('Zatvoreno, preko noći', 'Covered, overnight')]);
    const pan = s.pan in PANS ? s.pan : 'pot';
    out.push(['proof', L('Oblikovanje i drugo dizanje', 'Shaping and second rise'), Math.max(30, r - bulk), true, {
      pot: L('Zadnjih 30 min grij lonac na 240 °C', 'Heat the pot at 240 °C for the last 30 min'),
      tin: L('U kalupu, dok ne izađe iznad ruba; zadnjih 20 min pećnica na 220 °C', 'In the tin, until it domes above the rim; oven at 220 °C for the last 20 min'),
      tray: L('Na limu s papirom; zadnjih 30 min pećnica na 240 °C', 'On a tray with paper; oven at 240 °C for the last 30 min') }[pan]]);
    out.push(['bake', { pot: L('Pečenje u loncu od lijevanog željeza', 'Baking in the cast-iron pot'), tin: L('Pečenje u kalupu', 'Baking in the tin'), tray: L('Pečenje na limu', 'Baking on the tray') }[pan], 40, true, {
      pot: L('20 min s poklopcem, 15–20 bez', '20 min with the lid, 15–20 without'),
      tin: L('220 °C, 35–40 min, s parom prvih 10 min', '220 °C, 35–40 min, with steam for the first 10 min'),
      tray: L('240 °C s parom 15 min, pa 220 °C još 20–25', '240 °C with steam for 15 min, then 220 °C for 20–25 more') }[pan]]);
    out.push(['cool', L('Hlađenje', 'Cooling'), 45, true, L('Na rešetki, prije rezanja', 'On a rack, before cutting')]);
  } else {
    const bulk = Math.round(r * 0.6);
    out.push(['bulk', L('Dizanje i preklapanje', 'Rising and folding'), bulk, true, L('Preklopi 2–3 puta svakih 30 min', 'Fold 2–3 times, every 30 min')]);
    if (s.cold) out.push(['cold', L('U hladnjaku', 'In the fridge'), s.coldH * 60, true, L('Zatvoreno, preko noći', 'Covered, overnight')]);
    out.push(['proof', L('U limu', 'In the tray'), Math.max(30, r - bulk), true, L('Nauljen lim, prstima utisni rupice', 'Oiled tray, press dimples with your fingers')]);
    out.push(['bake', L('Pečenje', 'Baking'), 25, true, L('230 °C, do zlatne boje', '230 °C, until golden')]);
  }
  return out;
}

// ---------------------------------------------------------------------
// the rise from the plan: the usual good rise for the dough, shorter only when there isn't the time
// (hours at room temperature, and in the fridge when it is wanted); more time = a later start
// ---------------------------------------------------------------------
export const RISE = {
  //            room: least – best (h)   with the fridge: hours at room, fridge least – best
  // coldMax: how long it may stay in the fridge so that the start isn't in the middle of the night
  pizza: { room: [2, 6], coldRoom: 3, cold: [16, 24], coldMax: 48 },
  bread: { room: [2, 4], coldRoom: 2.5, cold: [8, 14], coldMax: 20 },
  focaccia: { room: [2, 5], coldRoom: 3, cold: [8, 16], coldMax: 24 },
  brioche: { room: [2, 3], coldRoom: 3, cold: [8, 12], coldMax: 18 },
};
// the minutes that are not rising (mixing, shaping, baking, cooling)
export function fixedMinutes(kind, s) {
  const room = 6; // long enough that no step is held at its least
  return doughSteps(kind, { ...s, room, cold: false }).reduce((a, x) => a + x[2], 0) - room * 60;
}
// minutes: the time until it should be ready (null: starting now, so the best rise).
// fridge: the fridge is wanted. → { room, cold, coldH, note: '' | 'short' | 'nofridge', earliest (minutes from now) }
// a starter rises slower than yeast: longer at room temperature
export const RISE_SOUR = {
  pizza: { room: [5, 8], coldRoom: 5, cold: [16, 24], coldMax: 48 },
  bread: { room: [5, 8], coldRoom: 4, cold: [10, 16], coldMax: 20 },
  focaccia: { room: [5, 8], coldRoom: 4, cold: [10, 16], coldMax: 24 },
};
export const riseOf = (kind, s) => (isSour(kind, s) ? RISE_SOUR[kind] : null) ?? RISE[kind] ?? RISE.pizza;
// a moment between 22:30 and 7:00: nobody wants to start a dough then
const atNight = (ms) => { const d = new Date(ms); const m = d.getHours() * 60 + d.getMinutes(); return m >= 22 * 60 + 30 || m < 7 * 60; };
// now (given): a start in the middle of the night moves – to the evening before, with longer in the fridge
// (up to coldMax), or else to the morning, with less (down to the least)
export function planRise(kind, s, minutes = null, fridge = !!s.cold, now = null) {
  const r = riseOf(kind, s);
  const fixed = fixedMinutes(kind, s);
  const coldH = s.coldH ?? r.cold[1];
  if (minutes == null) return fridge ? { room: r.coldRoom, cold: true, coldH: r.cold[1], note: '' } : { room: r.room[1], cold: false, coldH, note: '' };
  const hours = (minutes - fixed) / 60; // for rising
  if (fridge && hours - r.coldRoom >= r.cold[0]) {
    let cH = Math.min(r.cold[1], Math.floor(hours - r.coldRoom));
    if (now != null) {
      const startOf = (c) => now + (minutes - fixed - (r.coldRoom + c) * 60) * 60_000;
      const st = startOf(cH);
      if (atNight(st)) {
        // the evening before: 21:00 of the day the night began
        // (or a little later, when it is past 21:00 already)
        const eve = new Date(st); if (eve.getHours() < 12) eve.setDate(eve.getDate() - 1); eve.setHours(21, 0, 0, 0);
        const evening = Math.max(eve.getTime(), now + 15 * 60_000);
        const longer = cH + Math.floor((st - evening) / 3_600_000);
        const morning = new Date(st); if (morning.getHours() >= 12) morning.setDate(morning.getDate() + 1); morning.setHours(7, 0, 0, 0);
        const shorter = cH - Math.ceil((morning.getTime() - st) / 3_600_000);
        if (longer > cH && longer <= (r.coldMax ?? r.cold[1]) && longer <= hours - r.coldRoom && startOf(longer) >= now + 10 * 60_000 && !atNight(startOf(longer))) cH = longer;
        else if (shorter >= r.cold[0] && shorter < cH) cH = shorter;
      }
    }
    return { room: r.coldRoom, cold: true, coldH: cH, note: '' };
  }
  const room = Math.min(r.room[1], Math.floor(hours * 2) / 2);
  if (room >= r.room[0]) return { room, cold: false, coldH, note: fridge ? 'nofridge' : '' };
  return { room: r.room[0], cold: false, coldH, note: 'short', earliest: fixed + r.room[0] * 60 };
}

// "1 h 30 min", "45 min", "1 dan 2 h"
export function dur(min) {
  min = Math.round(min);
  if (min < 60) return `${min} min`;
  const d = Math.floor(min / 1440); const hh = Math.floor((min % 1440) / 60); const mm = min % 60;
  if (d) return `${d} ${L(d === 1 ? 'dan' : 'dana', d === 1 ? 'day' : 'days')}${hh ? ` ${hh} h` : ''}`;
  return `${hh} h${mm ? ` ${mm} min` : ''}`;
}
// grams to show: "1,3 g" under 10, "256 g", "1.026 g"
const gr = (v) => (v < 10 ? (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString(L('hr', 'en')));
const pc = (v) => (Math.round(v * 10) / 10).toLocaleString(L('hr', 'en'), { maximumFractionDigits: 1 });

// ---------------------------------------------------------------------
// a number that glides to its new value
// ---------------------------------------------------------------------
function glide(el, v, fmt) {
  const from = Number.isFinite(el.__v) ? el.__v : v;
  el.__v = v;
  cancelAnimationFrame(el.__raf);
  // not on screen (another tab), or no motion wanted: the new value at once – never a number caught halfway
  if (from === v || !el.offsetParent || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(v); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 280);
    const e = 1 - (1 - k) ** 3;
    el.textContent = fmt(from + (v - from) * e);
    if (k < 1) el.__raf = requestAnimationFrame(step);
  };
  el.__raf = requestAnimationFrame(step);
}

// ---------------------------------------------------------------------
// the panel
// ---------------------------------------------------------------------
export function doughPanel(opts = {}) {
  const plain = opts.plain ?? null; // the doughs that don't rise (plain.js): their own row and panel
  const OVEN_KEY = 'dc_oven';
  setOven(readJson(OVEN_KEY) ?? {});
  const saved = isObj(readJson(KEY)) ? readJson(KEY) : {};
  let kind = KINDS[saved.kind] ? saved.kind : 'pizza';
  const all = {};
  for (const k of Object.keys(KINDS)) {
    const v = soundSettings(k, saved[k]);
    all[k] = v;
  }
  let have = Array.isArray(saved.have) && saved.have.some((id) => FL[id]) ? saved.have.filter((id) => FL[id]) : [...HAVE_DEFAULT];
  // the plan: start now, or ready at a day and time – kept as the moment itself, so "tomorrow" is still right tomorrow
  const dayStart = (k = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + k); return d.getTime(); };
  const readyFrom = (day, at) => { const [hh, mm] = String(at || '19:00').split(':').map(Number); return dayStart(day) + ((hh || 0) * 60 + (mm || 0)) * 60_000; };
  // start: when "Starting now" was pressed – the steps count from then, not from whenever the page is looked at
  let plan = { mode: saved.mode === 'now' ? 'now' : 'ready', at: saved.at ?? '19:00', ready: Number.isFinite(saved.ready) ? saved.ready : null, start: Number.isFinite(saved.start) ? saved.start : null };
  let stalePlan = !plan.ready || plan.ready < Date.now() - 2 * 3_600_000; // none yet, or a bake that is over: the same time, the next day it can be
  if (stalePlan) { plan.ready = readyFrom(0, plan.at); while (plan.ready < Date.now() + 3_600_000) plan.ready += 86_400_000; }
  let s = all[kind];
  const save = () => writeJson(KEY, { kind, mode: plan.mode, at: plan.at, ready: plan.ready, start: plan.start, have, ...all });
  // a mix with a flour that is no longer in the house: a new one from what is
  const fitBlend = () => {
    if (!s.blend.length || s.blend.some((b) => !have.includes(b.id))) setBlend(suggestBlend(kind, have, s), true);
  };

  const root = h('div', { class: 'dg' });

  // ---- three tabs, for the three times you look at it: setting up the recipe, at the scale, and baking
  const TAB_KEY = 'dc_tab';
  const TABS = [
    ['recipe', 'recipe', () => L('Recept', 'Recipe')],
    ['weigh', 'scale', () => L('Vaganje', 'Weigh')],
    ['bake', 'oven', () => L('Pečenje', 'Bake')],
  ];
  let tab = TABS.some(([t]) => t === readJson(TAB_KEY)) ? readJson(TAB_KEY) : 'recipe';
  const tabBar = h('nav', { class: 'dg-tabs', role: 'tablist', 'aria-label': L('Dijelovi', 'Parts') });
  const paintTabs = () => tabBar.replaceChildren(...TABS.map(([t, ic, name]) => h('button', {
    type: 'button', role: 'tab', class: 'dg-tab', id: `dg-tab-${t}`, 'data-to': t, 'aria-controls': 'dg-panel',
    'aria-selected': String(t === tab), tabindex: t === tab ? '0' : '-1',
    onclick: () => setTab(t),
  }, icon(ic), h('span', {}, name()))));
  // ← → (and Home / End) move between the tabs
  tabBar.addEventListener('keydown', (e) => {
    const i = TABS.findIndex(([t]) => t === tab);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    setTab(TABS[(to + TABS.length) % TABS.length][0]);
    tabBar.querySelector(`[data-to="${tab}"]`)?.focus();
  });
  function setTab(t) {
    if (t !== tab) { tab = t; writeJson(TAB_KEY, t); }
    body.dataset.tab = tab;
    body.setAttribute('aria-labelledby', `dg-tab-${tab}`);
    paintTabs();
    keepAwake();
    scrollTo({ top: 0 });
  }
  // the button at the end of a tab that leads on to the next one
  const nextBtn = (from, to, text) => h('button', { type: 'button', class: 'if-btn dg-next', 'data-tab': from, onclick: () => setTab(to) }, h('span', {}, text), h('span', { 'aria-hidden': 'true' }, '→'));

  // ---- the kind
  const kinds = h('div', { class: 'dg-kinds', role: 'radiogroup', 'aria-label': L('Vrsta tijesta', 'Kind of dough') });
  const kinds2 = h('div', { class: 'dg-kinds2', role: 'radiogroup', 'aria-label': L('Bez dizanja', 'No rising') });
  const paintKinds = () => {
    const pa = plain?.active() ?? null;
    root.classList.toggle('is-plain', !!pa);
    kinds.replaceChildren(...Object.entries(KINDS).map(([k, v]) => h('button', {
      type: 'button', role: 'radio', class: 'dg-kind', 'aria-checked': String(k === kind && !pa),
      onclick: () => { if (pa) { plain.pick(null); if (k === kind) { paintKinds(); setTab('recipe'); return; } } if (k === kind) return; kind = k; s = all[k]; build(true); save(); setTab('recipe'); }, // a new kind starts at its recipe
    }, icon(v.ic), h('span', {}, v.name()))));
    if (plain) kinds2.replaceChildren(h('span', { class: 'dg-k2label' }, L('Bez dizanja', 'No rising')), ...plain.kinds().map((p) => h('button', {
      type: 'button', role: 'radio', class: 'dg-kind2', 'data-plain': p.id, 'aria-checked': String(pa === p.id),
      onclick: () => { if (pa !== p.id) { plain.pick(p.id); paintKinds(); scrollTo({ top: 0 }); } },
    }, icon(p.ic), h('span', {}, p.name))));
  };

  // ---- the sum at the top: the whole dough and a bar of what it is made of
  const totalEl = h('strong', { class: 'dg-total' });
  const totalSub = h('small', {});
  const bar = h('div', { class: 'dg-bar', 'aria-hidden': 'true' });
  const BAR = [['flour', 'var(--flourc)'], ['water', 'var(--cool)'], ['salt', 'var(--text)'], ['oil', 'var(--ok)'], ['honey', 'var(--heat)'], ['eggs', '#F2C94C'], ['butter', '#F6E7A8'], ['seeds', '#8A6A3B'], ['dry', 'var(--crust)'], ['starter', '#C9B38A']];
  const segs = Object.fromEntries(BAR.map(([k, c]) => [k, h('span', { style: `background:${c}` })]));
  bar.append(...Object.values(segs));
  const hero = h('div', { class: 'dg-hero' }, h('div', { class: 'dg-sum' }, totalEl, totalSub), bar);

  // ---- a slider with its label and value
  // a number parsed the way people type it here (a comma or a point)
  const num = (t) => Number(String(t).trim().replace(',', '.'));
  const roundTo = (v, step) => Math.round(v / step) * step;
  const show = (v) => String(Math.round(v * 100) / 100).replace('.', L(',', '.'));
  // a typed number with its unit: the dough follows as it is typed, out-of-range and odd steps are put right when it is left
  function numField(label, min, max, step, unit, get, put, done = null) {
    // done(): the field was left (Enter, a tap elsewhere)
    const input = h('input', { type: 'text', class: 'ed-input dg-gin dg-num', inputmode: step < 1 ? 'decimal' : 'numeric', value: show(get()), 'aria-label': label, autocomplete: 'off' });
    input.addEventListener('input', () => { const v = num(input.value); if (input.value.trim() && Number.isFinite(v) && v >= min && v <= max) put(v, false); });
    input.addEventListener('change', () => {
      let v = num(input.value);
      v = Number.isFinite(v) && input.value.trim() ? Math.max(min, Math.min(max, roundTo(v, step))) : get();
      v = Math.round(v * 100) / 100;
      input.value = show(v); put(v, true);
    });
    input.addEventListener('blur', () => done?.());
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); input.blur(); } });
    const wrap = h('span', { class: 'dg-gwrap' }, input, h('span', {}, unit));
    wrap.__set = (v) => { if (document.activeElement !== input) input.value = show(v); };
    wrap.__input = input;
    return wrap;
  }
  // a value that turns into a field when tapped: the amount typed in, the slider follows; back to the value when left
  function tapValue(val, field) {
    const btn = h('button', { type: 'button', class: 'dg-val', title: L('Dodirni za upis', 'Tap to type') }, val);
    btn.addEventListener('click', (e) => { e.preventDefault(); btn.replaceWith(field); field.__input.focus(); });
    field.__back = () => { if (field.isConnected) field.replaceWith(btn); };
    return btn;
  }
  function slider(key, label, min, max, step, fmt, hint = null, onSet = null, unit = '') {
    const val = h('strong', {});
    const hintEl = hint ? h('small', { class: 'dg-hint' }) : null;
    const inf = infoOf(kind, key);
    const infoEl = inf ? h('small', { class: 'dg-info' }) : null;
    const input = h('input', { type: 'range', class: 'dg-range', min, max, step, value: s[key], 'aria-label': label });
    const paintMe = () => {
      val.textContent = fmt(s[key]);
      input.style.setProperty('--p', `${((s[key] - min) / (max - min)) * 100}%`);
      if (hintEl) hintEl.textContent = hint(s[key]);
      if (infoEl) {
        const o = outOf(kind, key, s[key]); const r = rangeText(kind, key);
        const say = o ? ((o < 0 ? inf.low : inf.high)?.() || inf.what()) : inf.what();
        infoEl.replaceChildren(...(o ? [icon('alert')] : []), h('span', {}, say, r ? h('b', {}, ` ${key === 'coldH' ? L('Moguće', 'Possible') : L('Preporuka', 'Best')}: ${r}`) : null));
        row?.classList.toggle('is-out', !!o);
      }
    };
    let row = null;
    input.addEventListener('input', () => { s[key] = Number(input.value); onSet?.(); paintMe(); update(true); });
    input.addEventListener('change', () => { update(); save(); });
    const field = numField(label, min, max, step, unit, () => s[key], (v, final) => { s[key] = v; input.value = v; onSet?.(); paintMe(); update(); if (final) save(); }, () => field.__back());
    // the value keeps the width of its longest ("12 h 30 min"), so its name wraps the same way whatever it shows
    // and the slider doesn't jump up and down under the finger
    const valBtn = tapValue(val, field);
    let longest = 0;
    for (let v = min; v <= max + 1e-9; v += step) longest = Math.max(longest, String(fmt(Math.round(v * 100) / 100)).length);
    valBtn.style.minWidth = `${(longest * 0.62).toFixed(2)}em`;
    valBtn.style.textAlign = 'right';
    row = h('div', { class: 'dg-sl' }, h('span', { class: 'dg-sl-top' }, h('span', {}, label), valBtn), input, hintEl, infoEl);
    row.__paint = paintMe;
    paintMe();
    return row;
  }
  // grams typed in (with − / + by 10 g): the dough follows as it is typed, out-of-range is put right when it is left
  function gramsInput(key, label, min, max, hint) {
    const hintEl = h('small', { class: 'dg-hint' });
    const input = h('input', { type: 'number', class: 'ed-input dg-gin', min, max, step: 1, inputmode: 'numeric', value: s[key], 'aria-label': label });
    const set = (v, final) => {
      if (!Number.isFinite(v)) return;
      if (final) v = Math.max(min, Math.min(max, Math.round(v)));
      if (v < min || v > max) return; // still being typed
      s[key] = v; hintEl.textContent = hint(v); update();
      if (final) { input.value = v; save(); }
    };
    input.addEventListener('input', () => set(Number(input.value), false));
    input.addEventListener('change', () => set(input.value === '' ? s[key] : Number(input.value), true));
    input.addEventListener('focus', () => input.select());
    hintEl.textContent = hint(s[key]);
    const btn = (d, ic, lab) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': lab, onclick: () => set(s[key] + d, true) }, icon(ic));
    return h('div', { class: 'dg-sl dg-gram' },
      h('span', { class: 'dg-step' }, h('span', {}, label),
        h('span', { class: 'dg-stepbtns' }, btn(-10, 'minus', L('10 g manje', '10 g less')), h('span', { class: 'dg-gwrap' }, input, h('span', {}, 'g')), btn(10, 'plus', L('10 g više', '10 g more')))),
      hintEl);
  }
  // − n +
  function stepper(key, label, min, max) {
    const n = h('strong', { class: 'dg-n' });
    const set = (d) => { s[key] = Math.max(min, Math.min(max, s[key] + d)); n.textContent = s[key]; update(); save(); };
    n.textContent = s[key];
    return h('div', { class: 'dg-step' }, h('span', {}, label),
      h('span', { class: 'dg-stepbtns' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Manje', 'Fewer'), onclick: () => set(-1) }, icon('minus')), n,
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Više', 'More'), onclick: () => set(1) }, icon('plus'))));
  }
  const toggle = (label, on, set) => {
    const b = h('button', { type: 'button', class: 'dg-toggle', role: 'switch', 'aria-checked': String(on) }, h('span', { class: 'dg-knob' }), h('span', {}, label));
    b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); set(v); });
    return b;
  };

  const hydHint = (v) => (v < 60 ? L('čvrsto, lako za rad', 'firm, easy to handle') : v < 68 ? L('klasično, lako se razvlači', 'classic, stretches easily')
    : v < 76 ? L('mekano i prozračno', 'soft and airy') : L('vrlo mekano, ljepljivo – mokre ruke', 'very soft, sticky – wet hands'));
  const coldHint = (v) => (v <= 16 ? L('preko noći', 'overnight') : v <= 30 ? L('oko jedan dan – više okusa', 'about a day – more flavour') : L('dva-tri dana – najviše okusa', 'two or three days – the most flavour'));
  const pctFmt = (v) => `${pc(v)} %`;
  const eggsOf = (p) => pc(Math.max(0.5, Math.round((doughNumbers(kind, { ...s, eggs: p }).eggs / 50) * 2) / 2));
  const hFmt = (v) => dur(v * 60);

  // ---- what to weigh
  const ingBox = h('div', { class: 'dg-ings' });
  const cells = {};
  let flourCells = null;
  let flourKey = '';
  const cell = (k, name, sub = '') => {
    const v = h('strong', {}); const pctEl = h('small', { class: 'dg-pct' }); const subEl = h('small', {}, sub);
    cells[k] = { el: h('div', { class: 'dg-ing' }, h('span', { class: 'dg-ingn' }, h('span', {}, name), subEl), h('span', { class: 'dg-ingv' }, v, pctEl)), v, pctEl, subEl };
    return cells[k].el;
  };

  // ---- when: start now, or ready at a day and time; the fridge or not – the rise follows (planRise)
  const clockDay = (ms) => {
    const k = Math.floor((ms - dayStart(0)) / 86_400_000);
    return k === 0 ? '' : k === 1 ? L('sutra ', 'tomorrow ') : k === 2 ? L('prekosutra ', 'in two days ') : k === -1 ? L('jučer ', 'yesterday ') : `${new Date(ms).toLocaleDateString(L('hr', 'en'), { weekday: 'short' })} `;
  };
  const clock = (ms) => `${clockDay(ms)}${new Date(ms).toLocaleTimeString(L('hr', 'en-GB'), { hour: '2-digit', minute: '2-digit' })}`;
  // the times of the steps: back from the ready time, or on from now
  function schedule() {
    const steps = doughSteps(kind, s);
    const total = steps.reduce((a, x) => a + x[2], 0);
    // ready at a time: the start rounded down to 5 minutes (ready a little early, never late)
    let t = plan.mode === 'ready' ? Math.floor((plan.ready - total * 60_000) / 300_000) * 300_000 : plan.start ?? Date.now();
    const start = t; const at = {};
    for (const [id, , min] of steps) { at[id] = t; t += min * 60_000; }
    return { steps, total, start, end: t, at };
  }
  const planSeg = h('div', { class: 'pd-seg dg-plan', role: 'radiogroup', 'aria-label': L('Kada', 'When') });
  const daySel = h('select', { class: 'ed-input dg-day', 'aria-label': L('Dan', 'Day') });
  const atIn = h('input', { type: 'time', class: 'ed-input dg-at', value: plan.at, 'aria-label': L('Gotovo u', 'Ready at') });
  const readyRow = h('div', { class: 'dg-readyrow' }, h('span', {}, L('Gotovo', 'Ready')), daySel, atIn);
  const whenSum = h('p', { class: 'dg-whensum' });
  const whenNote = h('div', { class: 'dg-warns', 'aria-live': 'polite' });
  let planNote = null;
  const setReady = () => { plan.at = atIn.value || '19:00'; plan.ready = readyFrom(Number(daySel.value), plan.at); clearTicks(); applyPlan(); update(); save(); };
  daySel.addEventListener('change', setReady);
  atIn.addEventListener('change', setReady);
  const paintPlan = () => {
    planSeg.replaceChildren(...[['now', L('Počinjem sada', 'Starting now')], ['ready', L('Gotovo u…', 'Ready at…')]].map(([k, label]) => h('button', {
      type: 'button', role: 'radio', 'data-plan': k, 'aria-checked': String(plan.mode === k), onclick: () => { if (plan.mode === k && k !== 'now') return; plan.mode = k; if (k === 'now') plan.start = Date.now(); clearTicks(); applyPlan(); build(); save(); },
    }, label)));
    readyRow.hidden = plan.mode !== 'ready';
    const d = Math.max(0, Math.min(3, Math.floor((plan.ready - dayStart(0)) / 86_400_000)));
    daySel.replaceChildren(...[L('danas', 'today'), L('sutra', 'tomorrow'), L('prekosutra', 'in 2 days'), L('za 3 dana', 'in 3 days')].map((t, i) => h('option', { value: i, selected: i === d }, t)));
    atIn.value = plan.at;
  };
  // the rise worked out again: when the plan, the fridge or the kind changes (not on every look, so it stays put once started)
  function applyPlan() {
    planNote = null;
    s.fridge ??= !!s.cold;
    if (s.riseManual) { s.cold = s.fridge; if (coldRow) coldRow.hidden = !s.cold; roomRow?.__paint(); coldRow?.__paint(); return; }
    const r = planRise(kind, s, plan.mode === 'ready' ? (plan.ready - Date.now()) / 60_000 : null, s.fridge, Date.now());
    s.room = r.room; s.cold = r.cold; s.coldH = r.coldH;
    planNote = r.note ? r : null;
    roomRow?.__paint(); coldRow?.__paint();
    if (coldRow) coldRow.hidden = !s.cold;
  }
  function paintWhen(live = false) {
    const sc = schedule();
    const rise = [L(`${dur(s.room * 60)} na sobnoj temperaturi`, `${dur(s.room * 60)} at room temperature`), s.cold ? L(`${dur(s.coldH * 60)} u hladnjaku`, `${dur(s.coldH * 60)} in the fridge`) : ''].filter(Boolean).join(' + ');
    whenSum.replaceChildren(...[
      h('span', {}, L('Dizanje: ', 'Rising: '), h('b', {}, rise)),
      h('span', {}, L('Počni: ', 'Start: '), h('b', {}, clock(sc.start)), ' · ', L('gotovo: ', 'ready: '), h('b', {}, clock(sc.end))),
      plan.mode === 'now' && Date.now() - sc.start > 10 * 60_000 ? h('span', {}, h('button', { type: 'button', class: 'dg-link dg-restart', onclick: () => { plan.start = Date.now(); clearTicks(); applyPlan(); update(); save(); } }, L('Počni ponovno od sada', 'Start again from now'))) : null,
      s.riseManual ? h('span', {}, plan.mode === 'now' ? L('Svoje dizanje · ', 'Your own rise · ') : L('Dizanje je postavljeno ručno · ', 'The rise is set by hand · '),
        h('button', { type: 'button', class: 'dg-link', onclick: () => { delete s.riseManual; applyPlan(); update(); save(); } }, plan.mode === 'now' ? L('vrati preporučeno', 'use the recommended') : L('vrati na automatski', 'back to automatic'))) : null].filter(Boolean));
    const notes = [];
    if (planNote?.note === 'short') notes.push(['warn', L(`Premalo vremena za dobro dizanje – najranije može biti gotovo ${clock(Date.now() + planNote.earliest * 60_000)}.`, `Too little time for a good rise – the earliest it can be ready is ${clock(Date.now() + planNote.earliest * 60_000)}.`)]);
    if (planNote?.note === 'nofridge') notes.push(['tip', L(`Za hladnjak nema dovoljno vremena (treba barem ${dur((riseOf(kind, s).coldRoom + riseOf(kind, s).cold[0]) * 60)} dizanja) – diže se na sobnoj temperaturi.`, `Not enough time for the fridge (it needs at least ${dur((riseOf(kind, s).coldRoom + riseOf(kind, s).cold[0]) * 60)} of rising) – it rises at room temperature instead.`)]);
    for (const x of checkRecipe(kind, s, have).filter((q) => q.where === 'yeast')) notes.push([x.lvl, x.text]);
    if (!live) whenNote.replaceChildren(...notes.map(([k, t]) => h('p', { class: `dg-warn is-${k}` }, icon(k === 'tip' ? 'idea' : 'alert'), h('span', {}, t))));
  }
  const sliders = [];
  let coldRow = null; let roomRow = null;
  let hydRow = null;
  let autoRow = null; let autoTog = null; let autoHint = null;
  // the autolyse switch follows the rules until it is set by hand
  function paintAuto() {
    if (!autoTog) return;
    const al = autolyse(kind, s);
    autoTog.setAttribute('aria-checked', String(al.on));
    autoRow.hidden = !al.on;
    const back = al.manual ? h('button', { type: 'button', class: 'dg-link', onclick: () => { delete s.auto; update(); save(); } }, L('vrati na automatski', 'back to automatic')) : null;
    const t = al.manual
      ? (al.need ? L(`Postavljeno ručno · preporučeno: ${al.why}`, `Set by hand · recommended: ${al.why}`) : L('Postavljeno ručno · za ovo tijesto nije potrebna', 'Set by hand · not needed for this dough'))
      : al.need ? L(`Uključena sama: ${al.why}`, `On by itself: ${al.why}`) : L('Nije potrebna za ovo tijesto – uključi je ako želiš', 'Not needed for this dough – switch it on if you like');
    autoHint.replaceChildren(t, back ? ' · ' : '', back ?? '');
  }

  // ---- the flours: the ones in the house (chips), and the mix for this dough (a slider each)
  const flourBox = h('div', { class: 'dg-flours' });
  const haveBox = h('div', { class: 'dg-have' });
  let allFlours = false; // the chips of the flours not in the house, shown on demand
  const mixLine = h('p', { class: 'dg-mixline' });
  const autoMix = () => { setBlend(suggestBlend(kind, have, s), true); };
  const blendInfoEl = h('small', { class: 'dg-hint dg-binfo' });
  const warnBox = h('div', { class: 'dg-warns', 'aria-live': 'polite' });
  let adj = null; // while a share is being moved: the hydration and water it started from
  let adjNote = '';
  // a new mix; the hydration follows the flours' water (whole-grain takes more, spelt less)
  function setBlend(next, once = false) {
    adj ??= { hyd: s.hyd };
    s.hydBase = hydBaseOf(s); // kept as it was set: the water as for Tip 00
    s.blend = next.filter((b) => b.pct > 0.5).map((b) => ({ id: b.id, pct: Math.round(b.pct * 10) / 10 }));
    const hyd = isRich(kind) ? s.hyd : mixHyd(s.hydBase, s.blend);
    const capped = hyd < Math.round(s.hydBase + blendInfo(s.blend).abs);
    if (hyd !== s.hyd || adjNote) adjNote = hyd === adj.hyd ? '' : capped ? L(`Hidratacija prilagođena brašnima: ${adj.hyd} → ${hyd} % – više ova brašna ne drže`, `Hydration adjusted to the flours: ${adj.hyd} → ${hyd} % – these flours hold no more`)
      : L(`Hidratacija prilagođena brašnima: ${adj.hyd} → ${hyd} %`, `Hydration adjusted to the flours: ${adj.hyd} → ${hyd} %`);
    s.hyd = hyd;
    hydRow?.__paint();
    if (once) adj = null;
  }
  // one share moved: the others make room, keeping their proportions (all together 100 %)
  function moveShare(id, v) {
    const others = s.blend.filter((b) => b.id !== id);
    const rest = others.reduce((x, b) => x + b.pct, 0);
    const left = 100 - v;
    setBlend(s.blend.map((b) => (b.id === id ? { id, pct: v } : { id: b.id, pct: rest > 0 ? (b.pct / rest) * left : left / others.length })));
  }
  function paintFlours(full = true) {
    const own = have.filter((id) => !s.blend.some((b) => b.id === id));
    if (full) {
      flourBox.replaceChildren(...s.blend.map((b) => {
        const f = FL[b.id];
        const val = h('strong', {}, `${pc(b.pct)} %`);
        const top = h('span', { class: 'dg-sl-top' }, h('span', { class: 'dg-fname' }, h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name()), h('span', { class: 'dg-fright' }, val,
          s.blend.length > 1 ? h('button', { type: 'button', class: 'dg-fx', 'aria-label': L(`Makni ${f.name()}`, `Remove ${f.name()}`), onclick: () => { s.mixManual = true; const rest = s.blend.filter((x) => x.id !== b.id); const sum = rest.reduce((x, q) => x + q.pct, 0); setBlend(rest.map((q) => ({ id: q.id, pct: (q.pct / sum) * 100 })), true); paintFlours(); update(); save(); } }, icon('close')) : null));
        if (s.blend.length < 2) return h('div', { class: 'dg-sl dg-fl' }, top);
        const input = h('input', { type: 'range', class: 'dg-range', min: 0, max: 100, step: 5, value: b.pct, 'aria-label': L(`Udio: ${f.name()}`, `Share: ${f.name()}`) });
        input.style.setProperty('--p', `${b.pct}%`);
        input.addEventListener('input', () => {
          s.mixManual = true;
          moveShare(b.id, Math.max(5, Math.min(95, Number(input.value))));
          // the rows show the new shares without being built again (the slider keeps the finger)
          // (a share being typed in has a field in place of its value: that field is told the new share instead)
          for (const row of flourBox.children) {
            const x = s.blend.find((q) => q.id === row.dataset.id); if (!x) continue;
            const st = row.querySelector('.dg-val strong'); if (st) st.textContent = `${pc(x.pct)} %`;
            row.querySelector('.dg-gwrap')?.__set?.(x.pct);
            const r = row.querySelector('input[type=range]'); if (r && r !== input) r.value = x.pct; r?.style.setProperty('--p', `${x.pct}%`);
          }
          update(true);
        });
        input.addEventListener('change', () => { adj = null; paintFlours(false); update(); save(); });
        // the share typed: the others make room as it is typed, all built again when it is left
        const field = numField(L(`Udio: ${f.name()}`, `Share: ${f.name()}`), 5, 95, 1, '%', () => s.blend.find((q) => q.id === b.id)?.pct ?? b.pct, (v, final) => {
          s.mixManual = true;
          moveShare(b.id, v);
          for (const row of flourBox.children) { const x = s.blend.find((q) => q.id === row.dataset.id); if (!x) continue; const st = row.querySelector('.dg-val strong'); if (st) st.textContent = `${pc(x.pct)} %`; const r = row.querySelector('input[type=range]'); if (r) { r.value = x.pct; r.style.setProperty('--p', `${x.pct}%`); } }
          update();
          if (final) { adj = null; save(); }
        }, () => { paintFlours(); update(); });
        val.replaceWith(tapValue(h('strong', {}, val.textContent), field));
        const row = h('div', { class: 'dg-sl dg-fl' }, top, input);
        row.dataset.id = b.id;
        return row;
      }));
      flourBox.querySelectorAll('.dg-fl').forEach((r, i) => { r.dataset.id = s.blend[i].id; });
    }
    // a flour from the house added to the mix (the ones not in the house are ticked under Flours first)
    if (own.length) {
      const sel = h('select', { class: 'ed-input dg-addsel', 'aria-label': L('Dodaj brašno u mješavinu', 'Add a flour to the mix') },
        h('option', { value: '' }, L('+ Dodaj brašno u mješavinu…', '+ Add a flour to the mix…')), ...own.map((id) => h('option', { value: id }, FL[id].name())));
      sel.addEventListener('change', () => {
        const id = sel.value; if (!FL[id]) return;
        s.mixManual = true;
        setBlend([...s.blend.map((b) => ({ id: b.id, pct: (b.pct * 80) / 100 })), { id, pct: 20 }], true);
        paintFlours(); update(); save();
      });
      addRow.replaceChildren(sel);
    } else addRow.replaceChildren(h('small', { class: 'dg-hint' }, L('Sva brašna koja imaš već su u mješavini. Za još jedno označi ga gore.', 'All the flours you have are in the mix. To add another, tick it above.')));
    haveBox.replaceChildren(h('small', { class: 'dg-hint' }, L('Označi brašna koja imaš – mješavinu i vodu odabire kalkulator.', 'Tick the flours you have – the calculator picks the mix and the water.')),
      h('div', { class: 'dg-havechips' }, ...FLOURS.filter((f) => allFlours || have.includes(f.id)).map((f) => h('button', {
        type: 'button', class: 'dg-hchip', 'aria-pressed': String(have.includes(f.id)),
        onclick: () => {
          if (have.includes(f.id)) { if (have.length === 1) { toast(L('Barem jedno brašno', 'At least one flour'), 'error'); return; } have = have.filter((x) => x !== f.id); } else have = [...have, f.id];
          // every kind whose mix is chosen for it gets a new one; one set by hand only loses the flours that are gone
          for (const k of Object.keys(all)) if (k !== kind && (!all[k].mixManual || all[k].blend.some((b) => !have.includes(b.id)))) all[k].blend = suggestBlend(k, have, all[k]);
          if (s.mixManual) fitBlend(); else autoMix();
          paintFlours(); update(); save();
        },
      }, h('i', { class: 'dg-fdot', style: `background:${f.c}` }), f.name())),
      h('button', { type: 'button', class: 'dg-hchip dg-allfl', 'aria-expanded': String(allFlours), onclick: () => { allFlours = !allFlours; paintFlours(false); } },
        allFlours ? L('Manje', 'Fewer') : L(`+ Druga brašna (${FLOURS.length - have.length})`, `+ Other flours (${FLOURS.length - have.length})`))),
      h('p', { class: 'dg-hint dg-tblline' }, L('Ne znaš koje je koje? ', 'Not sure which is which? '),
        h('button', { type: 'button', class: 'dg-link dg-tbllink', onclick: () => flourTable(have) }, L('Vodič kroz brašna', 'The flour guide'))));
    mixLine.replaceChildren(h('span', {}, L('Mješavina: ', 'Mix: '), h('b', {}, s.blend.map((b) => `${FL[b.id].name()} ${pc(b.pct)} %`).join(' + '))), ' · ',
      s.mixManual ? h('span', {}, L('postavljena ručno · ', 'set by hand · '), h('button', { type: 'button', class: 'dg-link', onclick: () => { delete s.mixManual; autoMix(); paintFlours(); update(); save(); } }, L('vrati na automatsku', 'back to automatic')))
        : h('span', {}, L('odabrana za ovo tijesto', 'chosen for this dough')));
  }
  const addRow = h('div', { class: 'dg-addrow' });
  // the best mix of the flours at home for this dough, its hydration and its rise – and why
  // ---- the suggestion: what should the dough be like → a mix (and the water, oil, fridge it needs) to look at, then apply
  const suggBox = h('div', { class: 'dg-suggbox', hidden: true });
  let goalId = null;
  const mixText = (bl) => bl.map((b) => `${FL[b.id].name()} ${b.pct} %`).join(' + ');
  const sameMix = (x, y) => x.length === y.length && x.every((b) => y.some((q) => q.id === b.id && Math.abs(q.pct - b.pct) < 1));
  // the two panels under the mix: by what you want (goals) or the shares by hand – one open at a time
  function openPanel(which) {
    const goal = which === 'goal' && suggBox.hidden; const hand = which === 'hand' && mixBox.hidden;
    suggBox.hidden = !goal; mixBox.hidden = !hand;
    goalBtn.setAttribute('aria-expanded', String(goal)); mixBtn.setAttribute('aria-expanded', String(hand));
    if (!goal) goalId = null;
    if (goal) paintSugg();
  }
  function paintSugg() {
    const goals = GOALS[kind] ?? [];
    const chips = h('div', { class: 'dg-goals' }, ...goals
      .map((g) => h('button', { type: 'button', class: 'dg-goal', 'aria-pressed': String(goalId === g.id), onclick: () => { goalId = goalId === g.id ? null : g.id; paintSugg(); } },
        h('strong', {}, g.name()), h('small', {}, g.desc()))));
    const parts = [h('p', { class: 'dg-hint' }, L('Odaberi kakvo tijesto želiš – kalkulator složi mješavinu od tvojih brašna i prilagodi vodu. Prijedlog vidiš prije nego ga primijeniš.', 'Pick what the dough should be like – the calculator makes the mix from your flours and sets the water. You see the suggestion before you apply it.')), chips];
    if (goalId) parts.push(preview(goals.find((g) => g.id === goalId)));
    suggBox.replaceChildren(...parts);
  }
  function preview(goal) {
    const next = suggestBlend(kind, have, s, goal);
    const info = blendInfo(next);
    const after = { ...s, ...(goal?.set ?? {}), blend: next };
    after.hyd = goal ? goalHyd(kind, goal, next) : isRich(kind) ? s.hyd : mixHyd(hydBaseOf(s), next);
    // what changes, besides the flours
    const ch = [];
    if (after.hyd !== s.hyd) ch.push(L(`Hidratacija ${s.hyd} → ${after.hyd} %`, `Hydration ${s.hyd} → ${after.hyd} %`));
    if (after.oil !== s.oil) ch.push(L(`Ulje ${pc(s.oil)} → ${pc(after.oil)} %`, `Oil ${pc(s.oil)} → ${pc(after.oil)} %`));
    if (after.cold !== s.cold || (after.cold && after.coldH !== s.coldH)) ch.push(L(`Hladno dizanje: ${dur(after.coldH * 60)} u hladnjaku`, `Cold rise: ${dur(after.coldH * 60)} in the fridge`));
    const why = L(`W ≈ ${Math.round(info.w / 10) * 10} · bjelančevine ~${pc(info.prot)} % · vlakna ~${pc(info.fib)} g/100 g · podnosi ~${dur(info.tol * 60)} dizanja (ovo traži ${dur(effHours(after) * 60)})`,
      `W ≈ ${Math.round(info.w / 10) * 10} · protein ~${pc(info.prot)} % · fibre ~${pc(info.fib)} g/100 g · holds ~${dur(info.tol * 60)} of rising (this needs ${dur(effHours(after) * 60)})`);
    // would a flour not in the house be clearly better?
    // (one flour more, so it is one thing to buy)
    const sc = (bl) => blendScore(kind, goal?.set ? { ...s, ...goal.set } : s, bl, goal);
    let best = next;
    for (const f of FLOURS) {
      if (have.includes(f.id)) continue;
      const bl = suggestBlend(kind, [...have, f.id], s, goal);
      if (sc(bl) < sc(best) - 1e-9) best = bl;
    }
    const missing = best.filter((b) => !have.includes(b.id)).map((b) => b.id);
    const better = missing.length && sc(next) - sc(best) > 1.5;
    const apply = (bl, add = []) => {
      if (add.length) { have = [...have, ...add]; paintFlours(); }
      Object.assign(s, goal?.set ?? {});
      if (goal?.set && 'cold' in goal.set) s.fridge = goal.set.cold;
      if (goal?.set && 'coldH' in goal.set) s.riseManual = true; // e.g. two days in the fridge: the plan keeps it
      s.mixManual = true;
      s.blend = bl.map((b) => ({ ...b }));
      if (goal && !isRich(kind)) s.hydBase = goal.hyd; else s.hydBase = hydBaseOf(s);
      s.hyd = goal ? goalHyd(kind, goal, bl) : after.hyd;
      adj = null; adjNote = ''; goalId = null; suggBox.hidden = true; goalBtn.setAttribute('aria-expanded', 'false');
      save(); build();
      toast(L(`Primijenjeno: ${mixText(bl)}`, `Applied: ${mixText(bl)}`), 'info');
    };
    const unchanged = sameMix(next, s.blend) && !ch.length;
    return h('div', { class: 'dg-prev' },
      unchanged ? h('p', {}, h('strong', {}, L(`Već imaš najbolju mješavinu od svojih brašna: ${mixText(next)}`, `You already have the best mix of your flours: ${mixText(next)}`)))
        : h('p', {}, L('Prijedlog: ', 'Suggested: '), h('strong', {}, mixText(next))),
      ch.length ? h('ul', { class: 'dg-prevch' }, ...ch.map((t) => h('li', {}, t))) : null,
      h('small', { class: 'dg-hint' }, why),
      better ? h('p', { class: 'dg-warn is-tip' }, icon('idea'), h('span', {}, L(`Još bolje s brašnom koje nemaš: ${mixText(best)}.`, `Even better with a flour you don’t have: ${mixText(best)}.`))) : null,
      h('div', { class: 'dg-prevacts' },
        unchanged ? null : h('button', { type: 'button', class: 'if-btn is-primary dg-apply', onclick: () => apply(next) }, icon('check'), L('Primijeni', 'Apply')),
        better ? h('button', { type: 'button', class: 'if-btn dg-applyall', onclick: () => apply(best, missing) }, icon('plus'), L(`Dodaj ${missing.map((id) => FL[id].name()).join(', ')} i primijeni`, `Add ${missing.map((id) => FL[id].name()).join(', ')} and apply`)) : null,
        h('button', { type: 'button', class: 'if-btn', onclick: () => openPanel('goal') }, L('Zatvori', 'Close'))));
  }
  // the shares by hand: a line on what they do, a slider each, and a list to add a flour
  const mixBox = h('div', { class: 'dg-mixbox', id: 'dg-mixbox', hidden: true });
  const goalBtn = h('button', { type: 'button', class: 'sh-fchip dg-goalbtn', 'aria-expanded': 'false', 'aria-controls': 'dg-suggbox', onclick: () => openPanel('goal') },
    icon('idea'), L('Kakvo tijesto želiš?', 'What should it be like?'));
  const mixBtn = h('button', { type: 'button', class: 'sh-fchip dg-mixbtn', 'aria-expanded': 'false', 'aria-controls': 'dg-mixbox', onclick: () => openPanel('hand') },
    icon('list'), L('Udjeli ručno', 'Shares by hand'));
  suggBox.id = 'dg-suggbox';
  mixBox.append(h('p', { class: 'dg-hint' }, L('Pomakni klizač ili dodirni postotak – ostala brašna se prilagode tako da zbroj uvijek bude 100 %.', 'Move a slider or tap a percentage – the other flours make room, so it always adds up to 100 %.')), flourBox, addRow);
  // what this mix means for the dough: warnings and tips
  function flourNotes() {
    const info = blendInfo(s.blend);
    const pctOf = (...ids) => s.blend.filter((b) => ids.includes(b.id)).reduce((x, b) => x + b.pct, 0);
    blendInfoEl.textContent = [L(`Snaga W ≈ ${Math.round(info.w / 10) * 10}`, `Strength W ≈ ${Math.round(info.w / 10) * 10}`),
      L(`bjelančevine ~${pc(info.prot)} %, vlakna ~${pc(info.fib)} g/100 g`, `protein ~${pc(info.prot)} %, fibre ~${pc(info.fib)} g/100 g`),
      info.abs >= 0.5 ? L(`upija ${pc(info.abs)} % više vode od Tip 00`, `takes ${pc(info.abs)} % more water than Tip 00`) : info.abs <= -0.5 ? L(`upija ${pc(-info.abs)} % manje vode od Tip 00`, `takes ${pc(-info.abs)} % less water than Tip 00`) : '',
      adjNote].filter(Boolean).join(' · ');
    const w = checkRecipe(kind, s, have).filter((x) => x.where === 'flour').map((x) => [x.lvl, x.text]);
    if (pctOf('rye', 'rye_whole') >= 30) w.push(['tip', L('Raž gotovo nema gluten: tijesto je ljepljivo – mijesi kraće, radi mokrim rukama, kalup pomaže.', 'Rye has hardly any gluten: the dough is sticky – knead less, use wet hands, a tin helps.')]);
    if (pctOf('whole', 'spelt_whole', 't1100', 'rye_whole') >= 30 && !autolyse(kind, s).on) w.push(['tip', L('Puno integralnog: brašno i vodu ostavi 30 min prije kvasca i soli (autoliza) – lakše se mijesi i bolje naraste.', 'Lots of wholemeal: leave the flour and water for 30 min before the yeast and salt (autolyse) – easier to knead, rises better.')]);
    if (pctOf('spelt', 'spelt_whole') >= 40) w.push(['tip', L('Pir ima nježan gluten: mijesi samo 5–6 minuta i ne predugo diži.', 'Spelt has delicate gluten: knead only 5–6 minutes and don’t over-rise it.')]);
    if (pctOf('buckwheat') > 0 && pctOf('buckwheat') <= 30) w.push(['tip', L('Heljdino daje orašast okus i tamniju boju; nema gluten, pa ga drži do 20 %.', 'Buckwheat gives a nutty taste and a darker colour; it has no gluten, so keep it under 20 %.')]);
    if (pctOf('corn') > 0 && pctOf('corn') <= 30) w.push(['tip', L('Kukuruzno daje slatkast okus, žutu boju i hrskavu koru; nema gluten, pa ga drži do 25 %.', 'Corn gives a sweet taste, a yellow colour and a crisp crust; it has no gluten, so keep it under 25 %.')]);
    if (pctOf('durum') >= 30) w.push(['tip', L('Durum daje zlatnu, hrskavu koru i čvršću sredinu.', 'Durum gives a golden, crisp crust and a firmer crumb.')]);
    warnBox.replaceChildren(...w.map(([k, t]) => h('p', { class: `dg-warn is-${k}` }, icon(k === 'tip' ? 'idea' : 'alert'), h('span', {}, t))));
  }
  const qtyBox = h('div', { class: 'dg-qty' });
  // ---- the check at the end: all good, or what to change
  const qtyNote = h('div', { class: 'dg-warns', 'aria-live': 'polite' });
  const panFlourEl = h('p', { class: 'dg-panflour', 'aria-live': 'polite' });
  // the recipe's notes where they belong: the size under "How much", the amounts at their sliders
  // (and in the summary of "Adjust the dough" while it is closed); the flours and the yeast have their own
  function paintNotes() {
    const list = checkRecipe(kind, s, have);
    qtyNote.replaceChildren(...list.filter((x) => x.where === 'size').map((x) => h('p', { class: `dg-warn is-${x.lvl}` }, icon('alert'), h('span', {}, x.text))));
    for (const [k, key] of [['water', 'hyd'], ['salt', 'salt'], ['oil', 'oil'], ['honey', 'honey'], ['seeds', 'seeds'], ['eggs', 'eggs'], ['butter', 'butter']]) cells[k]?.el.classList.toggle('is-out', !!outOf(kind, key, s[key] ?? 0));
    const rich = isRich(kind);
    const vals = rich ? [L(`mlijeko ${s.hyd} %`, `milk ${s.hyd} %`), L(`jaja ${pc(s.eggs)} %`, `eggs ${pc(s.eggs)} %`), L(`maslac ${pc(s.butter)} %`, `butter ${pc(s.butter)} %`), L(`šećer ${pc(s.honey)} %`, `sugar ${pc(s.honey)} %`), L(`sol ${pc(s.salt)} %`, `salt ${pc(s.salt)} %`)]
      : [L(`voda ${s.hyd} %`, `water ${s.hyd} %`), L(`sol ${pc(s.salt)} %`, `salt ${pc(s.salt)} %`), s.oil > 0 ? L(`ulje ${pc(s.oil)} %`, `oil ${pc(s.oil)} %`) : '', s.honey > 0 ? L(`med ${pc(s.honey)} %`, `honey ${pc(s.honey)} %`) : '', s.seeds > 0 ? L(`sjemenke ${pc(s.seeds)} %`, `seeds ${pc(s.seeds)} %`) : '', autolyse(kind, s).on ? L('autoliza', 'autolyse') : ''];
    const out = list.filter((x) => x.where === 'amount' && !['temp', 'room'].includes(x.key));
    moreSum.replaceChildren(vals.filter(Boolean).join(' · '),
      out.length ? h('span', { class: 'dg-moreout' }, icon('alert'), L(` ${out.length} izvan preporuke`, ` ${out.length} outside the best range`)) : '');
  }
  // ---- adjust the dough: the amounts and the rise by hand, closed until wanted
  const MORE_KEY = 'dc_more';
  let moreOpen = readJson(MORE_KEY) === true;
  const moreSum = h('small', { class: 'dg-hint dg-moresum' });
  const moreBody = h('div', { class: 'dg-morebody', id: 'dg-more' });
  const moreBtn = h('button', { type: 'button', class: 'dg-morebtn', 'aria-controls': 'dg-more', onclick: () => { moreOpen = !moreOpen; writeJson(MORE_KEY, moreOpen); paintMore(); } },
    h('span', {}, L('Prilagodi tijesto', 'Adjust the dough')), h('span', { class: 'dg-chev', 'aria-hidden': 'true' }));
  const paintMore = () => { moreBody.hidden = !moreOpen; moreBtn.setAttribute('aria-expanded', String(moreOpen)); moreSum.hidden = moreOpen; };

  // the whole panel for the kind; replan: the rise worked out again (another kind, a loaded recipe, the defaults)
  function build(replan = false) {
    paintKinds();
    if (!suggBox.hidden) paintSugg();
    sliders.length = 0;
    // how much
    if (kind === 'brioche') {
      s.by = 'balls';
      const roll = gramsInput('ball', L('Težina peciva', 'Weight of a roll'), 30, 150,
        (v) => (v < 50 ? L('mala, za doručak', 'small, for breakfast') : v < 85 ? L('klasična peciva', 'classic rolls') : L('velika – za burgere ili punjena', 'big – for burgers or filled')));
      qtyBox.replaceChildren(stepper('balls', L('Broj peciva', 'Number of rolls'), 2, 30), roll);
    } else if (kind === 'pizza') {
      if (s.by !== 'flour') s.by = 'balls';
      const ball = gramsInput('ball', L('Težina loptice', 'Weight of a ball'), 100, 600,
        (v) => (v < 200 ? L('tanka, ~26 cm', 'thin, ~26 cm') : v < 270 ? L('klasična, ~30 cm', 'classic, ~30 cm') : v < 400 ? L('velika ili deblja, ~34 cm', 'big or thicker, ~34 cm') : L('za lim ili tavu', 'for a tray or a pan')));
      const bySeg = h('div', { class: 'pd-seg dg-byseg', role: 'radiogroup', 'aria-label': L('Količinu računaj', 'Work out the amount') }, ...[['balls', L('Prema broju pizza', 'From the pizzas')], ['flour', L('Prema brašnu koje imam', 'From the flour I have')]].map(([k, t]) => h('button', {
        type: 'button', role: 'radio', 'data-by': k, 'aria-checked': String(s.by === k),
        onclick: () => { if (s.by === k) return; if (k === 'flour') s.flour = Math.round(doughNumbers(kind, s).flour / 10) * 10; s.by = k; build(); save(); },
      }, t)));
      const howMany = s.by === 'flour'
        ? gramsInput('flour', L('Brašno koje imam', 'Flour I have'), 150, 3000, (v) => { const x = doughNumbers(kind, { ...s, flour: v }); return L(`≈ ${x.pieces} pizza po ${gr(x.piece)} g`, `≈ ${x.pieces} pizzas of ${gr(x.piece)} g`); })
        : stepper('balls', L('Broj pizza', 'Number of pizzas'), 1, 16);
      qtyBox.replaceChildren(bySeg, howMany, ball);
    } else {
      if (s.by !== 'pan') s.by = 'flour';
      const fl = slider('flour', L('Brašno', 'Flour'), 200, 3000, 10, (v) => `${gr(v)} g`,
        kind === 'bread' ? (v) => panOf(s).hint(v)
          : (v) => (v <= 350 ? L('okrugli kalup Ø 26 cm', 'round tin Ø 26 cm') : v <= 600 ? L('lim 30 × 40 cm', 'tray 30 × 40 cm') : L('veliki lim ili dva', 'a big tray or two')), null, 'g');
      sliders.push(fl);
      // bread: what it bakes in – the size, the steps and the oven follow
      const panSeg = kind === 'bread' ? h('div', { class: 'dg-step dg-panrow' }, h('span', {}, L('Pečeš u', 'Baking in')),
        h('div', { class: 'pd-seg dg-pan', role: 'radiogroup', 'aria-label': L('Pečeš u', 'Baking in') }, ...Object.entries(PANS).map(([k, p]) => h('button', {
          type: 'button', role: 'radio', 'data-pan': k, 'aria-checked': String((s.pan in PANS ? s.pan : 'pot') === k),
          onclick: () => { if (s.pan === k) return; s.pan = k; build(); save(); },
        }, p.name())))) : null;
      // the flour from the pan you have, or typed in (a bread on a tray has no size to go by)
      const canPan = kind === 'focaccia' || (s.pan in PANS ? s.pan : 'pot') !== 'tray';
      const bySeg = canPan ? h('div', { class: 'dg-step dg-byrow' }, h('span', {}, L('Količinu računaj', 'Work out the amount')), h('div', { class: 'pd-seg dg-byseg', role: 'radiogroup', 'aria-label': L('Količinu računaj', 'Work out the amount') }, ...[
        ['pan', kind === 'focaccia' ? L('Prema plehu', 'From the tray') : s.pan === 'tin' ? L('Prema kalupu', 'From the tin') : L('Prema loncu', 'From the pot')],
        ['flour', L('Prema brašnu', 'From the flour')]].map(([k, t]) => h('button', {
        type: 'button', role: 'radio', 'data-by': k, 'aria-checked': String((s.by === 'pan') === (k === 'pan')),
        onclick: () => { if ((s.by === 'pan') === (k === 'pan')) return; if (k === 'flour') s.flour = Math.max(200, Math.min(3000, Math.round(doughNumbers(kind, s).flour / 10) * 10)); s.by = k; build(); save(); },
      }, t)))) : null;
      const pick = (label, cls, opts, cur, set) => {
        const sel = h('select', { class: `ed-input dg-pansel ${cls}`, 'aria-label': label }, ...opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(cur) }, t)));
        sel.addEventListener('change', () => { set(sel.value); build(); save(); });
        return h('label', { class: 'dg-step' }, h('span', {}, label), sel);
      };
      let panCtl = [];
      if (canPan && s.by === 'pan') {
        if (kind === 'bread' && s.pan === 'tin') {
          panCtl = [pick(L('Duljina kalupa', 'Tin length'), 'dg-tinsize', Object.keys(TIN_FLOUR).map((c) => [c, `${c} cm${c === '30' ? ' · 1 kg' : ''}`]), TIN_FLOUR[s.tinSize] ? s.tinSize : 30, (v) => { s.tinSize = Number(v); })];
        } else if (kind === 'bread') {
          panCtl = [pick(L('Veličina lonca', 'Pot size'), 'dg-potsize', Object.keys(POT_FLOUR).map((l) => [l, `${l} L`]), POT_FLOUR[s.potSize] ? s.potSize : 3, (v) => { s.potSize = Number(v); })];
        } else {
          const p = focPan(s);
          panCtl = [pick(L('Lim ili kalup', 'Tray or tin'), 'dg-focpan', FOC_PANS.map((x) => [x.id, x.id === 'custom' ? L('Svoja mjera…', 'My own size…') : x.d ? L(`Okrugli Ø ${x.d} cm`, `Round Ø ${x.d} cm`) : L(`Lim ${x.w} × ${x.l} cm`, `Tray ${x.w} × ${x.l} cm`)]), p.id, (v) => { s.fpan = v; })];
          if (p.id === 'custom') {
            const dim = (key, label, lo, hi) => {
              const inp = h('input', { type: 'number', class: 'ed-input dg-gin dg-dim', min: lo, max: hi, step: 1, inputmode: 'numeric', value: p[key === 'fw' ? 'w' : 'l'], 'aria-label': label });
              inp.addEventListener('change', () => { s[key] = clampN(Number(inp.value), lo, hi, p[key === 'fw' ? 'w' : 'l']); inp.value = s[key]; update(); save(); });
              return inp;
            };
            panCtl.push(h('div', { class: 'dg-step dg-dims' }, h('span', {}, L('Mjera (cm)', 'Size (cm)')),
              h('span', { class: 'dg-stepbtns' }, dim('fw', L('Širina u cm', 'Width in cm'), 10, 60), '×', dim('fl', L('Duljina u cm', 'Length in cm'), 10, 80))));
          }
          panCtl.push(h('div', { class: 'dg-step dg-thickrow' }, h('span', {}, L('Debljina', 'Thickness')),
            h('div', { class: 'pd-seg', role: 'radiogroup', 'aria-label': L('Debljina', 'Thickness') }, ...[['thin', L('Tanka', 'Thin')], ['classic', L('Klasična', 'Classic')], ['thick', L('Visoka', 'Thick')]].map(([k, t]) => h('button', {
              type: 'button', role: 'radio', 'data-thick': k, 'aria-checked': String((s.thick in THICK ? s.thick : 'classic') === k), onclick: () => { s.thick = k; build(); save(); },
            }, t)))));
        }
        panCtl.push(panFlourEl);
      }
      qtyBox.replaceChildren(...[panSeg, bySeg, ...(canPan && s.by === 'pan' ? panCtl : [fl])].filter(Boolean));
    }
    const rich = isRich(kind);
    s.eggs ??= 0; s.butter ??= 0;
    s.fridge ??= !!s.cold;
    hydRow = rich ? slider('hyd', L('Mlijeko', 'Milk'), 15, 70, 1, pctFmt, null, null, '%')
      : slider('hyd', L('Hidratacija (voda)', 'Hydration (water)'), 50, 90, 1, pctFmt, hydHint, () => { s.hydBase = s.hyd - blendInfo(s.blend).abs; adjNote = ''; }, '%'); // set by hand: the new base
    s.autoMin ??= 30;
    autoRow = slider('autoMin', L('Autoliza traje', 'Autolyse takes'), 15, 60, 5, (v) => `${v} min`, null, null, 'min');
    autoTog = toggle(L('Autoliza (brašno i voda prije kvasca)', 'Autolyse (flour and water before the yeast)'), false, (v) => { s.auto = v; update(); save(); });
    autoHint = h('small', { class: 'dg-hint dg-autohint' });
    const more = [
      hydRow,
      slider('salt', L('Sol', 'Salt'), 1, 3.5, 0.1, pctFmt, null, null, '%'),
      rich ? slider('eggs', L('Jaja', 'Eggs'), 0, 60, 1, pctFmt, (v) => L(`≈ ${eggsOf(v)} jaja`, `≈ ${eggsOf(v)} eggs`), null, '%') : null,
      rich ? slider('butter', L('Maslac', 'Butter'), 0, 60, 1, pctFmt, null, null, '%') : slider('oil', L('Maslinovo ulje', 'Olive oil'), 0, 8, 0.5, pctFmt, null, null, '%'),
      rich ? slider('honey', L('Šećer', 'Sugar'), 0, 20, 0.5, pctFmt, null, null, '%') : slider('honey', L('Med ili šećer', 'Honey or sugar'), 0, 5, 0.5, pctFmt, null, null, '%'),
      kind === 'pizza' || rich ? null : slider('seeds', L('Sjemenke', 'Seeds'), 0, 25, 1, pctFmt, (v) => (v <= 0 ? L('npr. suncokret, bundeva, lan, sezam', 'e.g. sunflower, pumpkin, flax, sesame')
        : v <= 15 ? L('namoči ih u isto toliko vode, ulaze na kraju miješenja', 'soak them in as much water, they go in at the end of kneading')
          : L('puno sjemenki: kruh je teži i niži', 'lots of seeds: the loaf is heavier and lower')), null, '%'),
      rich ? null : h('div', { class: 'dg-autobox' }, autoTog, autoHint, autoRow),
    ];
    const tempRow = slider('temp', L('Temperatura prostorije', 'Room temperature'), 16, 30, 1, (v) => `${v} °C`, null, null, '°C');
    // the rise by hand (in "Adjust the dough"): moving it stops the plan from setting it
    const byHand = () => { s.riseManual = true; paintWhen(); };
    // what is recommended for this dough (yeast or a starter, with the fridge or not), and a word when far from it
    const hrs = (a, b) => (a === b ? `${pc(a)} h` : `${pc(a)}–${pc(b)} h`);
    const roomHint = (v) => {
      const r = riseOf(kind, s); const [lo, hi] = s.cold ? [r.coldRoom, r.coldRoom] : r.room;
      const rec = L(`Preporuka: ${hrs(lo, hi)}${s.cold ? ' prije i poslije hladnjaka' : ''}`, `Recommended: ${hrs(lo, hi)}${s.cold ? ' before and after the fridge' : ''}`);
      return v < lo - 0.01 ? `${rec} · ${L('kraće: više kvasca, manje okusa', 'shorter: more yeast, less flavour')}`
        : v > hi * 1.5 ? `${rec} · ${L('dulje od potrebnog – pazi da se ne predigne', 'longer than it needs – watch it doesn’t over-rise')}` : rec;
    };
    const coldRec = (v) => { const r = riseOf(kind, s); return `${coldHint(v)} · ${L(`preporuka ${hrs(r.cold[0], r.cold[1])}`, `recommended ${hrs(r.cold[0], r.cold[1])}`)}`; };
    roomRow = slider('room', L('Dizanje na sobnoj temperaturi (ukupno)', 'Rising at room temperature (in all)'), kind === 'pizza' ? 2 : 1, 24, 0.5, hFmt, roomHint, byHand, 'h');
    coldRow = slider('coldH', L('U hladnjaku', 'In the fridge'), 8, 72, 1, hFmt, coldRec, byHand, 'h');
    sliders.push(...more.filter(Boolean), tempRow, roomRow, coldRow);
    // what makes it rise: yeast, or a sourdough starter (slower – the plan follows)
    const leavenSeg = rich ? null : h('div', { class: 'dg-step dg-leaven' }, h('span', {}, L('Diže se s', 'Rises with')),
      h('div', { class: 'pd-seg', role: 'radiogroup', 'aria-label': L('Diže se s', 'Rises with') }, ...[['yeast', L('Kvascem', 'Yeast')], ['sour', L('Kiselim tijestom', 'Sourdough')]].map(([k, t]) => h('button', {
        type: 'button', role: 'radio', 'data-leaven': k, 'aria-checked': String((s.leaven === 'sour' ? 'sour' : 'yeast') === k),
        onclick: () => { if ((s.leaven === 'sour' ? 'sour' : 'yeast') === k) return; s.leaven = k; leavenSeg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.leaven === k))); applyPlan(); update(); save(); },
      }, t))));
    const fridgeTog = toggle(L('Koristi hladnjak – više okusa, lakše planiranje', 'Use the fridge – more flavour, easier to plan'), s.fridge, (v) => { s.fridge = v; applyPlan(); update(); save(); });
    if (stalePlan) {
      // a first plan (or one from a bake that is over): the first day the whole rise fits, up to three days on
      stalePlan = false;
      if (plan.mode === 'ready') {
        for (let i = 0; i < 3; i++) {
          if (!planRise(kind, s, (plan.ready - Date.now()) / 60_000, s.fridge).note) break;
          plan.ready += 86_400_000;
        }
        replan = true;
      }
    }
    // started now, but no start kept or that bake is long over: a new start from now
    if (plan.mode === 'now' && (!plan.start || schedule().end < Date.now() - 2 * 3_600_000)) { plan.start = Date.now(); replan = true; }
    if (replan) applyPlan();
    coldRow.hidden = !s.cold;

    adj = null; adjNote = '';
    if (s.mixManual) fitBlend(); else if (!s.blend.length || s.blend.some((b) => !have.includes(b.id))) autoMix();
    paintFlours();
    flourCells = h('div', { class: 'dg-fcells' });
    ingBox.replaceChildren(flourCells,
      cell('water', rich ? L('Mlijeko', 'Milk') : L('Voda', 'Water')), cell('eggs', L('Jaja', 'Eggs')), cell('butter', L('Maslac', 'Butter')), cell('salt', L('Sol', 'Salt')), cell('oil', L('Maslinovo ulje', 'Olive oil')),
      cell('honey', rich ? L('Šećer', 'Sugar') : L('Med ili šećer', 'Honey or sugar')), cell('seeds', L('Sjemenke', 'Seeds')), cell('starter', L('Aktivno kiselo tijesto', 'Active starter')), cell('dry', L('Suhi kvasac', 'Dry yeast')), cell('fresh', L('ili svježi kvasac', 'or fresh yeast')));
    for (const c of Object.values(cells)) { c.v.__v = undefined; }
    const riseHere = plan.mode === 'now';
    moreBody.replaceChildren(...more.filter(Boolean), ...(riseHere ? [] : [
      h('div', { class: 'dg-byhand' }, h('strong', {}, L('Dizanje ručno', 'The rise by hand')),
        h('small', { class: 'dg-hint' }, L('Inače se računa iz „Kada”. Pomakni klizač da ga postaviš sam.', 'Otherwise it is worked out from "When". Move a slider to set it yourself.'))),
      roomRow, coldRow]));
    paintMore();

    body.replaceChildren(
      hero,
      // ---- recipe
      h('section', { class: 'dg-card', 'data-tab': 'recipe' }, h('h4', {}, L('Koliko', 'How much')), lastBake, qtyBox, qtyNote),
      h('section', { class: 'dg-card dg-flourcard', 'data-tab': 'recipe' }, h('h4', {}, L('Brašna', 'Flours')), haveBox, mixLine, blendInfoEl, warnBox, h('div', { class: 'dg-mixrow' }, goalBtn, mixBtn), suggBox, mixBox),
      h('section', { class: 'dg-card dg-whencard', 'data-tab': 'recipe' }, h('h4', {}, L('Kada', 'When')), planSeg, readyRow, leavenSeg, fridgeTog, ...(riseHere ? [roomRow, coldRow] : []), tempRow, whenSum, whenNote,
        h('small', { class: 'dg-hint dg-yeast' })),
      h('section', { class: 'dg-card dg-morecard', 'data-tab': 'recipe' }, moreBtn, moreSum, moreBody),
      h('div', { class: 'dg-tabend', 'data-tab': 'recipe' },
        savedBtn,
        h('button', { type: 'button', class: 'if-btn', onclick: () => { all[kind] = { ...KINDS[kind].d, blend: KINDS[kind].d.blend.map((b) => ({ ...b })) }; s = all[kind]; build(true); save(); toast(L('Vraćeno na zadano', 'Back to the defaults'), 'info'); } }, L('Vrati zadano', 'Back to the defaults')),
        nextBtn('recipe', 'weigh', L('Dalje: vaganje', 'Next: weigh'))),
      // ---- weigh
      h('section', { class: 'dg-card dg-weighcard', 'data-tab': 'weigh' }, h('h4', {}, L('Vagaj', 'Weigh')), ingBox),
      h('div', { class: 'dg-acts', 'data-tab': 'weigh' },
        h('button', { type: 'button', class: 'if-btn is-primary dg-sharebtn', onclick: openShare }, icon('share'), h('span', {}, L('Podijeli recept', 'Share the recipe')))),
      nextBtn('weigh', 'bake', L('Dalje: pečenje', 'Next: bake')),
      // ---- bake: the oven, then the steps with their times, timers and lines to tick off
      h('section', { class: 'dg-card dg-ovencard', 'data-tab': 'bake' }, h('h4', {}, L('Pećnica', 'Oven')), ovenBox),
      h('section', { class: 'dg-card dg-methodcard', 'data-tab': 'bake' }, h('div', { class: 'dg-flowhead' }, h('h4', {}, L('Postupak', 'Method')), progress, resetBtn), method),
      h('section', { class: 'dg-card dg-diarycard', 'data-tab': 'bake' }, h('h4', {}, L('Dnevnik pečenja', 'Bake diary')), diaryBox));
    paintDiary(); paintLast();
    paintPlan();
    update();
  }
  const body = h('div', { class: 'dg-body', id: 'dg-panel', role: 'tabpanel', 'aria-labelledby': `dg-tab-${tab}`, 'data-tab': tab });
  root.append(kinds, ...(plain ? [kinds2] : []), body, tabBar);
  paintTabs();

  let n = null;
  // live: a slider is being dragged – the numbers and the totals follow, the notes (which change heights) wait
  function update(live = false) {
    n = doughNumbers(kind, s);
    glide(totalEl, n.total, (v) => `${gr(v)} g`);
    if (kind === 'pizza' && s.by === 'flour') s.balls = n.pieces; // as many balls as the flour makes
    panFlourEl.replaceChildren(L('Stane ', 'It takes '), h('b', {}, `${gr(n.flour)} g`), L(' brašna – ostalo se računa iz toga.', ' of flour – everything else follows from that.'));
    totalSub.textContent = s.by === 'balls' || kind === 'pizza'
      ? L(`tijesta · ${n.pieces} × ${gr(n.piece)} g`, `of dough · ${n.pieces} × ${gr(n.piece)} g`)
      : fromPan(kind, s) ? L(`tijesta · ${panName(kind, s)} · ${s.hyd} %`, `of dough · ${panName(kind, s)} · ${s.hyd} %`)
        : L(`tijesta · hidratacija ${s.hyd} %`, `of dough · hydration ${s.hyd} %`);
    if (isRich(kind)) totalSub.textContent = L(`tijesta · ${s.balls} peciva × ${gr(n.piece)} g`, `of dough · ${s.balls} rolls × ${gr(n.piece)} g`);
    const barOf = { ...n, flour: n.flours.reduce((a, f) => a + f.g, 0) };
    for (const [k] of BAR) { segs[k].hidden = !(barOf[k] > 0); segs[k].style.flexGrow = String(barOf[k] > 0 ? Math.max(barOf[k], n.total * 0.012) : 0); } // the small ones still show; none leave a gap
    const put = (k, v, p, hide = false) => {
      const c = cells[k]; if (!c) return;
      c.el.hidden = hide;
      glide(c.v, v, (x) => `${gr(x)} g`);
      c.pctEl.textContent = p == null ? '' : `${pc(p)} %`;
    };
    // a card for each flour in the mix (made again only when the mix has other flours)
    const key = s.blend.map((b) => b.id).join();
    if (key !== flourKey || !flourCells.children.length) {
      flourKey = key;
      flourCells.replaceChildren(...s.blend.map((b) => cell(`f:${b.id}`, `${L('Brašno', 'Flour')} ${FL[b.id].name()}`)));
    }
    for (const f of n.flours) put(`f:${f.id}`, f.g, f.pct);
    if (!live) flourNotes();
    paintAuto();
    put('water', n.water, s.hyd);
    cells.water.subEl.textContent = n.sour ? L(`${n.waterTemp} °C · + ${gr(n.starter / 2)} g u starteru`, `${n.waterTemp} °C · + ${gr(n.starter / 2)} g in the starter`) : `${n.waterTemp} °C`;
    put('salt', n.salt, s.salt);
    put('oil', n.oil, s.oil, s.oil <= 0);
    put('honey', n.honey, s.honey, s.honey <= 0);
    put('eggs', n.eggs, s.eggs ?? 0, !(s.eggs > 0));
    cells.eggs.subEl.textContent = s.eggs > 0 ? L(`≈ ${pc(n.eggN)} jaja`, `≈ ${pc(n.eggN)} eggs`) : '';
    put('butter', n.butter, s.butter ?? 0, !(s.butter > 0));
    cells.butter.subEl.textContent = s.butter > 0 ? L('mekan', 'soft') : '';
    put('seeds', n.seeds, s.seeds ?? 0, !(s.seeds > 0));
    cells.seeds.subEl.textContent = s.seeds > 0 ? L(`+ ${gr(n.soak)} ml vode`, `+ ${gr(n.soak)} ml water`) : '';
    put('dry', n.dry, n.yeastPct, n.sour);
    put('fresh', n.fresh, n.yeastPct * 3, n.sour);
    put('starter', n.starter, n.starterPct, !n.sour);
    cells.starter.subEl.textContent = n.sour ? L('nahranjeno 1:1', 'fed 1:1') : '';
    const y = root.querySelector('.dg-yeast');
    if (y) {
      y.textContent = n.sour
        ? L(`Kiselo tijesto se računa iz vremena i temperature: ${pc(n.starterPct)} % brašna (nahranjeno jednako brašnom i vodom). Duže ili hladnije dizanje = manje kiselog tijesta.`,
          `The starter comes from the time and temperature: ${pc(n.starterPct)} % of the flour (fed with equal flour and water). Longer or colder rising = less starter.`)
        : L(`Kvasac se računa iz vremena i temperature: ${pc(n.yeastPct)} % suhog. Duže ili hladnije dizanje = manje kvasca i više okusa.`,
          `The yeast comes from the time and temperature: ${pc(n.yeastPct)} % dry. Longer or colder rising = less yeast and more flavour.`);
    }
    paintWhen(live);
    if (!live) { paintMethod(); paintNotes(); }
  }

  // ---- the method to follow, step by step: what to weigh, then each step with its time, a timer and
  // lines to tick off as they are done, then when it is ready
  const method = h('div', { class: 'dg-method' });
  // the screen stays on while the Bake tab is open (where the browser allows it)
  const awakeNote = 'wakeLock' in navigator ? h('small', { class: 'dg-hint dg-awake' }, L('Zaslon ostaje upaljen dok je otvorena ova kartica.', 'The screen stays on while this tab is open.')) : '';
  let wake = null;
  async function keepAwake() {
    const want = tab === 'bake' && document.visibilityState === 'visible';
    try {
      if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
      else if (!want && wake) { const w = wake; wake = null; await w.release(); }
    } catch { wake = null; /* not allowed here: the screen does as it likes */ }
  }
  document.addEventListener('visibilitychange', keepAwake);
  const progress = h('small', { class: 'dg-hint dg-progress' });
  const DONE_KEY = 'dc_dough_done';
  const doneAll = isObj(readJson(DONE_KEY)) ? readJson(DONE_KEY) : {};
  // the ticks belong to one bake: kept with the time it ends, gone 2 h after that or when a new plan is made
  const doneOf = () => {
    const v = doneAll[kind];
    if (v?.end && v.end < Date.now() - 2 * 3_600_000) return new Set();
    return new Set(Array.isArray(v) ? v : v?.keys ?? []);
  };
  const tick = (key) => {
    const d = doneOf(); if (d.has(key)) d.delete(key); else d.add(key);
    doneAll[kind] = { keys: [...d], end: schedule().end }; writeJson(DONE_KEY, doneAll); paintMethod();
  };
  const clearTicks = () => { doneAll[kind] = { keys: [], end: 0 }; writeJson(DONE_KEY, doneAll); };
  const timerBtn = (name, min) => h('button', { type: 'button', class: 'icon-btn dg-timer', 'aria-label': L(`Timer: ${name}`, `Timer: ${name}`), title: L(`Timer ${dur(min)}`, `Timer ${dur(min)}`),
    onclick: () => { addTimer(`${KINDS[kind].name()}: ${name}`, min * 60_000); toast(L(`Timer ${dur(min)}: ${name}`, `Timer ${dur(min)}: ${name}`), 'info', { action: L('Timeri', 'Timers'), onAction: () => openTimers() }); } }, icon('timer'));
  function stepLines(id, x) {
    const al = autolyse(kind, s);
    return (al.on && id === 'auto' ? AUTO_TEXT.auto(al.min) : al.on && id === 'mix' ? AUTO_TEXT.mix(kind, x) : STEP_TEXT[kind](id, s, x)).filter(Boolean).map(ovenText);
  }
  function weighLine(x) {
    if (isRich(kind)) {
      const p = [...x.flours.filter((f) => f.g >= 1).map((f) => L(`${gr(f.g)} g ${FL[f.id].gen}`, `${gr(f.g)} g ${FL[f.id].name()}`)), L(`${gr(x.water)} ml mlijeka (${x.waterTemp} °C)`, `${gr(x.water)} ml milk (${x.waterTemp} °C)`),
        L(`${gr(x.eggs)} g jaja (≈ ${pc(x.eggN)})`, `${gr(x.eggs)} g eggs (≈ ${pc(x.eggN)})`), L(`${gr(x.butter)} g mekanog maslaca`, `${gr(x.butter)} g soft butter`), L(`${gr(x.honey)} g šećera`, `${gr(x.honey)} g sugar`),
        `${gr(x.salt)} g ${L('soli', 'salt')}`, L(`${gr(x.dry)} g suhog kvasca (ili ${gr(x.fresh)} g svježeg)`, `${gr(x.dry)} g dry yeast (or ${gr(x.fresh)} g fresh)`), L('i 1 jaje za premazivanje', 'and 1 egg to brush')].filter((t) => !/^0 g/.test(t));
      return L(`Odvaži: ${p.join(', ')}. Maslac izvadi iz hladnjaka da omekša.`, `Weigh: ${p.join(', ')}. Take the butter out of the fridge to soften.`);
    }
    const parts = [...x.flours.filter((f) => f.g >= 1).map((f) => L(`${gr(f.g)} g ${FL[f.id].gen}`, `${gr(f.g)} g ${FL[f.id].name()}`)), `${gr(x.water)} ml ${L('vode', 'water')} (${x.waterTemp} °C)`,
      x.sour ? L(`${gr(x.starter)} g aktivnog kiselog tijesta`, `${gr(x.starter)} g active starter`) : L(`${gr(x.dry)} g suhog kvasca (ili ${gr(x.fresh)} g svježeg)`, `${gr(x.dry)} g dry yeast (or ${gr(x.fresh)} g fresh)`), `${gr(x.salt)} g ${L('soli', 'salt')}`];
    if (x.oil >= 1) parts.push(`${gr(x.oil)} g ${L('maslinovog ulja', 'olive oil')}`);
    if (x.honey >= 0.5) parts.push(`${gr(x.honey)} g ${L('meda', 'honey')}`);
    if (x.seeds >= 1) parts.push(`${gr(x.seeds)} g ${L('sjemenki', 'seeds')}`);
    return L(`Odvaži: ${parts.join(', ')}.`, `Weigh: ${parts.join(', ')}.`);
  }
  function paintMethod() {
    const done = doneOf();
    const sc = schedule();
    // each line with its own key (getting ready: by what it is, so a tick stays on its line when feeding the starter comes or goes)
    const secs = [['weigh', L('Priprema', 'Getting ready'), 0, false, [['feed', FEED_TEXT(n)], ['weigh:0', weighLine(n)], ['soak', SOAK_TEXT(n)]].filter(([, t]) => t)],
      ...sc.steps.map(([id, name, min, wait]) => [id, name, min, wait, stepLines(id, n).map((t, j) => [`${id}:${j}`, t])])];
    let total = 0; let ticked = 0;
    method.replaceChildren(...secs.map(([id, name, min, wait, lines], i) => {
      const items = lines.map(([key, t]) => {
        total += 1;
        const on = done.has(key); if (on) ticked += 1;
        return h('button', { type: 'button', role: 'checkbox', class: 'dg-mline', 'aria-checked': String(on),
          onclick: () => tick(key) },
        h('span', { class: 'dg-mtick', 'aria-hidden': 'true' }, icon('check')), h('span', {}, t));
      });
      const all = lines.length && lines.every(([key]) => done.has(key));
      return h('section', { class: `dg-msec${all ? ' is-done' : ''}`, style: `--i:${i}` },
        h('div', { class: 'dg-mhead' }, h('span', { class: 'dg-mnum' }, all ? icon('check') : String(i + 1)),
          h('span', { class: 'dg-mname' }, h('strong', {}, name), h('small', {}, [id in sc.at ? clock(sc.at[id]) : '', min ? dur(min) : ''].filter(Boolean).join(' · '))),
          wait ? timerBtn(name, min) : null),
        ...items);
    }));
    method.append(awakeNote, h('section', { class: 'dg-msec dg-mend' },
      h('div', { class: 'dg-mhead' }, h('span', { class: 'dg-mnum', 'aria-hidden': 'true' }, '✓'),
        h('span', { class: 'dg-mname' }, h('strong', {}, kind === 'pizza' ? L('Dobar tek!', 'Enjoy!') : L('Gotovo', 'Done')),
          h('small', {}, `${clock(sc.end)} · ${L(`ukupno ${dur(sc.total)}`, `${dur(sc.total)} in all`)}`)))));
    progress.textContent = ticked ? L(`${ticked} od ${total} gotovo`, `${ticked} of ${total} done`) : L('Dodirni korak kad ga napraviš', 'Tap a step when it is done');
    resetBtn.hidden = !ticked;
  }
  // ---- the oven: the temperatures in the steps and the pizza's time follow it
  const ovenBox = h('div', { class: 'dg-ovenbox' });
  function paintOven() {
    const o = oven();
    const set = (x) => { setOven({ ...oven(), ...x }); writeJson(OVEN_KEY, oven()); paintOven(); update(); };
    const sel = h('select', { class: 'ed-input dg-ovenmax', 'aria-label': L('Najviša temperatura', 'Hottest it goes') }, ...OVEN_MAXES.map((t) => h('option', { value: t, selected: t === o.max }, `${t} °C`)));
    sel.addEventListener('change', () => set({ max: Number(sel.value) }));
    ovenBox.replaceChildren(
      h('div', { class: 'pd-seg', role: 'radiogroup', 'aria-label': L('Način', 'Mode') }, ...[[false, L('Gornji i donji grijač', 'Top and bottom heat')], [true, L('Ventilator', 'Fan')]].map(([f, t]) => h('button', {
        type: 'button', role: 'radio', 'data-fan': String(f), 'aria-checked': String(o.fan === f), onclick: () => set({ fan: f }),
      }, t))),
      h('label', { class: 'dg-step' }, h('span', {}, L('Najviše do', 'Goes up to')), sel),
      h('small', { class: 'dg-hint' }, o.fan ? L('S ventilatorom su temperature u koracima 20 °C niže.', 'With the fan the temperatures in the steps are 20 °C lower.')
        : L('Temperature u koracima su za gornji i donji grijač.', 'The temperatures in the steps are for top and bottom heat.')));
  }
  paintOven();

  // ---- the bake diary: how it turned out, kept with the settings it was made with (on this device)
  const DIARY_KEY = 'dc_diary';
  const diary = () => (Array.isArray(readJson(DIARY_KEY)) ? readJson(DIARY_KEY) : []).filter((d) => isObj(d) && KINDS[d.kind] && Number.isFinite(d.at) && typeof (d.title ?? '') === 'string');
  const stars = (r) => '★'.repeat(r) + '☆'.repeat(5 - r);
  const diaryBox = h('div', { class: 'dg-diary' });
  const lastBake = h('p', { class: 'dg-hint dg-lastbake' });
  let rating = 0;
  function paintDiary() {
    const note = h('textarea', { class: 'ed-input dg-dnote', rows: 2, maxlength: 300, placeholder: L('npr. malo plosnato – idući put manje vode', 'e.g. a bit flat – less water next time'), 'aria-label': L('Bilješka', 'Note') });
    const rate = h('div', { class: 'dg-stars', role: 'radiogroup', 'aria-label': L('Ocjena', 'Rating') }, ...[1, 2, 3, 4, 5].map((r) => h('button', {
      type: 'button', role: 'radio', class: 'dg-star', 'aria-checked': String(r === rating), 'aria-label': L(`${r} od 5`, `${r} of 5`),
      onclick: () => { rating = r; rate.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-checked', String(i + 1 === r)); b.textContent = i < r ? '★' : '☆'; }); },
    }, r <= rating ? '★' : '☆')));
    const list = diary();
    diaryBox.replaceChildren(
      h('small', { class: 'dg-hint' }, L('Kako je ispalo? Zapiši – sljedeći put vidiš bilješku i možeš ponoviti iste postavke.', 'How did it turn out? Write it down – next time you see the note and can use the same settings again.')),
      rate, note,
      h('button', { type: 'button', class: 'if-btn is-primary dg-dsave', onclick: () => {
        if (!rating && !note.value.trim()) { toast(L('Dodaj ocjenu ili bilješku', 'Add a rating or a note'), 'error'); return; }
        writeJson(DIARY_KEY, [{ id: `d${Date.now().toString(36)}`, at: Date.now(), kind, title: savedName(), rating, note: note.value.trim(), s: JSON.parse(JSON.stringify(s)) }, ...diary()].slice(0, 50));
        rating = 0; paintDiary(); paintLast(); toast(L('Zapisano u dnevnik', 'Saved in the diary'), 'info');
      } }, icon('check'), L('Zapiši', 'Save')),
      ...list.slice(0, 10).map((d) => h('div', { class: 'dg-drow' },
        h('span', { class: 'dg-dinfo' }, h('strong', {}, d.title), h('small', {}, `${new Date(d.at).toLocaleDateString(L('hr', 'en-GB'))}${d.rating ? ` · ${stars(d.rating)}` : ''}`), d.note ? h('span', { class: 'dg-dtext' }, d.note) : null),
        h('button', { type: 'button', class: 'if-btn dg-dload', onclick: () => {
          kind = d.kind; all[kind] = soundSettings(kind, JSON.parse(JSON.stringify(d.s ?? {}))); s = all[kind];
          const add = s.blend.map((b) => b.id).filter((id) => FL[id] && !have.includes(id));
          if (add.length) have = [...have, ...add];
          build(true); save(); setTab('recipe'); toast(L(`Iste postavke: ${d.title}`, `The same settings: ${d.title}`), 'info');
        } }, L('Ponovi', 'Again')),
        h('button', { type: 'button', class: 'icon-btn dg-ddel', 'aria-label': L('Obriši', 'Delete'), onclick: () => {
          writeJson(DIARY_KEY, diary().filter((q) => q.id !== d.id)); paintDiary(); paintLast();
          toast(L('Obrisano iz dnevnika', 'Deleted from the diary'), 'info', { action: L('Vrati', 'Undo'), onAction: () => { writeJson(DIARY_KEY, [d, ...diary()].sort((a, b) => b.at - a.at)); paintDiary(); paintLast(); } });
        } }, icon('trash')))));
  }
  // on the Recipe tab: how the last bake of this kind turned out
  function paintLast() {
    const d = diary().find((q) => q.kind === kind);
    lastBake.hidden = !d;
    if (d) lastBake.replaceChildren(L('Prošli put', 'Last time'), ` (${new Date(d.at).toLocaleDateString(L('hr', 'en-GB'))})`, d.rating ? `: ${stars(d.rating)}` : '', d.note ? L(` – „${d.note}”`, ` – “${d.note}”`) : '');
  }

  // ---- share the recipe: copy it, the phone's share, or print it – one button, one small window
  function openShare() {
    const r = makeRecipe();
    const dlg = h('dialog', { class: 'sheet dg-sharedlg', 'aria-label': L('Podijeli recept', 'Share the recipe') },
      h('div', { class: 'sheet-head' }, h('h2', {}, L('Podijeli recept', 'Share the recipe')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': L('Zatvori', 'Close'), onclick: () => dlg.close() }, icon('close'))),
      h('div', { class: 'sheet-body dg-sharebody' },
        h('button', { type: 'button', class: 'if-btn is-primary dg-copy', onclick: () => { dlg.close(); copyText(recipeText(r)); } }, icon('copy'), L('Kopiraj kao tekst', 'Copy as text')),
        navigator.share ? h('button', { type: 'button', class: 'if-btn dg-share', onclick: () => { dlg.close(); navigator.share({ title: r.title, text: recipeText(r) }).catch(() => {}); } }, icon('share'), L('Pošalji…', 'Send…')) : null,
        h('button', { type: 'button', class: 'if-btn dg-print', onclick: () => { dlg.close(); setTimeout(() => print(), 50); } }, icon('list'), L('Ispiši (vaganje i postupak)', 'Print (weighing and method)'))));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  // ---- my recipes: the settings of a dough kept under a name ("Friday pizza"), to load again later
  const SAVED_KEY = 'dc_saved';
  const savedList = () => (Array.isArray(readJson(SAVED_KEY)) ? readJson(SAVED_KEY) : []).filter((r) => isObj(r) && KINDS[r.kind] && isObj(r.s) && typeof r.name === 'string' && Number.isFinite(r.at));
  const savedName = () => {
    const x = doughNumbers(kind, s);
    return kind === 'bread' || kind === 'focaccia' ? `${KINDS[kind].name()} ${gr(x.flour)} g` : `${KINDS[kind].name()} ${s.balls} × ${gr(x.piece)} g`;
  };
  function openSaved() {
    const nameIn = h('input', { type: 'text', class: 'ed-input dg-svname', maxlength: 40, value: savedName(), 'aria-label': L('Naziv recepta', 'Recipe name'), autocomplete: 'off' });
    const listEl = h('div', { class: 'dg-svlist' });
    const paint = () => {
      const list = savedList();
      listEl.replaceChildren(...(list.length ? list.map((r) => h('div', { class: 'dg-svrow' },
        h('span', { class: 'dg-svinfo' }, h('strong', {}, r.name), h('small', {}, `${KINDS[r.kind].name()} · ${new Date(r.at).toLocaleDateString(L('hr', 'en-GB'))}`)),
        h('button', { type: 'button', class: 'if-btn is-primary dg-svload', onclick: () => {
          kind = r.kind;
          all[kind] = soundSettings(kind, JSON.parse(JSON.stringify(r.s)));
          s = all[kind];
          const add = s.blend.map((b) => b.id).filter((id) => FL[id] && !have.includes(id));
          if (add.length) have = [...have, ...add]; // its flours count as in the house
          build(true); save(); dlg.close(); setTab('recipe');
          toast(L(`Učitano: ${r.name}`, `Loaded: ${r.name}`), 'info');
        } }, L('Učitaj', 'Load')),
        h('button', { type: 'button', class: 'icon-btn dg-svdel', 'aria-label': L(`Obriši ${r.name}`, `Delete ${r.name}`), onclick: () => {
          writeJson(SAVED_KEY, savedList().filter((q) => q.id !== r.id)); paint(); paintSavedBtn();
          toast(L(`Obrisano: ${r.name}`, `Deleted: ${r.name}`), 'info', { action: L('Vrati', 'Undo'), onAction: () => { writeJson(SAVED_KEY, [r, ...savedList()]); paint(); paintSavedBtn(); } });
        } }, icon('trash'))))
        : [h('p', { class: 'dg-hint' }, L('Još nema spremljenih recepata.', 'No saved recipes yet.'))]));
    };
    const doSave = () => {
      const name = nameIn.value.trim() || savedName();
      const list = savedList().filter((q) => q.name !== name); // the same name: replaced
      writeJson(SAVED_KEY, [{ id: `r${Date.now().toString(36)}`, name, kind, s: JSON.parse(JSON.stringify(s)), at: Date.now() }, ...list]);
      paint(); paintSavedBtn();
      toast(L(`Spremljeno: ${name}`, `Saved: ${name}`), 'info');
    };
    nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
    const dlg = h('dialog', { class: 'sheet dg-svdlg', 'aria-label': L('Moji recepti', 'My recipes') },
      h('div', { class: 'sheet-head' }, h('h2', {}, L('Moji recepti', 'My recipes')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': L('Zatvori', 'Close'), onclick: () => dlg.close() }, icon('close'))),
      h('div', { class: 'sheet-body' },
        h('p', { class: 'dg-hint' }, L('Spremi ove postavke pod imenom i kasnije ih učitaj jednim dodirom. Ostaju samo na ovom uređaju.', 'Keep these settings under a name and load them later with one tap. They stay on this device only.')),
        h('div', { class: 'dg-svsave' }, nameIn, h('button', { type: 'button', class: 'if-btn is-primary dg-svbtn', onclick: doSave }, icon('plus'), L('Spremi', 'Save'))),
        listEl));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    paint();
    dlg.showModal();
  }
  const savedBtn = h('button', { type: 'button', class: 'if-btn dg-savedbtn', onclick: openSaved }, icon('recipe'), h('span', {}));
  const paintSavedBtn = () => { const n = savedList().length; savedBtn.querySelector('span').textContent = n ? L(`Moji recepti (${n})`, `My recipes (${n})`) : L('Spremi recept', 'Save the recipe'); };
  paintSavedBtn();

  const resetBtn = h('button', { type: 'button', class: 'sh-fchip', onclick: () => { clearTicks(); paintMethod(); } }, L('Počni ispočetka', 'Start over'));

  // ---- the numbers as a recipe (plain text, to copy, share or keep)
  function makeRich(x) {
    const ing = [];
    for (const f of x.flours) if (f.g >= 1) ing.push(L(`${gr(f.g)} g ${FL[f.id].gen}`, `${gr(f.g)} g ${FL[f.id].name()}`));
    ing.push(L(`${gr(x.water)} ml mlijeka (${x.waterTemp} °C)`, `${gr(x.water)} ml milk (${x.waterTemp} °C)`));
    if (x.eggs >= 1) ing.push(L(`${gr(x.eggs)} g jaja (oko ${pc(x.eggN)} jaja)`, `${gr(x.eggs)} g eggs (about ${pc(x.eggN)})`));
    if (x.butter >= 1) ing.push(L(`${gr(x.butter)} g mekanog maslaca`, `${gr(x.butter)} g soft butter`));
    if (x.honey >= 0.5) ing.push(L(`${gr(x.honey)} g šećera`, `${gr(x.honey)} g sugar`));
    ing.push(L(`${gr(x.salt)} g soli`, `${gr(x.salt)} g salt`));
    ing.push(L(`${gr(x.dry)} g suhog kvasca ili ${gr(x.fresh)} g svježeg kvasca`, `${gr(x.dry)} g dry yeast or ${gr(x.fresh)} g fresh yeast`));
    ing.push(L('1 jaje i 1 žlica mlijeka za premazivanje', '1 egg and 1 tbsp milk to brush'));
    const steps = doughSteps(kind, s).flatMap(([id, name, min]) => [`${name} (${dur(min)}):`, ...stepLines(id, x)]);
    const mix = s.blend.map((b) => `${FL[b.id].name()} ${pc(b.pct)} %`).join(', ');
    return {
      title: L(`Brioš peciva (${s.balls} × ${gr(x.piece)} g)`, `Brioche rolls (${s.balls} × ${gr(x.piece)} g)`), servings: s.balls,
      time: dur(doughSteps(kind, s).reduce((q, st) => q + st[2], 0)), ingredients: ing, steps,
      notes: L(`Iz kalkulatora tijesta: brašna ${mix}; mlijeko ${s.hyd} %, jaja ${pc(s.eggs)} %, maslac ${pc(s.butter)} %, šećer ${pc(s.honey)} %, sol ${pc(s.salt)} %, kvasac ${pc(x.yeastPct)} % suhog, prostorija ${s.temp} °C${s.cold ? `, ${dur(s.coldH * 60)} u hladnjaku` : ''}.`,
        `From the dough calculator: flours ${mix}; milk ${s.hyd} %, eggs ${pc(s.eggs)} %, butter ${pc(s.butter)} %, sugar ${pc(s.honey)} %, salt ${pc(s.salt)} %, yeast ${pc(x.yeastPct)} % dry, room ${s.temp} °C${s.cold ? `, ${dur(s.coldH * 60)} in the fridge` : ''}.`),
      oven: { mode: ovenMode().replace(/^./, (c) => c.toUpperCase()), temp: String(ovenTemp(180)), time: '15–18 min' }, pan: L('Lim s papirom za pečenje', 'A tray with baking paper') };
  }
  function makeRecipe() {
    const x = n;
    if (isRich(kind)) return makeRich(x);
    const ing = [];
    for (const f of x.flours) if (f.g >= 1) ing.push(L(`${gr(f.g)} g ${FL[f.id].gen}`, `${gr(f.g)} g ${FL[f.id].name()}`));
    ing.push(L(`${gr(x.water)} ml vode (${x.waterTemp} °C)`, `${gr(x.water)} ml water (${x.waterTemp} °C)`));
    ing.push(x.sour ? L(`${gr(x.starter)} g aktivnog kiselog tijesta (nahranjenog 1:1)`, `${gr(x.starter)} g active starter (fed 1:1)`)
      : L(`${gr(x.dry)} g suhog kvasca ili ${gr(x.fresh)} g svježeg kvasca`, `${gr(x.dry)} g dry yeast or ${gr(x.fresh)} g fresh yeast`));
    ing.push(L(`${gr(x.salt)} g soli`, `${gr(x.salt)} g salt`));
    if (x.oil >= 1) ing.push(L(`${gr(x.oil)} g maslinovog ulja`, `${gr(x.oil)} g olive oil`));
    if (x.honey >= 0.5) ing.push(L(`${gr(x.honey)} g meda`, `${gr(x.honey)} g honey`));
    if (x.seeds >= 1) ing.push(L(`${gr(x.seeds)} g sjemenki (suncokret, bundeva, lan, sezam) + ${gr(x.soak)} ml vode za namakanje`, `${gr(x.seeds)} g seeds (sunflower, pumpkin, flax, sesame) + ${gr(x.soak)} ml water to soak them`));
    const steps = [...(x.seeds >= 1 || x.sour ? [`${L('Priprema', 'Getting ready')}:`, FEED_TEXT(x), SOAK_TEXT(x)].filter(Boolean) : []),
      ...doughSteps(kind, s).flatMap(([id, name, min]) => [`${name} (${dur(min)}):`, ...stepLines(id, x)])];
    const title = { pizza: L(`Tijesto za pizzu (${s.balls} × ${gr(x.piece)} g, ${s.hyd} %)`, `Pizza dough (${s.balls} × ${gr(x.piece)} g, ${s.hyd} %)`),
      bread: L(`Kruh (${gr(x.flour)} g brašna, ${s.hyd} %)`, `Bread (${gr(x.flour)} g flour, ${s.hyd} %)`),
      focaccia: L(`Focaccia (${gr(x.flour)} g brašna, ${s.hyd} %)`, `Focaccia (${gr(x.flour)} g flour, ${s.hyd} %)`) }[kind];
    const mix = s.blend.map((b) => `${FL[b.id].name()} ${pc(b.pct)} %`).join(', ');
    const notes = L(`Iz kalkulatora tijesta: brašna ${mix}; hidratacija ${s.hyd} %, sol ${pc(s.salt)} %, ulje ${pc(s.oil)} %${s.seeds > 0 ? `, sjemenke ${pc(s.seeds)} %` : ''}, ${x.sour ? `kiselo tijesto ${pc(x.starterPct)} %` : `kvasac ${pc(x.yeastPct)} % suhog`}, prostorija ${s.temp} °C, ${dur(s.room * 60)} na sobnoj${s.cold ? ` + ${dur(s.coldH * 60)} u hladnjaku` : ''}.`,
      `From the dough calculator: flours ${mix}; hydration ${s.hyd} %, salt ${pc(s.salt)} %, oil ${pc(s.oil)} %${s.seeds > 0 ? `, seeds ${pc(s.seeds)} %` : ''}, ${x.sour ? `starter ${pc(x.starterPct)} %` : `yeast ${pc(x.yeastPct)} % dry`}, room ${s.temp} °C, ${dur(s.room * 60)} at room temperature${s.cold ? ` + ${dur(s.coldH * 60)} in the fridge` : ''}.`);
    const mode = ovenMode().replace(/^./, (c) => c.toUpperCase());
    const ov = { pizza: { mode, temp: String(ovenTemp(oven().max)), time: `${pizzaMinutes()} min` },
      bread: { mode, temp: String(ovenTemp(panOf(s).oven)), time: '40 min' },
      focaccia: { mode, temp: String(ovenTemp(230)), time: '25 min' } }[kind];
    return { title, servings: kind === 'pizza' ? s.balls : '', time: dur(doughSteps(kind, s).reduce((a, q) => a + q[2], 0)), ingredients: ing, steps, notes, oven: ov, pan: fromPan(kind, s) ? panName(kind, s).replace(/^./, (c) => c.toUpperCase()) + (kind === 'bread' && s.pan !== 'tin' ? L(' s poklopcem', ' with a lid') : '') : kind === 'focaccia' ? L('Pleh 30 × 40 cm', 'A 30 × 40 cm tray') : kind === 'bread' ? { pot: L('Lonac od lijevanog željeza od 3 L s poklopcem', 'A 3 L cast-iron pot with a lid'), tin: L('Kalup za kruh, ~30 cm', 'A loaf tin, ~30 cm'), tray: L('Lim s papirom za pečenje', 'A tray with baking paper') }[s.pan in PANS ? s.pan : 'pot'] : '' };
  }

  // ---- for the step-by-step guide (wizard.js): the very same settings, changed from outside
  root.__api = {
    kinds: () => Object.entries(KINDS).map(([k, v]) => ({ id: k, name: v.name(), ic: v.ic })),
    get kind() { return kind; }, get s() { return s; }, get have() { return [...have]; }, get plan() { return { ...plan }; },
    setKind(k) { if (!KINDS[k] || k === kind) return; kind = k; s = all[k]; build(true); save(); },
    set(patch) { Object.assign(s, patch); build(); save(); },
    setHave(list) {
      const next = list.filter((id) => FL[id]);
      if (!next.length) return;
      have = next;
      for (const k of Object.keys(all)) if (k !== kind && (!all[k].mixManual || all[k].blend.some((b) => !have.includes(b.id)))) all[k].blend = suggestBlend(k, have, all[k]);
      const goal = (GOALS[kind] ?? []).find((g) => g.id === s.goal);
      if (goal) this.setGoal(goal.id); else { if (s.mixManual) fitBlend(); else autoMix(); adj = null; build(); save(); }
    },
    goals: () => GOALS[kind] ?? [],
    // what the dough should be like: its flours, water and the rest (none: the kind's own, the mix chosen for it)
    setGoal(id) {
      const goal = (GOALS[kind] ?? []).find((g) => g.id === id);
      const d = KINDS[kind].d;
      for (const g of GOALS[kind] ?? []) for (const k of Object.keys(g.set ?? {})) if (k in d) s[k] = d[k]; // what another goal had set goes back
      delete s.riseManual;
      if (!goal) { delete s.goal; delete s.mixManual; s.hyd = d.hyd; s.hydBase = d.hyd - blendInfo(d.blend).abs; s.fridge = d.cold; adj = null; autoMix(); adj = null; applyPlan(); build(); save(); return; }
      Object.assign(s, goal.set ?? {});
      if (goal.set && 'cold' in goal.set) s.fridge = goal.set.cold;
      if (goal.set && 'coldH' in goal.set) s.riseManual = true; // e.g. two days in the fridge: the plan keeps it
      s.goal = goal.id; s.mixManual = true;
      s.blend = suggestBlend(kind, have, s, goal).map((b) => ({ ...b }));
      s.hyd = goalHyd(kind, goal, s.blend); s.hydBase = goal.hyd;
      adj = null; adjNote = ''; applyPlan(); build(); save();
    },
    // with these flours too, would the goal's mix be clearly better? (one flour more: one thing to buy)
    betterWith() {
      const goal = (GOALS[kind] ?? []).find((g) => g.id === s.goal) ?? null;
      const sc = (bl) => blendScore(kind, s, bl, goal);
      const now = suggestBlend(kind, have, s, goal); let best = now;
      for (const f of FLOURS) { if (have.includes(f.id)) continue; const bl = suggestBlend(kind, [...have, f.id], s, goal); if (sc(bl) < sc(best) - 1e-9) best = bl; }
      const add = best.filter((b) => !have.includes(b.id)).map((b) => b.id);
      return add.length && sc(now) - sc(best) > 1.5 ? add : [];
    },
    // when: 'now', or ready on a day (0 today … 3) at a time; the fridge and the leaven with it
    setPlan({ mode, day = 0, at = plan.at, fridge, leaven }) {
      if (leaven) s.leaven = leaven;
      const goal = (GOALS[kind] ?? []).find((g) => g.id === s.goal);
      // a goal with its own cold rise (two days in the fridge) keeps it; otherwise the rise comes from the plan
      if (goal?.set?.coldH) { s.fridge = true; s.cold = true; s.coldH = goal.set.coldH; s.riseManual = true; } else { if (fridge != null) s.fridge = fridge; delete s.riseManual; }
      plan.mode = mode === 'now' ? 'now' : 'ready';
      if (plan.mode === 'now') plan.start = Date.now(); else { plan.at = at || '19:00'; plan.ready = readyFrom(day, plan.at); }
      clearTicks(); applyPlan(); build(); save();
    },
    numbers: () => doughNumbers(kind, s),
    schedule: () => schedule(),
    planNote: () => planNote,
    clock: (ms) => clock(ms),
    dayOf: (ms) => Math.max(0, Math.min(3, Math.floor((ms - dayStart(0)) / 86_400_000))),
    show: (t) => setTab(t),
    paintKinds: () => paintKinds(),
  };

  build();
  keepAwake();
  return root;
}

// with autolyse: flour and water first, the yeast (and honey) and then the salt after it
const AUTO_TEXT = {
  auto: (min) => [L('U zdjelu miksera (ili veliku zdjelu ako mijesiš rukom) stavi brašno i vodu (odvoji 20 ml vode za kasnije) i kratko promiješaj na brzini 1, samo da se brašno navlaži.', 'Put the flour and water into the stand mixer\'s bowl (or a large bowl if you knead by hand; keep back 20 ml of the water for later) and mix briefly on speed 1, just until the flour is wet.'),
    L(`Pokrij i ostavi ${min} minuta – brašno upije vodu i gluten se počne razvijati sam.`, `Cover it and leave it for ${min} minutes – the flour takes up the water and the gluten starts by itself.`)],
  mix: (kind, x) => (x.starter > 0 ? [
    L(`Dodaj aktivno kiselo tijesto (${gr(x.starter)} g) s vodom koju si odvojio${x.honey >= 0.5 ? ` i med (${gr(x.honey)} g)` : ''}.`, `Add the active starter (${gr(x.starter)} g) with the water you kept back${x.honey >= 0.5 ? ` and the honey (${gr(x.honey)} g)` : ''}.`),
    L('Miješaj kukom na brzini 1 oko 3 minute, dok se kiselo tijesto ne upije.', 'Mix with the hook on speed 1 for about 3 minutes, until the starter is taken up.'),
    ...SALT_OIL(x)] : [
    x.honey >= 0.5 ? L('U odvojenoj vodi otopi kvasac i med pa ga ulij na odstajalo tijesto.', 'Dissolve the yeast and honey in the water you kept back and pour it onto the rested dough.')
      : L('U odvojenoj vodi otopi kvasac pa ga ulij na odstajalo tijesto.', 'Dissolve the yeast in the water you kept back and pour it onto the rested dough.'),
    L('Miješaj kukom na brzini 1 oko 2 minute, dok se kvasac ne upije.', 'Mix with the hook on speed 1 for about 2 minutes, until the yeast is taken up.'),
    ...SALT_OIL(x)]),
};

// mixing, the same for every kind: the yeast first, the salt after 2 minutes (straight on the yeast it slows it),
// the oil at the end of kneading (in the flour from the start it stops the gluten forming); each with its grams
const MIX_TEXT = (x) => (x.starter > 0 ? [
  L(`U zdjelu miksera (ili veliku zdjelu ako mijesiš rukom) ulij vodu i dodaj aktivno kiselo tijesto (${gr(x.starter)} g)${x.honey >= 0.5 ? ` i med (${gr(x.honey)} g)` : ''}; razmrvi ga rukom da se raspusti.`, `Pour the water into the stand mixer's bowl (or a large bowl if you knead by hand) and add the active starter (${gr(x.starter)} g)${x.honey >= 0.5 ? ` and the honey (${gr(x.honey)} g)` : ''}; break it up with your hand so it dissolves.`),
  L('Dodaj brašno i miješaj kukom na brzini 1 oko 2 minute, dok se sve ne poveže.', 'Add the flour and mix with the hook on speed 1 for about 2 minutes, until it all comes together.'),
  ...SALT_OIL(x),
] : [
  x.honey >= 0.5 ? L(`U zdjelu miksera (ili veliku zdjelu ako mijesiš rukom) stavi brašno i kvasac; u vodi otopi med (${gr(x.honey)} g) i ulij je u brašno.`, `Put the flour and yeast into the stand mixer's bowl (or a large bowl if you knead by hand); dissolve the honey (${gr(x.honey)} g) in the water and pour it in.`)
    : L('U zdjelu miksera (ili veliku zdjelu ako mijesiš rukom) stavi brašno i kvasac i ulij vodu.', 'Put the flour and yeast into the stand mixer\'s bowl (or a large bowl if you knead by hand) and pour in the water.'),
  L('Miješaj kukom na brzini 1 oko 2 minute, dok se sve ne poveže.', 'Mix with the hook on speed 1 for about 2 minutes, until it all comes together.'),
  ...SALT_OIL(x),
]);
// a starter is fed some hours before, so it is at its peak when it goes in
export const FEED_TEXT = (x) => (x.starter > 0 ? L(`Nahrani kiselo tijesto 4–8 sati prije miješenja (jednako brašna i vode), tako da imaš barem ${gr(x.starter + 20)} g; spremno je kad je puno mjehurića i udvostručeno.`,
  `Feed the starter 4–8 hours before mixing (equal flour and water) so you have at least ${gr(x.starter + 20)} g; it is ready when it is bubbly and doubled.`) : '');
const SALT_OIL = (x) => [
  L(`Tek sada dodaj sol (${gr(x.salt)} g) i mijesi na brzini 2 oko 7–8 minuta, dok tijesto ne bude glatko i elastično.`, `Only now add the salt (${gr(x.salt)} g) and knead on speed 2 for about 7–8 minutes, until the dough is smooth and elastic.`),
  x.oil >= 1 ? L(`U zadnje 2 minute miješenja polako ulij maslinovo ulje (${gr(x.oil)} g) u tankom mlazu, dok se ne upije.`, `In the last 2 minutes of kneading slowly pour in the olive oil (${gr(x.oil)} g) in a thin stream, until it is taken up.`) : '',
  x.seeds >= 1 ? L('Na kraju dodaj namočene sjemenke s vodom koju nisu upile i miješaj na brzini 1 još 1–2 minute, samo dok se ne rasporede.', 'At the end add the soaked seeds with any water they did not take up and mix on speed 1 for 1–2 more minutes, just until they are spread through.') : '',
];
// seeds soaked first, in as much water (hot water opens flax and sunflower; at least 30 minutes, overnight is fine)
const SOAK_TEXT = (x) => (x.seeds >= 1 ? L(`Sjemenke (${gr(x.seeds)} g) prelij s ${gr(x.soak)} ml vruće vode i ostavi da upiju barem 30 minuta (može i preko noći).`,
  `Pour ${gr(x.soak)} ml of hot water over the seeds (${gr(x.seeds)} g) and leave them to soak for at least 30 minutes (overnight is fine).`) : '');

// what each step says in a recipe made from the calculator (the ingredients by the same names, so they link)
const STEP_TEXT = {
  brioche: (id, s, x) => ({
    mix: [L(`U zdjelu miksera (ili veliku zdjelu ako mijesiš rukom) stavi brašno, šećer (${gr(x.honey)} g) i kvasac, dodaj jaja (${gr(x.eggs)} g, oko ${pc(x.eggN)}) i mlijeko (${gr(x.water)} ml, ${x.waterTemp} °C) pa miješaj kukom na brzini 1 oko 3 minute.`,
      `Put the flour, sugar (${gr(x.honey)} g) and yeast into the stand mixer's bowl (or a large bowl if you knead by hand), add the eggs (${gr(x.eggs)} g, about ${pc(x.eggN)}) and the milk (${gr(x.water)} ml, ${x.waterTemp} °C) and mix with the hook on speed 1 for about 3 minutes.`),
      L(`Dodaj sol (${gr(x.salt)} g) i mijesi na brzini 2 oko 5 minuta, dok se tijesto ne počne odvajati od stijenki.`, `Add the salt (${gr(x.salt)} g) and knead on speed 2 for about 5 minutes, until the dough starts to come away from the sides.`),
      x.butter >= 1 ? L(`Dodaj mekani maslac (${gr(x.butter)} g) u 3–4 dijela, svaki tek kad se prethodni upije, pa mijesi na brzini 2 još 8–10 minuta – dok tijesto ne bude glatko, sjajno i ne razvuče se u tanku opnu.`,
        `Add the soft butter (${gr(x.butter)} g) in 3–4 parts, each once the last is taken up, then knead on speed 2 for 8–10 more minutes – until the dough is smooth, glossy and stretches into a thin film.`) : '',
      L('Ako se tijesto jako zagrije (toplo na dodir), stavi zdjelu 10 minuta u hladnjak pa nastavi – maslac se ne smije rastopiti.', 'If the dough gets warm to the touch, put the bowl in the fridge for 10 minutes, then go on – the butter must not melt.')],
    bulk: [L('Prebaci tijesto u lagano nauljenu posudu i pokrij ga.', 'Put the dough into a lightly oiled bowl and cover it.'),
      s.cold ? L('Ostavi ga sat vremena na sobnoj temperaturi.', 'Leave it at room temperature for an hour.') : L('Ostavi da se digne otprilike 1,5 puta.', 'Leave it to rise to about 1.5 times its size.')],
    cold: [L('Stavi pokrivenu posudu u hladnjak – ohlađeno tijesto s maslacem mnogo se lakše oblikuje.', 'Put the covered bowl into the fridge – a chilled butter dough is much easier to shape.')],
    shape: [L(`Podijeli tijesto na ${s.balls} komada od ${gr(x.piece)} g i oblikuj glatke kuglice (ili pletenice).`, `Divide the dough into ${s.balls} pieces of ${gr(x.piece)} g and shape smooth balls (or plaits).`),
      L('Složi ih na lim s papirom za pečenje, s razmakom, i pokrij.', 'Set them on a tray with baking paper, spaced apart, and cover them.')],
    proof: [L('Ostavi da se dignu dok se gotovo ne udvostruče i ne postanu mekana na dodir (s hladnim tijestom traje dulje).', 'Leave them to rise until almost doubled and soft to the touch (from a cold dough it takes longer).'),
      L('Zadnjih 20 minuta zagrij pećnicu na 180 °C (gornji i donji grijač).', 'For the last 20 minutes heat the oven to 180 °C (top and bottom heat).')],
    bake: [L('Premaži ih jajem razmućenim sa žlicom mlijeka; po želji pospi krupnim šećerom ili listićima badema.', 'Brush them with an egg beaten with a spoon of milk; sprinkle with coarse sugar or flaked almonds if you like.'),
      L('Peci 15–18 minuta na 180 °C, do zlatne boje.', 'Bake for 15–18 minutes at 180 °C, until golden.')],
    cool: [L('Ohladi ih na rešetki – topla su još mekana i lako se zgnječe.', 'Cool them on a rack – warm, they are still soft and squash easily.')],
  })[id] ?? [],
  pizza: (id, s, x) => ({
    mix: MIX_TEXT(x),
    bulk: [L('Prebaci tijesto u nauljenu posudu i hermetički je zatvori.', 'Put the dough into an oiled bowl and close it tightly.')],
    cold: [L('Stavi zatvorenu posudu u hladnjak.', 'Put the closed bowl into the fridge.')],
    balls: [L(`Podijeli tijesto na ${s.balls} dijela od ${gr(x.piece)} g i oblikuj čvrste loptice.`, `Divide the dough into ${s.balls} pieces of ${gr(x.piece)} g and shape tight balls.`),
      L('Pokrij ih i ostavi na sobnoj temperaturi dok se ne opuste.', 'Cover them and leave them at room temperature until they relax.'),
      L(`Zadnjih 45 minuta zagrij kamen (ili lim) za pizzu na ${OVEN.max} °C – najviše što pećnica može.`, `For the last 45 minutes heat the pizza stone (or a tray) at ${OVEN.max} °C – as hot as the oven goes.`)],
    bake: [L('Razvuci lopticu prstima od sredine prema van, ostavi rub netaknut.', 'Stretch a ball with your fingers from the middle out, leave the rim alone.'),
      L(`Stavi nadjev i peci ${pizzaMinutes()} minuta; zadnju minutu uključi grill.`, `Top it and bake for ${pizzaMinutes()} minutes; turn on the grill for the last minute.`)],
  })[id] ?? [],
  bread: (id, s, x) => ({
    mix: MIX_TEXT(x),
    bulk: [L('Prebaci tijesto u nauljenu posudu i hermetički je zatvori.', 'Put the dough into an oiled bowl and close it tightly.'),
      L('Nakon 30 minuta vlažnim rukama preklopi tijesto sa sve 4 strane.', 'After 30 minutes fold the dough from all 4 sides with wet hands.')],
    cold: [L('Stavi zatvorenu posudu u hladnjak.', 'Put the closed bowl into the fridge.')],
    proof: {
      pot: [L('Istresi tijesto na pobrašnjenu površinu, preklopi ga kao pismo i zategni u okruglu štrucu.', 'Tip the dough onto a floured surface, fold it like a letter and tighten it into a round loaf.'),
        L('Stavi štrucu na papir za pečenje i pokrij krpom.', 'Put the loaf on baking paper and cover it with a cloth.'),
        L('Zadnjih 30 minuta zagrij prazan lonac od lijevanog željeza s poklopcem na 240 °C.', 'For the last 30 minutes heat the empty cast-iron pot with its lid at 240 °C.')],
      tin: [L('Istresi tijesto na pobrašnjenu površinu, razvuci ga u pravokutnik i čvrsto ga smotaj u valjak dug kao kalup.', 'Tip the dough onto a floured surface, press it into a rectangle and roll it up tightly into a log as long as the tin.'),
        L('Stavi ga spojem prema dolje u nauljen kalup (ili obložen papirom) i pokrij.', 'Put it seam side down into an oiled (or paper-lined) tin and cover it.'),
        L('Neka se diže dok ne izađe 1–2 cm iznad ruba; zadnjih 20 minuta zagrij pećnicu na 220 °C s praznim limom na dnu.', 'Let it rise until it domes 1–2 cm above the rim; for the last 20 minutes heat the oven to 220 °C with an empty tray at the bottom.')],
      tray: [L('Istresi tijesto na pobrašnjenu površinu, preklopi ga kao pismo i zategni u okruglu ili dugu štrucu.', 'Tip the dough onto a floured surface, fold it like a letter and tighten it into a round or long loaf.'),
        L('Stavi je na lim s papirom za pečenje, pospi brašnom i pokrij krpom.', 'Put it on a tray with baking paper, dust it with flour and cover it with a cloth.'),
        L('Zadnjih 30 minuta zagrij pećnicu na 240 °C s praznim limom na dnu.', 'For the last 30 minutes heat the oven to 240 °C with an empty tray at the bottom.')],
    }[s.pan in PANS ? s.pan : 'pot'],
    bake: {
      pot: [L('Zareži kruh i za papir ga spusti u vreli lonac.', 'Score the loaf and lower it into the hot pot by the paper.'),
        L('Peci 20 minuta s poklopcem na 230 °C, pa bez poklopca na 220 °C još 15–20 minuta.', 'Bake for 20 minutes with the lid at 230 °C, then without it at 220 °C for another 15–20 minutes.')],
      tin: [L('Zareži kruh po dužini, stavi kalup u pećnicu i ulij šalicu kipuće vode u lim na dnu (para).', 'Score the loaf along its length, put the tin in the oven and pour a cup of boiling water into the tray at the bottom (steam).'),
        L('Peci 35–40 minuta na 220 °C; izvađen iz kalupa, kruh zvuči šuplje kad kucneš po dnu.', 'Bake for 35–40 minutes at 220 °C; out of the tin, the loaf sounds hollow when you tap its bottom.')],
      tray: [L('Zareži kruh, stavi lim u pećnicu i ulij šalicu kipuće vode u lim na dnu (para).', 'Score the loaf, put the tray in the oven and pour a cup of boiling water into the tray at the bottom (steam).'),
        L('Peci 15 minuta na 240 °C, pa izvadi lim s vodom i peci na 220 °C još 20–25 minuta, do tamnozlatne kore.', 'Bake for 15 minutes at 240 °C, then take out the water tray and bake at 220 °C for 20–25 more minutes, until the crust is deep golden.')],
    }[s.pan in PANS ? s.pan : 'pot'],
    cool: [{ pot: L('Izvadi kruh iz lonca i ostavi ga na rešetki prije rezanja.', 'Take the loaf out of the pot and leave it on a rack before cutting.'),
      tin: L('Izvadi kruh iz kalupa odmah i ostavi ga na rešetki prije rezanja.', 'Take the loaf out of the tin straight away and leave it on a rack before cutting.'),
      tray: L('Ostavi kruh na rešetki prije rezanja.', 'Leave the loaf on a rack before cutting.') }[s.pan in PANS ? s.pan : 'pot']],
  })[id] ?? [],
  focaccia: (id, s, x) => ({
    mix: MIX_TEXT(x),
    bulk: [L('Prebaci tijesto u nauljenu posudu i hermetički je zatvori; svakih 30 minuta ga preklopi.', 'Put the dough into an oiled bowl and close it tightly; fold it every 30 minutes.')],
    cold: [L('Stavi zatvorenu posudu u hladnjak.', 'Put the closed bowl into the fridge.')],
    proof: [L('Prebaci tijesto u dobro nauljen lim i razvuci ga prstima do rubova.', 'Move the dough into a well-oiled tray and stretch it to the edges with your fingers.'),
      L('Pred kraj dizanja prstima utisni duboke rupice i pokapaj maslinovim uljem.', 'Near the end of the rise press deep dimples with your fingers and drizzle with olive oil.')],
    bake: [L('Pospi krupnom soli i peci na 230 °C do zlatne boje.', 'Sprinkle with coarse salt and bake at 230 °C until golden.')],
  })[id] ?? [],
};

// the recipe as plain text (to copy, share or paste anywhere)
export function recipeText(r) {
  const o = r.oven;
  return [r.title, '',
    [r.servings ? `${L('Komada', 'Pieces')}: ${r.servings}` : '', `${L('Ukupno', 'Total')}: ${r.time}`].filter(Boolean).join(' · '),
    o ? `${L('Pećnica', 'Oven')}: ${o.mode}, ${o.temp} °C, ${o.time}${r.pan ? ` · ${r.pan}` : ''}` : '', '',
    `${L('Sastojci', 'Ingredients')}:`, ...r.ingredients.map((i) => `• ${i}`), '',
    `${L('Postupak', 'Method')}:`, ...r.steps.map((st) => (st.endsWith(':') ? `\n${st}` : `  ${st}`)), '',
    r.notes].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
